import type { Request } from 'express';
import type { AuthenticatedUser } from '../domain/authenticated-user';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}
