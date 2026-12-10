import { TermsDocument, TermsVersions } from '../../domain/terms-document';

/**
 * Port de sortie : catalogue des versions publiées des CGU.
 * L'implémentation (cf. MarkdownTermsCatalog) lit des fichiers markdown
 * immuables ; le domaine n'en connaît ni l'emplacement ni le format.
 */
export interface TermsCatalog {
  getCurrent(): TermsDocument;
  /** `null` si la version est inconnue ou mal formée. */
  getByVersion(version: string): TermsDocument | null;
  listVersions(): TermsVersions;
  isCurrent(version: string): boolean;
}

export const TERMS_CATALOG_PORT = Symbol('TermsCatalog');
