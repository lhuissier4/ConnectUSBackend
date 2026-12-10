import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { TermsCatalog } from '../../application/ports/terms-catalog.port';
import {
  CURRENT_TERMS_VERSION,
  TERMS_VERSION_PATTERN,
} from '../../domain/current-terms-version';
import { TermsDocument, TermsVersions } from '../../domain/terms-document';

const DEFAULT_CONTENT_DIR = join(__dirname, '..', '..', 'content');
const FILE_PATTERN = /^(v[1-9]\d*)\.md$/;

/**
 * Catalogue des CGU lu depuis des fichiers `vN.md`. Les fichiers sont lus une
 * seule fois au démarrage (ils sont immuables) et gardés en mémoire.
 *
 * Le nom de version demandé est validé par TERMS_VERSION_PATTERN avant tout
 * accès : aucune valeur venant de l'extérieur n'atteint le système de fichiers.
 */
export class MarkdownTermsCatalog implements TermsCatalog {
  private readonly documents = new Map<string, string>();
  private readonly orderedVersions: string[];

  constructor(
    contentDir: string = DEFAULT_CONTENT_DIR,
    private readonly currentVersion: string = CURRENT_TERMS_VERSION,
  ) {
    for (const file of readdirSync(contentDir)) {
      const match = FILE_PATTERN.exec(file);
      if (match) {
        this.documents.set(
          match[1],
          readFileSync(join(contentDir, file), 'utf-8'),
        );
      }
    }

    this.orderedVersions = [...this.documents.keys()].sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
    );

    if (!this.documents.has(currentVersion)) {
      throw new Error(
        `La version courante des CGU (${currentVersion}) n'a pas de fichier dans ${contentDir}.`,
      );
    }
  }

  getCurrent(): TermsDocument {
    return {
      version: this.currentVersion,
      content: this.documents.get(this.currentVersion)!,
    };
  }

  getByVersion(version: string): TermsDocument | null {
    if (!TERMS_VERSION_PATTERN.test(version)) return null;
    const content = this.documents.get(version);
    return content === undefined ? null : { version, content };
  }

  listVersions(): TermsVersions {
    return {
      versions: [...this.orderedVersions],
      current: this.currentVersion,
    };
  }

  isCurrent(version: string): boolean {
    return version === this.currentVersion;
  }
}
