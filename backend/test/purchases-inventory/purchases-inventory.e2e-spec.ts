import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import { Prisma, Role, PurchaseOrderStatus } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('Purchases, Inventory Batches & FEFO (Phase 6 e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string };
  let weigherUser: { id: string; username: string };
  let cashierUser: { id: string; username: string };

  let adminCookie: string;
  let weigherCookie: string;
  let cashierCookie: string;

  let testCategory: { id: string; name: string };
  let testSupplier: { id: string; name: string; code: string };
  let testProduct1: { id: string; name: string; sku: string };
  let testProduct2: { id: string; name: string; sku: string };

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
        username: `admin_p6_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Phase 6 Admin',
        isActive: true,
      },
    });

    weigherUser = await prisma.user.create({
      data: {
        username: `weigher_p6_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Phase 6 Weigher',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p6_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Phase 6 Cashier',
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

    // Create shared category, supplier, and products
    testCategory = await prisma.category.create({
      data: {
        name: `P6 Cat ${ts}`,
        description: 'Category for Phase 6 tests',
      },
    });

    testSupplier = await prisma.supplier.create({
      data: {
        name: `P6 Supplier ${ts}`,
        code: `SUP-P6-${ts}`,
        leadTimeDays: 2,
      },
    });

    testProduct1 = await prisma.product.create({
      data: {
        name: `P6 Product 1 ${ts}`,
        sku: `SKU-P6-A-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 120.0,
        purchaseCost: 80.0,
        shelfLifeDays: 5,
        minStockKg: 10.0,
        safetyStockKg: 15.0,
      },
    });

    testProduct2 = await prisma.product.create({
      data: {
        name: `P6 Product 2 ${ts}`,
        sku: `SKU-P6-B-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 200.0,
        purchaseCost: 150.0,
        shelfLifeDays: 8,
        minStockKg: 5.0,
        safetyStockKg: 10.0,
      },
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Purchase Order Management (FR-021)', () => {
    let createdPoId: string;
    let poItemId1: string;
    let poItemId2: string;

    it('should reject unauthenticated request with 401', async () => {
      await request(app.getHttpServer())
        .post('/v1/purchases')
        .set(CSRF_HEADER)
        .send({
          supplierId: testSupplier.id,
          items: [{ productId: testProduct1.id, orderedQtyKg: 20, unitCost: 80 }],
        })
        .expect(401);
    });

    it('should deny WEIGHER and CASHIER roles with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post('/v1/purchases')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({
          supplierId: testSupplier.id,
          items: [{ productId: testProduct1.id, orderedQtyKg: 20, unitCost: 80 }],
        })
        .expect(403);

      await request(app.getHttpServer())
        .post('/v1/purchases')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({
          supplierId: testSupplier.id,
          items: [{ productId: testProduct1.id, orderedQtyKg: 20, unitCost: 80 }],
        })
        .expect(403);
    });

    it('should allow ADMIN to create a Purchase Order in DRAFT status', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/purchases')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          supplierId: testSupplier.id,
          notes: 'Initial test purchase order',
          items: [
            { productId: testProduct1.id, orderedQtyKg: 25.5, unitCost: 80.0 },
            { productId: testProduct2.id, orderedQtyKg: 10.0, unitCost: 150.0 },
          ],
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.poNumber).toMatch(/^PO-\d+-\d+$/);
      expect(res.body.status).toBe(PurchaseOrderStatus.DRAFT);
      // Total cost: 25.5 * 80 + 10 * 150 = 2040 + 1500 = 3540.00
      expect(Number(res.body.totalCost)).toBe(3540);
      expect(res.body.items).toHaveLength(2);

      createdPoId = res.body.id;
      poItemId1 = res.body.items[0].id;
      poItemId2 = res.body.items[1].id;
    });

    it('should retrieve purchase orders with filtering', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/purchases?supplierId=${testSupplier.id}&status=${PurchaseOrderStatus.DRAFT}`)
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].supplier.id).toBe(testSupplier.id);
    });

    it('should retrieve a specific purchase order by ID', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/purchases/${createdPoId}`)
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.id).toBe(createdPoId);
      expect(res.body.items).toHaveLength(2);
    });

    it('should transition status from DRAFT to ORDERED', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/v1/purchases/${createdPoId}/status`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ status: PurchaseOrderStatus.ORDERED, notes: 'Sent to supplier' })
        .expect(200);

      expect(res.body.status).toBe(PurchaseOrderStatus.ORDERED);
      expect(res.body.orderedAt).toBeDefined();
    });
  });

  describe('2. Delivery Receiving & Batch Generation (FR-022, FR-023)', () => {
    let activePoId: string;
    let activePoItem1Id: string;
    let activePoItem2Id: string;
    const testReceiveKey = `RCV-KEY-${randomUUID()}`;

    beforeAll(async () => {
      const poRes = await request(app.getHttpServer())
        .post('/v1/purchases')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          supplierId: testSupplier.id,
          items: [
            { productId: testProduct1.id, orderedQtyKg: 30.0, unitCost: 80.0 },
            { productId: testProduct2.id, orderedQtyKg: 20.0, unitCost: 150.0 },
          ],
        });

      activePoId = poRes.body.id;
      activePoItem1Id = poRes.body.items[0].id;
      activePoItem2Id = poRes.body.items[1].id;

      // Mark ORDERED
      await request(app.getHttpServer())
        .patch(`/v1/purchases/${activePoId}/status`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ status: PurchaseOrderStatus.ORDERED });
    });

    it('should receive partial delivery, create batches and movements, and set status to PARTIALLY_RECEIVED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/purchases/${activePoId}/receive`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          receiveKey: testReceiveKey,
          notes: 'Received partial batch of Product 1',
          items: [
            {
              purchaseOrderItemId: activePoItem1Id,
              receivedQtyKg: 15.0,
              unitCost: 80.0,
            },
          ],
        })
        .expect(200);

      expect(res.body.purchaseOrder.status).toBe(PurchaseOrderStatus.PARTIALLY_RECEIVED);
      expect(res.body.batches).toHaveLength(1);
      expect(Number(res.body.batches[0].receivedQtyKg)).toBe(15.0);
      expect(Number(res.body.batches[0].remainingQtyKg)).toBe(15.0);
      expect(res.body.batches[0].batchNumber).toMatch(/^BATCH-/);

      // Verify InventoryMovement was created
      const movements = await prisma.inventoryMovement.findMany({
        where: { batchId: res.body.batches[0].id },
      });
      expect(movements).toHaveLength(1);
      expect(movements[0].movementType).toBe('RECEIPT');
      expect(Number(movements[0].quantityKg)).toBe(15.0);
    });

    it('should reject duplicate delivery submission with same receiveKey (Idempotency)', async () => {
      await request(app.getHttpServer())
        .post(`/v1/purchases/${activePoId}/receive`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          receiveKey: testReceiveKey, // DUPLICATE KEY
          items: [
            {
              purchaseOrderItemId: activePoItem1Id,
              receivedQtyKg: 15.0,
            },
          ],
        })
        .expect(409);
    });

    it('should complete remaining delivery and update status to RECEIVED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/purchases/${activePoId}/receive`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          receiveKey: `RCV-KEY-${randomUUID()}`,
          notes: 'Received remaining goods',
          items: [
            {
              purchaseOrderItemId: activePoItem1Id,
              receivedQtyKg: 15.0,
            },
            {
              purchaseOrderItemId: activePoItem2Id,
              receivedQtyKg: 20.0,
            },
          ],
        })
        .expect(200);

      expect(res.body.purchaseOrder.status).toBe(PurchaseOrderStatus.RECEIVED);
      expect(res.body.purchaseOrder.receivedAt).toBeDefined();
    });
  });

  describe('3. Stock on Hand & Batches (FR-025, FR-026)', () => {
    it('should return aggregated stock on hand per product', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/inventory/stock?search=${testProduct1.sku}`)
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveLength(1);
      const stock = res.body[0];
      expect(stock.productId).toBe(testProduct1.id);
      expect(Number(stock.usableStockKg)).toBe(30.0);
      expect(stock.activeBatchesCount).toBe(2);
    });

    it('should return batches list with computed statuses and expiry countdowns', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/inventory/batches?productId=${testProduct1.id}`)
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      const batch = res.body.data[0];
      expect(batch.batchNumber).toBeDefined();
      expect(batch.batchStatus).toBe('ACTIVE');
      expect(batch.daysUntilExpiry).toBeGreaterThan(0);
    });
  });

  describe('4. FEFO Consumption Engine (FR-027)', () => {
    let fefoProduct: { id: string };
    let earlyBatchId: string;
    let lateBatchId: string;

    beforeAll(async () => {
      const prod = await prisma.product.create({
        data: {
          name: `FEFO Test Veg ${randomUUID().slice(0, 8)}`,
          sku: `SKU-FEFO-${randomUUID().slice(0, 8)}`,
          categoryId: testCategory.id,
          sellingPrice: 150.0,
          purchaseCost: 90.0,
          shelfLifeDays: 10,
        },
      });
      fefoProduct = prod;

      // Batch 1: Expiring in 2 days (Earliest)
      const b1 = await prisma.inventoryBatch.create({
        data: {
          batchNumber: `BATCH-EARLY-${randomUUID().slice(0, 6)}`,
          productId: prod.id,
          receivedQtyKg: 10.0,
          remainingQtyKg: 10.0,
          unitCost: 85.0,
          expiryDate: new Date(Date.now() + 86400000 * 2),
        },
      });
      earlyBatchId = b1.id;

      // Batch 2: Expiring in 7 days (Later)
      const b2 = await prisma.inventoryBatch.create({
        data: {
          batchNumber: `BATCH-LATE-${randomUUID().slice(0, 6)}`,
          productId: prod.id,
          receivedQtyKg: 15.0,
          remainingQtyKg: 15.0,
          unitCost: 95.0,
          expiryDate: new Date(Date.now() + 86400000 * 7),
        },
      });
      lateBatchId = b2.id;
    });

    it('should preview FEFO allocation prioritizing earliest expiring batch', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/inventory/fefo/preview')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: fefoProduct.id,
          quantityKg: 14.0,
        })
        .expect(200);

      expect(res.body.allocations).toHaveLength(2);
      // Batch 1 (Early): full 10kg allocated
      expect(res.body.allocations[0].batchId).toBe(earlyBatchId);
      expect(Number(res.body.allocations[0].allocatedQtyKg)).toBe(10.0);
      // Batch 2 (Late): remaining 4kg allocated
      expect(res.body.allocations[1].batchId).toBe(lateBatchId);
      expect(Number(res.body.allocations[1].allocatedQtyKg)).toBe(4.0);

      // Total cost: 10 * 85 + 4 * 95 = 850 + 380 = 1230
      expect(Number(res.body.totalCost)).toBe(1230);
    });

    it('should reject preview if requested quantity exceeds unexpired stock', async () => {
      await request(app.getHttpServer())
        .post('/v1/inventory/fefo/preview')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: fefoProduct.id,
          quantityKg: 50.0, // Exceeds 25.0kg total
        })
        .expect(400);
    });
  });

  describe('5. Stock Adjustment (FR-028)', () => {
    it('should require a mandatory reason for stock adjustment', async () => {
      await request(app.getHttpServer())
        .post('/v1/inventory/adjust')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct1.id,
          quantityKg: -2.0,
          reason: '', // EMPTY REASON
        })
        .expect(400);
    });

    it('should successfully deduct stock using FEFO with mandatory reason and create ADJUSTMENT movement', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/inventory/adjust')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct1.id,
          quantityKg: -3.5,
          reason: 'Routine physical count adjustment',
        })
        .expect(200);

      expect(res.body.movement).toBeDefined();
      expect(res.body.movement.movementType).toBe('ADJUSTMENT');
      expect(Number(res.body.movement.quantityKg)).toBe(3.5);
      expect(res.body.movement.notes).toContain('[DECREASE]');
    });

    it('should successfully increase stock and create new adjustment batch with provenance', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/inventory/adjust')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct1.id,
          quantityKg: 5.0,
          reason: 'Found extra unopened crates in cold room',
        })
        .expect(200);

      expect(res.body.movement).toBeDefined();
      expect(res.body.movement.movementType).toBe('ADJUSTMENT');
      expect(Number(res.body.movement.quantityKg)).toBe(5.0);
      expect(res.body.movement.notes).toContain('[INCREASE]');
    });
  });

  describe('6. Stock Reconciliation (FR-029)', () => {
    it('should report MATCH status when batch stock equals movement algebraic sum', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/inventory/reconciliation?productId=${testProduct1.id}`)
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.details).toHaveLength(1);
      const detail = res.body.details[0];
      expect(detail.status).toBe('MATCH');
      expect(Number(detail.discrepancyKg)).toBe(0);
    });
  });
});

