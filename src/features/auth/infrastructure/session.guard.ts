import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './authenticated-request';
import { IS_PUBLIC_KEY } from './decorators';
import { SessionAuthenticator } from './session-authenticator';

/**
 * Guard global (APP_GUARD) : toute route REST exige une session valide, sauf
 * si elle porte `@Public()`. L'identité vient UNIQUEMENT du cookie.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticator: SessionAuthenticator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Les WebSockets ont leur propre contrôle (handshake + SocketSessionGuard).
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.authenticator.authenticate(request.headers.cookie);
    if (!user) throw new UnauthorizedException();

    request.user = user;
    return true;
  }
}
