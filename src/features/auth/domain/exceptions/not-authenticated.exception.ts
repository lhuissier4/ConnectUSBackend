export class NotAuthenticatedException extends Error {
  constructor() {
    super('Authentification requise.');
    this.name = 'NotAuthenticatedException';
  }
}
