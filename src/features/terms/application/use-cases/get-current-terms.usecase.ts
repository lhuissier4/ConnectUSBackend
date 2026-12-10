import { Inject, Injectable } from '@nestjs/common';
import { TermsDocument } from '../../domain/terms-document';
import type { TermsCatalog } from '../ports/terms-catalog.port';
import { TERMS_CATALOG_PORT } from '../ports/terms-catalog.port';

@Injectable()
export class GetCurrentTermsUseCase {
  constructor(
    @Inject(TERMS_CATALOG_PORT) private readonly catalog: TermsCatalog,
  ) {}

  execute(): TermsDocument {
    return this.catalog.getCurrent();
  }
}
