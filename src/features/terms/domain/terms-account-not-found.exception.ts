export class TermsAccountNotFoundException extends Error {
  constructor(userId: number) {
    super(`Aucun compte trouvé avec l'identifiant ${userId}.`);
    this.name = 'TermsAccountNotFoundException';
  }
}
