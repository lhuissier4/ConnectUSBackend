import { Inject, Injectable } from '@nestjs/common';
import type { IUserRepository } from '../../user/application/ports/user.repository.port';
import { USER_REPOSITORY_PORT } from '../../user/application/ports/user.repository.port';
import type { SessionStore } from '../application/ports/session.store.port';
import { SESSION_STORE_PORT } from '../application/ports/session.store.port';
import type { AuthenticatedUser } from '../domain/authenticated-user';
import { hashSessionToken } from '../domain/session-token';
import { readSessionToken } from './session-cookie';

/**
 * Transforme l'en-tête `Cookie` en utilisateur authentifié. Partagé par le
 * guard REST et par les gateways WebSocket (handshake et chaque événement).
 * Ne fait AUCUNE écriture : seul `keepalive` prolonge une session.
 */
@Injectable()
export class SessionAuthenticator {
  constructor(
    @Inject(SESSION_STORE_PORT) private readonly sessions: SessionStore,
    @Inject(USER_REPOSITORY_PORT) private readonly users: IUserRepository,
  ) {}

  async authenticate(
    cookieHeader: string | undefined,
  ): Promise<AuthenticatedUser | null> {
    const token = readSessionToken(cookieHeader);
    if (!token) return null;

    const session = await this.sessions.findValid(hashSessionToken(token));
    if (!session) return null;

    return {
      id: session.userId,
      isAdmin: await this.users.isAdmin(session.userId),
    };
  }
}
