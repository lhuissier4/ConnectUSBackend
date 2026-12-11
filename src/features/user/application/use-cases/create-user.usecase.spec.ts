import 'reflect-metadata';
import { UserEntity } from '../../domain/entities/user.entity';
import { AccountStatus } from '../../domain/entities/account-status.enum';
import { InsufficientPermissionsException } from '../../domain/exceptions/insufficient-permissions.exception';
import { CreateUserDto } from '../dto/create-user.dto';
import { PasswordHasher } from '../ports/password-hasher.port';
import { IUserRepository } from '../ports/user.repository.port';
import { CreateUserUseCase } from './create-user.usecase';

const makeDto = (isAdmin = false): CreateUserDto =>
  Object.assign(new CreateUserDto(), {
    firstName: 'Jean',
    lastName: 'Dupont',
    email: 'jean@epsi.fr',
    password: 'Secret123!',
    statusInSchool: AccountStatus.TEACHER,
    isAdmin,
  });

const makeUserEntity = (): UserEntity =>
  new UserEntity(
    'Jean',
    'Dupont',
    'jean@epsi.fr',
    'hashed:Secret123!',
    AccountStatus.TEACHER,
    false,
  );

describe('CreateUserUseCase', () => {
  let useCase: CreateUserUseCase;
  let repository: jest.Mocked<IUserRepository>;
  let hasher: jest.Mocked<PasswordHasher>;

  beforeEach(() => {
    repository = {
      findById: jest.fn(),
      findCardById: jest.fn(),
      findByName: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
      createWithTermsAcceptance: jest.fn(),
      delete: jest.fn(),
      isAdmin: jest.fn(),
    };
    hasher = {
      hash: jest.fn((plain: string) => Promise.resolve(`hashed:${plain}`)),
      verify: jest.fn(),
    };
    useCase = new CreateUserUseCase(repository, hasher);
  });

  it('crée un utilisateur non-admin sans vérification de permission', async () => {
    repository.create.mockResolvedValue(makeUserEntity());

    await useCase.execute(makeDto(false), 42);

    expect(repository.isAdmin).not.toHaveBeenCalled();
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean@epsi.fr',
        statusInSchool: AccountStatus.TEACHER,
        isAdmin: false,
      }),
    );
  });

  it('stocke le haché du mot de passe, jamais le mot de passe en clair', async () => {
    repository.create.mockResolvedValue(makeUserEntity());

    await useCase.execute(makeDto(false), 42);

    expect(hasher.hash).toHaveBeenCalledWith('Secret123!');
    const created = repository.create.mock.calls[0][0];
    expect(created.passwordHash).toBe('hashed:Secret123!');
    expect(JSON.stringify(created)).not.toContain('"Secret123!"');
  });

  it("n'enregistre aucune acceptation de CGU", async () => {
    repository.create.mockResolvedValue(makeUserEntity());

    await useCase.execute(makeDto(false), 42);

    expect(repository.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('crée un admin si le demandeur est admin', async () => {
    repository.isAdmin.mockResolvedValue(true);
    repository.create.mockResolvedValue(makeUserEntity());

    await useCase.execute(makeDto(true), 1);

    expect(repository.isAdmin).toHaveBeenCalledWith(1);
    expect(repository.create).toHaveBeenCalled();
  });

  it("lève InsufficientPermissionsException si le demandeur n'est pas admin et tente de créer un admin", async () => {
    repository.isAdmin.mockResolvedValue(false);

    await expect(useCase.execute(makeDto(true), 99)).rejects.toThrow(
      InsufficientPermissionsException,
    );
    expect(repository.create).not.toHaveBeenCalled();
    expect(hasher.hash).not.toHaveBeenCalled();
  });

  it("retourne l'entité créée", async () => {
    const expected = makeUserEntity();
    repository.create.mockResolvedValue(expected);

    const result = await useCase.execute(makeDto(false), 1);

    expect(result).toBe(expected);
  });
});
