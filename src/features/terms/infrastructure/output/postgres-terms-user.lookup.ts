import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TermsUserLookup } from '../../application/ports/terms-user-lookup.port';

@Injectable()
export class PostgresTermsUserLookup implements TermsUserLookup {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async exists(userId: number): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ exists: boolean }>>(
      'SELECT EXISTS(SELECT 1 FROM user_accounts WHERE id = $1) AS exists',
      [userId],
    );
    return rows[0]?.exists === true;
  }
}
