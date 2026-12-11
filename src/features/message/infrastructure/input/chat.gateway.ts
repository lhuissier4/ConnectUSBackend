import { UseGuards } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SessionAuthenticator } from '../../../auth/infrastructure/session-authenticator';
import { SocketSessionGuard } from '../../../auth/infrastructure/socket-session.guard';
import {
  MESSAGE_CREATED_EVENT,
  MessageCreatedEvent,
} from '../../application/events/message-created.event';
import {
  MESSAGE_DELETED_EVENT,
  MessageDeletedEvent,
} from '../../application/events/message-deleted.event';
import {
  MESSAGE_UPDATED_EVENT,
  MessageUpdatedEvent,
} from '../../application/events/message-updated.event';
import { SendMessageUseCase } from '../../application/use-cases/send-message.usecase';

interface SendMessagePayload {
  conversationId: number;
  content: string;
  responseToMessageId?: number;
}

interface ChatSocketData {
  userId?: number;
}

const roomFor = (userId: number): string => `user:${userId}`;

/**
 * Gateway temps réel (Socket.IO, namespace /chat).
 * - À la connexion, l'utilisateur (identifié par le cookie de session du handshake) rejoint sa room
 *   personnelle `user:<id>`, stable pour toute la durée de vie de la socket.
 * - L'event entrant `send` passe par le MÊME SendMessageUseCase que le REST.
 * - À chaque message créé (REST ou WS), `@OnEvent` diffuse `message:new` vers la
 *   room de chaque participant — l'appartenance ne dépend donc plus de l'instant
 *   de connexion ni de l'existence de la conversation à ce moment-là.
 */
@UseGuards(SocketSessionGuard)
@WebSocketGateway({ namespace: '/chat' })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly sendMessageUseCase: SendMessageUseCase,
    private readonly authenticator: SessionAuthenticator,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    // L'identité vient UNIQUEMENT du cookie de session du handshake ;
    // `handshake.auth.userId` / `query.userId` sont ignorés.
    const user = await this.authenticator.authenticate(
      client.handshake.headers.cookie,
    );
    if (!user) {
      client.disconnect(true);
      return;
    }

    (client.data as ChatSocketData).userId = user.id;
    await client.join(roomFor(user.id));
  }

  @SubscribeMessage('send')
  async handleSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessagePayload,
  ) {
    const userId = (client.data as ChatSocketData).userId;
    if (userId === undefined) {
      return { error: 'Utilisateur non identifié.' };
    }
    // Le use-case valide l'appartenance puis émet l'event → diffusion via @OnEvent.
    return this.sendMessageUseCase.execute(
      userId,
      payload.conversationId,
      payload.content,
      payload.responseToMessageId,
    );
  }

  @OnEvent(MESSAGE_CREATED_EVENT)
  broadcastMessage(event: MessageCreatedEvent): void {
    for (const participantId of event.participantIds) {
      this.server.to(roomFor(participantId)).emit('message:new', event.message);
    }
  }

  @OnEvent(MESSAGE_UPDATED_EVENT)
  broadcastUpdate(event: MessageUpdatedEvent): void {
    for (const participantId of event.participantIds) {
      this.server
        .to(roomFor(participantId))
        .emit('message:updated', event.message);
    }
  }

  @OnEvent(MESSAGE_DELETED_EVENT)
  broadcastDeletion(event: MessageDeletedEvent): void {
    for (const participantId of event.participantIds) {
      this.server.to(roomFor(participantId)).emit('message:deleted', {
        conversationId: event.conversationId,
        messageId: event.messageId,
      });
    }
  }
}
