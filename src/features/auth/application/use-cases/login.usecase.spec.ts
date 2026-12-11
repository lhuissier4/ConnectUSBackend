import { AccountStatus } from '../../../user/domain/entities/account-status.enum';
import { UserEntity } from '../../../user/domain/entities/user.entity';
import type { AuthConfig } from '../../auth.config';
import { InvalidCredentialsException } from '../../domain/exceptions/invalid-credentials.exception';
import { TooManyLoginAttemptsException } from '../../domain/exceptions/too-many-login-attempts.exception';
import { hashSessionToken } from '../../domain/session-token';
import { LoginUseCase } from './login.usecase';

const config: AuthConfig = {
  frontOrigin: 'http://localhost:3000',
  cookieSecure: false,
  trustProxy: false,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

const makeUser = () =>
  new UserEntity(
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

describe('LoginUseCase', () => {
  let users: { findByEmail: jest.Mock };
  let hasher: { hash: jest.Mock; verify: jest.Mock };
  let sessions: {
    create: jest.Mock;
    purgeExpired: jest.Mock;
  };
  let limiter: {
    retryAfterSeconds: jest.Mock;
    recordFailure: jest.Mock;
    recordSuccess: jest.Mock;
  };
  let useCase: LoginUseCase;

  beforeEach(() => {
    users = { findByEmail: jest.fn() };
    hasher = {
      hash: jest.fn().mockResolvedValue('dummy-hash'),
      verify: jest.fn(),
    };
    sessions = {
      create: jest.fn().mockResolvedValue(undefined),
      purgeExpired: jest.fn().mockResolvedValue(undefined),
    };
    limiter = {
      retryAfterSeconds: jest.fn().mockReturnValue(0),
      recordFailure: jest.fn(),
      recordSuccess: jest.fn(),
    };
    useCase = new LoginUseCase(
      users as never,
      hasher as never,
      sessions as never,
      limiter as never,
      config,
    );
  });

  it('crée une session et renvoie le jeton et l’identité en cas de succès', async () => {
    users.findByEmail.mockResolvedValue(makeUser());
    hasher.verify.mockResolvedValue(true);

    const result = await useCase.execute(
      '  Alice.Martin@Connectus.FR ',
      'password',
      '1.2.3.4',
    );

    expect(users.findByEmail).toHaveBeenCalledWith('alice.martin@connectus.fr');
    expect(hasher.verify).toHaveBeenCalledWith('password', 'stored-hash');
    expect(result.user).toEqual({
      id: 7,
      firstName: 'Alice',
      lastName: 'Martin',
    });
    // Seul le haché du jeton est confié au stockage, avec les durées en secondes.
    expect(sessions.create).toHaveBeenCalledWith(
      hashSessionToken(result.token),
      7,
      7200,
      86400,
    );
    expect(sessions.create).not.toHaveBeenCalledWith(
      result.token,
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
    expect(sessions.purgeExpired).toHaveBeenCalled();
    expect(limiter.recordSuccess).toHaveBeenCalledWith(
      'alice.martin@connectus.fr',
    );
    expect(limiter.recordFailure).not.toHaveBeenCalled();
  });

  it('refuse un mauvais mot de passe, compte l’échec, ne crée pas de session', async () => {
    users.findByEmail.mockResolvedValue(makeUser());
    hasher.verify.mockResolvedValue(false);

    await expect(
      useCase.execute('alice.martin@connectus.fr', 'nope', '1.2.3.4'),
    ).rejects.toBeInstanceOf(InvalidCredentialsException);

    expect(limiter.recordFailure).toHaveBeenCalledWith(
      'alice.martin@connectus.fr',
      '1.2.3.4',
    );
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('vérifie un haché factice pour un email inconnu et renvoie la même erreur', async () => {
    users.findByEmail.mockResolvedValue(null);
    hasher.verify.mockResolvedValue(false);

    const unknown = useCase.execute('inconnu@x.fr', 'password', '1.2.3.4');
    await expect(unknown).rejects.toBeInstanceOf(InvalidCredentialsException);
    await expect(unknown).rejects.toThrow('Identifiants invalides');

    expect(hasher.verify).toHaveBeenCalledWith('password', 'dummy-hash');
    expect(limiter.recordFailure).toHaveBeenCalledWith(
      'inconnu@x.fr',
      '1.2.3.4',
    );
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('ne rejette pas un email inconnu même si le haché factice est vérifié à vrai', async () => {
    users.findByEmail.mockResolvedValue(null);
    hasher.verify.mockResolvedValue(true);

    await expect(
      useCase.execute('inconnu@x.fr', 'connectus-dummy-password', '1.2.3.4'),
    ).rejects.toBeInstanceOf(InvalidCredentialsException);
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('bloque sans vérifier le mot de passe quand le limiteur l’exige', async () => {
    limiter.retryAfterSeconds.mockReturnValue(42);

    const attempt = useCase.execute('a@x.fr', 'password', '1.2.3.4');
    await expect(attempt).rejects.toBeInstanceOf(TooManyLoginAttemptsException);
    await expect(attempt).rejects.toMatchObject({ retryAfterSeconds: 42 });

    expect(users.findByEmail).not.toHaveBeenCalled();
    expect(hasher.verify).not.toHaveBeenCalled();
    expect(limiter.recordFailure).not.toHaveBeenCalled();
  });
});
