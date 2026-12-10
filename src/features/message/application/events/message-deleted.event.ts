/** Nom de l'event émis après suppression d'un message (consommé par la gateway WS). */
export const MESSAGE_DELETED_EVENT = 'message.deleted';

export class MessageDeletedEvent {
  constructor(
    public readonly conversationId: number,
    public readonly messageId: number,
    /** Participants de la conversation, pour diffuser vers leurs rooms `user:<id>`. */
    public readonly participantIds: number[],
  ) {}
}
