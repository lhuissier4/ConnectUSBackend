import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { IncomingMessage } from 'http';
import type { ServerOptions } from 'socket.io';
import type { AuthConfig } from '../auth.config';
import { AUTH_CONFIG } from '../auth.config';

/**
 * Refuse toute connexion dont l'en-tête `Origin` est présent et différent de
 * l'origine du front. Protège contre le détournement de WebSocket depuis une
 * page d'un autre sous-domaine du même site, que `SameSite=Lax` ne bloque pas.
 * Sans `Origin` (client non navigateur), la session reste exigée au handshake.
 */
export function buildAllowRequest(frontOrigin: string) {
  return (
    req: Pick<IncomingMessage, 'headers'>,
    callback: (err: string | null | undefined, success: boolean) => void,
  ): void => {
    const origin = req.headers.origin;
    if (origin !== undefined && origin !== frontOrigin) {
      callback('Origine non autorisée', false);
      return;
    }
    callback(null, true);
  };
}

/**
 * Les décorateurs `@WebSocketGateway({ cors })` sont évalués avant le chargement
 * du `.env` : ils ne peuvent pas dépendre de `FRONT_ORIGIN`. Cet adaptateur
 * construit les options Socket.IO à partir de la configuration.
 */
export class SessionIoAdapter extends IoAdapter {
  private readonly config: AuthConfig;

  constructor(app: INestApplicationContext) {
    super(app);
    this.config = app.get<AuthConfig>(AUTH_CONFIG);
  }

  createIOServer(port: number, options?: ServerOptions): unknown {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.config.frontOrigin, credentials: true },
      allowRequest: buildAllowRequest(this.config.frontOrigin),
    } as ServerOptions);
  }
}
