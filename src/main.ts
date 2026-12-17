import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cors from 'cors';
import type { Application, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { isPublicBrowserPath } from './common/cors-policy.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';

async function bootstrap(): Promise<Application> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  for (const key of ['MONGODB_URI', 'JWT_SECRET', 'CORS_ORIGINS'] as const) {
    if (!config.get<string>(key)) {
      throw new Error(`Missing required environment variable ${key}`);
    }
  }

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const origins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const dashboardCors = cors({
    origin(origin, callback) {
      callback(null, !origin || origins.includes(origin));
    },
    credentials: true,
  });
  const publicCors = cors({ origin: true });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (isPublicBrowserPath(req.path)) {
      publicCors(req, res, next);
      return;
    }
    dashboardCors(req, res, next);
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Figics API')
    .setDescription('Figics OS API. Phase 1 covers CRM and CMS.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
  app.enableShutdownHooks();

  if (process.env.VERCEL) {
    await app.init();
  } else {
    const port = Number(config.get<string>('PORT') ?? 4100);
    await app.listen(port);
  }
  return app.getHttpAdapter().getInstance();
}

export default await bootstrap();
