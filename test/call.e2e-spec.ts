import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { GetActiveCallUseCase } from '../src/features/call/application/use-cases/get-active-call.usecase';
import { GetCallHistoryUseCase } from '../src/features/call/application/use-cases/get-call-history.usecase';
import { CallController } from '../src/features/call/infrastructure/input/call.controller';
import { CallService } from '../src/features/call/infrastructure/input/call.service';
import { applyTestAuth } from './support/test-auth';

describe('CallController (e2e, cas d’usage mockés)', () => {
  let app: INestApplication<App>;
  let history: { execute: jest.Mock };
  let active: { execute: jest.Mock };

  beforeEach(async () => {
    history = { execute: jest.fn().mockResolvedValue([]) };
    active = { execute: jest.fn().mockResolvedValue(null) };

    const moduleFixture = await Test.createTestingModule({
      controllers: [CallController],
      providers: [
        CallService,
        { provide: GetCallHistoryUseCase, useValue: history },
        { provide: GetActiveCallUseCase, useValue: active },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    applyTestAuth(app);
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('401 - historique sans session, même avec x-requesting-user-id', async () => {
    await request(app.getHttpServer())
      .get('/conversations/1/calls')
      .set('x-requesting-user-id', '3')
      .expect(401);
    expect(history.execute).not.toHaveBeenCalled();
  });

  it('200 - historique : l’appelant est l’utilisateur de la session', async () => {
    await request(app.getHttpServer())
      .get('/conversations/5/calls?limit=10')
      .set('x-test-user-id', '7')
      .set('x-requesting-user-id', '3')
      .expect(200);
    expect(history.execute).toHaveBeenCalledWith(7, 5, 10, undefined);
  });

  it('401 - appel actif sans session', async () => {
    await request(app.getHttpServer())
      .get('/conversations/1/calls/active')
      .expect(401);
    expect(active.execute).not.toHaveBeenCalled();
  });

  it('404 - appel actif absent, 200 sinon, avec l’identité de la session', async () => {
    await request(app.getHttpServer())
      .get('/conversations/5/calls/active')
      .set('x-test-user-id', '7')
      .expect(404);
    expect(active.execute).toHaveBeenCalledWith(7, 5);

    active.execute.mockResolvedValue({ id: 1 });
    await request(app.getHttpServer())
      .get('/conversations/5/calls/active')
      .set('x-test-user-id', '7')
      .expect(200);
  });
});
