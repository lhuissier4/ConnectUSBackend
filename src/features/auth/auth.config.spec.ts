import { loadAuthConfig } from './auth.config';

describe('loadAuthConfig', () => {
  it('applique les valeurs par défaut', () => {
    expect(loadAuthConfig({})).toEqual({
      frontOrigin: 'http://localhost:3000',
      cookieSecure: false,
      cookieDomain: undefined,
      trustProxy: false,
      sessionIdleMinutes: 120,
      sessionAbsoluteHours: 24,
    });
  });

  it('lit les variables d’environnement', () => {
    expect(
      loadAuthConfig({
        FRONT_ORIGIN: 'https://app.example.org',
        COOKIE_SECURE: 'true',
        COOKIE_DOMAIN: 'example.org',
        TRUST_PROXY: '1',
        SESSION_IDLE_MINUTES: '5',
        SESSION_ABSOLUTE_HOURS: '2',
      }),
    ).toEqual({
      frontOrigin: 'https://app.example.org',
      cookieSecure: true,
      cookieDomain: 'example.org',
      trustProxy: 1,
      sessionIdleMinutes: 5,
      sessionAbsoluteHours: 2,
    });
  });

  it('traite un domaine vide comme absent et ignore les durées invalides', () => {
    const config = loadAuthConfig({
      COOKIE_DOMAIN: '  ',
      SESSION_IDLE_MINUTES: 'abc',
      SESSION_ABSOLUTE_HOURS: '-3',
    });
    expect(config.cookieDomain).toBeUndefined();
    expect(config.sessionIdleMinutes).toBe(120);
    expect(config.sessionAbsoluteHours).toBe(24);
  });

  it('interprète TRUST_PROXY (booléen, entier, liste)', () => {
    expect(loadAuthConfig({ TRUST_PROXY: 'true' }).trustProxy).toBe(true);
    expect(loadAuthConfig({ TRUST_PROXY: 'false' }).trustProxy).toBe(false);
    expect(loadAuthConfig({ TRUST_PROXY: 'loopback' }).trustProxy).toBe(
      'loopback',
    );
  });
});
