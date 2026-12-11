import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../domain/authenticated-user';
import type { AuthenticatedRequest } from './authenticated-request';

export const IS_PUBLIC_KEY = 'auth:isPublic';

/** Déclare une route accessible sans session (toutes les autres l'exigent). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Injecte l'appelant identifié par la session. Sans utilisateur sur la requête
 * (aucun guard n'a authentifié l'appel), répond 401 plutôt que d'agir
 * anonymement.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) throw new UnauthorizedException();
    return request.user;
  },
);
