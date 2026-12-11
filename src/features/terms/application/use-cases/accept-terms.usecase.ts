import { Inject, Injectable } from '@nestjs/common';
import { TermsVersionNotCurrentException } from '../../domain/terms-version-not-current.exception';
import type { TermsAcceptanceRepository } from '../ports/terms-acceptance.repository.port';
import { TERMS_ACCEPTANCE_REPOSITORY_PORT } from '../ports/terms-acceptance.repository.port';
import type { TermsCatalog } from '../ports/terms-catalog.port';
import { TERMS_CATALOG_PORT } from '../ports/terms-catalog.port';

@Injectable()
export class AcceptTermsUseCase {
  constructor(
    @Inject(TERMS_CATALOG_PORT) private readonly catalog: TermsCatalog,
    @Inject(TERMS_ACCEPTANCE_REPOSITORY_PORT)
    private readonly acceptances: TermsAcceptanceRepository,
  ) {}

  /** Seule la version courante peut être acceptée ; idempotent. */
  async execute(userId: number, version: string): Promise<void> {
    if (!this.catalog.isCurrent(version)) {
      throw new TermsVersionNotCurrentException(version);
    }
    await this.acceptances.record(userId, version);
  }
}
