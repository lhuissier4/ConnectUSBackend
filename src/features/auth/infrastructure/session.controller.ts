import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import type { Response } from 'express';
import { LoginDto } from '../application/dto/login.dto';
import { GetCurrentUserUseCase } from '../application/use-cases/get-current-user.usecase';
import { KeepaliveUseCase } from '../application/use-cases/keepalive.usecase';
import { LoginUseCase } from '../application/use-cases/login.usecase';
import { LogoutUseCase } from '../application/use-cases/logout.usecase';
import type { AuthConfig } from '../auth.config';
import { AUTH_CONFIG } from '../auth.config';
import type { AuthenticatedUser } from '../domain/authenticated-user';
import { AuthExceptionFilter } from './auth-exception.filter';
import type { AuthenticatedRequest } from './authenticated-request';
import { CurrentUser, Public } from './decorators';
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  readSessionToken,
} from './session-cookie';

@UseFilters(new AuthExceptionFilter())
@Controller('auth')
export class SessionController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly keepaliveUseCase: KeepaliveUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, user } = await this.loginUseCase.execute(
      dto.email,
      dto.password,
      req.ip ?? 'unknown',
    );
    res.setHeader('Set-Cookie', buildSessionCookie(token, this.config));
    return user;
  }

  /** Publique : doit réussir même si la session est déjà invalide. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.logoutUseCase.execute(readSessionToken(req.headers.cookie));
    res.setHeader('Set-Cookie', buildClearedSessionCookie(this.config));
  }

  @Post('keepalive')
  @HttpCode(204)
  async keepalive(@Req() req: AuthenticatedRequest): Promise<void> {
    await this.keepaliveUseCase.execute(readSessionToken(req.headers.cookie));
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.getCurrentUserUseCase.execute(user.id);
  }
}
