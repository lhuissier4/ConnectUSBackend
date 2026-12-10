/**
 * Port de sortie : hachage des mots de passe.
 * Les cas d'usage ne connaissent pas l'algorithme (cf. Argon2PasswordHasher),
 * ce qui permet de le remplacer et de le simuler dans les tests unitaires.
 */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  /** Utilisé par le futur ticket de login ; non appelé dans ce change. */
  verify(plain: string, hash: string): Promise<boolean>;
}

export const PASSWORD_HASHER_PORT = Symbol('PasswordHasher');
