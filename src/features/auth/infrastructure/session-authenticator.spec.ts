import { Session } from '../domain/session';
import { hashSessionToken } from '../domain/session-token';
import { SessionAuthenticator } from './session-authenticator';

describe('SessionAuthenticator', () => {
  let sessions: { findValid: jest.Mock };
  let users: { isAdmin: jest.Mock };
  let authenticator: SessionAuthenticator;

  const session = (userId: number) =>
    new Session('h', userId, new Date(), new Date(), new Date());

  beforeEach(() => {
    sessions = { findValid: jest.fn() };
    users = { isAdmin: jest.fn().mockResolvedValue(false) };
    authenticator = new SessionAuthenticator(sessions as never, users as never);
  });

  it('renvoie null sans en-tête Cookie ni cookie de session', async () => {
    expect(await authenticator.authenticate(undefined)).toBeNull();
    expect(await authenticator.authenticate('autre=1; theme=dark')).toBeNull();
    expect(sessions.findValid).not.toHaveBeenCalled();
  });

  it('renvoie null pour un cookie malformé (jeton inconnu)', async () => {
    sessions.findValid.mockResolvedValue(null);
    expect(
      await authenticator.authenticate('connectus_sid=%%%pas-un-jeton'),
    ).toBeNull();
  });

  it('renvoie null pour une session inconnue ou expirée', async () => {
    sessions.findValid.mockResolvedValue(null);
    expect(await authenticator.authenticate('connectus_sid=abc')).toBeNull();
    expect(sessions.findValid).toHaveBeenCalledWith(hashSessionToken('abc'));
    expect(users.isAdmin).not.toHaveBeenCalled();
  });

  it('renvoie { id, isAdmin } pour une session valide', async () => {
    sessions.findValid.mockResolvedValue(session(7));
    users.isAdmin.mockResolvedValue(true);
    expect(
      await authenticator.authenticate('theme=dark; connectus_sid=abc'),
    ).toEqual({ id: 7, isAdmin: true });
    expect(users.isAdmin).toHaveBeenCalledWith(7);
  });
});
