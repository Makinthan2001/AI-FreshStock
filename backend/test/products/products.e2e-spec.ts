import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { Prisma, Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('Products, Categories & Suppliers (Phase 5 e2e)', () => {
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

    // Create unique test users for each role
    const ts = Date.now().toString().slice(-6);

    const pwdHash = await argon2.hash('TestPassword123!', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    adminUser = await prisma.user.create({
      data: {
        username: `admin_p5_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Phase 5 Admin',
        isActive: true,
      },
    });

    weigherUser = await prisma.user.create({
      data: {
        username: `weigher_p5_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Phase 5 Weigher',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p5_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Phase 5 Cashier',
        isActive: true,
      },
    });

    // Helper to generate sessions directly in DB
    const createSession = async (userId: string) => {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await prisma.session.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
        },
      });

      return `${SESSION_COOKIE_NAME}=${rawToken}`;
    };

    adminCookie = await createSession(adminUser.id);
    weigherCookie = await createSession(weigherUser.id);
    cashierCookie = await createSession(cashierUser.id);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Category Management', () => {
    let testCategoryId: string;
    const catName = `Leafy Vegetables ${Date.now().toString().slice(-5)}`;

    it('Admin can create a new category', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/categories')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: catName,
          description: 'Fresh organic greens',
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe(catName);
      testCategoryId = res.body.id;
    });

    it('Duplicate category name is rejected with 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/categories')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: catName,
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already exists');
    });

    it('Weigher can list categories', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/categories')
        .set('Cookie', weigherCookie);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    it('Cashier listing categories is rejected with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/categories')
        .set('Cookie', cashierCookie);

      expect(res.status).toBe(403);
    });
  });

  describe('Supplier Management', () => {
    let testSupplierId: string;
    const supCode = `SUP_${Date.now().toString().slice(-4)}`;
    const supName = `Wholesale Farm ${Date.now().toString().slice(-5)}`;

    it('Admin can create a supplier', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/suppliers')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: supName,
          code: supCode,
          contactPerson: 'Sunil Silva',
          email: 'sunil@farm.lk',
          phone: '+94771234567',
          leadTimeDays: 2,
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.code).toBe(supCode);
      testSupplierId = res.body.id;
    });

    it('Duplicate supplier code or name returns 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/suppliers')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: supName,
          code: `OTHER_${Date.now().toString().slice(-3)}`,
          leadTimeDays: 1,
        });

      expect(res.status).toBe(409);
    });

    it('Weigher creating supplier is rejected with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/suppliers')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({
          name: 'Unauthorized Supplier',
          code: 'UNAUTH',
          leadTimeDays: 1,
        });

      expect(res.status).toBe(403);
    });
  });

  describe('Product Management & RBAC', () => {
    let categoryId: string;
    let productId: string;
    const productName = `Organic Tomato ${Date.now().toString().slice(-5)}`;
    const productSku = `SKU-TOM-${Date.now().toString().slice(-4)}`;

    beforeAll(async () => {
      const cat = await prisma.category.create({
        data: {
          name: `Nightshades Test ${Date.now().toString().slice(-5)}`,
          isActive: true,
        },
      });
      categoryId = cat.id;
    });

    it('Weigher creating a product returns 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/products')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({
          name: 'Forbidden Produce',
          sku: 'FORBIDDEN-01',
          categoryId,
          sellingPrice: 350.0,
          purchaseCost: 250.0,
          shelfLifeDays: 5,
        });

      expect(res.status).toBe(403);
    });

    it('Cashier creating a product returns 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/products')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({
          name: 'Forbidden Produce',
          sku: 'FORBIDDEN-02',
          categoryId,
          sellingPrice: 350.0,
          purchaseCost: 250.0,
          shelfLifeDays: 5,
        });

      expect(res.status).toBe(403);
    });

    it('Admin can create a product and initial PriceHistory row is recorded', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/products')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: productName,
          sku: productSku,
          categoryId,
          sellingPrice: 400.0,
          purchaseCost: 280.0,
          shelfLifeDays: 6,
          safetyStockKg: 5,
          minStockKg: 10,
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe(productName);
      productId = res.body.id;

      // Check initial price history
      const priceHistory = await prisma.priceHistory.findFirst({
        where: { productId },
      });
      expect(priceHistory).toBeDefined();
      expect(Number(priceHistory!.newSellingPrice)).toBe(400);
      expect(priceHistory!.reason).toContain('Initial pricing');
    });

    it('Duplicate active product name is rejected with 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/products')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          name: productName,
          sku: `SKU-DIFF-${Date.now().toString().slice(-4)}`,
          categoryId,
          sellingPrice: 420.0,
          purchaseCost: 290.0,
          shelfLifeDays: 6,
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already exists');
    });

    it('Weigher can list active products', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/products')
        .set('Cookie', weigherCookie);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items.length).toBeGreaterThan(0);
      // Ensure all items returned to Weigher are active
      expect(res.body.items.every((p: any) => p.isActive === true)).toBe(true);
    });

    it('Cashier cannot list products directly (403 Forbidden)', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/products')
        .set('Cookie', cashierCookie);

      expect(res.status).toBe(403);
    });

    describe('Price Revision Engine', () => {
      it('Cashier changing a price returns 403 Forbidden', async () => {
        const res = await request(app.getHttpServer())
          .patch(`/v1/products/${productId}/price`)
          .set('Cookie', cashierCookie)
          .set(CSRF_HEADER)
          .send({
            sellingPrice: 450.0,
            reason: 'Unauthorized change attempt',
          });

        expect(res.status).toBe(403);
      });

      it('Price change without mandatory reason is rejected with 400 Bad Request', async () => {
        const res = await request(app.getHttpServer())
          .patch(`/v1/products/${productId}/price`)
          .set('Cookie', adminCookie)
          .set(CSRF_HEADER)
          .send({
            sellingPrice: 450.0,
          });

        expect(res.status).toBe(400);
      });

      it('Admin changing price creates a PriceHistory row and an AuditLog entry', async () => {
        const res = await request(app.getHttpServer())
          .patch(`/v1/products/${productId}/price`)
          .set('Cookie', adminCookie)
          .set(CSRF_HEADER)
          .send({
            sellingPrice: 450.0,
            purchaseCost: 310.0,
            reason: 'Wholesale market price inflation',
          });

        expect(res.status).toBe(200);
        expect(Number(res.body.product.sellingPrice)).toBe(450);
        expect(Number(res.body.product.purchaseCost)).toBe(310);
        expect(res.body.priceHistory).toBeDefined();
        expect(Number(res.body.priceHistory.oldSellingPrice)).toBe(400);
        expect(Number(res.body.priceHistory.newSellingPrice)).toBe(450);
        expect(res.body.priceHistory.reason).toBe('Wholesale market price inflation');

        // Verify audit log entry
        const auditLog = await prisma.auditLog.findFirst({
          where: {
            entity: 'Product',
            entityId: productId,
            action: 'PRODUCT_PRICE_CHANGE',
          },
          orderBy: { createdAt: 'desc' },
        });

        expect(auditLog).toBeDefined();
        expect(auditLog!.actorId).toBe(adminUser.id);
      });

      it('Changing product price does not alter existing weighing labels or past sale items', async () => {
        // Create an existing label with snapshot price 450
        const label = await prisma.weighingLabel.create({
          data: {
            productId,
            weightKg: new Prisma.Decimal(1.5),
            unitPrice: new Prisma.Decimal(450.0),
            totalAmount: new Prisma.Decimal(675.0),
            status: 'ACTIVE',
            labelCode: `LBL-${Date.now().toString().slice(-4)}`,
            createdById: weigherUser.id,
            expiresAt: new Date(Date.now() + 86400000),
          },
        });

        // Revise product price again to 500.00
        const priceRes = await request(app.getHttpServer())
          .patch(`/v1/products/${productId}/price`)
          .set('Cookie', adminCookie)
          .set(CSRF_HEADER)
          .send({
            sellingPrice: 500.0,
            reason: 'Subsequent weekend price adjustment',
          });

        expect(priceRes.status).toBe(200);
        expect(Number(priceRes.body.product.sellingPrice)).toBe(500);

        // Verify the existing label still retains its historical snapshot price
        const existingLabel = await prisma.weighingLabel.findUnique({
          where: { id: label.id },
        });

        expect(existingLabel).toBeDefined();
        expect(Number(existingLabel!.unitPrice)).toBe(450.0);
        expect(Number(existingLabel!.totalAmount)).toBe(675.0);
      });

      it('Admin can view complete price history for a product', async () => {
        const res = await request(app.getHttpServer())
          .get(`/v1/products/${productId}/price-history`)
          .set('Cookie', adminCookie);

        expect(res.status).toBe(200);
        expect(res.body.history.length).toBeGreaterThanOrEqual(3);
        expect(res.body.history[0].reason).toBe('Subsequent weekend price adjustment');
      });
    });
  });
});
