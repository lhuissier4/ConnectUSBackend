import { Inject, Injectable } from '@nestjs/common';
import { hashSessionToken } from '../../domain/session-token';
import type { SessionStore } from '../ports/session.store.port';
import { SESSION_STORE_PORT } from '../ports/session.store.port';

@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(SESSION_STORE_PORT) private readonly sessions: SessionStore,
  ) {}

  /** Idempotent : réussit même sans jeton ou si la session n'existe plus. */
  async execute(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.sessions.delete(hashSessionToken(token));
  }
}
