import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseFilters,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user';
import { CurrentUser } from '../../../auth/infrastructure/decorators';
import { CreateUserDto } from '../../application/dto/create-user.dto';
import { UserExceptionFilter } from './filters/user-exception.filter';
import { UserService } from './user.service';

@UseFilters(new UserExceptionFilter())
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('search')
  getUserByName(
    @Query('firstName') firstName: string,
    @Query('lastName') lastName: string,
  ) {
    return this.userService.getUserByName(firstName, lastName);
  }

  @Get(':id/card')
  getUserCard(@Param('id', ParseIntPipe) id: number) {
    return this.userService.getUserCard(id);
  }

  @Get(':id')
  getUserById(@Param('id', ParseIntPipe) id: number) {
    return this.userService.getUserById(id);
  }

  @Post()
  createUser(
    @Body() dto: CreateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.userService.createUser(dto, user.id);
  }

  @Delete(':id')
  deleteUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.userService.deleteUser(id, user.id);
  }
}
