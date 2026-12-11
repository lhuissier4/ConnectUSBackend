export class InvalidCredentialsException extends Error {
  constructor() {
    super('Identifiants invalides');
    this.name = 'InvalidCredentialsException';
  }
}
