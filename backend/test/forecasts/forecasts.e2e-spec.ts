import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('ML Demand Forecasting & Replenishment (Phase 10 e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string };
  let weigherUser: { id: string; username: string };
  let cashierUser: { id: string; username: string };

  let adminCookie: string;
  let weigherCookie: string;
  let cashierCookie: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(cookieParser());
    app.use(json({ limit: '100kb' }));
    app.use(urlencoded({ extended: true, limit: '100kb' }));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();
    prisma = app.get(PrismaService);

    const ts = Date.now().toString().slice(-6);

    const pwdHash = await argon2.hash('TestPassword123!', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    adminUser = await prisma.user.create({
      data: {
        username: `admin_p10_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Admin P10',
        isActive: true,
      },
    });

    weigherUser = await prisma.user.create({
      data: {
        username: `weigher_p10_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Weigher P10',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p10_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier P10',
        isActive: true,
      },
    });

    const createSession = async (userId: string) => {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await prisma.session.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
          ipAddress: '127.0.0.1',
          userAgent: 'vitest-test-agent',
        },
      });

      return `${SESSION_COOKIE_NAME}=${rawToken}`;
    };

    adminCookie = await createSession(adminUser.id);
    weigherCookie = await createSession(weigherUser.id);
    cashierCookie = await createSession(cashierUser.id);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Security & RBAC Access Controls', () => {
    it('should reject unauthenticated access to forecast run with 401', async () => {
      await request(app.getHttpServer())
        .post('/v1/forecasts/run')
        .set(CSRF_HEADER)
        .send({})
        .expect(401);
    });

    it('should deny WEIGHER role access to forecast run with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post('/v1/forecasts/run')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(403);
    });

    it('should deny CASHIER role access to forecast evaluation metrics with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/v1/forecasts/evaluation')
        .set('Cookie', cashierCookie)
        .expect(403);
    });
  });

  describe('2. Forecast Execution & Persistence', () => {
    let createdRunId: string;

    it('should retrieve verified ML model evaluation metrics', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/forecasts/evaluation')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveProperty('modelVersion');
      expect(res.body).toHaveProperty('testMetrics');
      expect(res.body.testMetrics).toHaveProperty('mae');
      expect(res.body.testMetrics).toHaveProperty('rmse');
      expect(res.body.testMetrics).toHaveProperty('wape');
      expect(res.body).toHaveProperty('baselineComparison');
    });

    it('should allow Admin to run day-ahead demand forecast and persist results', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/forecasts/run')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ targetDate: '2025-12-10' })
        .expect(200);

      expect(res.body).toHaveProperty('id');
      expect(res.body.status).toBe('COMPLETED');
      expect(res.body).toHaveProperty('results');
      expect(res.body.results.length).toBeGreaterThan(0);

      createdRunId = res.body.id;

      for (const item of res.body.results) {
        expect(Number(item.forecastedQtyKg)).toBeGreaterThanOrEqual(0);
        expect(Number(item.lowerBoundKg)).toBeGreaterThanOrEqual(0);
        expect(Number(item.upperBoundKg)).toBeGreaterThanOrEqual(Number(item.forecastedQtyKg));
        expect(item).toHaveProperty('product');
      }

      // Verify Audit Log was recorded
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          action: 'RUN_FORECAST',
          entity: 'ForecastRun',
          entityId: createdRunId,
        },
      });
      expect(auditLog).toBeDefined();
    });

    it('should retrieve latest forecast run', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/forecasts/latest')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('results');
      expect(res.body.results.length).toBeGreaterThan(0);
    });

    it('should retrieve paginated forecast runs list', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/forecasts/runs')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveProperty('items');
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body).toHaveProperty('meta');
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
    });
  });
});
