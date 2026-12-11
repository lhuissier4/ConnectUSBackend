import { createHash, randomBytes } from 'crypto';

/** Jeton de session : 32 octets aléatoires (256 bits) en base64url. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Haché stocké côté serveur. Un SHA-256 rapide suffit : le jeton a 256 bits
 * d'entropie, il n'est pas devinable par force brute comme un mot de passe.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
