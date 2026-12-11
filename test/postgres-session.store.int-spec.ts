import 'reflect-metadata';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { SessionOrmEntity } from '../src/features/auth/infrastructure/output/orm/session.orm-entity';
import { PostgresSessionStore } from '../src/features/auth/infrastructure/output/postgres-session.store';
import { applyMigrations } from './support/apply-migrations';

const HOUR = 3600;

describe('PostgresSessionStore (Postgres éphémère)', () => {
  let container: StartedPostgreSqlContainer;
  let dataSource: DataSource;
  let store: PostgresSessionStore;
  let userId: number;
  let counter = 0;
  const newHash = () => String(++counter).padStart(64, '0');

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
    dataSource = new DataSource({
      type: 'postgres',
      url: container.getConnectionUri(),
      entities: [SessionOrmEntity],
    });
    await dataSource.initialize();
    await applyMigrations(dataSource);
    store = new PostgresSessionStore(
      dataSource.getRepository(SessionOrmEntity),
    );
    const rows = await dataSource.query<Array<{ id: string }>>(
      `SELECT id FROM user_accounts WHERE email = 'clara.leroy@connectus.fr'`,
    );
    userId = Number(rows[0].id);
  }, 180_000);

  afterAll(async () => {
    await dataSource?.destroy();
    await container?.stop();
  });

  const setTimes = (hash: string, expires: string, absolute: string) =>
    dataSource.query(
      `UPDATE sessions SET expires_at = now() + $2::interval,
                           absolute_expires_at = now() + $3::interval
        WHERE id = $1`,
      [hash, expires, absolute],
    );

  it('crée puis retrouve une session valide', async () => {
    const hash = newHash();
    const created = await store.create(hash, userId, 2 * HOUR, 24 * HOUR);
    expect(created.userId).toBe(userId);
    expect(created.absoluteExpiresAt.getTime()).toBeGreaterThan(
      created.expiresAt.getTime(),
    );

    const found = await store.findValid(hash);
    expect(found?.id).toBe(hash);
    expect(found?.userId).toBe(userId);
  });

  it('ne trouve pas une session inconnue, expirée ou au plafond dépassé', async () => {
    expect(await store.findValid(newHash())).toBeNull();

    const expired = newHash();
    await store.create(expired, userId, 2 * HOUR, 24 * HOUR);
    await setTimes(expired, '-1 minute', '10 hours');
    expect(await store.findValid(expired)).toBeNull();

    const capped = newHash();
    await store.create(capped, userId, 2 * HOUR, 24 * HOUR);
    await setTimes(capped, '1 hour', '-1 minute');
    expect(await store.findValid(capped)).toBeNull();
  });

  it('keepalive repousse de 2 h mais jamais au-delà du plafond de 24 h', async () => {
    const hash = newHash();
    await store.create(hash, userId, 2 * HOUR, 24 * HOUR);

    // Cas général : expiration dans 10 min, plafond lointain → +2 h.
    await setTimes(hash, '10 minutes', '20 hours');
    expect(await store.extend(hash, 2 * HOUR)).toBe(true);
    let session = (await store.findValid(hash))!;
    const remaining = session.expiresAt.getTime() - Date.now();
    expect(remaining).toBeGreaterThan(2 * HOUR * 1000 - 60_000);
    expect(remaining).toBeLessThanOrEqual(2 * HOUR * 1000 + 1000);

    // Plafond dans 30 min : l'expiration est ramenée au plafond.
    await setTimes(hash, '10 minutes', '30 minutes');
    expect(await store.extend(hash, 2 * HOUR)).toBe(true);
    session = (await store.findValid(hash))!;
    expect(session.expiresAt.getTime()).toBe(
      session.absoluteExpiresAt.getTime(),
    );
  });

  it('keepalive sur une session expirée ou inconnue ne la ressuscite pas', async () => {
    const hash = newHash();
    await store.create(hash, userId, 2 * HOUR, 24 * HOUR);
    await setTimes(hash, '-1 minute', '10 hours');

    expect(await store.extend(hash, 2 * HOUR)).toBe(false);
    expect(await store.findValid(hash)).toBeNull();
    expect(await store.extend(newHash(), 2 * HOUR)).toBe(false);
  });

  it('supprime une session sans toucher aux autres', async () => {
    const a = newHash();
    const b = newHash();
    await store.create(a, userId, 2 * HOUR, 24 * HOUR);
    await store.create(b, userId, 2 * HOUR, 24 * HOUR);
    await store.delete(a);
    await store.delete(a); // idempotent
    expect(await store.findValid(a)).toBeNull();
    expect(await store.findValid(b)).not.toBeNull();
  });

  it('purge uniquement les sessions au plafond dépassé', async () => {
    const old = newHash();
    const idle = newHash();
    await store.create(old, userId, 2 * HOUR, 24 * HOUR);
    await store.create(idle, userId, 2 * HOUR, 24 * HOUR);
    await setTimes(old, '-2 hours', '-1 minute');
    await setTimes(idle, '-1 minute', '5 hours');

    await store.purgeExpired();

    const rows = await dataSource.query<Array<{ id: string }>>(
      `SELECT id FROM sessions WHERE id = ANY($1)`,
      [[old, idle]],
    );
    expect(rows.map((r) => r.id)).toEqual([idle]);
  });

  it('la suppression d’un compte supprime ses sessions', async () => {
    const [{ id }] = await dataSource.query<Array<{ id: string }>>(
      `INSERT INTO user_accounts (first_name, last_name, email, password_hash, status)
       VALUES ('Tmp', 'User', 'tmp.sessions@itest.local', 'x', 'ALUMNI')
       RETURNING id`,
    );
    const a = newHash();
    const b = newHash();
    await store.create(a, Number(id), 2 * HOUR, 24 * HOUR);
    await store.create(b, Number(id), 2 * HOUR, 24 * HOUR);

    await dataSource.query('DELETE FROM user_accounts WHERE id = $1', [id]);

    expect(await store.findValid(a)).toBeNull();
    expect(await store.findValid(b)).toBeNull();
  });
});
