/**
 * Configuration d'authentification, lue depuis les variables d'environnement.
 * Fonction pure (l'environnement est passé en paramètre) pour rester testable.
 */
export interface AuthConfig {
  /** Origine du front, seule autorisée pour CORS, WebSocket et requêtes modifiantes. */
  frontOrigin: string;
  /** Attribut `Secure` du cookie de session (à activer en production, en HTTPS). */
  cookieSecure: boolean;
  /** Attribut `Domain` du cookie ; absent en développement sur localhost. */
  cookieDomain?: string;
  /** Valeur passée à `trust proxy` d'Express (IP réelle derrière un répartiteur). */
  trustProxy: boolean | number | string;
  /** Inactivité maximale avant expiration, en minutes. */
  sessionIdleMinutes: number;
  /** Durée de vie maximale d'une session, en heures. */
  sessionAbsoluteHours: number;
}

export const AUTH_CONFIG = Symbol('AuthConfig');

export const SESSION_COOKIE_NAME = 'connectus_sid';

const DEFAULT_FRONT_ORIGIN = 'http://localhost:3000';
const DEFAULT_IDLE_MINUTES = 120;
const DEFAULT_ABSOLUTE_HOURS = 24;

type Env = Record<string, string | undefined>;

function readBoolean(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

function readPositiveNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed) && parsed > 0
    ? parsed
    : fallback;
}

function readTrustProxy(value: string | undefined): boolean | number | string {
  const raw = value?.trim();
  if (!raw || raw.toLowerCase() === 'false') return false;
  if (raw.toLowerCase() === 'true') return true;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}

export function loadAuthConfig(env: Env = process.env): AuthConfig {
  const domain = env.COOKIE_DOMAIN?.trim();
  return {
    frontOrigin: env.FRONT_ORIGIN?.trim() || DEFAULT_FRONT_ORIGIN,
    cookieSecure: readBoolean(env.COOKIE_SECURE),
    cookieDomain: domain ? domain : undefined,
    trustProxy: readTrustProxy(env.TRUST_PROXY),
    sessionIdleMinutes: readPositiveNumber(
      env.SESSION_IDLE_MINUTES,
      DEFAULT_IDLE_MINUTES,
    ),
    sessionAbsoluteHours: readPositiveNumber(
      env.SESSION_ABSOLUTE_HOURS,
      DEFAULT_ABSOLUTE_HOURS,
    ),
  };
}
