import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { applyTestAuth } from './support/test-auth';
import { UserEntity } from '../src/features/user/domain/entities/user.entity';
import { USER_REPOSITORY_PORT } from '../src/features/user/application/ports/user.repository.port';
import { PASSWORD_HASHER_PORT } from '../src/features/user/application/ports/password-hasher.port';
import { RegisterUserUseCase } from '../src/features/user/application/use-cases/register-user.usecase';
import { TERMS_CATALOG_PORT } from '../src/features/terms/application/ports/terms-catalog.port';
import { CreateUserUseCase } from '../src/features/user/application/use-cases/create-user.usecase';
import { DeleteUserUseCase } from '../src/features/user/application/use-cases/delete-user.usecase';
import { GetUserByIdUseCase } from '../src/features/user/application/use-cases/get-user-by-id.usecase';
import { GetUserByNameUseCase } from '../src/features/user/application/use-cases/get-user-by-name.usecase';
import { GetUserCardUseCase } from '../src/features/user/application/use-cases/get-user-card.usecase';
import { UserController } from '../src/features/user/infrastructure/input/user.controller';
import { UserService } from '../src/features/user/infrastructure/input/user.service';
import { EmailAlreadyUsedException } from '../src/features/user/domain/exceptions/email-already-used.exception';
import { AccountStatus } from '../src/features/user/domain/entities/account-status.enum';

const makeUserEntity = (
  overrides: Partial<{ isAdmin: boolean }> = {},
): UserEntity =>
  new UserEntity(
    'Jean',
    'Dupont',
    'jean@epsi.fr',
    'hash',
    AccountStatus.TEACHER,
    overrides.isAdmin ?? false,
  );

