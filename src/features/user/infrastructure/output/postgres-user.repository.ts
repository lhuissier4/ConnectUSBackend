import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { TermsAcceptanceOrmEntity } from '../../../terms/infrastructure/output/orm/terms-acceptance.orm-entity';
import { UserEntity } from '../../domain/entities/user.entity';
import { EmailAlreadyUsedException } from '../../domain/exceptions/email-already-used.exception';
import { UserCardDto } from '../../application/dto/user-card.dto';
import { IUserRepository } from '../../application/ports/user.repository.port';
import { AccountAdminAccessOrmEntity } from './orm/account-admin-access.orm-entity';
import { UserAccountOrmEntity } from './orm/user-account.orm-entity';

@Injectable()
export class PostgresUserRepository implements IUserRepository {
  constructor(
    @InjectRepository(UserAccountOrmEntity)
    private readonly userRepo: Repository<UserAccountOrmEntity>,
    @InjectRepository(AccountAdminAccessOrmEntity)
    private readonly adminRepo: Repository<AccountAdminAccessOrmEntity>,
  ) {}

  async findById(id: number): Promise<UserEntity | null> {
    const row = await this.userRepo.findOneBy({ id });
    if (!row) return null;
    const isAdmin = await this.isAdmin(id);
    return this.toEntity(row, isAdmin);
  }

  async findCardById(id: number): Promise<UserCardDto | null> {
    const row = await this.userRepo.findOneBy({ id });
    if (!row) return null;
    return new UserCardDto(Number(row.id), row.firstName, row.lastName);
  }

  async findByName(firstName: string, lastName: string): Promise<UserEntity[]> {
    const rows = await this.userRepo
      .createQueryBuilder('u')
      .where('LOWER(u.firstName) = LOWER(:firstName)', { firstName })
      .andWhere('LOWER(u.lastName) = LOWER(:lastName)', { lastName })
      .getMany();

    return Promise.all(
      rows.map(async (row) => {
        const isAdmin = await this.isAdmin(Number(row.id));
        return this.toEntity(row, isAdmin);
      }),
    );
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const row = await this.userRepo
      .createQueryBuilder('u')
      .where('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();
    if (!row) return null;
    return this.toEntity(row, await this.isAdmin(Number(row.id)));
  }

  async create(user: UserEntity): Promise<UserEntity> {
    try {
      const saved = await this.userRepo.save(
        this.userRepo.create(this.toRowData(user)),
      );

      if (user.isAdmin) {
        await this.adminRepo.save(
          this.adminRepo.create(this.toAdminAccessData(saved.id)),
        );
      }

      return this.toEntity(saved, user.isAdmin);
    } catch (error) {
      throw this.translateError(error, user.email);
    }
  }

  async createWithTermsAcceptance(
    user: UserEntity,
    termsVersion: string,
  ): Promise<UserEntity> {
    try {
      return await this.userRepo.manager.transaction(async (manager) => {
        const users = manager.getRepository(UserAccountOrmEntity);
        const saved = await users.save(users.create(this.toRowData(user)));

        if (user.isAdmin) {
          const admins = manager.getRepository(AccountAdminAccessOrmEntity);
          await admins.save(admins.create(this.toAdminAccessData(saved.id)));
        }

        const acceptances = manager.getRepository(TermsAcceptanceOrmEntity);
        await acceptances.save(
          acceptances.create({
            userId: Number(saved.id),
            version: termsVersion,
          }),
        );

        return this.toEntity(saved, user.isAdmin);
      });
    } catch (error) {
      throw this.translateError(error, user.email);
    }
  }

  async delete(id: number): Promise<void> {
    await this.userRepo.delete(id);
  }

  async isAdmin(userId: number): Promise<boolean> {
    const access = await this.adminRepo.findOne({
      where: {
        accountId: userId,
        revokedAt: IsNull(),
      },
    });

    if (!access) return false;
    if (access.expiresAt && access.expiresAt <= new Date()) return false;
    return true;
  }

  private toRowData(user: UserEntity) {
    return {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      passwordHash: user.passwordHash,
      status: user.statusInSchool,
      phoneNumber: user.phoneNumber ?? null,
      photoUrl: user.photoUrl ?? null,
      rgpdPreferences: user.rgpdPreferences ?? {},
      currentCourse: user.currentCourse ?? null,
      studentClass: user.studentClass ?? null,
    };
  }

  private toAdminAccessData(accountId: number) {
    return {
      accountId: Number(accountId),
      isActive: true,
      grantedAt: new Date(),
      expiresAt: null,
      revokedAt: null,
    };
  }

  /**
   * Traduit la violation d'unicité Postgres (23505) sur l'e-mail en exception
   * de domaine. La contrainte UNIQUE de la base fait foi : une vérification
   * préalable par SELECT laisserait une fenêtre de concurrence.
   */
  private translateError(error: unknown, email: string): unknown {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string; constraint?: string }).code ===
        '23505' &&
      (error.driverError as { constraint?: string }).constraint?.includes(
        'email',
      )
    ) {
      return new EmailAlreadyUsedException(email);
    }
    return error;
  }

  private toEntity(row: UserAccountOrmEntity, isAdmin: boolean): UserEntity {
    return new UserEntity(
      row.firstName,
      row.lastName,
      row.email,
      row.passwordHash,
      row.status,
      isAdmin,
      row.phoneNumber ?? undefined,
      row.photoUrl ?? undefined,
      row.rgpdPreferences ?? undefined,
      row.currentCourse ?? undefined,
      row.studentClass ?? undefined,
      Number(row.id),
    );
  }
}
