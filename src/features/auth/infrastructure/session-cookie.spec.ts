import type { AuthConfig } from '../auth.config';
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  readSessionToken,
} from './session-cookie';

const base: AuthConfig = {
  frontOrigin: 'http://localhost:3000',
  cookieSecure: false,
  trustProxy: false,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

describe('session-cookie', () => {
  it('pose un cookie httpOnly, SameSite=Lax, Path=/, Max-Age 24 h', () => {
    const cookie = buildSessionCookie('tok', base);
    expect(cookie).toContain('connectus_sid=tok');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Max-Age=86400');
    expect(cookie).not.toContain('Secure');
    expect(cookie).not.toContain('Domain');
  });

  it('ajoute Secure et Domain selon la configuration', () => {
    const cookie = buildSessionCookie('tok', {
      ...base,
      cookieSecure: true,
      cookieDomain: 'example.org',
    });
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('Domain=example.org');
  });

  it('efface le cookie avec les mêmes Path et Domain', () => {
    const cookie = buildClearedSessionCookie({
      ...base,
      cookieDomain: 'example.org',
    });
    expect(cookie).toContain('connectus_sid=;');
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Domain=example.org');
  });

  it('lit le jeton dans l’en-tête Cookie', () => {
    expect(readSessionToken('a=1; connectus_sid=abc; b=2')).toBe('abc');
    expect(readSessionToken(undefined)).toBeUndefined();
    expect(readSessionToken('a=1')).toBeUndefined();
    expect(readSessionToken('connectus_sid=')).toBeUndefined();
  });
});
