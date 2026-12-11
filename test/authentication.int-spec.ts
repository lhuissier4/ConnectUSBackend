import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { applyMigrations } from './support/apply-migrations';

/**
 * Parcours d'authentification contre le VRAI AppModule (guards globaux,
 * stockage Postgres, argon2, limiteur) et un Postgres éphémère.
 * Les expirations sont simulées en reculant les horodatages en base : la
 * validité est évaluée par l'horloge de Postgres, comme en production.
 */
describe('Authentification (intégration complète, AppModule + Postgres éphémère)', () => {
  let container: StartedPostgreSqlContainer;
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const ALICE = { email: 'alice.martin@connectus.fr', password: 'password' };
  const CLARA = { email: 'clara.leroy@connectus.fr', password: 'password' };

  const login = (credentials: object) =>
    request(app.getHttpServer()).post('/auth/login').send(credentials);

  /** Ouvre une session et renvoie l'en-tête `Cookie` à rejouer. */
  const openSession = async (credentials: object): Promise<string> => {
    const res = await login(credentials).expect(200);
    const setCookie = (res.headers['set-cookie'] as unknown as string[])[0];
    return setCookie.split(';')[0];
  };

  const userIdOf = async (email: string): Promise<number> => {
    const rows = await dataSource.query<Array<{ id: string }>>(
      'SELECT id FROM user_accounts WHERE email = $1',
      [email],
    );
    return Number(rows[0].id);
  };

  const shiftSession = (userId: number, expires: string, absolute: string) =>
    dataSource.query(
      `UPDATE sessions SET expires_at = now() + $2::interval,
                           absolute_expires_at = now() + $3::interval
        WHERE user_id = $1`,
      [userId, expires, absolute],
    );

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
    process.env.POSTGRES_HOST = container.getHost();
    process.env.POSTGRES_PORT = String(container.getPort());
    process.env.POSTGRES_USER = container.getUsername();
    process.env.POSTGRES_PASSWORD = container.getPassword();
    process.env.POSTGRES_DB = container.getDatabase();
    process.env.FRONT_ORIGIN = 'http://localhost:3000';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    await applyMigrations(dataSource);

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  it('login → route protégée → me : l’identité vient de la session', async () => {
    await request(app.getHttpServer()).get('/conversations').expect(401);

    const cookie = await openSession(ALICE);
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookie)
      .expect(200);

    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .set('x-requesting-user-id', '999')
      .expect(200);
    expect(me.body).toMatchObject({
      firstName: 'Alice',
      lastName: 'Martin',
      isAdmin: true,
    });
  });

  it('le jeton n’est jamais stocké en clair', async () => {
    const cookie = await openSession(CLARA);
    const token = cookie.split('=')[1];
    const rows = await dataSource.query<Array<{ id: string }>>(
      'SELECT id FROM sessions WHERE user_id = $1',
      [await userIdOf(CLARA.email)],
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((r) => r.id)).not.toContain(token);
    expect(rows.every((r) => /^[0-9a-f]{64}$/.test(r.id))).toBe(true);
  });

  it('deux sessions du même compte coexistent ; la déconnexion de l’une épargne l’autre', async () => {
    const first = await openSession(CLARA);
    const second = await openSession(CLARA);
    expect(first).not.toBe(second);

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', first)
      .expect(204);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', first)
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', second)
      .expect(200);
  });

  it('keepalive prolonge, mais les requêtes ordinaires ne prolongent pas', async () => {
    const bob = { email: 'bob.dupont@connectus.fr', password: 'password' };
    const cookie = await openSession(bob);
    const userId = await userIdOf(bob.email);
    const expiresAt = async () => {
      const rows = await dataSource.query<Array<{ expires_at: Date }>>(
        'SELECT expires_at FROM sessions WHERE user_id = $1',
        [userId],
      );
      return rows[0].expires_at.getTime();
    };

    await shiftSession(userId, '10 minutes', '20 hours');
    const before = await expiresAt();

    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookie)
      .expect(200);
    expect(await expiresAt()).toBe(before);

    await request(app.getHttpServer())
      .post('/auth/keepalive')
      .set('Cookie', cookie)
      .expect(204);
    expect(await expiresAt()).toBeGreaterThan(before + 60 * 60 * 1000);
  });

  it('expiration par inactivité : 401, et keepalive ne la ressuscite pas', async () => {
    const david = { email: 'david.moreau@connectus.fr', password: 'password' };
    const cookie = await openSession(david);
    await shiftSession(await userIdOf(david.email), '-1 minute', '10 hours');

    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/keepalive')
      .set('Cookie', cookie)
      .expect(401);
    await request(app.getHttpServer())
      .get('/conversations')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('plafond absolu : keepalive ne dépasse jamais les 24 h', async () => {
    const emma = { email: 'emma.bernard@connectus.fr', password: 'password' };
    const cookie = await openSession(emma);
    const userId = await userIdOf(emma.email);

    // Créée il y a ~23 h 30 : le plafond tombe dans 30 minutes.
    await shiftSession(userId, '10 minutes', '30 minutes');
    await request(app.getHttpServer())
      .post('/auth/keepalive')
      .set('Cookie', cookie)
      .expect(204);

    const [row] = await dataSource.query<
      Array<{ expires_at: Date; absolute_expires_at: Date }>
    >(
      'SELECT expires_at, absolute_expires_at FROM sessions WHERE user_id = $1',
      [userId],
    );
    expect(row.expires_at.getTime()).toBe(row.absolute_expires_at.getTime());

    // Plafond dépassé : refus, même si l'inactivité n'est pas atteinte.
    await shiftSession(userId, '1 hour', '-1 minute');
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('logout : 204, cookie effacé, accès refusé ensuite, et idempotent', async () => {
    const florian = {
      email: 'florian.petit@connectus.fr',
      password: 'password',
    };
    const cookie = await openSession(florian);

    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);
    expect((res.headers['set-cookie'] as unknown as string[])[0]).toContain(
      'Max-Age=0',
    );

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);
  });

  it('acceptation des CGU : statut avant/après, idempotence, version obsolète refusée', async () => {
    const cookie = await openSession(ALICE);
    const aliceId = await userIdOf(ALICE.email);

    const before = await request(app.getHttpServer())
      .get(`/users/${aliceId}/terms-status`)
      .set('Cookie', cookie)
      .expect(200);
    expect(before.body).toEqual({
      lastAcceptedVersion: null,
      currentVersion: 'v1',
      upToDate: false,
    });

    await request(app.getHttpServer())
      .post('/terms/accept')
      .set('Cookie', cookie)
      .send({ version: 'v99' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/terms/accept')
      .set('Cookie', cookie)
      .send({ version: 'v1' })
      .expect(204);
    await request(app.getHttpServer())
      .post('/terms/accept')
      .set('Cookie', cookie)
      .send({ version: 'v1' })
      .expect(204);

    const rows = await dataSource.query<unknown[]>(
      `SELECT 1 FROM terms_acceptances WHERE user_id = $1 AND version = 'v1'`,
      [aliceId],
    );
    expect(rows).toHaveLength(1);

    const after = await request(app.getHttpServer())
      .get(`/users/${aliceId}/terms-status`)
      .set('Cookie', cookie)
      .expect(200);
    expect(after.body).toEqual({
      lastAcceptedVersion: 'v1',
      currentVersion: 'v1',
      upToDate: true,
    });

    // Un non-administrateur ne consulte pas le statut d'un autre compte.
    const claraCookie = await openSession(CLARA);
    await request(app.getHttpServer())
      .get(`/users/${aliceId}/terms-status`)
      .set('Cookie', claraCookie)
      .expect(403);
  });

  it('suppression d’un compte : ses sessions disparaissent et leurs cookies donnent 401', async () => {
    const register = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        firstName: 'Jetable',
        lastName: 'Compte',
        email: 'jetable@itest.local',
        password: 'Secret123!',
        statusInSchool: 'ALUMNI',
        acceptedTermsVersion: 'v1',
      })
      .expect(201);
    expect(register.headers['set-cookie']).toBeUndefined();

    const cookie = await openSession({
      email: 'JETABLE@itest.local',
      password: 'Secret123!',
    });
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200);

    const { id } = register.body as { id: number };
    await dataSource.query('DELETE FROM user_accounts WHERE id = $1', [id]);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('429 après 5 échecs, même avec le bon mot de passe ; aucune session ouverte', async () => {
    const target = 'bob.dupont@connectus.fr';
    for (let i = 0; i < 5; i++) {
      await login({ email: target, password: 'faux' }).expect(401);
    }

    const blocked = await login({ email: target, password: 'password' }).expect(
      429,
    );
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.headers['set-cookie']).toBeUndefined();
  });
});
