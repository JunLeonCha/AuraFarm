import 'reflect-metadata';
import { type INestApplication, ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception/http-exception.filter.js';
import { settings, validateEnvironment } from './application/config.js';
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  const logger = new Logger('HTTP');
  app.use((request: Request, response: Response, next: NextFunction) => {
    const candidate = request.get('x-request-id');
    const requestId =
      candidate && /^[a-zA-Z0-9-]{1,80}$/.test(candidate)
        ? candidate
        : randomUUID();
    response.setHeader('x-request-id', requestId);
    if (/^\/api\/v1\/(?:auth|cart|orders|me|admin|checkout)/.test(request.path))
      response.setHeader('Cache-Control', 'private, no-store');
    const start = Date.now();
    response.on('finish', () =>
      logger.log(
        JSON.stringify({
          requestId,
          method: request.method,
          path: request.path,
          status: response.statusCode,
          durationMs: Date.now() - start,
        }),
      ),
    );
    next();
  });
  app.enableCors({
    origin: settings.webOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('AuraFarm API')
      .setDescription(
        'Boutique de démonstration — paiements Stripe test uniquement',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document);
}
export async function createApp(): Promise<INestApplication> {
  validateEnvironment();
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app);
  app.enableShutdownHooks();
  return app;
}
