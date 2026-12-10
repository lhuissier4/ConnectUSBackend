import { InvalidMessageException } from '../exceptions/invalid-message.exception';

export const MESSAGE_CONTENT_MAX_LENGTH = 2000;

/**
 * Entité de domaine d'un message texte d'une conversation directe.
 * Les identifiants sont numériques (cohérent avec user_accounts / conversations).
 */
export class MessageEntity {
  constructor(
    public readonly id: number,
    public readonly conversationId: number,
    public readonly authorId: number,
    public content: string,
    public readonly createdAt: Date,
    public updatedAt: Date,
    public readonly responseToMessageId?: number,
  ) {
    this.validate();
  }

  /** Remplace le contenu (après validation) ; l'entité reste inchangée si invalide. */
  edit(content: string): void {
    const previous = this.content;
    this.content = content;
    try {
      this.validate();
    } catch (e) {
      this.content = previous;
      throw e;
    }
  }

  private validate(): void {
    if (!this.content || this.content.trim().length === 0) {
      throw new InvalidMessageException(
        'Le contenu du message ne peut pas être vide.',
      );
    }
    if (this.content.length > MESSAGE_CONTENT_MAX_LENGTH) {
      throw new InvalidMessageException(
        `Le contenu du message ne peut pas dépasser ${MESSAGE_CONTENT_MAX_LENGTH} caractères.`,
      );
    }
  }
}
