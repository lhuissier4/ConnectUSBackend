import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { MarkdownTermsCatalog } from './markdown-terms-catalog';

describe('MarkdownTermsCatalog', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'terms-'));
    writeFileSync(join(dir, 'v1.md'), '# CGU v1');
    writeFileSync(join(dir, 'v2.md'), '# CGU v2');
    writeFileSync(join(dir, 'v10.md'), '# CGU v10');
    writeFileSync(join(dir, 'README.md'), '# ignoré');
    writeFileSync(join(dir, 'secret.md'), '# ignoré');
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('renvoie la version courante avec son contenu', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v2');
    expect(catalog.getCurrent()).toEqual({
      version: 'v2',
      content: '# CGU v2',
    });
  });

  it('renvoie une version historique', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v2');
    expect(catalog.getByVersion('v1')).toEqual({
      version: 'v1',
      content: '# CGU v1',
    });
  });

  it('renvoie null pour une version inconnue', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v2');
    expect(catalog.getByVersion('v99')).toBeNull();
  });

  it.each([
    '../x',
    '../../etc/passwd',
    'v1.md',
    'V1',
    'v0',
    'v01',
    'secret',
    '',
  ])('renvoie null pour la valeur mal formée %j', (value) => {
    const catalog = new MarkdownTermsCatalog(dir, 'v2');
    expect(catalog.getByVersion(value)).toBeNull();
  });

  it('liste les versions dans l’ordre numérique (v10 après v2)', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v10');
    expect(catalog.listVersions()).toEqual({
      versions: ['v1', 'v2', 'v10'],
      current: 'v10',
    });
  });

  it('ne sert que les fichiers vN.md', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v1');
    expect(catalog.listVersions().versions).not.toContain('README');
    expect(catalog.listVersions().versions).not.toContain('secret');
  });

  it('isCurrent compare à la version courante', () => {
    const catalog = new MarkdownTermsCatalog(dir, 'v2');
    expect(catalog.isCurrent('v2')).toBe(true);
    expect(catalog.isCurrent('v1')).toBe(false);
  });

  it('échoue au démarrage si la version courante n’a pas de fichier', () => {
    expect(() => new MarkdownTermsCatalog(dir, 'v3')).toThrow(/v3/);
  });
});
