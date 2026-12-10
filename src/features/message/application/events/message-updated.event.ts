import { MessageDto } from '../dto/message.dto';

/** Nom de l'event émis après modification d'un message (consommé par la gateway WS). */
export const MESSAGE_UPDATED_EVENT = 'message.updated';

export class MessageUpdatedEvent {
  constructor(
    public readonly conversationId: number,
    public readonly message: MessageDto,
    /** Participants de la conversation, pour diffuser vers leurs rooms `user:<id>`. */
    public readonly participantIds: number[],
  ) {}
}
