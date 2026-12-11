import { parse, serialize } from 'cookie';
import type { AuthConfig } from '../auth.config';
import { SESSION_COOKIE_NAME } from '../auth.config';

/** Lit le jeton de session dans un en-tête `Cookie` ; `undefined` s'il est absent. */
export function readSessionToken(
  cookieHeader: string | undefined,
): string | undefined {
  if (!cookieHeader) return undefined;
  const token = parse(cookieHeader)[SESSION_COOKIE_NAME];
  return token ? token : undefined;
}

/**
 * Cookie de session : `Max-Age` = plafond absolu. L'inactivité est tenue
 * uniquement par le serveur, ce qui évite de réémettre un `Set-Cookie` à
 * chaque prolongation.
 */
export function buildSessionCookie(token: string, config: AuthConfig): string {
  return serialize(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: config.sessionAbsoluteHours * 3600,
    secure: config.cookieSecure,
    domain: config.cookieDomain,
  });
}

/** Demande au navigateur d'effacer le cookie (mêmes `Path`/`Domain` que la pose). */
export function buildClearedSessionCookie(config: AuthConfig): string {
  return serialize(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure: config.cookieSecure,
    domain: config.cookieDomain,
  });
}
