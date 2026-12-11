/**
 * Port : limitation des tentatives de connexion échouées, par email normalisé
 * et par adresse IP.
 */
export interface LoginAttemptLimiter {
  /**
   * Nombre de secondes à attendre avant une nouvelle tentative, ou `0` si la
   * tentative est autorisée. N'enregistre rien.
   */
  retryAfterSeconds(email: string, ip: string): number;
  /** Enregistre un échec de connexion pour cet email et cette IP. */
  recordFailure(email: string, ip: string): void;
  /** Remet à zéro le compteur de l'email après une connexion réussie. */
  recordSuccess(email: string): void;
}

export const LOGIN_ATTEMPT_LIMITER_PORT = Symbol('LoginAttemptLimiter');
