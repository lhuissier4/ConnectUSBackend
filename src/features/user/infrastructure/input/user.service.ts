import { Injectable } from '@nestjs/common';

import { CreateUserUseCase } from '../../application/use-cases/create-user.usecase';
import { DeleteUserUseCase } from '../../application/use-cases/delete-user.usecase';
import { GetUserByIdUseCase } from '../../application/use-cases/get-user-by-id.usecase';
import { GetUserCardUseCase } from '../../application/use-cases/get-user-card.usecase';
import { GetUserByNameUseCase } from '../../application/use-cases/get-user-by-name.usecase';
import { CreateUserDto } from '../../application/dto/create-user.dto';
import { RegisterUserDto } from '../../application/dto/register-user.dto';
import { RegisterUserUseCase } from '../../application/use-cases/register-user.usecase';
import { UserMapper } from '../../application/mappers/user.mapper';

@Injectable()
export class UserService {
  constructor(
    private readonly getUserByIdUseCase: GetUserByIdUseCase,
    private readonly getUserCardUseCase: GetUserCardUseCase,
    private readonly getUserByNameUseCase: GetUserByNameUseCase,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly deleteUserUseCase: DeleteUserUseCase,
    private readonly registerUserUseCase: RegisterUserUseCase,
  ) {}

  async getUserById(id: number) {
    // Profil complet SAUF passwordHash (la fuite est retirée du chemin client).
    const user = await this.getUserByIdUseCase.execute(id);
    return UserMapper.user_entity_to_profile(user);
  }

  getUserCard(id: number) {
    return this.getUserCardUseCase.execute(id);
  }

  async getUserByName(firstName: string, lastName: string) {
    // Même projection que getUserById : jamais de passwordHash côté client.
    const users = await this.getUserByNameUseCase.execute(firstName, lastName);
    return users.map((user) => UserMapper.user_entity_to_profile(user));
  }

  /** Ne renvoie que l'id : jamais le haché du mot de passe. */
  async createUser(dto: CreateUserDto, requestingUserId: number) {
    const user = await this.createUserUseCase.execute(dto, requestingUserId);
    return { id: user.id };
  }

  async registerUser(dto: RegisterUserDto) {
    const user = await this.registerUserUseCase.execute(dto);
    return { id: user.id };
  }

  deleteUser(id: number, requestingUserId: number) {
    return this.deleteUserUseCase.execute(id, requestingUserId);
  }
}
