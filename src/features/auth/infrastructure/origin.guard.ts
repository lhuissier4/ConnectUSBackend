import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthConfig } from '../auth.config';
import { AUTH_CONFIG } from '../auth.config';

const MODIFYING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Protection CSRF : une requête modifiante dont l'en-tête `Origin` est présent
 * et différent de l'origine du front est refusée. Les appels serveur à serveur
 * des proxys Next n'ont pas d'`Origin` ; ils restent soumis à la session.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (!MODIFYING_METHODS.has(request.method)) return true;

    const origin = request.headers.origin;
    if (origin !== undefined && origin !== this.config.frontOrigin) {
      throw new ForbiddenException('Origine non autorisée.');
    }
    return true;
  }
}
