import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseFilters,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user';
import { CurrentUser } from '../../../auth/infrastructure/decorators';
import { CallService } from './call.service';
import { CallExceptionFilter } from './filters/call-exception.filter';

@UseFilters(new CallExceptionFilter())
@Controller('conversations/:conversationId/calls')
export class CallController {
  constructor(private readonly callService: CallService) {}

  @Get()
  getCallHistory(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('before', new ParseIntPipe({ optional: true })) before?: number,
  ) {
    return this.callService.getCallHistory(
      user.id,
      conversationId,
      limit,
      before,
    );
  }

  @Get('active')
  getActiveCall(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.callService.getActiveCall(user.id, conversationId);
  }
}
