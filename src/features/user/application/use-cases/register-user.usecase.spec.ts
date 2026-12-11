import 'reflect-metadata';
import { TermsCatalog } from '../../../terms/application/ports/terms-catalog.port';
import { AccountStatus } from '../../domain/entities/account-status.enum';
import { StudentClass } from '../../domain/entities/student-class.enum';
import { EmailAlreadyUsedException } from '../../domain/exceptions/email-already-used.exception';
import { InvalidUserException } from '../../domain/exceptions/invalid-user.exception';
import { TermsVersionNotCurrentException } from '../../domain/exceptions/terms-version-not-current.exception';
import { RegisterUserDto } from '../dto/register-user.dto';
import { PasswordHasher } from '../ports/password-hasher.port';
import { IUserRepository } from '../ports/user.repository.port';
import { RegisterUserUseCase } from './register-user.usecase';

const makeDto = (overrides: Partial<RegisterUserDto> = {}): RegisterUserDto =>
  Object.assign(new RegisterUserDto(), {
    firstName: 'Emma',
    lastName: 'Bernard',
    email: 'emma@epsi.fr',
    password: 'Secret123!',
    statusInSchool: AccountStatus.STUDENT,
    studentClass: StudentClass.M1,
    acceptedTermsVersion: 'v2',
    ...overrides,
  });

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let repository: jest.Mocked<IUserRepository>;
  let hasher: jest.Mocked<PasswordHasher>;
  let catalog: jest.Mocked<TermsCatalog>;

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
    catalog = {
      getCurrent: jest.fn(),
      getByVersion: jest.fn(),
      listVersions: jest.fn(),
      isCurrent: jest.fn((v: string) => v === 'v2'),
    };
    repository.createWithTermsAcceptance.mockImplementation((user) =>
      Promise.resolve(Object.assign(user, { id: 12 })),
    );
    useCase = new RegisterUserUseCase(repository, hasher, catalog);
  });

  it('crée le compte avec l’acceptation de la version courante et renvoie son id', async () => {
    const result = await useCase.execute(makeDto());

    expect(repository.createWithTermsAcceptance).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'emma@epsi.fr' }),
      'v2',
    );
    expect(result.id).toBe(12);
  });

  it('force isAdmin à false', async () => {
    await useCase.execute(makeDto());

    const created = repository.createWithTermsAcceptance.mock.calls[0][0];
    expect(created.isAdmin).toBe(false);
  });

  it('stocke un haché et jamais le mot de passe en clair', async () => {
    await useCase.execute(makeDto());

    const created = repository.createWithTermsAcceptance.mock.calls[0][0];
    expect(created.passwordHash).toBe('hashed:Secret123!');
    expect(JSON.stringify(created)).not.toContain('"Secret123!"');
  });

  it.each(['v1', 'v99', ''])(
    'refuse la version %j qui n’est pas la version courante',
    async (version) => {
      await expect(
        useCase.execute(makeDto({ acceptedTermsVersion: version })),
      ).rejects.toThrow(TermsVersionNotCurrentException);

      expect(repository.createWithTermsAcceptance).not.toHaveBeenCalled();
      expect(hasher.hash).not.toHaveBeenCalled();
    },
  );

  it('propage EmailAlreadyUsedException sans rien enregistrer d’autre', async () => {
    repository.createWithTermsAcceptance.mockRejectedValue(
      new EmailAlreadyUsedException('emma@epsi.fr'),
    );

    await expect(useCase.execute(makeDto())).rejects.toThrow(
      EmailAlreadyUsedException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuse un étudiant sans classe (invariante du domaine)', async () => {
    await expect(
      useCase.execute(makeDto({ studentClass: undefined })),
    ).rejects.toThrow(InvalidUserException);
    expect(repository.createWithTermsAcceptance).not.toHaveBeenCalled();
  });

  it('refuse un non-étudiant avec une classe (invariante du domaine)', async () => {
    await expect(
      useCase.execute(
        makeDto({
          statusInSchool: AccountStatus.TEACHER,
          studentClass: StudentClass.M1,
        }),
      ),
    ).rejects.toThrow(InvalidUserException);
  });
});
