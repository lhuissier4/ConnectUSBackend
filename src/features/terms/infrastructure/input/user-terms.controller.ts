import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  UseFilters,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user';
import { CurrentUser } from '../../../auth/infrastructure/decorators';
import { GetTermsStatusUseCase } from '../../application/use-cases/get-terms-status.usecase';
import { TermsExceptionFilter } from './terms-exception.filter';

/** Statut d'acceptation des CGU d'un compte : le compte lui-même ou un administrateur. */
@UseFilters(new TermsExceptionFilter())
@Controller('users/:id/terms-status')
export class UserTermsController {
  constructor(private readonly getTermsStatus: GetTermsStatusUseCase) {}

  @Get()
  getStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.getTermsStatus.execute(user, id);
  }
}
