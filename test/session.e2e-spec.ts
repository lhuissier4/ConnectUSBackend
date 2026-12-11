import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { LOGIN_ATTEMPT_LIMITER_PORT } from '../src/features/auth/application/ports/login-attempt-limiter.port';
import { SESSION_STORE_PORT } from '../src/features/auth/application/ports/session.store.port';
import { GetCurrentUserUseCase } from '../src/features/auth/application/use-cases/get-current-user.usecase';
import { KeepaliveUseCase } from '../src/features/auth/application/use-cases/keepalive.usecase';
import { LoginUseCase } from '../src/features/auth/application/use-cases/login.usecase';
import { LogoutUseCase } from '../src/features/auth/application/use-cases/logout.usecase';
import { AUTH_CONFIG, AuthConfig } from '../src/features/auth/auth.config';
import { Session } from '../src/features/auth/domain/session';
import { hashSessionToken } from '../src/features/auth/domain/session-token';
import { OriginGuard } from '../src/features/auth/infrastructure/origin.guard';
import { InMemoryLoginAttemptLimiter } from '../src/features/auth/infrastructure/output/in-memory-login-attempt-limiter';
import { SessionAuthenticator } from '../src/features/auth/infrastructure/session-authenticator';
import { SessionController } from '../src/features/auth/infrastructure/session.controller';
import { SessionGuard } from '../src/features/auth/infrastructure/session.guard';
import { TERMS_CATALOG_PORT } from '../src/features/terms/application/ports/terms-catalog.port';
import { PASSWORD_HASHER_PORT } from '../src/features/user/application/ports/password-hasher.port';
import { USER_REPOSITORY_PORT } from '../src/features/user/application/ports/user.repository.port';
import { CreateUserUseCase } from '../src/features/user/application/use-cases/create-user.usecase';
import { DeleteUserUseCase } from '../src/features/user/application/use-cases/delete-user.usecase';
import { GetUserByIdUseCase } from '../src/features/user/application/use-cases/get-user-by-id.usecase';
import { GetUserByNameUseCase } from '../src/features/user/application/use-cases/get-user-by-name.usecase';
import { GetUserCardUseCase } from '../src/features/user/application/use-cases/get-user-card.usecase';
import { RegisterUserUseCase } from '../src/features/user/application/use-cases/register-user.usecase';
import { AccountStatus } from '../src/features/user/domain/entities/account-status.enum';
import { StudentClass } from '../src/features/user/domain/entities/student-class.enum';
import { UserEntity } from '../src/features/user/domain/entities/user.entity';
import { AuthController } from '../src/features/user/infrastructure/input/auth.controller';
import { UserService } from '../src/features/user/infrastructure/input/user.service';

