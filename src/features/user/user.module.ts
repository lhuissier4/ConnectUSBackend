import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreateUserUseCase } from './application/use-cases/create-user.usecase';
import { DeleteUserUseCase } from './application/use-cases/delete-user.usecase';
import { GetUserByIdUseCase } from './application/use-cases/get-user-by-id.usecase';
import { GetUserCardUseCase } from './application/use-cases/get-user-card.usecase';
import { GetUserByNameUseCase } from './application/use-cases/get-user-by-name.usecase';
import { AccountAdminAccessOrmEntity } from './infrastructure/output/orm/account-admin-access.orm-entity';
import { UserAccountOrmEntity } from './infrastructure/output/orm/user-account.orm-entity';
import { PostgresUserRepository } from './infrastructure/output/postgres-user.repository';
import { UserController } from './infrastructure/input/user.controller';
import { UserService } from './infrastructure/input/user.service';
import { PASSWORD_HASHER_PORT } from './application/ports/password-hasher.port';
import { RegisterUserUseCase } from './application/use-cases/register-user.usecase';
import { Argon2PasswordHasher } from './infrastructure/output/argon2-password-hasher';
import { AuthController } from './infrastructure/input/auth.controller';
import { TermsModule } from '../terms/terms.module';
import { TermsAcceptanceOrmEntity } from '../terms/infrastructure/output/orm/terms-acceptance.orm-entity';
import { USER_REPOSITORY_PORT } from './application/ports/user.repository.port';

@Module({
  imports: [
    TermsModule,
    TypeOrmModule.forFeature([
      UserAccountOrmEntity,
      AccountAdminAccessOrmEntity,
      TermsAcceptanceOrmEntity,
    ]),
  ],
  controllers: [UserController, AuthController],
  providers: [
    {
      provide: USER_REPOSITORY_PORT,
      useClass: PostgresUserRepository,
    },
    { provide: PASSWORD_HASHER_PORT, useClass: Argon2PasswordHasher },
    UserService,
    GetUserByIdUseCase,
    GetUserCardUseCase,
    GetUserByNameUseCase,
    CreateUserUseCase,
    DeleteUserUseCase,
    RegisterUserUseCase,
  ],
  exports: [USER_REPOSITORY_PORT, PASSWORD_HASHER_PORT],
})
export class UserModule {}
