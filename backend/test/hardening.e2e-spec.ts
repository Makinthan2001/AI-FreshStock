import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json } from 'express';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { describe, beforeAll, afterAll, it, expect } from 'vitest';
import { PaymentMethod, Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../src/common/guards/auth.guard.js';

describe('Phase 13 Security Hardening, Concurrency & Abuse Suite (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string };
  let weigherA: { id: string };
  let weigherB: { id: string };
  let cashierA: { id: string };
  let cashierB: { id: string };

  let adminCookie: string;
  let weigherACookie: string;
  let weigherBCookie: string;
  let cashierACookie: string;
  let cashierBCookie: string;

  let testCategory: { id: string };
  let testProduct: { id: string };
  let testBatch: { id: string };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(helmet());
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
    const pwdHash = await argon2.hash('HardeningTest@123', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    adminUser = await prisma.user.create({
      data: {
        username: `admin_h_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Hardening Admin',
        isActive: true,
      },
    });
    weigherA = await prisma.user.create({
      data: {
        username: `weigher_a_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Weigher A',
        isActive: true,
      },
    });
    weigherB = await prisma.user.create({
      data: {
        username: `weigher_b_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Weigher B',
        isActive: true,
      },
    });
    cashierA = await prisma.user.create({
      data: {
        username: `cashier_a_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier A',
        isActive: true,
      },
    });
    cashierB = await prisma.user.create({
      data: {
        username: `cashier_b_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier B',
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
          userAgent: 'vitest-hardening',
        },
      });
      return `${SESSION_COOKIE_NAME}=${rawToken}`;
    };

    adminCookie = await createSession(adminUser.id);
    weigherACookie = await createSession(weigherA.id);
    weigherBCookie = await createSession(weigherB.id);
    cashierACookie = await createSession(cashierA.id);
    cashierBCookie = await createSession(cashierB.id);

    testCategory = await prisma.category.create({
      data: {
        name: `Hardening Cat ${ts}`,
        description: 'Temp test category',
      },
    });

    testProduct = await prisma.product.create({
      data: {
        name: `Hardening Veg ${ts}`,
        sku: `HRD-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 400.0,
        purchaseCost: 250.0,
        shelfLifeDays: 7,
        safetyStockKg: 2,
        minStockKg: 5,
        isActive: true,
      },
    });

    testBatch = await prisma.inventoryBatch.create({
      data: {
        batchNumber: `B-HRD-${ts}`,
        productId: testProduct.id,
        receivedQtyKg: 50,
        remainingQtyKg: 50,
        unitCost: 250.0,
        expiryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.saleItem.deleteMany({ where: { productId: testProduct?.id } }).catch(() => {});
      await prisma.weighingLabel.deleteMany({ where: { productId: testProduct?.id } }).catch(() => {});
      await prisma.inventoryMovement.deleteMany({ where: { productId: testProduct?.id } }).catch(() => {});
      await prisma.inventoryBatch.deleteMany({ where: { productId: testProduct?.id } }).catch(() => {});
      await prisma.priceHistory.deleteMany({ where: { productId: testProduct?.id } }).catch(() => {});
      await prisma.product.deleteMany({ where: { id: testProduct?.id } }).catch(() => {});
      await prisma.category.deleteMany({ where: { id: testCategory?.id } }).catch(() => {});
      for (const u of [adminUser, weigherA, weigherB, cashierA, cashierB]) {
        if (u?.id) {
          await prisma.payment.deleteMany({ where: { sale: { cashierId: u.id } } }).catch(() => {});
          await prisma.sale.deleteMany({ where: { cashierId: u.id } }).catch(() => {});
          await prisma.session.deleteMany({ where: { userId: u.id } }).catch(() => {});
          await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
        }
      }
    }
    await app.close();
  });

  it('Security Headers & Error Shape: includes Helmet headers and safe JSON errors without stack traces', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/non-existent-hardening-check')
      .expect(404);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.body).toHaveProperty('statusCode', 404);
    expect(res.body).toHaveProperty('requestId');
    expect(res.body).not.toHaveProperty('stack');
  });

  it('T-016 (IDOR on Labels): Weigher B cannot access or reprint Weigher A label', async () => {
    const labelRes = await request(app.getHttpServer())
      .post('/v1/weighing/labels')
      .set('Cookie', weigherACookie)
      .set(CSRF_HEADER)
      .send({ productId: testProduct.id, weightKg: 1.5 })
      .expect(201);

    const labelId = labelRes.body.id;

    // Weigher B attempts GET by ID -> 403 or 404
    const getOther = await request(app.getHttpServer())
      .get(`/v1/weighing/labels/${labelId}`)
      .set('Cookie', weigherBCookie);
    expect([403, 404]).toContain(getOther.status);

    // Weigher B attempts reprint -> 403 or 404
    const reprintOther = await request(app.getHttpServer())
      .post(`/v1/weighing/labels/${labelId}/reprint`)
      .set('Cookie', weigherBCookie)
      .set(CSRF_HEADER)
      .send({ reason: 'Unauthorized reprint test' });
    expect([403, 404]).toContain(reprintOther.status);
  });

  it('T-006 (POS Concurrency Race): Two cashiers scanning the same QR label in parallel -> exactly one 201 and one 409', async () => {
    const labelRes = await request(app.getHttpServer())
      .post('/v1/weighing/labels')
      .set('Cookie', weigherACookie)
      .set(CSRF_HEADER)
      .send({ productId: testProduct.id, weightKg: 2.0 })
      .expect(201);

    const labelCode = labelRes.body.labelCode;

    const checkoutA = await request(app.getHttpServer())
      .post('/v1/pos/checkout')
      .set('Cookie', cashierACookie)
      .set(CSRF_HEADER)
      .send({})
      .expect(200);

    const checkoutB = await request(app.getHttpServer())
      .post('/v1/pos/checkout')
      .set('Cookie', cashierBCookie)
      .set(CSRF_HEADER)
      .send({})
      .expect(200);

    const [resA, resB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/v1/pos/checkout/${checkoutA.body.id}/items`)
        .set('Cookie', cashierACookie)
        .set(CSRF_HEADER)
        .send({ labelCode }),
      request(app.getHttpServer())
        .post(`/v1/pos/checkout/${checkoutB.body.id}/items`)
        .set('Cookie', cashierBCookie)
        .set(CSRF_HEADER)
        .send({ labelCode }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const saleItems = await prisma.saleItem.findMany({
      where: { labelId: labelRes.body.id },
    });
    expect(saleItems.length).toBe(1);
  });

  it('T-007 (Payment Idempotency Race): Parallel payment calls with identical Idempotency-Key deduct stock only once', async () => {
    const labelRes = await request(app.getHttpServer())
      .post('/v1/weighing/labels')
      .set('Cookie', weigherACookie)
      .set(CSRF_HEADER)
      .send({ productId: testProduct.id, weightKg: 2.5 })
      .expect(201);

    const checkoutRes = await request(app.getHttpServer())
      .post('/v1/pos/checkout')
      .set('Cookie', cashierACookie)
      .set(CSRF_HEADER)
      .send({})
      .expect(200);

    const saleId = checkoutRes.body.id;

    const addRes = await request(app.getHttpServer())
      .post(`/v1/pos/checkout/${saleId}/items`)
      .set('Cookie', cashierACookie)
      .set(CSRF_HEADER)
      .send({ labelCode: labelRes.body.labelCode })
      .expect(201);

    const exactSaleTotal = Number(addRes.body.totalAmount);

    const batchBefore = await prisma.inventoryBatch.findUnique({
      where: { id: testBatch.id },
    });
    const remainingBefore = Number(batchBefore?.remainingQtyKg || 0);

    const idempotencyKey = `IDEMP-${randomUUID()}`;
    const payload = {
      paymentMethod: PaymentMethod.SIMULATED,
      amount: exactSaleTotal,
      idempotencyKey,
    };

    const [pay1, pay2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/pay`)
        .set('Cookie', cashierACookie)
        .set(CSRF_HEADER)
        .send(payload),
      request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/pay`)
        .set('Cookie', cashierACookie)
        .set(CSRF_HEADER)
        .send(payload),
    ]);

    expect([200, 400, 409]).toContain(pay1.status);
    expect([200, 400, 409]).toContain(pay2.status);
    expect([pay1.status, pay2.status]).toContain(200);

    const payments = await prisma.payment.findMany({
      where: { idempotencyKey },
    });
    expect(payments.length).toBe(1);

    const batchAfter = await prisma.inventoryBatch.findUnique({
      where: { id: testBatch.id },
    });
    const remainingAfter = Number(batchAfter?.remainingQtyKg || 0);
    const expectedDeducted = exactSaleTotal / 400.0;
    expect(remainingBefore - remainingAfter).toBeCloseTo(expectedDeducted, 3);
  });

  it('T-019 (Historical Price Integrity): Price change after label creation does not mutate existing label price', async () => {
    const labelRes = await request(app.getHttpServer())
      .post('/v1/weighing/labels')
      .set('Cookie', weigherACookie)
      .set(CSRF_HEADER)
      .send({ productId: testProduct.id, weightKg: 1.0 })
      .expect(201);

    expect(Number(labelRes.body.unitPrice)).toBe(400);

    // Admin updates product price to 450
    await request(app.getHttpServer())
      .patch(`/v1/products/${testProduct.id}/price`)
      .set('Cookie', adminCookie)
      .set(CSRF_HEADER)
      .send({
        sellingPrice: 450,
        purchaseCost: 260,
        reason: 'Market price adjustment test',
      })
      .expect(200);

    const fetchedLabel = await request(app.getHttpServer())
      .get(`/v1/weighing/labels/${labelRes.body.id}`)
      .set('Cookie', adminCookie)
      .expect(200);

    expect(Number(fetchedLabel.body.unitPrice)).toBe(400);
    expect(Number(fetchedLabel.body.totalAmount)).toBe(400);
  });
});
