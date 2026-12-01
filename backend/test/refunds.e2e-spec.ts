import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { describe, beforeAll, afterAll, it, expect } from 'vitest';
import { Role, SaleStatus } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../src/common/guards/auth.guard.js';

describe('Refunds Module (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string };
  let cashierUser: { id: string };
  let weigherUser: { id: string };
  let adminCookie: string;
  let cashierCookie: string;
  let weigherCookie: string;
  let completedSale: { id: string };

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

    const ts = Date.now().toString().slice(-6);
    const pwdHash = await argon2.hash('RefundTest@123', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    adminUser = await prisma.user.create({
      data: { username: `admin_ref_${ts}`, passwordHash: pwdHash, role: Role.ADMIN, isActive: true },
    });
    cashierUser = await prisma.user.create({
      data: { username: `cashier_ref_${ts}`, passwordHash: pwdHash, role: Role.CASHIER, isActive: true },
    });
    weigherUser = await prisma.user.create({
      data: { username: `weigher_ref_${ts}`, passwordHash: pwdHash, role: Role.WEIGHER, isActive: true },
    });

    const createSession = async (userId: string) => {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      await prisma.session.create({
        data: { userId, tokenHash, expiresAt: new Date(Date.now() + 86400000) },
      });
      return `${SESSION_COOKIE_NAME}=${rawToken}`;
    };

    adminCookie = await createSession(adminUser.id);
    cashierCookie = await createSession(cashierUser.id);
    weigherCookie = await createSession(weigherUser.id);

    completedSale = await prisma.sale.create({
      data: {
        saleNumber: `SALE-REF-${ts}`,
        cashierId: cashierUser.id,
        status: SaleStatus.COMPLETED,
        subtotalAmount: 500,
        taxAmount: 0,
        totalAmount: 500,
        completedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.refund.deleteMany({ where: { saleId: completedSale?.id } }).catch(() => {});
      await prisma.sale.deleteMany({ where: { id: completedSale?.id } }).catch(() => {});
      for (const u of [adminUser, cashierUser, weigherUser]) {
        if (u?.id) {
          await prisma.session.deleteMany({ where: { userId: u.id } }).catch(() => {});
          await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
        }
      }
    }
    await app.close();
  });

  it('rejects WEIGHER access to /v1/refunds with 403', async () => {
    await request(app.getHttpServer())
      .get('/v1/refunds')
      .set('Cookie', weigherCookie)
      .expect(403);
  });

  it('T-011: rejects refund exceeding sale total with 422', async () => {
    await request(app.getHttpServer())
      .post('/v1/refunds')
      .set('Cookie', cashierCookie)
      .set(CSRF_HEADER)
      .send({
        saleId: completedSale.id,
        amount: 600,
        reason: 'Damaged tomatoes return test',
      })
      .expect(422);
  });

  it('allows CASHIER to request valid refund, blocks CASHIER approval (403), allows ADMIN approval', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/v1/refunds')
      .set('Cookie', cashierCookie)
      .set(CSRF_HEADER)
      .send({
        saleId: completedSale.id,
        amount: 200,
        reason: 'Customer returned bruised tomatoes',
      })
      .expect(201);

    const refundId = createRes.body.id;
    expect(createRes.body.status).toBe('REQUESTED');

    // Cashier cannot self-approve
    await request(app.getHttpServer())
      .patch(`/v1/refunds/${refundId}/approve`)
      .set('Cookie', cashierCookie)
      .set(CSRF_HEADER)
      .expect(403);

    // Admin approves
    const approveRes = await request(app.getHttpServer())
      .patch(`/v1/refunds/${refundId}/approve`)
      .set('Cookie', adminCookie)
      .set(CSRF_HEADER)
      .expect(200);

    expect(approveRes.body.status).toBe('APPROVED');
  });
});
