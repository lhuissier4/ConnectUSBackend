import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationNotFoundException } from '../../domain/exceptions/conversation-not-found.exception';
import { MessageNotFoundException } from '../../domain/exceptions/message-not-found.exception';
import { NotAParticipantException } from '../../domain/exceptions/not-a-participant.exception';
import { NotMessageAuthorException } from '../../domain/exceptions/not-message-author.exception';
import { MessageDto } from '../dto/message.dto';
import {
  MESSAGE_UPDATED_EVENT,
  MessageUpdatedEvent,
} from '../events/message-updated.event';
import { MessageMapper } from '../mappers/message.mapper';
import type { IConversationRepository } from '../ports/conversation.repository.port';
import { CONVERSATION_REPOSITORY_PORT } from '../ports/conversation.repository.port';
import type { IMessageRepository } from '../ports/message.repository.port';
import { MESSAGE_REPOSITORY_PORT } from '../ports/message.repository.port';
import type { IUserLookup } from '../ports/user-lookup.port';
import { USER_LOOKUP_PORT } from '../ports/user-lookup.port';

@Injectable()
export class EditMessageUseCase {
  constructor(
    @Inject(CONVERSATION_REPOSITORY_PORT)
    private readonly conversationRepository: IConversationRepository,
    @Inject(MESSAGE_REPOSITORY_PORT)
    private readonly messageRepository: IMessageRepository,
    private readonly eventEmitter: EventEmitter2,
    @Inject(USER_LOOKUP_PORT)
    private readonly userLookup: IUserLookup,
  ) {}

  async execute(
    callerId: number,
    conversationId: number,
    messageId: number,
    content: string,
  ): Promise<MessageDto> {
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
      throw new NotMessageAuthorException(
        "Seul l'auteur d'un message peut le modifier.",
      );
    }

    // Valide le nouveau contenu (lève InvalidMessageException) avant toute persistance.
    message.edit(content);
    const updated = await this.messageRepository.updateContent(
      messageId,
      message.content,
    );

    const names = await this.userLookup.getNames([callerId]);
    const dto = MessageMapper.message_entity_to_message_dto(
      updated,
      names.get(callerId) ?? `Utilisateur ${callerId}`,
    );
    this.eventEmitter.emit(
      MESSAGE_UPDATED_EVENT,
      new MessageUpdatedEvent(conversationId, dto, [
        conversation.participantAId,
        conversation.participantBId,
      ]),
    );
    return dto;
  }
}
