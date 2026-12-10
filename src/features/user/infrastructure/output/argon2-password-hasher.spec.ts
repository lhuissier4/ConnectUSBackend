import { Argon2PasswordHasher } from './argon2-password-hasher';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  it('produit un haché argon2id différent du mot de passe en clair', async () => {
    const hash = await hasher.hash('Secret123!');
    expect(hash).not.toBe('Secret123!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
  });

  it('accepte le bon mot de passe et refuse un mauvais', async () => {
    const hash = await hasher.hash('Secret123!');
    expect(await hasher.verify('Secret123!', hash)).toBe(true);
    expect(await hasher.verify('autre', hash)).toBe(false);
  });

  it('produit deux hachés différents pour le même mot de passe (sel aléatoire)', async () => {
    const [a, b] = await Promise.all([
      hasher.hash('Secret123!'),
      hasher.hash('Secret123!'),
    ]);
    expect(a).not.toBe(b);
  });

  it('refuse (false) un haché malformé au lieu de lever une erreur', async () => {
    expect(await hasher.verify('Secret123!', 'pas-un-hash')).toBe(false);
  });
});
