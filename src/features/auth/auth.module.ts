import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { LOGIN_ATTEMPT_LIMITER_PORT } from './application/ports/login-attempt-limiter.port';
import { SESSION_STORE_PORT } from './application/ports/session.store.port';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.usecase';
import { KeepaliveUseCase } from './application/use-cases/keepalive.usecase';
import { LoginUseCase } from './application/use-cases/login.usecase';
import { LogoutUseCase } from './application/use-cases/logout.usecase';
import { AUTH_CONFIG, loadAuthConfig } from './auth.config';
import { OriginGuard } from './infrastructure/origin.guard';
import { InMemoryLoginAttemptLimiter } from './infrastructure/output/in-memory-login-attempt-limiter';
import { SessionOrmEntity } from './infrastructure/output/orm/session.orm-entity';
import { PostgresSessionStore } from './infrastructure/output/postgres-session.store';
import { SessionAuthenticator } from './infrastructure/session-authenticator';
import { SessionController } from './infrastructure/session.controller';
import { SessionGuard } from './infrastructure/session.guard';

@Module({
  imports: [UserModule, TypeOrmModule.forFeature([SessionOrmEntity])],
  controllers: [SessionController],
  providers: [
    // Lue à la construction du module, une fois le `.env` chargé par ConfigModule.
    { provide: AUTH_CONFIG, useFactory: () => loadAuthConfig() },
    { provide: SESSION_STORE_PORT, useClass: PostgresSessionStore },
    {
      provide: LOGIN_ATTEMPT_LIMITER_PORT,
      useFactory: () => new InMemoryLoginAttemptLimiter(),
    },
    SessionAuthenticator,
    LoginUseCase,
    LogoutUseCase,
    KeepaliveUseCase,
    GetCurrentUserUseCase,
    // Ordre : contrôle d'origine (403) puis session (401).
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AUTH_CONFIG, SessionAuthenticator],
})
export class AuthModule {}
