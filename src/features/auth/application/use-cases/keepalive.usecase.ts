import { Inject, Injectable } from '@nestjs/common';
import type { AuthConfig } from '../../auth.config';
import { AUTH_CONFIG } from '../../auth.config';
import { NotAuthenticatedException } from '../../domain/exceptions/not-authenticated.exception';
import { hashSessionToken } from '../../domain/session-token';
import type { SessionStore } from '../ports/session.store.port';
import { SESSION_STORE_PORT } from '../ports/session.store.port';

@Injectable()
export class KeepaliveUseCase {
  constructor(
    @Inject(SESSION_STORE_PORT) private readonly sessions: SessionStore,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /** Seule opération qui prolonge une session ; refuse une session invalide. */
  async execute(token: string | undefined): Promise<void> {
    if (!token) throw new NotAuthenticatedException();
    const extended = await this.sessions.extend(
      hashSessionToken(token),
      this.config.sessionIdleMinutes * 60,
    );
    if (!extended) throw new NotAuthenticatedException();
  }
}
