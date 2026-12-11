import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { AuthConfig } from '../auth.config';
import { OriginGuard } from './origin.guard';

const config: AuthConfig = {
  frontOrigin: 'https://app.example.org',
  cookieSecure: true,
  trustProxy: false,
  sessionIdleMinutes: 120,
  sessionAbsoluteHours: 24,
};

const contextFor = (method: string, origin?: string, type = 'http') =>
  ({
    getType: () => type,
    switchToHttp: () => ({
      getRequest: () => ({ method, headers: origin ? { origin } : {} }),
    }),
  }) as unknown as ExecutionContext;

describe('OriginGuard', () => {
  const guard = new OriginGuard(config);

  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
    '%s : refuse (403) une origine différente',
    (method) => {
      expect(() =>
        guard.canActivate(contextFor(method, 'https://evil.example.com')),
      ).toThrow(ForbiddenException);
    },
  );

  it('accepte l’origine du front', () => {
    expect(
      guard.canActivate(contextFor('POST', 'https://app.example.org')),
    ).toBe(true);
  });

  it('accepte une requête sans en-tête Origin (serveur à serveur)', () => {
    expect(guard.canActivate(contextFor('POST'))).toBe(true);
  });

  it('ne concerne pas les méthodes de lecture', () => {
    expect(
      guard.canActivate(contextFor('GET', 'https://evil.example.com')),
    ).toBe(true);
  });

  it('ne concerne pas les contextes WebSocket', () => {
    expect(
      guard.canActivate(contextFor('POST', 'https://evil.example.com', 'ws')),
    ).toBe(true);
  });
});
