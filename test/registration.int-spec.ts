import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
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
 * Parcours complet contre le VRAI AppModule et un Postgres éphémère :
 * vérifie le câblage réel (modules, factory du catalogue de CGU, hachage
 * argon2, transaction) que les tests e2e à ports mockés ne couvrent pas.
 */
describe('Inscription (intégration complète, AppModule + Postgres éphémère)', () => {
  let container: StartedPostgreSqlContainer;
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const payload = {
    firstName: 'Camille',
    lastName: 'Registre',
    email: 'camille.registre@itest.local',
    password: 'Secret123!',
    statusInSchool: 'STUDENT',
    studentClass: 'M1',
    acceptedTermsVersion: 'v1',
  };

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:18').start();
    process.env.POSTGRES_HOST = container.getHost();
    process.env.POSTGRES_PORT = String(container.getPort());
    process.env.POSTGRES_USER = container.getUsername();
    process.env.POSTGRES_PASSWORD = container.getPassword();
    process.env.POSTGRES_DB = container.getDatabase();

    // La config TypeORM est lue dans une factory au compile() : les variables
    // ci-dessus suffisent, même avec un import statique d'AppModule.
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    // Le schéma doit exister avant app.init() : certains services (reprise des
    // appels) interrogent la base au démarrage.
    dataSource = moduleRef.get(DataSource);
    await applyMigrations(dataSource);

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  it('GET /terms sert la version courante', async () => {
    const res = await request(app.getHttpServer()).get('/terms').expect(200);
    const body = res.body as { version: string; content: string };
    expect(body.version).toBe('v1');
    expect(body.content.length).toBeGreaterThan(0);
  });

  it('inscrit un utilisateur : haché argon2 en base, acceptation enregistrée', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send(payload)
      .expect(201);
    const { id } = res.body as { id: number };
    expect(typeof id).toBe('number');

    const users = await dataSource.query<Array<{ password_hash: string }>>(
      'SELECT password_hash FROM user_accounts WHERE id = $1',
      [id],
    );
    expect(users[0].password_hash).not.toBe(payload.password);
    expect(users[0].password_hash.startsWith('$argon2id$')).toBe(true);

    const acceptances = await dataSource.query<Array<{ version: string }>>(
      'SELECT version FROM terms_acceptances WHERE user_id = $1',
      [id],
    );
    expect(acceptances.map((a) => a.version)).toEqual(['v1']);

    const admins = await dataSource.query<unknown[]>(
      'SELECT 1 FROM account_admin_accesses WHERE account_id = $1',
      [id],
    );
    expect(admins).toHaveLength(0);
  });

  it('409 sur un second enregistrement avec le même email, sans acceptation en plus', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(payload)
      .expect(409);

    const [{ count }] = await dataSource.query<Array<{ count: string }>>(
      `SELECT COUNT(*) AS count FROM terms_acceptances ta
         JOIN user_accounts u ON u.id = ta.user_id WHERE u.email = $1`,
      [payload.email],
    );
    expect(count).toBe('1');
  });

  it('400 si la version des CGU n’est pas la version courante', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        ...payload,
        email: 'autre@itest.local',
        acceptedTermsVersion: 'v99',
      })
      .expect(400);
  });

  it('création par un admin : haché en base, aucune acceptation', async () => {
    // L'identité vient de la session : connexion d'Alice (administratrice du seed).
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'alice.martin@connectus.fr', password: 'password' })
      .expect(200);
    const cookie = (loginRes.headers['set-cookie'] as unknown as string[])[0];

    const res = await request(app.getHttpServer())
      .post('/users')
      .set('Cookie', cookie)
      .send({
        firstName: 'Nouvel',
        lastName: 'Admin',
        email: 'nouvel.admin@itest.local',
        password: 'Secret123!',
        statusInSchool: 'TEACHER',
        isAdmin: true,
      })
      .expect(201);
    const { id } = res.body as { id: number };

    const users = await dataSource.query<Array<{ password_hash: string }>>(
      'SELECT password_hash FROM user_accounts WHERE id = $1',
      [id],
    );
    expect(users[0].password_hash.startsWith('$argon2id$')).toBe(true);

    const acceptances = await dataSource.query<unknown[]>(
      'SELECT 1 FROM terms_acceptances WHERE user_id = $1',
      [id],
    );
    expect(acceptances).toHaveLength(0);

    const admins = await dataSource.query<unknown[]>(
      'SELECT 1 FROM account_admin_accesses WHERE account_id = $1',
      [id],
    );
    expect(admins).toHaveLength(1);
  });
});
