import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { CURRENT_TERMS_VERSION } from './domain/current-terms-version';

/**
 * Garde-fou d'immuabilité/cohérence sur les VRAIS fichiers publiés :
 * - la version courante désigne un fichier existant,
 * - la numérotation est contiguë à partir de v1,
 * - aucun fichier n'est vide.
 */
const CONTENT_DIR = join(__dirname, 'content');
const versionFiles = readdirSync(CONTENT_DIR).filter((f) =>
  /^v[1-9]\d*\.md$/.test(f),
);
const numbers = versionFiles
  .map((f) => Number(/^v(\d+)\.md$/.exec(f)![1]))
  .sort((a, b) => a - b);

describe('versions publiées des CGU', () => {
  it('la version courante correspond à un fichier publié', () => {
    expect(versionFiles).toContain(`${CURRENT_TERMS_VERSION}.md`);
  });

  it('la numérotation est contiguë à partir de v1', () => {
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });

  it('aucun fichier de version n’est vide', () => {
    for (const file of versionFiles) {
      expect(readFileSync(join(CONTENT_DIR, file), 'utf-8').trim()).not.toBe(
        '',
      );
    }
  });
});
