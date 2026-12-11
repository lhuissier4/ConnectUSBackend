export interface TermsStatus {
  /** Version acceptée la plus récente (ordre numérique), `null` si aucune. */
  lastAcceptedVersion: string | null;
  currentVersion: string;
  /** Vrai si et seulement si le compte a accepté la version courante. */
  upToDate: boolean;
}
