import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { json } from 'express';
import { AppModule } from './../src/app.module.js';
import { AllExceptionsFilter } from './../src/common/filters/all-exceptions.filter.js';

describe('AI FreshStock Backend Foundation (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Provide test environment variables
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/test_db';
    process.env.SESSION_SECRET = 'a_very_long_secure_secret_with_at_least_32_characters';
    process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
    process.env.ML_SERVICE_URL = 'http://localhost:8000';
    process.env.ML_SERVICE_KEY = 'test_internal_key';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(json({ limit: '100kb' }));
    app.enableCors({
      origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ) => {
        if (!origin || origin === 'http://localhost:3000') {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /v1/health returns 200 and liveness payload', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health').expect(200);

    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('service', 'ai-freshstock-backend');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('GET /v1/health/ready returns 200 and readiness status', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health/ready').expect(200);

    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body.checks).toHaveProperty('system', 'healthy');
  });

  it('Unknown route returns safe 404 without leaking internal traces', async () => {
    const res = await request(app.getHttpServer()).get('/v1/non-existent-route').expect(404);

    expect(res.body).toHaveProperty('statusCode', 404);
    expect(res.body).toHaveProperty('error', 'Not Found');
    expect(res.body).toHaveProperty('requestId');
    expect(res.body).not.toHaveProperty('stack');
  });

  it('Oversized body is rejected (payload > 100kb)', async () => {
    // Generate a payload larger than 100kb (e.g. 110kb)
    const largePayload = { data: 'A'.repeat(115 * 1024) };

    const res = await request(app.getHttpServer())
      .post('/v1/health')
      .send(largePayload)
      .expect(413);

    expect(res.body).toHaveProperty('statusCode', 413);
  });

  it('Disallowed origin is not echoed in CORS header', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/health')
      .set('Origin', 'http://malicious-site.com');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('Allowed origin is echoed in CORS header with credentials', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/health')
      .set('Origin', 'http://localhost:3000');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
