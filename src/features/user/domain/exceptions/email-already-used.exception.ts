export class EmailAlreadyUsedException extends Error {
  constructor(email: string) {
    super(`Un compte existe déjà avec l'adresse e-mail ${email}.`);
    this.name = 'EmailAlreadyUsedException';
  }
}
