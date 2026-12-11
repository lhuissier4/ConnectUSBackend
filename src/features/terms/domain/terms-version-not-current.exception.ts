export class TermsVersionNotCurrentException extends Error {
  constructor(version: string) {
    super(
      `La version des CGU (${version}) n'est pas la version courante : seule celle-ci peut être acceptée.`,
    );
    this.name = 'TermsVersionNotCurrentException';
  }
}
