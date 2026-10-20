import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, Logger } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Security Headers via helmet
  app.use(helmet());

  // Cookie parser for secure HttpOnly session tokens
  app.use(cookieParser());

  // Payload limits (100kb max to prevent DoS)
  app.use(json({ limit: '100kb' }));
  app.use(urlencoded({ extended: true, limit: '100kb' }));

  // CORS limited to configured FRONTEND_ORIGIN with credentials
  const frontendOrigin = configService.get<string>('FRONTEND_ORIGIN');
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || origin === frontendOrigin) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Idempotency-Key',
      'X-Request-ID',
    ],
  });

  // Global API Prefix / Versioning: /v1
  app.setGlobalPrefix('v1');

  // Global Validation Pipe: deny unrecognized fields, transform input types
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global Safe Exception Filter (sanitizes stack traces, assigns requestId)
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = configService.get<number>('PORT', 4000);
  await app.listen(port);
  logger.log(`AI FreshStock Backend running on port ${port} with prefix /v1`);
  logger.log(`CORS enabled for origin: ${frontendOrigin}`);
}

await bootstrap();
