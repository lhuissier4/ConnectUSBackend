import { Body, Controller, Post, UseFilters } from '@nestjs/common';
import { RegisterUserDto } from '../../application/dto/register-user.dto';
import { UserExceptionFilter } from './filters/user-exception.filter';
import { UserService } from './user.service';

@UseFilters(new UserExceptionFilter())
@Controller('auth')
export class AuthController {
  constructor(private readonly userService: UserService) {}

  /** Inscription publique : aucune authentification requise. */
  @Post('register')
  register(@Body() dto: RegisterUserDto) {
    return this.userService.registerUser(dto);
  }
}
