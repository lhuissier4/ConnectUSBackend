import { Inject, Injectable } from '@nestjs/common';
import { UserEntity } from '../../domain/entities/user.entity';
import { InsufficientPermissionsException } from '../../domain/exceptions/insufficient-permissions.exception';
import { CreateUserDto } from '../dto/create-user.dto';
import { UserMapper } from '../mappers/user.mapper';
import type { PasswordHasher } from '../ports/password-hasher.port';
import { PASSWORD_HASHER_PORT } from '../ports/password-hasher.port';
import type { IUserRepository } from '../ports/user.repository.port';
import { USER_REPOSITORY_PORT } from '../ports/user.repository.port';

/**
 * Création d'un compte par un administrateur. Le compte n'a AUCUNE acceptation
 * de CGU : il est « en attente » jusqu'à ce que l'utilisateur accepte (ticket
 * d'authentification).
 */
@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER_PORT)
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(
    dto: CreateUserDto,
    requestingUserId: number,
  ): Promise<UserEntity> {
    if (dto.isAdmin) {
      const requesterIsAdmin =
        await this.userRepository.isAdmin(requestingUserId);

      if (!requesterIsAdmin) {
        throw new InsufficientPermissionsException(
          'Seul un administrateur peut créer un compte avec des droits administrateur.',
        );
      }
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    const user = UserMapper.account_dto_to_user_entity(
      dto,
      passwordHash,
      dto.isAdmin,
    );

    return this.userRepository.create(user);
  }
}
