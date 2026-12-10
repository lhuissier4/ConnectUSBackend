import { Module } from '@nestjs/common';
import { TERMS_CATALOG_PORT } from './application/ports/terms-catalog.port';
import { GetCurrentTermsUseCase } from './application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from './application/use-cases/get-terms-by-version.usecase';
import { ListTermsVersionsUseCase } from './application/use-cases/list-terms-versions.usecase';
import { TermsController } from './infrastructure/input/terms.controller';
import { MarkdownTermsCatalog } from './infrastructure/output/markdown-terms-catalog';

@Module({
  controllers: [TermsController],
  providers: [
    {
      provide: TERMS_CATALOG_PORT,
      useFactory: () => new MarkdownTermsCatalog(),
    },
    GetCurrentTermsUseCase,
    GetTermsByVersionUseCase,
    ListTermsVersionsUseCase,
  ],
  exports: [TERMS_CATALOG_PORT],
})
export class TermsModule {}
