import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { LabelStatus, MovementType, PaymentMethod, PaymentStatus, Role, SaleStatus } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('Cashier POS & Atomic Checkout (Phase 8 e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string };
  let cashier1User: { id: string; username: string };
  let cashier2User: { id: string; username: string };
  let weigherUser: { id: string; username: string };

  let adminCookie: string;
  let cashier1Cookie: string;
  let cashier2Cookie: string;
  let weigherCookie: string;

  let testCategory: { id: string; name: string };
  let testProduct: { id: string; name: string; sku: string; sellingPrice: any };
  let testBatch: { id: string; batchNumber: string };
  let testLabel1: { id: string; labelCode: string; totalAmount: any };
  let testLabel2: { id: string; labelCode: string; totalAmount: any };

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
        username: `admin_p8_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Phase 8 Admin',
        isActive: true,
      },
    });

    cashier1User = await prisma.user.create({
      data: {
        username: `cashier1_p8_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier One',
        isActive: true,
      },
    });

    cashier2User = await prisma.user.create({
      data: {
        username: `cashier2_p8_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Cashier Two',
        isActive: true,
      },
    });

    weigherUser = await prisma.user.create({
      data: {
        username: `weigher_p8_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Station Weigher',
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
    cashier1Cookie = await createSession(cashier1User.id);
    cashier2Cookie = await createSession(cashier2User.id);
    weigherCookie = await createSession(weigherUser.id);

    testCategory = await prisma.category.create({
      data: {
        name: `P8 Cat ${ts}`,
      },
    });

    testProduct = await prisma.product.create({
      data: {
        name: `P8 Cabbage ${ts}`,
        sku: `SKU-P8-CABBAGE-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 160.0,
        purchaseCost: 90.0,
        shelfLifeDays: 7,
      },
    });

    testBatch = await prisma.inventoryBatch.create({
      data: {
        batchNumber: `BATCH-P8-${ts}`,
        productId: testProduct.id,
        receivedQtyKg: 50.0,
        remainingQtyKg: 50.0,
        unitCost: 90.0,
        expiryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // unexpired
      },
    });

    testLabel1 = await prisma.weighingLabel.create({
      data: {
        labelCode: `LBL-P8-1-${ts}`,
        productId: testProduct.id,
        weightKg: 2.5,
        unitPrice: 160.0,
        totalAmount: 400.0, // 2.5 * 160
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdById: weigherUser.id,
      },
    });

    testLabel2 = await prisma.weighingLabel.create({
      data: {
        labelCode: `LBL-P8-2-${ts}`,
        productId: testProduct.id,
        weightKg: 1.25,
        unitPrice: 160.0,
        totalAmount: 200.0, // 1.25 * 160
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdById: weigherUser.id,
      },
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Security & RBAC Guarding (Deny-by-Default)', () => {
    it('should reject unauthenticated access to checkout with 401', async () => {
      await request(app.getHttpServer())
        .get('/v1/pos/checkout/active')
        .expect(401);
    });

    it('should deny WEIGHER role access to checkout with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(403);
    });
  });

  describe('2. Active Checkout & Cart Management', () => {
    let openSaleId: string;

    it('should create or retrieve active open checkout for cashier', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(200);

      expect(res.body).toHaveProperty('id');
      expect(res.body.status).toBe(SaleStatus.OPEN);
      expect(res.body.cashierId).toBe(cashier1User.id);
      expect(Number(res.body.totalAmount)).toBe(0);
      openSaleId = res.body.id;
    });

    it('should retrieve the active checkout via GET /v1/pos/checkout/active', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/pos/checkout/active')
        .set('Cookie', cashier1Cookie)
        .expect(200);

      expect(res.body).not.toBeNull();
      expect(res.body.id).toBe(openSaleId);
      expect(res.body.status).toBe(SaleStatus.OPEN);
    });

    it('should scan weighing label and add item to cart with reservation', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${openSaleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel1.labelCode })
        .expect(201);

      expect(res.body.items).toHaveLength(1);
      expect(Number(res.body.totalAmount)).toBe(400);

      // Verify DB reservation
      const updatedLabel = await prisma.weighingLabel.findUnique({
        where: { id: testLabel1.id },
      });
      expect(updatedLabel?.reservedBySaleId).toBe(openSaleId);
    });

    it('should reject scanning the same label twice in the cart with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${openSaleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel1.labelCode })
        .expect(409);
    });

    it('should reject another cashier trying to scan a reserved label with 409 Conflict', async () => {
      // Cashier 2 opens a sale
      const c2Checkout = await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', cashier2Cookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${c2Checkout.body.id}/items`)
        .set('Cookie', cashier2Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel1.labelCode })
        .expect(409);
    });

    it('should remove item from cart and release weighing label reservation', async () => {
      const checkout = await request(app.getHttpServer())
        .get('/v1/pos/checkout/active')
        .set('Cookie', cashier1Cookie)
        .expect(200);

      const itemId = checkout.body.items[0].id;

      const res = await request(app.getHttpServer())
        .delete(`/v1/pos/checkout/${openSaleId}/items/${itemId}`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(res.body.items).toHaveLength(0);
      expect(Number(res.body.totalAmount)).toBe(0);

      // Verify DB reservation is released
      const releasedLabel = await prisma.weighingLabel.findUnique({
        where: { id: testLabel1.id },
      });
      expect(releasedLabel?.reservedBySaleId).toBeNull();
    });

    it('should cancel checkout and mark sale CANCELLED', async () => {
      // Add label again
      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${openSaleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel1.labelCode })
        .expect(201);

      const cancelRes = await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${openSaleId}/cancel`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(cancelRes.body.status).toBe(SaleStatus.CANCELLED);

      // Verify label reservation released
      const label = await prisma.weighingLabel.findUnique({
        where: { id: testLabel1.id },
      });
      expect(label?.reservedBySaleId).toBeNull();
    });
  });

  describe('3. Atomic Payment & FEFO Inventory Consumption', () => {
    let saleId: string;
    const idempotencyKey = `idemp-p8-${Date.now()}`;

    beforeAll(async () => {
      // Create new open sale and add both test labels
      const saleRes = await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(200);

      saleId = saleRes.body.id;

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel1.labelCode })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: testLabel2.labelCode })
        .expect(201);
    });

    it('should reject payment if client amount does not match server calculation (400)', async () => {
      // Total should be 400 + 200 = 600
      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/pay`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({
          paymentMethod: PaymentMethod.CASH,
          amount: 550.0, // Fraudulent / incorrect amount
          idempotencyKey: `idemp-fraud-${Date.now()}`,
        })
        .expect(400);
    });

    it('should atomically complete payment with CASH, mark sale COMPLETED, labels SOLD, deduct FEFO batches', async () => {
      const initialBatch = await prisma.inventoryBatch.findUnique({
        where: { id: testBatch.id },
      });
      const initialQty = Number(initialBatch?.remainingQtyKg);

      const payRes = await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/pay`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({
          paymentMethod: PaymentMethod.CASH,
          amount: 600.0,
          idempotencyKey,
        })
        .expect(200);

      expect(payRes.body.status).toBe(SaleStatus.COMPLETED);
      expect(payRes.body.saleNumber).toMatch(/^SALE-\d{8}-\d{4}$/);
      expect(Number(payRes.body.totalAmount)).toBe(600);
      expect(payRes.body.payments).toHaveLength(1);
      expect(payRes.body.payments[0].paymentMethod).toBe(PaymentMethod.CASH);
      expect(payRes.body.payments[0].status).toBe(PaymentStatus.PAID);

      // Verify labels marked SOLD
      const [lbl1, lbl2] = await Promise.all([
        prisma.weighingLabel.findUnique({ where: { id: testLabel1.id } }),
        prisma.weighingLabel.findUnique({ where: { id: testLabel2.id } }),
      ]);
      expect(lbl1?.status).toBe(LabelStatus.SOLD);
      expect(lbl1?.saleId).toBe(saleId);
      expect(lbl2?.status).toBe(LabelStatus.SOLD);
      expect(lbl2?.saleId).toBe(saleId);

      // Verify FEFO batch stock reduction: 2.5 + 1.25 = 3.75 kg
      const updatedBatch = await prisma.inventoryBatch.findUnique({
        where: { id: testBatch.id },
      });
      expect(Number(updatedBatch?.remainingQtyKg)).toBe(initialQty - 3.75);

      // Verify InventoryMovements created
      const movements = await prisma.inventoryMovement.findMany({
        where: { referenceId: payRes.body.saleNumber },
      });
      expect(movements.length).toBeGreaterThanOrEqual(1);
      expect(movements[0].movementType).toBe(MovementType.SALE);
    });

    it('should return idempotent success on duplicate payment submission with same idempotencyKey', async () => {
      const retryRes = await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${saleId}/pay`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({
          paymentMethod: PaymentMethod.CASH,
          amount: 600.0,
          idempotencyKey, // exact same key
        })
        .expect(200);

      expect(retryRes.body.id).toBe(saleId);
      expect(retryRes.body.status).toBe(SaleStatus.COMPLETED);
    });
  });

  describe('4. Simulated Electronic Card Payment & Clear Labelling', () => {
    it('should complete checkout with SIMULATED card payment clearly labelled in payment notes', async () => {
      const ts = Date.now().toString().slice(-5);
      const newLabel = await prisma.weighingLabel.create({
        data: {
          labelCode: `LBL-SIM-${ts}`,
          productId: testProduct.id,
          weightKg: 1.0,
          unitPrice: 160.0,
          totalAmount: 160.0,
          status: LabelStatus.ACTIVE,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          createdById: weigherUser.id,
        },
      });

      const saleRes = await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(200);

      const simSaleId = saleRes.body.id;

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${simSaleId}/items`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: newLabel.labelCode })
        .expect(201);

      const payRes = await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${simSaleId}/pay`)
        .set('Cookie', cashier1Cookie)
        .set(CSRF_HEADER)
        .send({
          paymentMethod: PaymentMethod.SIMULATED,
          amount: 160.0,
          idempotencyKey: `idemp-sim-${ts}`,
          referenceNumber: 'SIM-AUTH-987654',
          notes: 'Test contactless simulated tap',
        })
        .expect(200);

      expect(payRes.body.status).toBe(SaleStatus.COMPLETED);
      expect(payRes.body.payments[0].paymentMethod).toBe(PaymentMethod.SIMULATED);
      expect(payRes.body.payments[0].notes).toContain('[SIMULATED PAYMENT]');
    });
  });

  describe('5. Cashier Shift Summary & IDOR Protection', () => {
    it('should restrict cashier sales history strictly to their own cashierId', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/pos/sales')
        .set('Cookie', cashier1Cookie)
        .expect(200);

      expect(res.body).toHaveProperty('items');
      for (const s of res.body.items) {
        expect(s.cashierId).toBe(cashier1User.id);
      }
    });

    it('should deny cashier viewing a sale belonging to another cashier (IDOR - 403 Forbidden)', async () => {
      // Cashier 2 creates a completed sale
      const ts = Date.now().toString().slice(-5);
      const c2Label = await prisma.weighingLabel.create({
        data: {
          labelCode: `LBL-C2-${ts}`,
          productId: testProduct.id,
          weightKg: 0.5,
          unitPrice: 160.0,
          totalAmount: 80.0,
          status: LabelStatus.ACTIVE,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          createdById: weigherUser.id,
        },
      });

      const c2Sale = await request(app.getHttpServer())
        .post('/v1/pos/checkout')
        .set('Cookie', cashier2Cookie)
        .set(CSRF_HEADER)
        .send({})
        .expect(200);

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${c2Sale.body.id}/items`)
        .set('Cookie', cashier2Cookie)
        .set(CSRF_HEADER)
        .send({ labelCode: c2Label.labelCode })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/v1/pos/checkout/${c2Sale.body.id}/pay`)
        .set('Cookie', cashier2Cookie)
        .set(CSRF_HEADER)
        .send({
          paymentMethod: PaymentMethod.CASH,
          amount: 80.0,
          idempotencyKey: `idemp-c2-${ts}`,
        })
        .expect(200);

      // Cashier 1 attempts to view Cashier 2's sale by ID
      await request(app.getHttpServer())
        .get(`/v1/pos/sales/${c2Sale.body.id}`)
        .set('Cookie', cashier1Cookie)
        .expect(403);

      // Admin can view Cashier 2's sale
      await request(app.getHttpServer())
        .get(`/v1/pos/sales/${c2Sale.body.id}`)
        .set('Cookie', adminCookie)
        .expect(200);
    });

    it('should calculate accurate Cash vs. Simulated Card shift summary', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/pos/shift')
        .set('Cookie', cashier1Cookie)
        .expect(200);

      expect(res.body).toHaveProperty('totalSalesCount');
      expect(Number(res.body.totalCashAmount)).toBeGreaterThan(0);
      expect(Number(res.body.totalSimulatedCardAmount)).toBeGreaterThan(0);
      expect(Number(res.body.totalSalesAmount)).toBe(
        Number(res.body.totalCashAmount) + Number(res.body.totalSimulatedCardAmount),
      );
    });
  });
});

