/** Port de sortie : acceptations des CGU par compte. */
export interface TermsAcceptanceRepository {
  /**
   * Enregistre l'acceptation datée. Idempotent : une version déjà acceptée par
   * le compte n'est pas enregistrée une seconde fois, sans erreur.
   */
  record(userId: number, version: string): Promise<void>;
  /** Versions acceptées par le compte (ordre non garanti). */
  findVersions(userId: number): Promise<string[]>;
}

export const TERMS_ACCEPTANCE_REPOSITORY_PORT = Symbol(
  'TermsAcceptanceRepository',
);
