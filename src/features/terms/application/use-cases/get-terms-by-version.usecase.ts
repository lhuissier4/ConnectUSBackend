import { Inject, Injectable } from '@nestjs/common';
import { TermsDocument } from '../../domain/terms-document';
import { TermsVersionNotFoundException } from '../../domain/terms-version-not-found.exception';
import type { TermsCatalog } from '../ports/terms-catalog.port';
import { TERMS_CATALOG_PORT } from '../ports/terms-catalog.port';

@Injectable()
export class GetTermsByVersionUseCase {
  constructor(
    @Inject(TERMS_CATALOG_PORT) private readonly catalog: TermsCatalog,
  ) {}

  execute(version: string): TermsDocument {
    const terms = this.catalog.getByVersion(version);
    if (!terms) throw new TermsVersionNotFoundException(version);
    return terms;
  }
}
