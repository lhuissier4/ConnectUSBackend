import { Inject, Injectable } from '@nestjs/common';
import { TermsAccountNotFoundException } from '../../domain/terms-account-not-found.exception';
import { TermsStatusAccessDeniedException } from '../../domain/terms-status-access-denied.exception';
import { TermsStatus } from '../../domain/terms-status';
import { latestTermsVersion } from '../../domain/terms-version-order';
import type { TermsAcceptanceRepository } from '../ports/terms-acceptance.repository.port';
import { TERMS_ACCEPTANCE_REPOSITORY_PORT } from '../ports/terms-acceptance.repository.port';
import type { TermsCatalog } from '../ports/terms-catalog.port';
import { TERMS_CATALOG_PORT } from '../ports/terms-catalog.port';
import type { TermsUserLookup } from '../ports/terms-user-lookup.port';
import { TERMS_USER_LOOKUP_PORT } from '../ports/terms-user-lookup.port';

@Injectable()
export class GetTermsStatusUseCase {
  constructor(
    @Inject(TERMS_CATALOG_PORT) private readonly catalog: TermsCatalog,
    @Inject(TERMS_ACCEPTANCE_REPOSITORY_PORT)
    private readonly acceptances: TermsAcceptanceRepository,
    @Inject(TERMS_USER_LOOKUP_PORT)
    private readonly users: TermsUserLookup,
  ) {}

  async execute(
    requester: { id: number; isAdmin: boolean },
    targetUserId: number,
  ): Promise<TermsStatus> {
    // Autorisation d'abord : un non-administrateur ne peut pas sonder
    // l'existence d'autres comptes.
    if (requester.id !== targetUserId && !requester.isAdmin) {
      throw new TermsStatusAccessDeniedException();
    }
    if (!(await this.users.exists(targetUserId))) {
      throw new TermsAccountNotFoundException(targetUserId);
    }

    const versions = await this.acceptances.findVersions(targetUserId);
    const currentVersion = this.catalog.getCurrent().version;

    return {
      lastAcceptedVersion: latestTermsVersion(versions),
      currentVersion,
      upToDate: versions.includes(currentVersion),
    };
  }
}
