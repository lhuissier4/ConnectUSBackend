import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AUTH_CONFIG, AuthConfig } from './features/auth/auth.config';
import { SessionIoAdapter } from './features/auth/infrastructure/session-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // IP réelle derrière un répartiteur de charge (limitation des connexions).
  app.set('trust proxy', app.get<AuthConfig>(AUTH_CONFIG).trustProxy);

  // Origines et cookies Socket.IO explicites (FRONT_ORIGIN), plus de `origin: '*'`.
  app.useWebSocketAdapter(new SessionIoAdapter(app));

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  await app.init();

  const configService = app.get(ConfigService);
  const port = Number(
    configService.get<string>('API_BACKEND_PORT') ??
      process.env.API_BACKEND_PORT ??
      3000,
  );
  console.log(`Le serveur tourne sur le port ${port}`);

  await app.listen(port);
}

void bootstrap();
