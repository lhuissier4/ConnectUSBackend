import { Inject, Injectable } from '@nestjs/common';
import type { IUserRepository } from '../../../user/application/ports/user.repository.port';
import { USER_REPOSITORY_PORT } from '../../../user/application/ports/user.repository.port';
import { NotAuthenticatedException } from '../../domain/exceptions/not-authenticated.exception';
import { CurrentUserDto } from '../dto/current-user.dto';

@Injectable()
export class GetCurrentUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT) private readonly users: IUserRepository,
  ) {}

  async execute(userId: number): Promise<CurrentUserDto> {
    const user = await this.users.findById(userId);
    // Compte supprimé entre-temps : la session n'a plus de sens.
    if (!user) throw new NotAuthenticatedException();
    return new CurrentUserDto(
      userId,
      user.firstName,
      user.lastName,
      user.isAdmin,
    );
  }
}
