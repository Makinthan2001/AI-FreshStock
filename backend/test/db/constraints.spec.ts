import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { PrismaClient, Role, LabelStatus, SaleStatus, PaymentStatus, MovementType } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';

dotenv.config();

describe('Database Constraints & Integrity (Phase 2)', () => {
  let prisma: PrismaClient;
  let testUserId: string;
  let testCategoryId: string;
  let testProductId: string;

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not defined in environment');
    }
    const adapter = new PrismaPg({ connectionString });
    prisma = new PrismaClient({ adapter });
    await prisma.$connect();

    // Create shared test user
    const user = await prisma.user.create({
      data: {
        username: `test_user_${randomUUID().slice(0, 8)}`,
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash',
        role: Role.ADMIN,
        fullName: 'DB Test Admin',
      },
    });
    testUserId = user.id;

    // Create shared test category
    const category = await prisma.category.create({
      data: {
        name: `Test Cat ${randomUUID().slice(0, 8)}`,
        description: 'Category for database constraint tests',
      },
    });
    testCategoryId = category.id;

    // Create shared test product
    const product = await prisma.product.create({
      data: {
        name: `Test Veg ${randomUUID().slice(0, 8)}`,
        sku: `SKU-${randomUUID().slice(0, 8)}`,
        categoryId: testCategoryId,
        sellingPrice: 350.0,
        purchaseCost: 250.0,
        shelfLifeDays: 5,
        safetyStockKg: 10.0,
        minStockKg: 5.0,
      },
    });
    testProductId = product.id;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  describe('1. InventoryBatch CHECK Constraints', () => {
    it('should reject negative remainingQtyKg with CHECK constraint violation', async () => {
      await expect(
        prisma.inventoryBatch.create({
          data: {
            batchNumber: `BATCH-NEG-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            receivedQtyKg: 10.0,
            remainingQtyKg: -1.0, // VIOLATION
            unitCost: 250.0,
            expiryDate: new Date(Date.now() + 86400000 * 5),
          },
        }),
      ).rejects.toThrow();
    });

    it('should reject remainingQtyKg exceeding receivedQtyKg', async () => {
      await expect(
        prisma.inventoryBatch.create({
          data: {
            batchNumber: `BATCH-OVR-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            receivedQtyKg: 10.0,
            remainingQtyKg: 15.0, // VIOLATION (remaining > received)
            unitCost: 250.0,
            expiryDate: new Date(Date.now() + 86400000 * 5),
          },
        }),
      ).rejects.toThrow();
    });

    it('should reject receivedQtyKg <= 0', async () => {
      await expect(
        prisma.inventoryBatch.create({
          data: {
            batchNumber: `BATCH-ZERO-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            receivedQtyKg: 0, // VIOLATION
            remainingQtyKg: 0,
            unitCost: 250.0,
            expiryDate: new Date(Date.now() + 86400000 * 5),
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('2. Idempotency Key / receiveKey Unique Constraint', () => {
    it('should reject duplicate receiveKey on InventoryBatch', async () => {
      const receiveKey = `RCV-KEY-${randomUUID()}`;

      await prisma.inventoryBatch.create({
        data: {
          batchNumber: `BATCH-RCV1-${randomUUID().slice(0, 8)}`,
          productId: testProductId,
          receivedQtyKg: 20.0,
          remainingQtyKg: 20.0,
          unitCost: 250.0,
          receiveKey,
          expiryDate: new Date(Date.now() + 86400000 * 5),
        },
      });

      // Second attempt with same receiveKey MUST fail
      await expect(
        prisma.inventoryBatch.create({
          data: {
            batchNumber: `BATCH-RCV2-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            receivedQtyKg: 20.0,
            remainingQtyKg: 20.0,
            unitCost: 250.0,
            receiveKey, // DUPLICATE
            expiryDate: new Date(Date.now() + 86400000 * 5),
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('3. Duplicate Label Sale Prevention (One Sale per Label)', () => {
    it('should reject selling the same WeighingLabel in multiple SaleItem rows', async () => {
      // Create a test weighing label
      const label = await prisma.weighingLabel.create({
        data: {
          labelCode: `LBL-${randomUUID().slice(0, 8)}`,
          productId: testProductId,
          weightKg: 1.5,
          unitPrice: 350.0,
          totalAmount: 525.0,
          status: LabelStatus.ACTIVE,
          expiresAt: new Date(Date.now() + 86400000),
          createdById: testUserId,
        },
      });

      // Create Sale 1
      const sale1 = await prisma.sale.create({
        data: {
          saleNumber: `SALE-A-${randomUUID().slice(0, 8)}`,
          status: SaleStatus.COMPLETED,
          totalAmount: 525.0,
          cashierId: testUserId,
        },
      });

      // Add label to Sale 1
      await prisma.saleItem.create({
        data: {
          saleId: sale1.id,
          labelId: label.id,
          productId: testProductId,
          weightKg: 1.5,
          unitPrice: 350.0,
          lineAmount: 525.0,
        },
      });

      // Create Sale 2
      const sale2 = await prisma.sale.create({
        data: {
          saleNumber: `SALE-B-${randomUUID().slice(0, 8)}`,
          status: SaleStatus.COMPLETED,
          totalAmount: 525.0,
          cashierId: testUserId,
        },
      });

      // Attempting to sell the same label in Sale 2 MUST fail
      await expect(
        prisma.saleItem.create({
          data: {
            saleId: sale2.id,
            labelId: label.id, // DUPLICATE LABEL SALE
            productId: testProductId,
            weightKg: 1.5,
            unitPrice: 350.0,
            lineAmount: 525.0,
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('4. Partial Unique Index: One PAID Payment per Sale', () => {
    it('should reject a second PAID payment for the same sale', async () => {
      const sale = await prisma.sale.create({
        data: {
          saleNumber: `SALE-PAY-${randomUUID().slice(0, 8)}`,
          status: SaleStatus.COMPLETED,
          totalAmount: 700.0,
          cashierId: testUserId,
        },
      });

      // First payment: PAID
      await prisma.payment.create({
        data: {
          saleId: sale.id,
          amount: 700.0,
          status: PaymentStatus.PAID,
          idempotencyKey: `IDEMP-PAY1-${randomUUID()}`,
        },
      });

      // Second payment with status PAID for same sale MUST fail partial unique index
      await expect(
        prisma.payment.create({
          data: {
            saleId: sale.id,
            amount: 700.0,
            status: PaymentStatus.PAID, // SECOND PAID PAYMENT
            idempotencyKey: `IDEMP-PAY2-${randomUUID()}`,
          },
        }),
      ).rejects.toThrow();
    });

    it('should allow multiple FAILED or CANCELLED payments for the same sale', async () => {
      const sale = await prisma.sale.create({
        data: {
          saleNumber: `SALE-FAIL-${randomUUID().slice(0, 8)}`,
          status: SaleStatus.OPEN,
          totalAmount: 400.0,
          cashierId: testUserId,
        },
      });

      // First payment: FAILED
      await prisma.payment.create({
        data: {
          saleId: sale.id,
          amount: 400.0,
          status: PaymentStatus.FAILED,
          idempotencyKey: `IDEMP-F1-${randomUUID()}`,
        },
      });

      // Second payment: FAILED (allowed by partial index)
      const pay2 = await prisma.payment.create({
        data: {
          saleId: sale.id,
          amount: 400.0,
          status: PaymentStatus.FAILED,
          idempotencyKey: `IDEMP-F2-${randomUUID()}`,
        },
      });

      expect(pay2.id).toBeDefined();
    });
  });

  describe('5. Foreign Key Violations', () => {
    it('should reject Product creation with invalid categoryId FK', async () => {
      const invalidCategoryId = randomUUID();

      await expect(
        prisma.product.create({
          data: {
            name: `FK-Test-${randomUUID().slice(0, 8)}`,
            sku: `FK-SKU-${randomUUID().slice(0, 8)}`,
            categoryId: invalidCategoryId, // NON-EXISTENT FK
            sellingPrice: 100.0,
            purchaseCost: 60.0,
          },
        }),
      ).rejects.toThrow();
    });

    it('should reject SaleItem creation with invalid saleId FK', async () => {
      const label = await prisma.weighingLabel.create({
        data: {
          labelCode: `LBL-FK-${randomUUID().slice(0, 8)}`,
          productId: testProductId,
          weightKg: 1.0,
          unitPrice: 350.0,
          totalAmount: 350.0,
          expiresAt: new Date(Date.now() + 86400000),
          createdById: testUserId,
        },
      });

      const invalidSaleId = randomUUID();

      await expect(
        prisma.saleItem.create({
          data: {
            saleId: invalidSaleId, // NON-EXISTENT FK
            labelId: label.id,
            productId: testProductId,
            weightKg: 1.0,
            unitPrice: 350.0,
            lineAmount: 350.0,
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('6. Append-Only Triggers (AuditLog, InventoryMovement, PriceHistory)', () => {
    it('should prohibit UPDATE and DELETE on AuditLog via database trigger', async () => {
      const log = await prisma.auditLog.create({
        data: {
          actorId: testUserId,
          action: 'TEST_ACTION',
          entity: 'TestEntity',
          entityId: testUserId,
        },
      });

      // Attempting to UPDATE AuditLog must fail with trigger exception
      await expect(
        prisma.$executeRawUnsafe(`UPDATE "AuditLog" SET "action" = 'MUTATED' WHERE "id" = '${log.id}'::uuid`),
      ).rejects.toThrow(/append-only/i);

      // Attempting to DELETE AuditLog must fail with trigger exception
      await expect(
        prisma.$executeRawUnsafe(`DELETE FROM "AuditLog" WHERE "id" = '${log.id}'::uuid`),
      ).rejects.toThrow(/append-only/i);
    });

    it('should prohibit UPDATE and DELETE on InventoryMovement via database trigger', async () => {
      const movement = await prisma.inventoryMovement.create({
        data: {
          productId: testProductId,
          movementType: MovementType.ADJUSTMENT,
          quantityKg: 2.5,
          unitCost: 250.0,
          totalCost: 625.0,
          createdById: testUserId,
        },
      });

      // Attempting to UPDATE InventoryMovement must fail with trigger exception
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE "InventoryMovement" SET "quantityKg" = 5.0 WHERE "id" = '${movement.id}'::uuid`,
        ),
      ).rejects.toThrow(/append-only/i);

      // Attempting to DELETE InventoryMovement must fail with trigger exception
      await expect(
        prisma.$executeRawUnsafe(`DELETE FROM "InventoryMovement" WHERE "id" = '${movement.id}'::uuid`),
      ).rejects.toThrow(/append-only/i);
    });
  });

  describe('7. WeighingLabel & Product Price/Weight CHECK Constraints', () => {
    it('should reject product with non-positive sellingPrice', async () => {
      await expect(
        prisma.product.create({
          data: {
            name: `Zero-Price-${randomUUID().slice(0, 8)}`,
            sku: `SKU-ZP-${randomUUID().slice(0, 8)}`,
            categoryId: testCategoryId,
            sellingPrice: 0.0, // VIOLATION (must be > 0)
            purchaseCost: 50.0,
          },
        }),
      ).rejects.toThrow();
    });

    it('should reject WeighingLabel with weightKg > 50kg', async () => {
      await expect(
        prisma.weighingLabel.create({
          data: {
            labelCode: `LBL-OVER-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            weightKg: 55.0, // VIOLATION (> 50kg)
            unitPrice: 350.0,
            totalAmount: 19250.0,
            expiresAt: new Date(Date.now() + 86400000),
            createdById: testUserId,
          },
        }),
      ).rejects.toThrow();
    });

    it('should reject WeighingLabel with weightKg <= 0', async () => {
      await expect(
        prisma.weighingLabel.create({
          data: {
            labelCode: `LBL-ZERO-${randomUUID().slice(0, 8)}`,
            productId: testProductId,
            weightKg: 0, // VIOLATION (must be > 0)
            unitPrice: 350.0,
            totalAmount: 0,
            expiresAt: new Date(Date.now() + 86400000),
            createdById: testUserId,
          },
        }),
      ).rejects.toThrow();
    });
  });
});
