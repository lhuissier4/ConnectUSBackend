export interface TermsDocument {
  version: string;
  /** Texte markdown de cette version des CGU. */
  content: string;
}

export interface TermsVersions {
  /** Versions publiées, de la plus ancienne à la plus récente. */
  versions: string[];
  current: string;
}
