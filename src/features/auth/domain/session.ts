/**
 * Session d'authentification côté serveur.
 * `id` est le SHA-256 (hex) du jeton porté par le cookie, jamais le jeton.
 */
export class Session {
  constructor(
    public readonly id: string,
    public readonly userId: number,
    public readonly createdAt: Date,
    /** Fin d'inactivité (fenêtre glissante, prolongée par keepalive). */
    public readonly expiresAt: Date,
    /** Plafond absolu : la session n'est jamais prolongée au-delà. */
    public readonly absoluteExpiresAt: Date,
  ) {}
}
