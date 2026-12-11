import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { CurrentUser } from '../src/features/auth/infrastructure/decorators';
import type { AuthenticatedUser } from '../src/features/auth/domain/authenticated-user';
import { applyTestAuth } from './support/test-auth';

@Controller('whoami')
class WhoAmIController {
  @Get()
  whoAmI(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }
}

describe('helper test-auth (e2e minimal)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WhoAmIController],
    }).compile();
    app = moduleRef.createNestApplication();
    applyTestAuth(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('pose request.user depuis x-test-user-id', async () => {
    const res = await request(app.getHttpServer())
      .get('/whoami')
      .set('x-test-user-id', '7')
      .expect(200);
    expect(res.body).toEqual({ id: 7, isAdmin: false });
  });

  it('pose isAdmin depuis x-test-admin', async () => {
    const res = await request(app.getHttpServer())
      .get('/whoami')
      .set('x-test-user-id', '3')
      .set('x-test-admin', 'true')
      .expect(200);
    expect(res.body).toEqual({ id: 3, isAdmin: true });
  });

  it('401 sans en-tête de test (@CurrentUser exige un utilisateur)', async () => {
    await request(app.getHttpServer()).get('/whoami').expect(401);
  });

  it('ignore x-requesting-user-id', async () => {
    await request(app.getHttpServer())
      .get('/whoami')
      .set('x-requesting-user-id', '9')
      .expect(401);
  });
});
