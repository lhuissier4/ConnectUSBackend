import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PasswordHasher } from '../../application/ports/password-hasher.port';

/**
 * Hachage argon2id avec les paramètres de coût par défaut de la bibliothèque.
 * Les paramètres sont inscrits dans chaque haché : ils pourront être relevés
 * plus tard sans invalider les mots de passe déjà stockés.
 */
@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      // Haché malformé : on refuse plutôt que de propager une erreur technique.
      return false;
    }
  }
}
