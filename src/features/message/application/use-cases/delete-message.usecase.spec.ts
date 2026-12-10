import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationEntity } from '../../domain/entities/conversation.entity';
import { MessageEntity } from '../../domain/entities/message.entity';
import { ConversationNotFoundException } from '../../domain/exceptions/conversation-not-found.exception';
import { MessageNotFoundException } from '../../domain/exceptions/message-not-found.exception';
import { NotAParticipantException } from '../../domain/exceptions/not-a-participant.exception';
import { NotMessageAuthorException } from '../../domain/exceptions/not-message-author.exception';
import { MESSAGE_DELETED_EVENT } from '../events/message-deleted.event';
import { DeleteMessageUseCase } from './delete-message.usecase';

describe('DeleteMessageUseCase', () => {
  const conversation = {
    participantAId: 7,
    participantBId: 8,
    hasParticipant: (id: number) => id === 7 || id === 8,
  } as unknown as ConversationEntity;
  const message = new MessageEntity(5, 42, 7, 'salut', new Date(), new Date());

  let conversations: { findById: jest.Mock };
  let messages: { findById: jest.Mock; delete: jest.Mock };
  let emitter: { emit: jest.Mock };
  let useCase: DeleteMessageUseCase;

  beforeEach(() => {
    conversations = { findById: jest.fn().mockResolvedValue(conversation) };
    messages = {
      findById: jest.fn().mockResolvedValue(message),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    emitter = { emit: jest.fn() };
    useCase = new DeleteMessageUseCase(
      conversations as never,
      messages as never,
      emitter as unknown as EventEmitter2,
    );
  });

  it("supprime le message et émet l'event pour l'auteur", async () => {
    await useCase.execute(7, 42, 5);
    expect(messages.delete).toHaveBeenCalledWith(5);
    expect(emitter.emit).toHaveBeenCalledWith(
      MESSAGE_DELETED_EVENT,
      expect.objectContaining({
        conversationId: 42,
        messageId: 5,
        participantIds: [7, 8],
      }),
    );
  });

  it("refuse un participant qui n'est pas l'auteur", async () => {
    await expect(useCase.execute(8, 42, 5)).rejects.toBeInstanceOf(
      NotMessageAuthorException,
    );
    expect(messages.delete).not.toHaveBeenCalled();
  });

  it('refuse un non-participant', async () => {
    await expect(useCase.execute(99, 42, 5)).rejects.toBeInstanceOf(
      NotAParticipantException,
    );
  });

  it('404 si la conversation est inconnue', async () => {
    conversations.findById.mockResolvedValue(null);
    await expect(useCase.execute(7, 42, 5)).rejects.toBeInstanceOf(
      ConversationNotFoundException,
    );
  });

  it("404 si le message n'existe pas ou appartient à une autre conversation", async () => {
    messages.findById.mockResolvedValue(null);
    await expect(useCase.execute(7, 42, 5)).rejects.toBeInstanceOf(
      MessageNotFoundException,
    );
    messages.findById.mockResolvedValue(
      new MessageEntity(5, 51, 7, 'x', new Date(), new Date()),
    );
    await expect(useCase.execute(7, 42, 5)).rejects.toBeInstanceOf(
      MessageNotFoundException,
    );
  });
});
