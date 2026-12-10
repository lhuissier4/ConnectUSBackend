import { Controller, Get, Param, UseFilters } from '@nestjs/common';
import { GetCurrentTermsUseCase } from '../../application/use-cases/get-current-terms.usecase';
import { GetTermsByVersionUseCase } from '../../application/use-cases/get-terms-by-version.usecase';
import { ListTermsVersionsUseCase } from '../../application/use-cases/list-terms-versions.usecase';
import { TermsExceptionFilter } from './terms-exception.filter';

@UseFilters(new TermsExceptionFilter())
@Controller('terms')
export class TermsController {
  constructor(
    private readonly getCurrentTerms: GetCurrentTermsUseCase,
    private readonly getTermsByVersion: GetTermsByVersionUseCase,
    private readonly listTermsVersions: ListTermsVersionsUseCase,
  ) {}

  @Get()
  getCurrent() {
    return this.getCurrentTerms.execute();
  }

  // Déclarée AVANT ':version' pour ne pas être capturée par le paramètre.
  @Get('versions')
  listVersions() {
    return this.listTermsVersions.execute();
  }

  @Get(':version')
  getByVersion(@Param('version') version: string) {
    return this.getTermsByVersion.execute(version);
  }
}
