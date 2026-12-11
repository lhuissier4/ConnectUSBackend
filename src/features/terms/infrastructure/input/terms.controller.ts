import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseFilters,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user';
import { CurrentUser, Public } from '../../../auth/infrastructure/decorators';
import { AcceptTermsDto } from '../../application/dto/accept-terms.dto';
import { AcceptTermsUseCase } from '../../application/use-cases/accept-terms.usecase';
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
    private readonly acceptTerms: AcceptTermsUseCase,
  ) {}

  @Public()
  @Get()
  getCurrent() {
    return this.getCurrentTerms.execute();
  }

  // Déclarée AVANT ':version' pour ne pas être capturée par le paramètre.
  @Public()
  @Get('versions')
  listVersions() {
    return this.listTermsVersions.execute();
  }

  @Public()
  @Get(':version')
  getByVersion(@Param('version') version: string) {
    return this.getTermsByVersion.execute(version);
  }

  /** Le compte connecté accepte la version courante (idempotent). */
  @Post('accept')
  @HttpCode(204)
  async accept(
    @Body() dto: AcceptTermsDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.acceptTerms.execute(user.id, dto.version);
  }
}
