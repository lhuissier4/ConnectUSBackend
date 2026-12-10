export class TermsVersionNotFoundException extends Error {
  constructor(version: string) {
    super(`Version des CGU introuvable : ${version}`);
    this.name = 'TermsVersionNotFoundException';
  }
}
