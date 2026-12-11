import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { SESSION_STORE_PORT } from '../src/features/auth/application/ports/session.store.port';
import { AUTH_CONFIG, AuthConfig } from '../src/features/auth/auth.config';
import { Session } from '../src/features/auth/domain/session';
import { hashSessionToken } from '../src/features/auth/domain/session-token';
import { OriginGuard } from '../src/features/auth/infrastructure/origin.guard';
import { SessionAuthenticator } from '../src/features/auth/infrastructure/session-authenticator';
import { SessionGuard } from '../src/features/auth/infrastructure/session.guard';
import { CallController } from '../src/features/call/infrastructure/input/call.controller';
import { CallService } from '../src/features/call/infrastructure/input/call.service';
import { ChatService } from '../src/features/message/infrastructure/input/chat.service';
import { ConversationController } from '../src/features/message/infrastructure/input/conversation.controller';
import { AcceptTermsUseCase } from '../src/features/terms/application/use-cases/accept-terms.usecase';
import { GetCurrentTermsUseCase } from '../src/features/terms/application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from '../src/features/terms/application/use-cases/get-terms-by-version.usecase';
import { ListTermsVersionsUseCase } from '../src/features/terms/application/use-cases/list-terms-versions.usecase';
import { TermsController } from '../src/features/terms/infrastructure/input/terms.controller';
import { USER_REPOSITORY_PORT } from '../src/features/user/application/ports/user.repository.port';
import { UserController } from '../src/features/user/infrastructure/input/user.controller';
import { UserService } from '../src/features/user/infrastructure/input/user.service';

const config: AuthConfig = {
  frontOrigin: 'http://localhost:3000',
  cookieSecure: false,
  trustProxy: false,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

/**
 * Guards RÉELS (session + origine) devant les vrais contrôleurs protégés :
 * « sécurisé par défaut », seules les routes @Public() passent sans cookie.
 */
describe('Routes protégées par la session (e2e, guards réels)', () => {
  let app: INestApplication<App>;
  let store: Record<string, jest.Mock>;
  let chatService: Record<string, jest.Mock>;
  let callService: Record<string, jest.Mock>;
  let userService: Record<string, jest.Mock>;

  const TOKEN = 'jeton-de-test';
  const cookieFor = () => `connectus_sid=${TOKEN}`;

  beforeEach(async () => {
    store = {
      findValid: jest.fn((hash: string) =>
        Promise.resolve(
          hash === hashSessionToken(TOKEN)
            ? new Session(hash, 7, new Date(), new Date(), new Date())
            : null,
        ),
      ),
    };
    chatService = { listConversations: jest.fn().mockResolvedValue([]) };
    callService = { getCallHistory: jest.fn().mockResolvedValue([]) };
    userService = {
      getUserByName: jest.fn().mockResolvedValue([]),
      getUserCard: jest.fn().mockResolvedValue({ id: 1 }),
      createUser: jest.fn().mockResolvedValue({ id: 1 }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [
        AppController,
        UserController,
        ConversationController,
        CallController,
        TermsController,
      ],
      providers: [
        AppService,
        { provide: AUTH_CONFIG, useValue: config },
        { provide: SESSION_STORE_PORT, useValue: store },
        {
          provide: USER_REPOSITORY_PORT,
          useValue: { isAdmin: jest.fn().mockResolvedValue(false) },
        },
        SessionAuthenticator,
        { provide: ChatService, useValue: chatService },
        { provide: CallService, useValue: callService },
        { provide: UserService, useValue: userService },
        { provide: AcceptTermsUseCase, useValue: { execute: jest.fn() } },
        {
          provide: GetCurrentTermsUseCase,
          useValue: { execute: () => ({ version: 'v1', content: '# CGU' }) },
        },
        {
          provide: GetTermsByVersionUseCase,
          useValue: { execute: () => ({ version: 'v1', content: '# CGU' }) },
        },
        {
          provide: ListTermsVersionsUseCase,
          useValue: { execute: () => ({ versions: ['v1'], current: 'v1' }) },
        },
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('401 - GET /conversations sans cookie', async () => {
    await request(app.getHttpServer()).get('/conversations').expect(401);
    expect(chatService.listConversations).not.toHaveBeenCalled();
  });

  it('401 - GET /conversations avec un cookie de session inconnu ou expiré', async () => {
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', 'connectus_sid=inconnu')
      .expect(401);
  });

  it('200 - GET /conversations avec une session valide, pour l’utilisateur de la session', async () => {
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookieFor())
      .expect(200);
    expect(chatService.listConversations).toHaveBeenCalledWith(7);
  });

  it('ignore x-requesting-user-id : l’utilisateur 7 reste l’utilisateur 7', async () => {
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookieFor())
      .set('x-requesting-user-id', '8')
      .expect(200);
    expect(chatService.listConversations).toHaveBeenCalledWith(7);

    // Le header seul n'authentifie personne.
    await request(app.getHttpServer())
      .get('/conversations')
      .set('x-requesting-user-id', '8')
      .expect(401);
  });

  it('200 - GET /terms et sous-routes publiques sans session', async () => {
    await request(app.getHttpServer()).get('/terms').expect(200);
    await request(app.getHttpServer()).get('/terms/versions').expect(200);
    await request(app.getHttpServer()).get('/terms/v1').expect(200);
  });

  it('401 - POST /terms/accept exige une session (contrairement à GET /terms)', async () => {
    await request(app.getHttpServer())
      .post('/terms/accept')
      .send({ version: 'v1' })
      .expect(401);
  });

  it('200 - la route de santé est publique', async () => {
    await request(app.getHttpServer()).get('/').expect(200);
  });

  it('401 - recherche et fiche utilisateur exigent une session', async () => {
    await request(app.getHttpServer())
      .get('/users/search?firstName=a&lastName=b')
      .expect(401);
    await request(app.getHttpServer()).get('/users/1/card').expect(401);
    expect(userService.getUserByName).not.toHaveBeenCalled();
    expect(userService.getUserCard).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .get('/users/1/card')
      .set('Cookie', cookieFor())
      .expect(200);
  });

  it('401 - historique d’appels sans session', async () => {
    await request(app.getHttpServer())
      .get('/conversations/1/calls')
      .expect(401);
    expect(callService.getCallHistory).not.toHaveBeenCalled();
  });

  it('403 - requête modifiante d’une autre origine, même avec une session valide', async () => {
    await request(app.getHttpServer())
      .post('/conversations')
      .set('Cookie', cookieFor())
      .set('Origin', 'https://evil.example.com')
      .send({ targetUserId: 8 })
      .expect(403);
  });

  it('une session valide n’est jamais prolongée par une requête ordinaire', async () => {
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookieFor())
      .expect(200);
    expect(Object.keys(store)).toEqual(['findValid']);
  });
});
