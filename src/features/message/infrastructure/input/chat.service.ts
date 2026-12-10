import { Injectable } from '@nestjs/common';
import { ConversationDto } from '../../application/dto/conversation.dto';
import { MessageDto } from '../../application/dto/message.dto';
import {
  CreateConversationResult,
  CreateConversationUseCase,
} from '../../application/use-cases/create-conversation.usecase';
import { DeleteMessageUseCase } from '../../application/use-cases/delete-message.usecase';
import { EditMessageUseCase } from '../../application/use-cases/edit-message.usecase';
import { GetConversationMessagesUseCase } from '../../application/use-cases/get-conversation-messages.usecase';
import { ListConversationsUseCase } from '../../application/use-cases/list-conversations.usecase';
import { SendMessageUseCase } from '../../application/use-cases/send-message.usecase';

@Injectable()
export class ChatService {
  constructor(
    private readonly createConversationUseCase: CreateConversationUseCase,
    private readonly listConversationsUseCase: ListConversationsUseCase,
    private readonly getConversationMessagesUseCase: GetConversationMessagesUseCase,
    private readonly sendMessageUseCase: SendMessageUseCase,
    private readonly deleteMessageUseCase: DeleteMessageUseCase,
    private readonly editMessageUseCase: EditMessageUseCase,
  ) {}

  createConversation(
    callerId: number,
    targetUserId: number,
  ): Promise<CreateConversationResult> {
    return this.createConversationUseCase.execute(callerId, targetUserId);
  }

  listConversations(callerId: number): Promise<ConversationDto[]> {
    return this.listConversationsUseCase.execute(callerId);
  }

  getConversationMessages(
    callerId: number,
    conversationId: number,
    limit?: number,
    before?: number,
  ): Promise<MessageDto[]> {
    return this.getConversationMessagesUseCase.execute(
      callerId,
      conversationId,
      limit,
      before,
    );
  }

  sendMessage(
    callerId: number,
    conversationId: number,
    content: string,
    responseToMessageId?: number,
  ): Promise<MessageDto> {
    return this.sendMessageUseCase.execute(
      callerId,
      conversationId,
      content,
      responseToMessageId,
    );
  }

  deleteMessage(
    callerId: number,
    conversationId: number,
    messageId: number,
  ): Promise<void> {
    return this.deleteMessageUseCase.execute(
      callerId,
      conversationId,
      messageId,
    );
  }

  editMessage(
    callerId: number,
    conversationId: number,
    messageId: number,
    content: string,
  ): Promise<MessageDto> {
    return this.editMessageUseCase.execute(
      callerId,
      conversationId,
      messageId,
      content,
    );
  }
}
