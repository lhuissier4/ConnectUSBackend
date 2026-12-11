import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TermsAcceptanceRepository } from '../../application/ports/terms-acceptance.repository.port';
import { TermsAcceptanceOrmEntity } from './orm/terms-acceptance.orm-entity';

@Injectable()
export class PostgresTermsAcceptanceRepository implements TermsAcceptanceRepository {
  constructor(
    @InjectRepository(TermsAcceptanceOrmEntity)
    private readonly repo: Repository<TermsAcceptanceOrmEntity>,
  ) {}

  async record(userId: number, version: string): Promise<void> {
    // L'idempotence repose sur la contrainte UNIQUE (user_id, version) : pas de
    // SELECT préalable, donc pas de fenêtre de concurrence.
    await this.repo.query(
      `INSERT INTO terms_acceptances (user_id, version) VALUES ($1, $2)
       ON CONFLICT (user_id, version) DO NOTHING`,
      [userId, version],
    );
  }

  async findVersions(userId: number): Promise<string[]> {
    const rows = await this.repo.find({
      where: { userId },
      select: { version: true },
    });
    return rows.map((row) => row.version);
  }
}
