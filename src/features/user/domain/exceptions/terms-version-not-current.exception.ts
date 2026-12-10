export class TermsVersionNotCurrentException extends Error {
  constructor(version: string) {
    super(
      `La version des CGU acceptée (${version}) n'est pas la version courante.`,
    );
    this.name = 'TermsVersionNotCurrentException';
  }
}
