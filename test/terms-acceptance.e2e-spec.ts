import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { TERMS_ACCEPTANCE_REPOSITORY_PORT } from '../src/features/terms/application/ports/terms-acceptance.repository.port';
import { TERMS_CATALOG_PORT } from '../src/features/terms/application/ports/terms-catalog.port';
import { TERMS_USER_LOOKUP_PORT } from '../src/features/terms/application/ports/terms-user-lookup.port';
import { AcceptTermsUseCase } from '../src/features/terms/application/use-cases/accept-terms.usecase';
import { GetCurrentTermsUseCase } from '../src/features/terms/application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from '../src/features/terms/application/use-cases/get-terms-by-version.usecase';
import { GetTermsStatusUseCase } from '../src/features/terms/application/use-cases/get-terms-status.usecase';
import { ListTermsVersionsUseCase } from '../src/features/terms/application/use-cases/list-terms-versions.usecase';
import { TermsController } from '../src/features/terms/infrastructure/input/terms.controller';
import { UserTermsController } from '../src/features/terms/infrastructure/input/user-terms.controller';
import { applyTestAuth } from './support/test-auth';

describe('Acceptation des CGU (e2e, ports mockés)', () => {
  let app: INestApplication<App>;
  let acceptances: { record: jest.Mock; findVersions: jest.Mock };
  let users: { exists: jest.Mock };

  beforeEach(async () => {
    acceptances = {
      record: jest.fn().mockResolvedValue(undefined),
      findVersions: jest.fn().mockResolvedValue([]),
    };
    users = { exists: jest.fn().mockResolvedValue(true) };
    const catalog = {
      getCurrent: () => ({ version: 'v2', content: '# v2' }),
      getByVersion: jest.fn(),
      listVersions: jest.fn(),
      isCurrent: (v: string) => v === 'v2',
    };

    const moduleFixture = await Test.createTestingModule({
      controllers: [TermsController, UserTermsController],
      providers: [
        AcceptTermsUseCase,
        GetTermsStatusUseCase,
        GetCurrentTermsUseCase,
        GetTermsByVersionUseCase,
        ListTermsVersionsUseCase,
        { provide: TERMS_CATALOG_PORT, useValue: catalog },
        { provide: TERMS_ACCEPTANCE_REPOSITORY_PORT, useValue: acceptances },
        { provide: TERMS_USER_LOOKUP_PORT, useValue: users },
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

  describe('POST /terms/accept', () => {
    const accept = (body: object) =>
      request(app.getHttpServer())
        .post('/terms/accept')
        .set('x-test-user-id', '7')
        .send(body);

    it('204 - enregistre l’acceptation de la version courante pour la session', async () => {
      await accept({ version: 'v2' }).expect(204);
      expect(acceptances.record).toHaveBeenCalledWith(7, 'v2');
    });

    it('204 - acceptation répétée', async () => {
      await accept({ version: 'v2' }).expect(204);
      await accept({ version: 'v2' }).expect(204);
    });

    it.each(['v1', 'v99'])(
      '400 - version %s qui n’est pas la courante',
      async (version) => {
        await accept({ version }).expect(400);
        expect(acceptances.record).not.toHaveBeenCalled();
      },
    );

    it.each([{}, { version: 'latest' }, { version: 'v0' }, { version: 2 }])(
      '400 - version absente ou mal formée (%j)',
      async (body) => {
        await accept(body).expect(400);
        expect(acceptances.record).not.toHaveBeenCalled();
      },
    );

    it('401 - sans session', async () => {
      await request(app.getHttpServer())
        .post('/terms/accept')
        .send({ version: 'v2' })
        .expect(401);
      expect(acceptances.record).not.toHaveBeenCalled();
    });
  });

  describe('GET /users/:id/terms-status', () => {
    it('200 - compte à jour', async () => {
      acceptances.findVersions.mockResolvedValue(['v1', 'v2']);
      const res = await request(app.getHttpServer())
        .get('/users/7/terms-status')
        .set('x-test-user-id', '7')
        .expect(200);
      expect(res.body).toEqual({
        lastAcceptedVersion: 'v2',
        currentVersion: 'v2',
        upToDate: true,
      });
    });

    it('200 - compte sans acceptation : lastAcceptedVersion null', async () => {
      const res = await request(app.getHttpServer())
        .get('/users/7/terms-status')
        .set('x-test-user-id', '7')
        .expect(200);
      expect(res.body).toEqual({
        lastAcceptedVersion: null,
        currentVersion: 'v2',
        upToDate: false,
      });
    });

    it('200 - ordre numérique : v10 après v2', async () => {
      acceptances.findVersions.mockResolvedValue(['v2', 'v10']);
      const res = await request(app.getHttpServer())
        .get('/users/7/terms-status')
        .set('x-test-user-id', '7')
        .expect(200);
      expect(
        (res.body as { lastAcceptedVersion: string }).lastAcceptedVersion,
      ).toBe('v10');
    });

    it('403 - un non-administrateur consulte un autre compte', async () => {
      await request(app.getHttpServer())
        .get('/users/8/terms-status')
        .set('x-test-user-id', '7')
        .expect(403);
    });

    it('200 - un administrateur consulte un autre compte', async () => {
      acceptances.findVersions.mockResolvedValue(['v1']);
      const res = await request(app.getHttpServer())
        .get('/users/8/terms-status')
        .set('x-test-user-id', '1')
        .set('x-test-admin', 'true')
        .expect(200);
      expect(res.body).toEqual({
        lastAcceptedVersion: 'v1',
        currentVersion: 'v2',
        upToDate: false,
      });
      expect(acceptances.findVersions).toHaveBeenCalledWith(8);
    });

    it('404 - compte inexistant pour un administrateur', async () => {
      users.exists.mockResolvedValue(false);
      await request(app.getHttpServer())
        .get('/users/999/terms-status')
        .set('x-test-user-id', '1')
        .set('x-test-admin', 'true')
        .expect(404);
    });

    it('401 - sans session', async () => {
      await request(app.getHttpServer())
        .get('/users/7/terms-status')
        .expect(401);
    });
  });
});
