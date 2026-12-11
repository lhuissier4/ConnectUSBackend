import { INestApplication } from '@nestjs/common';
import { Server } from 'http';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import { SESSION_STORE_PORT } from '../src/features/auth/application/ports/session.store.port';
import { Session } from '../src/features/auth/domain/session';
import { hashSessionToken } from '../src/features/auth/domain/session-token';
import { SessionAuthenticator } from '../src/features/auth/infrastructure/session-authenticator';
import { SocketSessionGuard } from '../src/features/auth/infrastructure/socket-session.guard';
import { USER_REPOSITORY_PORT } from '../src/features/user/application/ports/user.repository.port';
import { ChatGateway } from '../src/features/message/infrastructure/input/chat.gateway';
import { SendMessageUseCase } from '../src/features/message/application/use-cases/send-message.usecase';
import { CONVERSATION_REPOSITORY_PORT } from '../src/features/message/application/ports/conversation.repository.port';
import { MESSAGE_REPOSITORY_PORT } from '../src/features/message/application/ports/message.repository.port';
import { USER_LOOKUP_PORT } from '../src/features/message/application/ports/user-lookup.port';
import { ConversationEntity } from '../src/features/message/domain/entities/conversation.entity';
import { MessageEntity } from '../src/features/message/domain/entities/message.entity';

/** Jetons de session de test : alice (3) et bob (8). */
const ALICE_TOKEN = 'jeton-alice';
const BOB_TOKEN = 'jeton-bob';
const cookieFor = (token: string) => `connectus_sid=${token}`;

/**
 * Vérifie la diffusion temps réel : un message envoyé via l'event WS `send`
 * (qui passe par le même SendMessageUseCase que le REST) est diffusé en
 * `message:new` à l'autre participant auto-rejoint à la room de la conversation.
 */
describe('ChatGateway (e2e, diffusion temps réel)', () => {
  let app: INestApplication;
  let url: string;

  const conversation = new ConversationEntity(42, 3, 8, new Date(), new Date());
  const conversationRepo = {
    findByParticipants: jest.fn(),
    findById: jest.fn().mockResolvedValue(conversation),
    create: jest.fn(),
    listForUser: jest.fn().mockResolvedValue([conversation]),
  };
  const messageRepo = {
    create: jest
      .fn()
      .mockResolvedValue(
        new MessageEntity(100, 42, 3, 'salut', new Date(), new Date()),
      ),
    findById: jest.fn(),
    findByConversation: jest.fn(),
    findLastByConversation: jest.fn(),
  };

  /** Sessions valides (haché du jeton → utilisateur), modifiable par test. */
  const validSessions = new Map<string, number>();
  const sessionStore = {
    findValid: jest.fn((hash: string) =>
      Promise.resolve(
        validSessions.has(hash)
          ? new Session(
              hash,
              validSessions.get(hash)!,
              new Date(),
              new Date(),
              new Date(),
            )
          : null,
      ),
    ),
  };

  beforeEach(() => {
    validSessions.clear();
    validSessions.set(hashSessionToken(ALICE_TOKEN), 3);
    validSessions.set(hashSessionToken(BOB_TOKEN), 8);
    messageRepo.create.mockClear();
  });

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        ChatGateway,
        SendMessageUseCase,
        SessionAuthenticator,
        SocketSessionGuard,
        { provide: SESSION_STORE_PORT, useValue: sessionStore },
        {
          provide: USER_REPOSITORY_PORT,
          useValue: { isAdmin: jest.fn().mockResolvedValue(false) },
        },
        { provide: CONVERSATION_REPOSITORY_PORT, useValue: conversationRepo },
        { provide: MESSAGE_REPOSITORY_PORT, useValue: messageRepo },
        {
          provide: USER_LOOKUP_PORT,
          useValue: {
            exists: jest.fn().mockResolvedValue(true),
            getNames: jest.fn().mockResolvedValue(new Map()),
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.listen(0);
    const address = (app.getHttpServer() as Server).address() as AddressInfo;
    url = `http://localhost:${address.port}/chat`;
  });

  afterAll(async () => {
    await app.close();
  });

  const connect = (
    token: string | null,
    auth: Record<string, unknown> = {},
  ): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const socket = io(url, {
        auth,
        transports: ['websocket'],
        extraHeaders: token ? { cookie: cookieFor(token) } : {},
        reconnection: false,
      });
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', reject);
    });

  /** Résout avec la raison de déconnexion (le serveur refuse après le handshake). */
  const waitForDisconnect = (socket: Socket): Promise<string> =>
    new Promise((resolve) => socket.on('disconnect', resolve));

  it('diffuse message:new au participant connecté après un event send', async () => {
    const alice = await connect(ALICE_TOKEN);
    const bob = await connect(BOB_TOKEN);

    try {
      const received = new Promise<{ id: number; content: string }>((resolve) =>
        bob.on('message:new', resolve),
      );

      alice.emit('send', { conversationId: 42, content: 'salut' });

      const message = await received;
      expect(message.id).toBe(100);
      expect(message.content).toBe('salut');
    } finally {
      alice.disconnect();
      bob.disconnect();
    }
  });

  it('refuse une connexion sans cookie de session', async () => {
    const socket = io(url, { transports: ['websocket'], reconnection: false });
    try {
      expect(await waitForDisconnect(socket)).toBe('io server disconnect');
    } finally {
      socket.disconnect();
    }
  });

  it('refuse une connexion avec un cookie de session inconnu', async () => {
    const socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { cookie: cookieFor('inconnu') },
    });
    try {
      expect(await waitForDisconnect(socket)).toBe('io server disconnect');
    } finally {
      socket.disconnect();
    }
  });

  it('ignore un userId forgé dans le handshake : l’expéditeur est celui de la session', async () => {
    // Session d'alice (3) mais handshake.auth.userId = 8 (bob) : sans effet.
    const forged = await connect(ALICE_TOKEN, { userId: 8 });
    try {
      forged.emit('send', { conversationId: 42, content: 'salut' });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(messageRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ authorId: 3 }),
      );
    } finally {
      forged.disconnect();
    }
  });

  it('traite un événement tant que la session est valide', async () => {
    const alice = await connect(ALICE_TOKEN);
    try {
      const ack: unknown = await alice.emitWithAck('send', {
        conversationId: 42,
        content: 'salut',
      });
      expect((ack as { id: number }).id).toBe(100);
    } finally {
      alice.disconnect();
    }
  });

  it('après expiration : auth:expired, déconnexion, événement non traité', async () => {
    const alice = await connect(ALICE_TOKEN);
    try {
      const expired = new Promise<void>((resolve) =>
        alice.on('auth:expired', resolve),
      );
      const disconnected = waitForDisconnect(alice);

      validSessions.delete(hashSessionToken(ALICE_TOKEN));
      alice.emit('send', { conversationId: 42, content: 'trop tard' });

      await expired;
      expect(await disconnected).toBe('io server disconnect');
      expect(messageRepo.create).not.toHaveBeenCalled();
    } finally {
      alice.disconnect();
    }
  });
});
