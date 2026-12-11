import { Session } from '../../domain/session';

/**
 * Port de sortie : stockage des sessions. Les durées sont transmises en
 * secondes et évaluées avec l'horloge du stockage (une seule source de temps
 * pour créer, prolonger et valider).
 */
export interface SessionStore {
  /** Crée la session identifiée par le haché du jeton. */
  create(
    tokenHash: string,
    userId: number,
    idleSeconds: number,
    absoluteSeconds: number,
  ): Promise<Session>;

  /** Session non expirée (inactivité ET plafond absolu), sinon `null`. */
  findValid(tokenHash: string): Promise<Session | null>;

  /**
   * Prolonge de `idleSeconds` à partir de maintenant, sans dépasser le plafond.
   * Atomique : une session déjà expirée n'est jamais prolongée.
   * Renvoie `false` si aucune session valide n'a été prolongée.
   */
  extend(tokenHash: string, idleSeconds: number): Promise<boolean>;

  /** Supprime la session ; sans effet si elle n'existe pas. */
  delete(tokenHash: string): Promise<void>;

  /** Supprime les sessions dont le plafond absolu est dépassé. */
  purgeExpired(): Promise<void>;
}

export const SESSION_STORE_PORT = Symbol('SessionStore');
