import { Inject, Injectable } from '@nestjs/common';
import { TERMS_CATALOG_PORT } from '../../../terms/application/ports/terms-catalog.port';
import type { TermsCatalog } from '../../../terms/application/ports/terms-catalog.port';
import { UserEntity } from '../../domain/entities/user.entity';
import { TermsVersionNotCurrentException } from '../../domain/exceptions/terms-version-not-current.exception';
import { RegisterUserDto } from '../dto/register-user.dto';
import { UserMapper } from '../mappers/user.mapper';
import type { PasswordHasher } from '../ports/password-hasher.port';
import { PASSWORD_HASHER_PORT } from '../ports/password-hasher.port';
import type { IUserRepository } from '../ports/user.repository.port';
import { USER_REPOSITORY_PORT } from '../ports/user.repository.port';

/**
 * Inscription publique : le visiteur doit avoir accepté la version COURANTE des
 * CGU. Le compte n'est jamais administrateur. Compte et acceptation sont écrits
 * dans une même transaction.
 */
@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY_PORT)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER_PORT)
    private readonly passwordHasher: PasswordHasher,
    @Inject(TERMS_CATALOG_PORT)
    private readonly termsCatalog: TermsCatalog,
  ) {}

  async execute(dto: RegisterUserDto): Promise<UserEntity> {
    if (!this.termsCatalog.isCurrent(dto.acceptedTermsVersion)) {
      throw new TermsVersionNotCurrentException(dto.acceptedTermsVersion);
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    const user = UserMapper.account_dto_to_user_entity(
      dto,
      passwordHash,
      false,
    );

    return this.userRepository.createWithTermsAcceptance(
      user,
      dto.acceptedTermsVersion,
    );
  }
}
