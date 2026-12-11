import 'reflect-metadata';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import * as argon2 from 'argon2';
import { DataSource } from 'typeorm';
import { applyMigrations } from './support/apply-migrations';

describe('Migrations V14 (sessions) et V15 (hachés de seed)', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
    dataSource = new DataSource({
      type: 'postgres',
      url: container.getConnectionUri(),
    });
    await dataSource.initialize();
    await applyMigrations(dataSource);
  }, 180_000);

  afterAll(async () => {
    await dataSource?.destroy();
    await container?.stop();
  });

  it('crée la table sessions avec ses colonnes TIMESTAMPTZ et ses index', async () => {
    const columns = await dataSource.query<
      Array<{ column_name: string; data_type: string }>
    >(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_name = 'sessions'`,
    );
    const byName = Object.fromEntries(
      columns.map((c) => [c.column_name, c.data_type]),
    );
    expect(byName).toMatchObject({
      id: 'character varying',
      user_id: 'bigint',
      created_at: 'timestamp with time zone',
      expires_at: 'timestamp with time zone',
      absolute_expires_at: 'timestamp with time zone',
    });

    const indexes = await dataSource.query<Array<{ indexname: string }>>(
      `SELECT indexname FROM pg_indexes WHERE tablename = 'sessions'`,
    );
    expect(indexes.map((i) => i.indexname)).toEqual(
      expect.arrayContaining([
        'idx_sessions_user_id',
        'idx_sessions_expires_at',
      ]),
    );
  });

  it('V15 : argon2.verify accepte « password » pour les comptes de seed', async () => {
    const rows = await dataSource.query<Array<{ password_hash: string }>>(
      `SELECT password_hash FROM user_accounts
        WHERE email = 'alice.martin@connectus.fr'`,
    );
    expect(rows[0].password_hash.startsWith('$argon2id$')).toBe(true);
    await expect(
      argon2.verify(rows[0].password_hash, 'password'),
    ).resolves.toBe(true);
    await expect(argon2.verify(rows[0].password_hash, 'autre')).resolves.toBe(
      false,
    );

    const bcrypt = await dataSource.query<unknown[]>(
      `SELECT 1 FROM user_accounts WHERE password_hash LIKE '$2b$%'`,
    );
    expect(bcrypt).toHaveLength(0);
  });
});