describe('UserController (TA)', () => {
  let app: INestApplication<App>;
  let mockRepository: Record<string, jest.Mock>;

  beforeEach(async () => {
    mockRepository = {
      findById: jest.fn(),
      findCardById: jest.fn(),
      findByName: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
      createWithTermsAcceptance: jest.fn(),
      delete: jest.fn(),
      isAdmin: jest.fn(),
    };

    const moduleFixture = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        UserService,
        GetUserByIdUseCase,
        GetUserCardUseCase,
        GetUserByNameUseCase,
        CreateUserUseCase,
        DeleteUserUseCase,
        RegisterUserUseCase,
        { provide: USER_REPOSITORY_PORT, useValue: mockRepository },
        {
          provide: PASSWORD_HASHER_PORT,
          useValue: {
            hash: jest.fn((p: string) => Promise.resolve(`hashed:${p}`)),
            verify: jest.fn(),
          },
        },
        { provide: TERMS_CATALOG_PORT, useValue: { isCurrent: jest.fn() } },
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

  // ── GET /users/search ──────────────────────────────────────────────────────

  describe('GET /users/search', () => {
    it('200 - retourne la liste des utilisateurs trouvés', async () => {
      mockRepository.findByName.mockResolvedValue([makeUserEntity()]);

      await request(app.getHttpServer())
        .get('/users/search?firstName=Jean&lastName=Dupont')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveLength(1);
          expect((res.body as { email: string }[])[0].email).toBe(
            'jean@epsi.fr',
          );
        });
    });

    it('200 - ne renvoie jamais le haché du mot de passe', async () => {
      mockRepository.findByName.mockResolvedValue([makeUserEntity()]);

      const res = await request(app.getHttpServer())
        .get('/users/search?firstName=Jean&lastName=Dupont')
        .expect(200);

      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('passwordHash');
      expect(raw).not.toContain('hashed');
    });

    it('404 - aucun utilisateur trouvé', async () => {
      mockRepository.findByName.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/users/search?firstName=Inconnu&lastName=Inconnu')
        .expect(404);
    });
  });

  // ── GET /users/:id ─────────────────────────────────────────────────────────

  describe('GET /users/:id', () => {
    it("200 - retourne l'utilisateur", async () => {
      mockRepository.findById.mockResolvedValue(makeUserEntity());

      await request(app.getHttpServer())
        .get('/users/1')
        .expect(200)
        .expect((res) => {
          expect((res.body as { email: string }).email).toBe('jean@epsi.fr');
        });
    });

    it('404 - utilisateur inexistant', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await request(app.getHttpServer()).get('/users/999').expect(404);
    });

    it('400 - id non numérique', async () => {
      await request(app.getHttpServer()).get('/users/abc').expect(400);
    });
  });

  // ── POST /users ────────────────────────────────────────────────────────────

  describe('POST /users', () => {
    const validPayload = {
      firstName: 'Jean',
      lastName: 'Dupont',
      email: 'jean@epsi.fr',
      password: 'Secret123!',
      statusInSchool: AccountStatus.TEACHER,
      isAdmin: false,
    };

    it("201 - crée l'utilisateur et ne renvoie que son id (jamais de haché)", async () => {
      mockRepository.isAdmin.mockResolvedValue(false);
      mockRepository.create.mockResolvedValue(
        Object.assign(makeUserEntity(), { id: 42 }),
      );

      const res = await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send(validPayload)
        .expect(201);

      expect(res.body).toEqual({ id: 42 });
    });

    it('400 - passwordHash refusé (le hachage est fait côté serveur)', async () => {
      const { password: _password, ...rest } = validPayload;
      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...rest, passwordHash: 'hashed' })
        .expect(400);
    });

    it('400 - password absent', async () => {
      const { password: _password, ...rest } = validPayload;
      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send(rest)
        .expect(400);
    });

    it('409 - email déjà utilisé', async () => {
      mockRepository.isAdmin.mockResolvedValue(false);
      mockRepository.create.mockRejectedValue(
        new EmailAlreadyUsedException('jean@epsi.fr'),
      );

      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send(validPayload)
        .expect(409);
    });

    it('403 - un non-admin ne peut pas créer un admin', async () => {
      mockRepository.isAdmin.mockResolvedValue(false);

      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...validPayload, isAdmin: true })
        .expect(403);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });

    it('400 - email invalide', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...validPayload, email: 'pas-un-email' })
        .expect(400);
    });

    it('400 - STUDENT sans studentClass', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...validPayload, statusInSchool: AccountStatus.STUDENT })
        .expect(400);
    });

    it('400 - champ inconnu (forbidNonWhitelisted)', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...validPayload, champInconnu: 'valeur' })
        .expect(400);
    });

    it('201 - crée un admin si le demandeur est admin', async () => {
      mockRepository.isAdmin.mockResolvedValue(true);
      mockRepository.create.mockResolvedValue(
        makeUserEntity({ isAdmin: true }),
      );

      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '1')
        .send({ ...validPayload, isAdmin: true })
        .expect(201);
    });

    it('401 - sans session', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .send(validPayload)
        .expect(401);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });

    it("ignore x-requesting-user-id : l'identité vient de la session", async () => {
      await request(app.getHttpServer())
        .post('/users')
        .set('x-requesting-user-id', '1')
        .send(validPayload)
        .expect(401);
    });

    it("utilise l'identifiant de la session (pas le header) pour l'autorisation", async () => {
      mockRepository.isAdmin.mockResolvedValue(true);
      mockRepository.create.mockResolvedValue(
        makeUserEntity({ isAdmin: true }),
      );

      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '12')
        .set('x-requesting-user-id', '1')
        .send({ ...validPayload, isAdmin: true })
        .expect(201);
      expect(mockRepository.isAdmin).toHaveBeenCalledWith(12);
      expect(mockRepository.isAdmin).not.toHaveBeenCalledWith(1);
    });

    it('403 - tentative de créer un admin par un non-admin', async () => {
      mockRepository.isAdmin.mockResolvedValue(false);

      await request(app.getHttpServer())
        .post('/users')
        .set('x-test-user-id', '99')
        .send({ ...validPayload, isAdmin: true })
        .expect(403);
    });
  });

  // ── DELETE /users/:id ──────────────────────────────────────────────────────

  describe('DELETE /users/:id', () => {
    it("200 - supprime l'utilisateur", async () => {
      mockRepository.isAdmin.mockResolvedValue(true);
      mockRepository.findById.mockResolvedValue(makeUserEntity());
      mockRepository.delete.mockResolvedValue(undefined);

      await request(app.getHttpServer())
        .delete('/users/5')
        .set('x-test-user-id', '1')
        .expect(200);
    });

    it('401 - sans session', async () => {
      await request(app.getHttpServer()).delete('/users/5').expect(401);
      expect(mockRepository.delete).not.toHaveBeenCalled();
    });

    it('403 - demandeur non admin', async () => {
      mockRepository.isAdmin.mockResolvedValue(false);

      await request(app.getHttpServer())
        .delete('/users/5')
        .set('x-test-user-id', '99')
        .expect(403);
    });

    it('404 - utilisateur cible inexistant', async () => {
      mockRepository.isAdmin.mockResolvedValue(true);
      mockRepository.findById.mockResolvedValue(null);

      await request(app.getHttpServer())
        .delete('/users/999')
        .set('x-test-user-id', '1')
        .expect(404);
    });
  });
});
