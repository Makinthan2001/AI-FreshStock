import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { LabelStatus, Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

describe('Weighing Station & QR Labels (Phase 7 e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string };
  let weigher1User: { id: string; username: string };
  let weigher2User: { id: string; username: string };
  let cashierUser: { id: string; username: string };

  let adminCookie: string;
  let weigher1Cookie: string;
  let weigher2Cookie: string;
  let cashierCookie: string;

  let testCategory: { id: string; name: string };
  let testProduct: { id: string; name: string; sku: string; sellingPrice: any };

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
        username: `admin_p7_${ts}`,
        passwordHash: pwdHash,
        role: Role.ADMIN,
        fullName: 'Phase 7 Admin',
        isActive: true,
      },
    });

    weigher1User = await prisma.user.create({
      data: {
        username: `weigher1_p7_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Weigher One',
        isActive: true,
      },
    });

    weigher2User = await prisma.user.create({
      data: {
        username: `weigher2_p7_${ts}`,
        passwordHash: pwdHash,
        role: Role.WEIGHER,
        fullName: 'Weigher Two',
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        username: `cashier_p7_${ts}`,
        passwordHash: pwdHash,
        role: Role.CASHIER,
        fullName: 'Phase 7 Cashier',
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
    weigher1Cookie = await createSession(weigher1User.id);
    weigher2Cookie = await createSession(weigher2User.id);
    cashierCookie = await createSession(cashierUser.id);

    testCategory = await prisma.category.create({
      data: {
        name: `P7 Cat ${ts}`,
      },
    });

    testProduct = await prisma.product.create({
      data: {
        name: `P7 Tomato ${ts}`,
        sku: `SKU-P7-TOMATO-${ts}`,
        categoryId: testCategory.id,
        sellingPrice: 150.0,
        purchaseCost: 95.0,
        shelfLifeDays: 5,
      },
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Generate Weighing Label (FR-037)', () => {
    it('should reject unauthenticated label generation with 401', async () => {
      await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 1.5,
        })
        .expect(401);
    });

    it('should deny CASHIER role from generating labels with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 1.5,
        })
        .expect(403);
    });

    it('should reject weight <= 0 or > 50kg with 400 Bad Request', async () => {
      // Weight <= 0
      await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 0,
        })
        .expect(400);

      // Weight > 50kg
      await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 50.001,
        })
        .expect(400);
    });

    it('should allow WEIGHER to generate label with server-authoritative price calculation', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 1.25,
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.labelCode).toMatch(/^LBL-\d+-\d+$/);
      // 1.25 kg * 150.00 Rs = 187.50 Rs
      expect(Number(res.body.unitPrice)).toBe(150.0);
      expect(Number(res.body.weightKg)).toBe(1.25);
      expect(Number(res.body.totalAmount)).toBe(187.5);
      expect(res.body.status).toBe(LabelStatus.ACTIVE);
      expect(res.body.printCount).toBe(1);
    });
  });

  describe('2. IDOR Protection & History (FR-040)', () => {
    let weigher1LabelId: string;
    let weigher1LabelCode: string;
    let weigher2LabelId: string;

    beforeAll(async () => {
      // Weigher 1 creates a label
      const res1 = await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 2.0,
        });
      weigher1LabelId = res1.body.id;
      weigher1LabelCode = res1.body.labelCode;

      // Weigher 2 creates a label
      const res2 = await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher2Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 3.0,
        });
      weigher2LabelId = res2.body.id;
    });

    it('should restrict WEIGHER 1 to viewing only their own labels', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .expect(200);

      // Must contain weigher1LabelId and must NOT contain weigher2LabelId
      const labelIds = res.body.data.map((l: any) => l.id);
      expect(labelIds).toContain(weigher1LabelId);
      expect(labelIds).not.toContain(weigher2LabelId);
    });

    it('should reject WEIGHER 2 requesting WEIGHER 1 label with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .get(`/v1/weighing/labels/${weigher1LabelId}`)
        .set('Cookie', weigher2Cookie)
        .expect(403);
    });

    it('should allow ADMIN to view all labels across all operators', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/weighing/labels')
        .set('Cookie', adminCookie)
        .expect(200);

      const labelIds = res.body.data.map((l: any) => l.id);
      expect(labelIds).toContain(weigher1LabelId);
      expect(labelIds).toContain(weigher2LabelId);
    });

    it('should allow CASHIER to lookup active label by labelCode (for barcode/QR scan)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/v1/weighing/labels/code/${weigher1LabelCode}`)
        .set('Cookie', cashierCookie)
        .expect(200);

      expect(res.body.id).toBe(weigher1LabelId);
      expect(res.body.labelCode).toBe(weigher1LabelCode);
      expect(res.body.status).toBe(LabelStatus.ACTIVE);
    });
  });

  describe('3. Reprint Label (FR-039)', () => {
    let labelToReprintId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 1.0,
        });
      labelToReprintId = res.body.id;
    });

    it('should reject WEIGHER 2 attempting to reprint WEIGHER 1 label with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post(`/v1/weighing/labels/${labelToReprintId}/reprint`)
        .set('Cookie', weigher2Cookie)
        .set(CSRF_HEADER)
        .send({ reason: 'Unauthorized reprint test' })
        .expect(403);
    });

    it('should increment printCount and preserve exact same label ID on reprint', async () => {
      const res = await request(app.getHttpServer())
        .post(`/v1/weighing/labels/${labelToReprintId}/reprint`)
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({ reason: 'Label smudge' })
        .expect(200);

      expect(res.body.id).toBe(labelToReprintId);
      expect(res.body.printCount).toBe(2);
    });
  });

  describe('4. Void Label (FR-041)', () => {
    let activeLabelId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/weighing/labels')
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({
          productId: testProduct.id,
          weightKg: 0.75,
        });
      activeLabelId = res.body.id;
    });

    it('should deny WEIGHER from voiding labels directly with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/weighing/labels/${activeLabelId}/void`)
        .set('Cookie', weigher1Cookie)
        .set(CSRF_HEADER)
        .send({ reason: 'Produce dropped' })
        .expect(403);
    });

    it('should allow ADMIN to void an ACTIVE label with a mandatory reason', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/v1/weighing/labels/${activeLabelId}/void`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ reason: 'Damaged item removed from weighing area' })
        .expect(200);

      expect(res.body.id).toBe(activeLabelId);
      expect(res.body.status).toBe(LabelStatus.VOID);
    });

    it('should reject voiding an already voided label with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/weighing/labels/${activeLabelId}/void`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ reason: 'Attempt second void' })
        .expect(400);
    });
  });

  describe('5. Shift Activity Summary', () => {
    it('should return shift statistics for WEIGHER scoped to own records', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/weighing/activity')
        .set('Cookie', weigher1Cookie)
        .expect(200);

      expect(res.body.totalLabelsCount).toBeGreaterThanOrEqual(1);
      expect(Number(res.body.totalWeightKg)).toBeGreaterThan(0);
      expect(Number(res.body.totalAmount)).toBeGreaterThan(0);
    });
  });
});

