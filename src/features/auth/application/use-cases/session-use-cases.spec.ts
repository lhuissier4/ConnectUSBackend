import { AccountStatus } from '../../../user/domain/entities/account-status.enum';
import { UserEntity } from '../../../user/domain/entities/user.entity';
import type { AuthConfig } from '../../auth.config';
import { NotAuthenticatedException } from '../../domain/exceptions/not-authenticated.exception';
import { hashSessionToken } from '../../domain/session-token';
import { GetCurrentUserUseCase } from './get-current-user.usecase';
import { KeepaliveUseCase } from './keepalive.usecase';
import { LogoutUseCase } from './logout.usecase';

const config: AuthConfig = {
  frontOrigin: 'http://localhost:3000',
  cookieSecure: false,
  trustProxy: false,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

describe('LogoutUseCase', () => {
  it('supprime la session par le haché du jeton', async () => {
    const sessions = { delete: jest.fn().mockResolvedValue(undefined) };
    await new LogoutUseCase(sessions as never).execute('token-abc');
    expect(sessions.delete).toHaveBeenCalledWith(hashSessionToken('token-abc'));
  });

  it('est idempotent : réussit sans jeton, sans erreur de suppression', async () => {
    const sessions = { delete: jest.fn().mockResolvedValue(undefined) };
    const useCase = new LogoutUseCase(sessions as never);
    await expect(useCase.execute(undefined)).resolves.toBeUndefined();
    expect(sessions.delete).not.toHaveBeenCalled();
    await expect(useCase.execute('deja-supprime')).resolves.toBeUndefined();
  });
});

describe('KeepaliveUseCase', () => {
  it('prolonge de la durée d’inactivité configurée', async () => {
    const sessions = { extend: jest.fn().mockResolvedValue(true) };
    await new KeepaliveUseCase(sessions as never, config).execute('tok');
    expect(sessions.extend).toHaveBeenCalledWith(hashSessionToken('tok'), 7200);
  });

  it('refuse sans jeton', async () => {
    const sessions = { extend: jest.fn() };
    await expect(
      new KeepaliveUseCase(sessions as never, config).execute(undefined),
    ).rejects.toBeInstanceOf(NotAuthenticatedException);
    expect(sessions.extend).not.toHaveBeenCalled();
  });

  it('refuse une session expirée, inconnue ou supprimée', async () => {
    const sessions = { extend: jest.fn().mockResolvedValue(false) };
    await expect(
      new KeepaliveUseCase(sessions as never, config).execute('tok'),
    ).rejects.toBeInstanceOf(NotAuthenticatedException);
  });
});

describe('GetCurrentUserUseCase', () => {
  const user = new UserEntity(
    'Alice',
    'Martin',
    'alice.martin@connectus.fr',
    'hash',
    AccountStatus.TEACHER,
    true,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    7,
  );

  it('renvoie { id, firstName, lastName, isAdmin } sans donnée sensible', async () => {
    const users = { findById: jest.fn().mockResolvedValue(user) };
    const result = await new GetCurrentUserUseCase(users as never).execute(7);
    expect(result).toEqual({
      id: 7,
      firstName: 'Alice',
      lastName: 'Martin',
      isAdmin: true,
    });
  });

  it('refuse si le compte n’existe plus', async () => {
    const users = { findById: jest.fn().mockResolvedValue(null) };
    await expect(
      new GetCurrentUserUseCase(users as never).execute(7),
    ).rejects.toBeInstanceOf(NotAuthenticatedException);
  });
});
