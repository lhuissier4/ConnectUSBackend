import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TERMS_ACCEPTANCE_REPOSITORY_PORT } from './application/ports/terms-acceptance.repository.port';
import { TERMS_USER_LOOKUP_PORT } from './application/ports/terms-user-lookup.port';
import { AcceptTermsUseCase } from './application/use-cases/accept-terms.usecase';
import { GetTermsStatusUseCase } from './application/use-cases/get-terms-status.usecase';
import { TERMS_CATALOG_PORT } from './application/ports/terms-catalog.port';
import { GetCurrentTermsUseCase } from './application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from './application/use-cases/get-terms-by-version.usecase';
import { ListTermsVersionsUseCase } from './application/use-cases/list-terms-versions.usecase';
import { TermsController } from './infrastructure/input/terms.controller';
import { UserTermsController } from './infrastructure/input/user-terms.controller';
import { MarkdownTermsCatalog } from './infrastructure/output/markdown-terms-catalog';
import { TermsAcceptanceOrmEntity } from './infrastructure/output/orm/terms-acceptance.orm-entity';
import { PostgresTermsAcceptanceRepository } from './infrastructure/output/postgres-terms-acceptance.repository';
import { PostgresTermsUserLookup } from './infrastructure/output/postgres-terms-user.lookup';

@Module({
  imports: [TypeOrmModule.forFeature([TermsAcceptanceOrmEntity])],
  controllers: [TermsController, UserTermsController],
  providers: [
    {
      provide: TERMS_CATALOG_PORT,
      useFactory: () => new MarkdownTermsCatalog(),
    },
    {
      provide: TERMS_ACCEPTANCE_REPOSITORY_PORT,
      useClass: PostgresTermsAcceptanceRepository,
    },
    { provide: TERMS_USER_LOOKUP_PORT, useClass: PostgresTermsUserLookup },
    AcceptTermsUseCase,
    GetTermsStatusUseCase,
    GetCurrentTermsUseCase,
    GetTermsByVersionUseCase,
    ListTermsVersionsUseCase,
  ],
  exports: [TERMS_CATALOG_PORT],
})
export class TermsModule {}
