import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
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
import { EmailAlreadyUsedException } from '../src/features/user/domain/exceptions/email-already-used.exception';
import { AuthController } from '../src/features/user/infrastructure/input/auth.controller';
import { UserService } from '../src/features/user/infrastructure/input/user.service';

describe('AuthController (e2e, ports mockés)', () => {
  let app: INestApplication<App>;
  let userRepo: Record<string, jest.Mock>;

  const validPayload = {
    firstName: 'Emma',
    lastName: 'Bernard',
    email: 'emma@epsi.fr',
    password: 'Secret123!',
    statusInSchool: AccountStatus.STUDENT,
    studentClass: StudentClass.M1,
    acceptedTermsVersion: 'v2',
  };

  beforeEach(async () => {
    userRepo = {
      findById: jest.fn(),
      findCardById: jest.fn(),
      findByName: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
      createWithTermsAcceptance: jest
        .fn()
        .mockImplementation((user: UserEntity) =>
          Promise.resolve(Object.assign(user, { id: 7 })),
        ),
      delete: jest.fn(),
      isAdmin: jest.fn(),
    };

    const moduleFixture = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        UserService,
        GetUserByIdUseCase,
        GetUserCardUseCase,
        GetUserByNameUseCase,
        CreateUserUseCase,
        DeleteUserUseCase,
        RegisterUserUseCase,
        { provide: USER_REPOSITORY_PORT, useValue: userRepo },
        {
          provide: PASSWORD_HASHER_PORT,
          useValue: {
            hash: jest.fn((p: string) => Promise.resolve(`hashed:${p}`)),
            verify: jest.fn(),
          },
        },
        {
          provide: TERMS_CATALOG_PORT,
          useValue: { isCurrent: (v: string) => v === 'v2' },
        },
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

  const register = (body: object) =>
    request(app.getHttpServer()).post('/auth/register').send(body);

  it('201 - inscrit un étudiant sans authentification et renvoie son id', async () => {
    const res = await register(validPayload).expect(201);

    expect(res.body).toEqual({ id: 7 });
    expect(userRepo.createWithTermsAcceptance).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'emma@epsi.fr', isAdmin: false }),
      'v2',
    );
  });

  it('201 - la réponse ne contient ni mot de passe ni haché', async () => {
    const res = await register(validPayload).expect(201);

    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('Secret123!');
    expect(raw).not.toContain('hashed:');
  });

  it('201 - sans champs facultatifs (non-étudiant)', async () => {
    const { studentClass: _c, ...rest } = validPayload;
    await register({ ...rest, statusInSchool: AccountStatus.ALUMNI }).expect(
      201,
    );
  });

  it('400 - isAdmin refusé', async () => {
    await register({ ...validPayload, isAdmin: true }).expect(400);
    expect(userRepo.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('400 - passwordHash refusé', async () => {
    const { password: _p, ...rest } = validPayload;
    await register({ ...rest, passwordHash: 'x' }).expect(400);
  });

  it('400 - password absent', async () => {
    const { password: _p, ...rest } = validPayload;
    await register(rest).expect(400);
  });

  it('400 - étudiant sans classe', async () => {
    const { studentClass: _c, ...rest } = validPayload;
    await register(rest).expect(400);
  });

  it('400 - non-étudiant avec une classe', async () => {
    await register({
      ...validPayload,
      statusInSchool: AccountStatus.TEACHER,
    }).expect(400);
    expect(userRepo.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('400 - email invalide', async () => {
    await register({ ...validPayload, email: 'pas-un-email' }).expect(400);
  });

  it('400 - acceptedTermsVersion absent', async () => {
    const { acceptedTermsVersion: _v, ...rest } = validPayload;
    await register(rest).expect(400);
    expect(userRepo.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('400 - version des CGU qui n’est pas la version courante', async () => {
    await register({ ...validPayload, acceptedTermsVersion: 'v1' }).expect(400);
    await register({ ...validPayload, acceptedTermsVersion: 'v99' }).expect(
      400,
    );
    expect(userRepo.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('409 - email déjà utilisé', async () => {
    userRepo.createWithTermsAcceptance.mockRejectedValue(
      new EmailAlreadyUsedException('emma@epsi.fr'),
    );

    await register(validPayload).expect(409);
  });
});