const config: AuthConfig = {
  frontOrigin: 'http://localhost:3000',
  cookieSecure: true,
  cookieDomain: 'example.org',
  trustProxy: true,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

const alice = new UserEntity(
  'Alice',
  'Martin',
  'alice.martin@connectus.fr',
  'stored-hash',
  AccountStatus.TEACHER,
  true,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  7,
);

describe('SessionController (e2e, ports mockés, guards réels)', () => {
  let app: NestExpressApplication & INestApplication<App>;
  let userRepo: Record<string, jest.Mock>;
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let store: Record<string, jest.Mock>;

  beforeEach(async () => {
    userRepo = {
      findById: jest.fn().mockResolvedValue(alice),
      findCardById: jest.fn(),
      findByName: jest.fn(),
      findByEmail: jest.fn().mockResolvedValue(alice),
      create: jest.fn(),
      createWithTermsAcceptance: jest
        .fn()
        .mockImplementation((u: UserEntity) =>
          Promise.resolve(Object.assign(u, { id: 9 })),
        ),
      delete: jest.fn(),
      isAdmin: jest.fn().mockResolvedValue(true),
    };
    hasher = {
      hash: jest.fn((p: string) => Promise.resolve(`hashed:${p}`)),
      verify: jest.fn((plain: string) => Promise.resolve(plain === 'password')),
    };
    store = {
      create: jest.fn().mockResolvedValue(undefined),
      findValid: jest.fn().mockResolvedValue(null),
      extend: jest.fn().mockResolvedValue(true),
      delete: jest.fn().mockResolvedValue(undefined),
      purgeExpired: jest.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [SessionController, AuthController],
      providers: [
        { provide: AUTH_CONFIG, useValue: config },
        { provide: SESSION_STORE_PORT, useValue: store },
        {
          provide: LOGIN_ATTEMPT_LIMITER_PORT,
          useFactory: () => new InMemoryLoginAttemptLimiter(),
        },
        { provide: USER_REPOSITORY_PORT, useValue: userRepo },
        { provide: PASSWORD_HASHER_PORT, useValue: hasher },
        { provide: TERMS_CATALOG_PORT, useValue: { isCurrent: () => true } },
        SessionAuthenticator,
        LoginUseCase,
        LogoutUseCase,
        KeepaliveUseCase,
        GetCurrentUserUseCase,
        UserService,
        GetUserByIdUseCase,
        GetUserCardUseCase,
        GetUserByNameUseCase,
        CreateUserUseCase,
        DeleteUserUseCase,
        RegisterUserUseCase,
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    // Même réglage que main.ts.
    app.set('trust proxy', config.trustProxy);
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const login = (body: object, ip = '10.0.0.1') =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send(body);

  describe('POST /auth/login', () => {
    it('200 - pose le cookie aux bons attributs et renvoie { id, firstName, lastName }', async () => {
      const res = await login({
        email: 'alice.martin@connectus.fr',
        password: 'password',
      }).expect(200);

      expect(res.body).toEqual({
        id: 7,
        firstName: 'Alice',
        lastName: 'Martin',
      });
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('stored-hash');
      expect(raw).not.toContain('password');

      const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
      expect(cookie).toMatch(/^connectus_sid=[A-Za-z0-9_-]{43};/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toContain('Path=/');
      expect(cookie).toContain('Max-Age=86400');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('Domain=example.org');

      // Le serveur ne stocke que le haché du jeton.
      const token = /connectus_sid=([^;]+)/.exec(cookie)![1];
      expect(store.create).toHaveBeenCalledWith(
        hashSessionToken(token),
        7,
        7200,
        86400,
      );
    });

    it('401 uniforme pour mauvais mot de passe et email inconnu, sans cookie', async () => {
      const wrongPassword = await login({
        email: 'alice.martin@connectus.fr',
        password: 'faux',
      }).expect(401);

      userRepo.findByEmail.mockResolvedValue(null);
      const unknownEmail = await login({
        email: 'inconnu@connectus.fr',
        password: 'faux',
      }).expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(wrongPassword.body).toMatchObject({
        message: 'Identifiants invalides',
      });
      expect(wrongPassword.headers['set-cookie']).toBeUndefined();
      expect(unknownEmail.headers['set-cookie']).toBeUndefined();
      expect(store.create).not.toHaveBeenCalled();
    });

    it('400 - corps invalide, aucune session', async () => {
      await login({ email: 'a@b.fr' }).expect(400);
      await login({ password: 'x' }).expect(400);
      expect(store.create).not.toHaveBeenCalled();
    });

    it('429 avec Retry-After après 5 échecs, même avec le bon mot de passe', async () => {
      for (let i = 0; i < 5; i++) {
        await login({
          email: 'alice.martin@connectus.fr',
          password: 'faux',
        }).expect(401);
      }
      hasher.verify.mockClear();

      const res = await login({
        email: 'alice.martin@connectus.fr',
        password: 'password',
      }).expect(429);

      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect(hasher.verify).not.toHaveBeenCalled();
    });

    it('trust proxy : le seuil par IP utilise X-Forwarded-For', async () => {
      for (let i = 0; i < 5; i++) {
        await login(
          { email: `u${i}@connectus.fr`, password: 'faux' },
          '203.0.113.9',
        ).expect(401);
      }
      await login(
        { email: 'autre@connectus.fr', password: 'faux' },
        '203.0.113.9',
      ).expect(429);
      // Autre IP : non affectée.
      await login(
        { email: 'autre@connectus.fr', password: 'faux' },
        '203.0.113.10',
      ).expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('204 et efface le cookie, la session est supprimée', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', 'connectus_sid=abc')
        .expect(204);
      const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
      expect(cookie).toContain('connectus_sid=;');
      expect(cookie).toContain('Max-Age=0');
      expect(store.delete).toHaveBeenCalledWith(hashSessionToken('abc'));
    });

    it('204 sans cookie ni session', async () => {
      await request(app.getHttpServer()).post('/auth/logout').expect(204);
      expect(store.delete).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/keepalive et GET /auth/me', () => {
    const validSession = () =>
      store.findValid.mockResolvedValue(
        new Session('h', 7, new Date(), new Date(), new Date()),
      );

    it('keepalive : 401 sans cookie', async () => {
      await request(app.getHttpServer()).post('/auth/keepalive').expect(401);
    });

    it('keepalive : 204 avec une session valide, prolongation de 2 h', async () => {
      validSession();
      await request(app.getHttpServer())
        .post('/auth/keepalive')
        .set('Cookie', 'connectus_sid=abc')
        .expect(204);
      expect(store.extend).toHaveBeenCalledWith(hashSessionToken('abc'), 7200);
    });

    it('me : 200 avec { id, firstName, lastName, isAdmin }', async () => {
      validSession();
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', 'connectus_sid=abc')
        .expect(200);
      expect(res.body).toEqual({
        id: 7,
        firstName: 'Alice',
        lastName: 'Martin',
        isAdmin: true,
      });
    });

    it('me : 401 sans session valide', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', 'connectus_sid=expiree')
        .expect(401);
    });
  });

  describe('Origin', () => {
    it('403 pour un POST dont Origin diffère du front, même sur une route publique', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .set('Origin', 'https://evil.example.com')
        .send({ email: 'alice.martin@connectus.fr', password: 'password' })
        .expect(403);
      expect(store.create).not.toHaveBeenCalled();
    });

    it('accepte l’Origin du front', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .set('Origin', 'http://localhost:3000')
        .send({ email: 'alice.martin@connectus.fr', password: 'password' })
        .expect(200);
    });
  });

  describe('POST /auth/register', () => {
    it('201 sans aucun cookie de session', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          firstName: 'Emma',
          lastName: 'Bernard',
          email: 'emma@epsi.fr',
          password: 'Secret123!',
          statusInSchool: AccountStatus.STUDENT,
          studentClass: StudentClass.M1,
          acceptedTermsVersion: 'v1',
        })
        .expect(201);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(store.create).not.toHaveBeenCalled();
    });
  });
});
