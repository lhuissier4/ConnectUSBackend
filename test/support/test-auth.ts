import { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Simule l'authentification dans les tests e2e dont les modules sont assemblés
 * à la main (sans AuthModule ni guard global) : pose `request.user` à partir
 * d'en-têtes réservés aux tests, sans toucher au code de production.
 *
 *   x-test-user-id : identifiant de l'appelant (absent = pas de session → 401)
 *   x-test-admin   : `true` pour un administrateur
 */
export function testAuthMiddleware(
  req: Request & { user?: { id: number; isAdmin: boolean } },
  _res: Response,
  next: NextFunction,
): void {
  const rawId = req.headers['x-test-user-id'];
  if (typeof rawId === 'string' && rawId !== '') {
    req.user = {
      id: Number(rawId),
      isAdmin: req.headers['x-test-admin'] === 'true',
    };
  }
  next();
}

/** À appeler AVANT `app.init()`. */
export function applyTestAuth(app: INestApplication): void {
  app.use(testAuthMiddleware);
}
