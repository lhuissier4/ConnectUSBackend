import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationEntity } from '../../domain/entities/conversation.entity';
import { MessageEntity } from '../../domain/entities/message.entity';
import { InvalidMessageException } from '../../domain/exceptions/invalid-message.exception';
import { MessageNotFoundException } from '../../domain/exceptions/message-not-found.exception';
import { NotAParticipantException } from '../../domain/exceptions/not-a-participant.exception';
import { NotMessageAuthorException } from '../../domain/exceptions/not-message-author.exception';
import { MESSAGE_UPDATED_EVENT } from '../events/message-updated.event';
import { EditMessageUseCase } from './edit-message.usecase';

describe('EditMessageUseCase', () => {
  const conversation = {
    participantAId: 7,
    participantBId: 8,
    hasParticipant: (id: number) => id === 7 || id === 8,
  } as unknown as ConversationEntity;
  const make = (content = 'salut', conv = 42) =>
    new MessageEntity(5, conv, 7, content, new Date(), new Date());

  let conversations: { findById: jest.Mock };
  let messages: { findById: jest.Mock; updateContent: jest.Mock };
  let emitter: { emit: jest.Mock };
  let userLookup: { getNames: jest.Mock };
  let useCase: EditMessageUseCase;

  beforeEach(() => {
    conversations = { findById: jest.fn().mockResolvedValue(conversation) };
    messages = {
      findById: jest.fn().mockResolvedValue(make()),
      updateContent: jest.fn().mockResolvedValue(make('nouveau')),
    };
    emitter = { emit: jest.fn() };
    userLookup = {
      getNames: jest.fn().mockResolvedValue(new Map([[7, 'Ana']])),
    };
    useCase = new EditMessageUseCase(
      conversations as never,
      messages as never,
      emitter as unknown as EventEmitter2,
      userLookup as never,
    );
  });

  it("modifie le message et émet l'event", async () => {
    const dto = await useCase.execute(7, 42, 5, 'nouveau');
    expect(messages.updateContent).toHaveBeenCalledWith(5, 'nouveau');
    expect(dto.content).toBe('nouveau');
    expect(emitter.emit).toHaveBeenCalledWith(
      MESSAGE_UPDATED_EVENT,
      expect.objectContaining({ conversationId: 42, participantIds: [7, 8] }),
    );
  });

  it("refuse un participant qui n'est pas l'auteur", async () => {
    await expect(useCase.execute(8, 42, 5, 'x')).rejects.toBeInstanceOf(
      NotMessageAuthorException,
    );
    expect(messages.updateContent).not.toHaveBeenCalled();
  });

  it('refuse un non-participant', async () => {
    await expect(useCase.execute(99, 42, 5, 'x')).rejects.toBeInstanceOf(
      NotAParticipantException,
    );
  });

  it('refuse un contenu vide sans persister', async () => {
    await expect(useCase.execute(7, 42, 5, '   ')).rejects.toBeInstanceOf(
      InvalidMessageException,
    );
    expect(messages.updateContent).not.toHaveBeenCalled();
  });

  it('404 si le message est dans une autre conversation', async () => {
    messages.findById.mockResolvedValue(make('x', 51));
    await expect(useCase.execute(7, 42, 5, 'x')).rejects.toBeInstanceOf(
      MessageNotFoundException,
    );
  });
});
