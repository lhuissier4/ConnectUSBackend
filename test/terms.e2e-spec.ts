import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { TERMS_CATALOG_PORT } from '../src/features/terms/application/ports/terms-catalog.port';
import { TERMS_ACCEPTANCE_REPOSITORY_PORT } from '../src/features/terms/application/ports/terms-acceptance.repository.port';
import { AcceptTermsUseCase } from '../src/features/terms/application/use-cases/accept-terms.usecase';
import { GetCurrentTermsUseCase } from '../src/features/terms/application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from '../src/features/terms/application/use-cases/get-terms-by-version.usecase';
import { ListTermsVersionsUseCase } from '../src/features/terms/application/use-cases/list-terms-versions.usecase';
import { TermsController } from '../src/features/terms/infrastructure/input/terms.controller';

describe('TermsController (e2e, port mocké)', () => {
  let app: INestApplication<App>;
  let catalog: Record<string, jest.Mock>;

  beforeEach(async () => {
    catalog = {
      getCurrent: jest.fn().mockReturnValue({ version: 'v2', content: '# v2' }),
      getByVersion: jest.fn((v: string) =>
        v === 'v1' ? { version: 'v1', content: '# v1' } : null,
      ),
      listVersions: jest
        .fn()
        .mockReturnValue({ versions: ['v1', 'v2'], current: 'v2' }),
      isCurrent: jest.fn(),
    };

    const moduleFixture = await Test.createTestingModule({
      controllers: [TermsController],
      providers: [
        AcceptTermsUseCase,
        { provide: TERMS_ACCEPTANCE_REPOSITORY_PORT, useValue: {} },
        GetCurrentTermsUseCase,
        GetTermsByVersionUseCase,
        ListTermsVersionsUseCase,
        { provide: TERMS_CATALOG_PORT, useValue: catalog },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /terms - 200 avec la version courante', async () => {
    const res = await request(app.getHttpServer()).get('/terms').expect(200);
    expect(res.body).toEqual({ version: 'v2', content: '# v2' });
  });

  it('GET /terms/versions - 200 et non capturée par :version', async () => {
    const res = await request(app.getHttpServer())
      .get('/terms/versions')
      .expect(200);
    expect(res.body).toEqual({ versions: ['v1', 'v2'], current: 'v2' });
    expect(catalog.getByVersion).not.toHaveBeenCalled();
  });

  it('GET /terms/:version - 200 pour une version historique', async () => {
    const res = await request(app.getHttpServer()).get('/terms/v1').expect(200);
    expect(res.body).toEqual({ version: 'v1', content: '# v1' });
  });

  it('GET /terms/:version - 404 pour une version inconnue', async () => {
    await request(app.getHttpServer()).get('/terms/v99').expect(404);
  });

  it('GET /terms/:version - 404 pour une valeur de traversée de chemin', async () => {
    await request(app.getHttpServer()).get('/terms/..%2Fsecret').expect(404);
  });
});
