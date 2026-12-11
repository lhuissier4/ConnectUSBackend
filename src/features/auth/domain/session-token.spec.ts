import { generateSessionToken, hashSessionToken } from './session-token';

describe('session-token', () => {
  it('génère un jeton base64url de 32 octets (43 caractères)', () => {
    const token = generateSessionToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('génère des jetons uniques', () => {
    const tokens = new Set(
      Array.from({ length: 1000 }, () => generateSessionToken()),
    );
    expect(tokens.size).toBe(1000);
  });

  it('hache de façon déterministe, en hex de 64 caractères, différent du jeton', () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toBe(hashSessionToken(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
    expect(hashSessionToken(generateSessionToken())).not.toBe(hash);
  });
});
