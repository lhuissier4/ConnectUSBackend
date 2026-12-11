import 'reflect-metadata';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { TermsAcceptanceOrmEntity } from '../src/features/terms/infrastructure/output/orm/terms-acceptance.orm-entity';
import { PostgresTermsAcceptanceRepository } from '../src/features/terms/infrastructure/output/postgres-terms-acceptance.repository';
import { PostgresTermsUserLookup } from '../src/features/terms/infrastructure/output/postgres-terms-user.lookup';
import { applyMigrations } from './support/apply-migrations';

describe('Acceptations des CGU (Postgres éphémère)', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let repository: PostgresTermsAcceptanceRepository;
  let lookup: PostgresTermsUserLookup;
  let userId: number;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
    dataSource = new DataSource({
      type: 'postgres',
      url: container.getConnectionUri(),
      entities: [TermsAcceptanceOrmEntity],
    });
    await dataSource.initialize();
    await applyMigrations(dataSource);

    repository = new PostgresTermsAcceptanceRepository(
      dataSource.getRepository(TermsAcceptanceOrmEntity),
    );
    lookup = new PostgresTermsUserLookup(dataSource);
    const rows = await dataSource.query<Array<{ id: string }>>(
      `SELECT id FROM user_accounts WHERE email = 'emma.bernard@connectus.fr'`,
    );
    userId = Number(rows[0].id);
  }, 180_000);

  afterAll(async () => {
    await dataSource?.destroy();
    await container?.stop();
  });

  it('lit une liste vide pour un compte sans acceptation', async () => {
    expect(await repository.findVersions(userId)).toEqual([]);
  });

  it('enregistre une acceptation datée puis la relit', async () => {
    await repository.record(userId, 'v1');
    expect(await repository.findVersions(userId)).toEqual(['v1']);

    const rows = await dataSource.query<Array<{ accepted_at: Date }>>(
      'SELECT accepted_at FROM terms_acceptances WHERE user_id = $1',
      [userId],
    );
    expect(rows[0].accepted_at).toBeInstanceOf(Date);
  });

  it('un doublon ne produit ni erreur ni seconde ligne', async () => {
    await repository.record(userId, 'v1');
    await repository.record(userId, 'v1');
    const rows = await dataSource.query<unknown[]>(
      `SELECT 1 FROM terms_acceptances WHERE user_id = $1 AND version = 'v1'`,
      [userId],
    );
    expect(rows).toHaveLength(1);
  });

  it('lit plusieurs versions du compte, sans mélanger les comptes', async () => {
    await repository.record(userId, 'v10');
    const other = await dataSource.query<Array<{ id: string }>>(
      `SELECT id FROM user_accounts WHERE email = 'florian.petit@connectus.fr'`,
    );
    await repository.record(Number(other[0].id), 'v2');

    expect((await repository.findVersions(userId)).sort()).toEqual([
      'v1',
      'v10',
    ]);
    expect(await repository.findVersions(Number(other[0].id))).toEqual(['v2']);
  });

  it('TermsUserLookup : compte existant ou non', async () => {
    expect(await lookup.exists(userId)).toBe(true);
    expect(await lookup.exists(999_999)).toBe(false);
  });
});
