export class TooManyLoginAttemptsException extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super('Trop de tentatives de connexion. Réessayez plus tard.');
    this.name = 'TooManyLoginAttemptsException';
  }
}
