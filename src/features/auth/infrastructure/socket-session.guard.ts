import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Socket } from 'socket.io';
import { SessionAuthenticator } from './session-authenticator';

/** Événement émis au client quand sa session n'est plus valide. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

/**
 * Revérifie la session à CHAQUE événement émis par un client WebSocket (le
 * cookie du handshake reste lisible pour toute la vie du socket). Si la session
 * est expirée ou supprimée : `auth:expired`, déconnexion, handler non exécuté.
 * Ne prolonge jamais la session (seul `keepalive` le fait).
 */
@Injectable()
export class SocketSessionGuard implements CanActivate {
  constructor(private readonly authenticator: SessionAuthenticator) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'ws') return true;

    const client = context.switchToWs().getClient<Socket>();
    const user = await this.authenticator.authenticate(
      client.handshake.headers.cookie,
    );

    if (!user) {
      client.emit(AUTH_EXPIRED_EVENT);
      client.disconnect(true);
      return false;
    }

    // L'identité du socket est toujours celle de la session, jamais du client.
    (client.data as { userId?: number }).userId = user.id;
    return true;
  }
}
