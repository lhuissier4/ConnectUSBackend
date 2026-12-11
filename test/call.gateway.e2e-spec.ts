import { INestApplication } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { Server } from 'http';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import { SESSION_STORE_PORT } from '../src/features/auth/application/ports/session.store.port';
import { Session } from '../src/features/auth/domain/session';
import { hashSessionToken } from '../src/features/auth/domain/session-token';
import { SessionAuthenticator } from '../src/features/auth/infrastructure/session-authenticator';
import { SocketSessionGuard } from '../src/features/auth/infrastructure/socket-session.guard';
import { CALL_REPOSITORY_PORT } from '../src/features/call/application/ports/call.repository.port';
import { USER_LOOKUP_PORT } from '../src/features/call/application/ports/user-lookup.port';
import { AcceptCallUseCase } from '../src/features/call/application/use-cases/accept-call.usecase';
import { DeclineCallUseCase } from '../src/features/call/application/use-cases/decline-call.usecase';
import { HangupCallUseCase } from '../src/features/call/application/use-cases/hangup-call.usecase';
import { InitiateCallUseCase } from '../src/features/call/application/use-cases/initiate-call.usecase';
import { JoinCallUseCase } from '../src/features/call/application/use-cases/join-call.usecase';
import { CallGateway } from '../src/features/call/infrastructure/input/call.gateway';
import { USER_REPOSITORY_PORT } from '../src/features/user/application/ports/user.repository.port';

const TOKEN = 'jeton-alice';

/** Authentification du namespace /call : handshake par cookie et revérification par événement. */
describe('CallGateway (e2e, authentification par session)', () => {
  let app: INestApplication;
  let url: string;
  let sessionValid: boolean;
  const initiate = { execute: jest.fn() };

  const sessionStore = {
    findValid: jest.fn((hash: string) =>
      Promise.resolve(
        sessionValid && hash === hashSessionToken(TOKEN)
          ? new Session(hash, 3, new Date(), new Date(), new Date())
          : null,
      ),
    ),
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        CallGateway,
        SessionAuthenticator,
        SocketSessionGuard,
        { provide: SESSION_STORE_PORT, useValue: sessionStore },
        {
          provide: USER_REPOSITORY_PORT,
          useValue: { isAdmin: jest.fn().mockResolvedValue(false) },
        },
        { provide: CALL_REPOSITORY_PORT, useValue: {} },
        {
          provide: USER_LOOKUP_PORT,
          useValue: { findDisplayName: jest.fn().mockResolvedValue('Alice') },
        },
        { provide: InitiateCallUseCase, useValue: initiate },
        { provide: AcceptCallUseCase, useValue: { execute: jest.fn() } },
        { provide: DeclineCallUseCase, useValue: { execute: jest.fn() } },
        { provide: HangupCallUseCase, useValue: { execute: jest.fn() } },
        { provide: JoinCallUseCase, useValue: { execute: jest.fn() } },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.listen(0);
    const address = (app.getHttpServer() as Server).address() as AddressInfo;
    url = `http://localhost:${address.port}/call`;
  });

  beforeEach(() => {
    sessionValid = true;
    initiate.execute.mockReset();
    // Échec métier contrôlé : l'important est l'identité transmise au use-case.
    initiate.execute.mockRejectedValue(new Error('arrêt du test'));
  });

  afterAll(async () => {
    await app.close();
  });

  const connect = (
    auth: Record<string, unknown> = {},
    token: string | null = TOKEN,
  ): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const socket = io(url, {
        auth,
        transports: ['websocket'],
        reconnection: false,
        extraHeaders: token ? { cookie: `connectus_sid=${token}` } : {},
      });
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', reject);
    });

  const waitForDisconnect = (socket: Socket): Promise<string> =>
    new Promise((resolve) => socket.on('disconnect', resolve));

  it('refuse une connexion sans cookie de session', async () => {
    const socket = io(url, { transports: ['websocket'], reconnection: false });
    try {
      expect(await waitForDisconnect(socket)).toBe('io server disconnect');
    } finally {
      socket.disconnect();
    }
  });

  it('refuse une connexion dont le cookie est inconnu', async () => {
    const socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { cookie: 'connectus_sid=inconnu' },
    });
    try {
      expect(await waitForDisconnect(socket)).toBe('io server disconnect');
    } finally {
      socket.disconnect();
    }
  });

  it('associe la connexion à l’utilisateur de la session et ignore le userId forgé', async () => {
    const socket = await connect({ userId: 8 });
    try {
      await socket.emitWithAck('call:initiate', {
        conversationId: 1,
        type: 'video',
      });
      expect(initiate.execute).toHaveBeenCalledWith(3, 1, expect.anything());
    } finally {
      socket.disconnect();
    }
  });

  it('après expiration : auth:expired, déconnexion, action non exécutée', async () => {
    const socket = await connect();
    try {
      const expired = new Promise<void>((resolve) =>
        socket.on('auth:expired', resolve),
      );
      const disconnected = waitForDisconnect(socket);

      sessionValid = false;
      socket.emit('call:initiate', { conversationId: 1, type: 'video' });

      await expired;
      expect(await disconnected).toBe('io server disconnect');
      expect(initiate.execute).not.toHaveBeenCalled();
    } finally {
      socket.disconnect();
    }
  });
});
