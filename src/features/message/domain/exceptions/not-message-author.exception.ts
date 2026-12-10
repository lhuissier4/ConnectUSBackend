export class NotMessageAuthorException extends Error {
  constructor(message = "Seul l'auteur d'un message peut le supprimer.") {
    super(message);
    this.name = 'NotMessageAuthorException';
  }
}
