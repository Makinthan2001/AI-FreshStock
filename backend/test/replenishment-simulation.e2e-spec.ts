import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { describe, beforeAll, afterAll, it, expect } from 'vitest';
import { Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../src/common/guards/auth.guard.js';

describe('Replenishment & Simulation API Endpoints (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string };
  let cashierUser: { id: string; username: string };
  let adminCookie: string;
  let cashierCookie: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(cookieParser());
    app.use(json({ limit: '100kb' }));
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

    // Create test admin and cashier users
    const ts = Date.now();
    const pwdHash = await argon2.hash('TestAdmin@123', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    adminUser = await prisma.user.create({
      data: {
        username: `admin_p11_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Admin Phase 11',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p11_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier Phase 11',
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
    cashierCookie = await createSession(cashierUser.id);
  });

  afterAll(async () => {
    // Cleanup sessions and users created for this test
    if (prisma) {
      if (adminUser?.id) {
        await prisma.session.deleteMany({ where: { userId: adminUser.id } }).catch(() => {});
        await prisma.user.delete({ where: { id: adminUser.id } }).catch(() => {});
      }
      if (cashierUser?.id) {
        await prisma.session.deleteMany({ where: { userId: cashierUser.id } }).catch(() => {});
        await prisma.user.delete({ where: { id: cashierUser.id } }).catch(() => {});
      }
    }
    await app.close();
  });

  describe('Security & RBAC Enforcement (Deny-by-Default)', () => {
    it('rejects unauthenticated POST /v1/replenishment/generate with 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/replenishment/generate')
        .set(CSRF_HEADER)
        .send({})
        .expect(401);

      expect(res.body).toHaveProperty('statusCode', 401);
    });

    it('rejects Cashier role on POST /v1/replenishment/generate with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/replenishment/generate')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(403);

      expect(res.body).toHaveProperty('statusCode', 403);
    });

    it('rejects Cashier role on POST /v1/simulation/run with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/simulation/run')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(403);

      expect(res.body).toHaveProperty('statusCode', 403);
    });
  });

  describe('Admin Business Workflows', () => {
    it('allows Admin to generate replenishment recommendations and view them', async () => {
      const generateRes = await request(app.getHttpServer())
        .post('/v1/replenishment/generate')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          reviewPeriodDays: 1,
        })
        .expect(200);

      expect(generateRes.body).toHaveProperty('success', true);
      expect(generateRes.body).toHaveProperty('recommendations');
      expect(Array.isArray(generateRes.body.recommendations)).toBe(true);

      const listRes = await request(app.getHttpServer())
        .get('/v1/replenishment/recommendations')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(listRes.body).toHaveProperty('data');
      expect(listRes.body).toHaveProperty('meta');
      expect(listRes.body.data.length).toBeGreaterThan(0);

      // Verify formula breakdown fields exist on returned recommendations
      const sample = listRes.body.data[0];
      expect(sample).toHaveProperty('recommendedQtyKg');
      expect(sample).toHaveProperty('currentStockKg');
      expect(sample).toHaveProperty('explanation');
      expect(sample.explanation.toLowerCase()).toContain('recommended order quantity is');
    });

    it('allows Admin to run a strategy simulation and retrieves results clearly labelled SIMULATED', async () => {
      const simRes = await request(app.getHttpServer())
        .post('/v1/simulation/run')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          horizonDays: 14,
          dailyBudgetLkr: 20000,
        })
        .expect(200);

      expect(simRes.body).toHaveProperty('isSimulated', true);
      expect(simRes.body.simulationDisclaimer).toContain('SIMULATED');
      expect(simRes.body).toHaveProperty('strategies');
      expect(simRes.body.strategies).toHaveProperty('strategyA');
      expect(simRes.body.strategies).toHaveProperty('strategyB');
      expect(simRes.body.strategies).toHaveProperty('strategyC');
      expect(simRes.body.strategies).toHaveProperty('strategyD');

      // Verify Strategy C metrics
      const stratC = simRes.body.strategies.strategyC;
      expect(stratC.isSimulated).toBe(true);
      expect(stratC).toHaveProperty('totalRevenue');
      expect(stratC).toHaveProperty('grossProfit');
      expect(stratC).toHaveProperty('totalWastageCost');
      expect(stratC).toHaveProperty('serviceLevelPct');

      // Query latest simulation
      const latestRes = await request(app.getHttpServer())
        .get('/v1/simulation/latest')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(latestRes.body).toHaveProperty('id', simRes.body.id);
      expect(latestRes.body.results.length).toBe(4);
    });
  });
});
