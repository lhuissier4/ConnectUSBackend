import { Inject, Injectable } from '@nestjs/common';
import type { PasswordHasher } from '../../../user/application/ports/password-hasher.port';
import { PASSWORD_HASHER_PORT } from '../../../user/application/ports/password-hasher.port';
import type { IUserRepository } from '../../../user/application/ports/user.repository.port';
import { USER_REPOSITORY_PORT } from '../../../user/application/ports/user.repository.port';
import type { AuthConfig } from '../../auth.config';
import { AUTH_CONFIG } from '../../auth.config';
import { InvalidCredentialsException } from '../../domain/exceptions/invalid-credentials.exception';
import { TooManyLoginAttemptsException } from '../../domain/exceptions/too-many-login-attempts.exception';
import {
  generateSessionToken,
  hashSessionToken,
} from '../../domain/session-token';
import type { LoginAttemptLimiter } from '../ports/login-attempt-limiter.port';
import { LOGIN_ATTEMPT_LIMITER_PORT } from '../ports/login-attempt-limiter.port';
import type { SessionStore } from '../ports/session.store.port';
import { SESSION_STORE_PORT } from '../ports/session.store.port';

export interface LoginResult {
  /** Jeton en clair, destiné uniquement au cookie : jamais stocké. */
  token: string;
  user: { id: number; firstName: string; lastName: string };
}

@Injectable()
export class LoginUseCase {
  /**
   * Haché factice, calculé une fois : vérifié quand l'email est inconnu pour
   * que le temps de réponse ne révèle pas l'existence du compte.
   */
  private readonly dummyHash: Promise<string>;

  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly users: IUserRepository,
    @Inject(PASSWORD_HASHER_PORT)
    private readonly hasher: PasswordHasher,
    @Inject(SESSION_STORE_PORT)
    private readonly sessions: SessionStore,
    @Inject(LOGIN_ATTEMPT_LIMITER_PORT)
    private readonly limiter: LoginAttemptLimiter,
    @Inject(AUTH_CONFIG)
    private readonly config: AuthConfig,
  ) {
    this.dummyHash = this.hasher.hash('connectus-dummy-password');
    // Évite un « unhandled rejection » si le hachage échoue avant le 1er login.
    this.dummyHash.catch(() => undefined);
  }

  async execute(
    rawEmail: string,
    password: string,
    ip: string,
  ): Promise<LoginResult> {
    const email = rawEmail.trim().toLowerCase();

    const retryAfter = this.limiter.retryAfterSeconds(email, ip);
    if (retryAfter > 0) {
      throw new TooManyLoginAttemptsException(retryAfter);
    }

    const user = await this.users.findByEmail(email);
    const passwordOk = await this.hasher.verify(
      password,
      user ? user.passwordHash : await this.dummyHash,
    );

    if (!user || !passwordOk || user.id === undefined) {
      this.limiter.recordFailure(email, ip);
      throw new InvalidCredentialsException();
    }

    this.limiter.recordSuccess(email);
    await this.sessions.purgeExpired();

    const token = generateSessionToken();
    await this.sessions.create(
      hashSessionToken(token),
      user.id,
      this.config.sessionIdleMinutes * 60,
      this.config.sessionAbsoluteHours * 3600,
    );

    return {
      token,
      user: { id: user.id, firstName: user.firstName, lastName: user.lastName },
    };
  }
}
