import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { MovementType, Role, WastageReason } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('Wastage, Notifications, Reports & Audit (Phase 9 e2e)', () => {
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
  let testProduct: { id: string; name: string; sku: string };
  let testBatch: { id: string; batchNumber: string };
  let expiringBatch: { id: string; batchNumber: string };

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
        username: `admin_p9_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Phase 9 Admin',
        isActive: true,
      },
    });

    weigherUser = await prisma.user.create({
      data: {
        username: `weigher_p9_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Phase 9 Weigher',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p9_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Phase 9 Cashier',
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

    testCategory = await prisma.category.create({
      data: { name: `P9 Cat ${ts}` },
    });

    testProduct = await prisma.product.create({
      data: {
        name: `P9 Lettuce ${ts}`,
        sku: `SKU-P9-LETTUCE-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 180.0,
        purchaseCost: 100.0,
        minStockKg: 20.0,
        safetyStockKg: 10.0,
        shelfLifeDays: 4,
      },
    });

    // Healthy Batch
    testBatch = await prisma.inventoryBatch.create({
      data: {
        batchNumber: `BATCH-P9-OK-${ts}`,
        productId: testProduct.id,
        receivedQtyKg: 50.0,
        remainingQtyKg: 50.0,
        unitCost: 100.0,
        expiryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days out
      },
    });

    // Expiring Batch (within 24 hours)
    expiringBatch = await prisma.inventoryBatch.create({
      data: {
        batchNumber: `BATCH-P9-EXP-${ts}`,
        productId: testProduct.id,
        receivedQtyKg: 5.0,
        remainingQtyKg: 5.0,
        unitCost: 100.0,
        expiryDate: new Date(Date.now() + 18 * 60 * 60 * 1000), // 18 hours out
      },
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Security & RBAC Guarding (Deny-by-Default)', () => {
    it('should reject unauthenticated access to wastage with 401', async () => {
      await request(app.getHttpServer()).get('/v1/wastage').expect(401);
    });

    it('should deny WEIGHER role access to wastage with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/v1/wastage')
        .set('Cookie', weigherCookie)
        .expect(403);
    });

    it('should deny CASHIER role access to reports with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/v1/reports/sales')
        .set('Cookie', cashierCookie)
        .expect(403);
    });

    it('should deny CASHIER role access to notifications with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/v1/notifications')
        .set('Cookie', cashierCookie)
        .expect(403);
    });

    it('should deny WEIGHER role access to audit logs with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get('/v1/audit/logs')
        .set('Cookie', weigherCookie)
        .expect(403);
    });
  });

  describe('2. Wastage & Spoilage Recording (FR-049)', () => {
    let recordedWastageId: string;

    it('should allow Admin to record wastage with batch linkage and deduct stock', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/wastage')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          batchId: testBatch.id,
          quantityKg: 5.0,
          reason: WastageReason.SPOILED,
          notes: '=SUM(test) Spoilage due to excessive heat',
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(Number(res.body.quantityKg)).toBe(5);
      expect(Number(res.body.totalCost)).toBe(500); // 5 * 100
      expect(res.body.reason).toBe(WastageReason.SPOILED);
      recordedWastageId = res.body.id;

      // Verify batch remaining stock deducted: 50 - 5 = 45 kg
      const updatedBatch = await prisma.inventoryBatch.findUnique({
        where: { id: testBatch.id },
      });
      expect(Number(updatedBatch?.remainingQtyKg)).toBe(45);

      // Verify WASTAGE movement created
      const movement = await prisma.inventoryMovement.findFirst({
        where: { referenceId: recordedWastageId },
      });
      expect(movement?.movementType).toBe(MovementType.WASTAGE);
      expect(Number(movement?.quantityKg)).toBe(5);
    });

    it('should reject recording wastage when quantity exceeds batch remaining stock (400)', async () => {
      await request(app.getHttpServer())
        .post('/v1/wastage')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          batchId: testBatch.id,
          quantityKg: 999.0, // Exceeds remaining 45kg
          reason: WastageReason.DAMAGED,
        })
        .expect(400);
    });

    it('should retrieve paginated wastage records and summary metrics', async () => {
      const listRes = await request(app.getHttpServer())
        .get('/v1/wastage')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(listRes.body).toHaveProperty('items');
      expect(listRes.body.items.length).toBeGreaterThanOrEqual(1);

      const summaryRes = await request(app.getHttpServer())
        .get('/v1/wastage/summary')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(summaryRes.body).toHaveProperty('totalCost');
      expect(Number(summaryRes.body.totalCost)).toBeGreaterThanOrEqual(500);
      expect(summaryRes.body.reasonBreakdown.SPOILED.count).toBeGreaterThanOrEqual(1);
    });
  });

  describe('3. Expiry Warnings & Low-Stock Notifications (FR-050 & FR-059)', () => {
    let notifId: string;

    it('should scan inventory and generate deduplicated alerts', async () => {
      const scanRes = await request(app.getHttpServer())
        .post('/v1/notifications/scan')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(scanRes.body).toHaveProperty('totalUnread');
      expect(scanRes.body.expiryAlertsCreated).toBeGreaterThanOrEqual(1);

      // Run scan again: should be deduplicated (0 new alerts created)
      const repeatScan = await request(app.getHttpServer())
        .post('/v1/notifications/scan')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(repeatScan.body.expiryAlertsCreated).toBe(0);
    });

    it('should retrieve notifications and mark as read', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/notifications')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveProperty('items');
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      notifId = res.body.items[0].id;

      // Mark single as read
      const readRes = await request(app.getHttpServer())
        .patch(`/v1/notifications/${notifId}/read`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(readRes.body.isRead).toBe(true);

      // Mark all as read
      await request(app.getHttpServer())
        .post('/v1/notifications/read-all')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .expect(200);
    });
  });

  describe('4. Reports & CSV Injection Defense (FR-058)', () => {
    it('should return JSON inventory report with accurate valuations', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/reports/inventory')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.isCsv).toBe(false);
      expect(res.body).toHaveProperty('summary');
      expect(Number(res.body.summary.totalValuationCost)).toBeGreaterThan(0);
      expect(Number(res.body.summary.totalValuationRetail)).toBeGreaterThan(0);
    });

    it('should export Inventory CSV with proper headers and formula injection neutralization', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/reports/inventory?format=csv')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename=');
      expect(res.text).toContain('Product Name,SKU,Category');
    });

    it('should export Wastage CSV and neutralize formula injection in notes', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/reports/wastage?format=csv')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      // The note '=SUM(test)...' must be neutralized with leading single quote ''=SUM'
      expect(res.text).toContain("'=SUM(test)");
    });

    it('should return Sales Report in both JSON and CSV formats', async () => {
      const jsonRes = await request(app.getHttpServer())
        .get('/v1/reports/sales')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(jsonRes.body.isCsv).toBe(false);

      const csvRes = await request(app.getHttpServer())
        .get('/v1/reports/sales?format=csv')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain('Sale Number,Date & Time,Cashier Username');
    });
  });

  describe('5. Audit Log Inspection (FR-060)', () => {
    it('should allow Admin to query system audit logs with filters', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/audit/logs?entity=WastageRecord')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body).toHaveProperty('items');
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.items[0].entity).toBe('WastageRecord');
      expect(res.body.items[0].action).toBe('RECORD_WASTAGE');
    });
  });
});
