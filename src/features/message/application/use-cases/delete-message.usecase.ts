import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationNotFoundException } from '../../domain/exceptions/conversation-not-found.exception';
import { MessageNotFoundException } from '../../domain/exceptions/message-not-found.exception';
import { NotAParticipantException } from '../../domain/exceptions/not-a-participant.exception';
import { NotMessageAuthorException } from '../../domain/exceptions/not-message-author.exception';
import {
  MESSAGE_DELETED_EVENT,
  MessageDeletedEvent,
} from '../events/message-deleted.event';
import type { IConversationRepository } from '../ports/conversation.repository.port';
import { CONVERSATION_REPOSITORY_PORT } from '../ports/conversation.repository.port';
import type { IMessageRepository } from '../ports/message.repository.port';
import { MESSAGE_REPOSITORY_PORT } from '../ports/message.repository.port';

@Injectable()
export class DeleteMessageUseCase {
  constructor(
    @Inject(CONVERSATION_REPOSITORY_PORT)
    private readonly conversationRepository: IConversationRepository,
    @Inject(MESSAGE_REPOSITORY_PORT)
    private readonly messageRepository: IMessageRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async execute(
    callerId: number,
    conversationId: number,
    messageId: number,
  ): Promise<void> {
    const conversation =
      await this.conversationRepository.findById(conversationId);
    if (!conversation) {
      throw new ConversationNotFoundException(conversationId);
    }
    if (!conversation.hasParticipant(callerId)) {
      throw new NotAParticipantException();
    }

    const message = await this.messageRepository.findById(messageId);
    if (!message || message.conversationId !== conversationId) {
      throw new MessageNotFoundException(messageId);
    }
    if (message.authorId !== callerId) {
      throw new NotMessageAuthorException();
    }

    await this.messageRepository.delete(messageId);

    this.eventEmitter.emit(
      MESSAGE_DELETED_EVENT,
      new MessageDeletedEvent(conversationId, messageId, [
        conversation.participantAId,
        conversation.participantBId,
      ]),
    );
  }
}
