import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma, Role, LabelStatus } from '@prisma/client';
import { WeighingService } from './weighing.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

describe('WeighingService (Unit Tests)', () => {
  let service: WeighingService;
  let mockPrisma: any;
  let mockAudit: any;

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn((cb: any) => cb(mockPrisma)),
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'p-1' }]),
      product: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([
          { remainingQtyKg: new Prisma.Decimal('10.000') },
        ]),
      },
      weighingLabel: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn(),
        update: vi.fn(),
      },
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new WeighingService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
    );
  });

  describe('generateLabel', () => {
    it('should throw NotFoundException if product is not found', async () => {
      mockPrisma.product.findUnique.mockResolvedValue(null);

      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: 1.5 }, 'u-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if product is inactive', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: 'p-1',
        name: 'Carrot',
        isActive: false,
      });

      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: 1.5 }, 'u-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should authoritatively calculate amount = ROUND(weight * sellingPrice, 2) from DB', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: 'p-1',
        name: 'Carrot',
        sku: 'SKU-CARROT',
        sellingPrice: new Prisma.Decimal(125.5),
        isActive: true,
      });

      mockPrisma.weighingLabel.create.mockImplementation(({ data }: any) => {
        return Promise.resolve({
          id: 'lbl-1',
          ...data,
        });
      });

      const label = await service.generateLabel(
        { productId: 'p-1', weightKg: 2.345 },
        'u-1',
      );

      // 2.345 * 125.50 = 294.2975 -> rounded to 294.30
      expect(label.totalAmount.toString()).toBe('294.3');
      expect(label.unitPrice.toString()).toBe('125.5');
      expect(label.weightKg.toString()).toBe('2.345');
      expect(label.status).toBe(LabelStatus.ACTIVE);
      expect(label.printCount).toBe(1);
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'GENERATE_LABEL',
          entity: 'WeighingLabel',
        }),
      );
    });

    it('should reject zero or negative weight', async () => {
      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: 0 }, 'u-1'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: -1.2 }, 'u-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject label generation when product has zero or expired-only stock', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: 'p-1',
        name: 'Tomatoes',
        sku: 'VEG-TOM-004',
        sellingPrice: new Prisma.Decimal(450),
        isActive: true,
      });
      mockPrisma.inventoryBatch.findMany.mockResolvedValue([]);

      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: 1.0 }, 'u-1'),
      ).rejects.toThrow(/Insufficient unexpired stock.*Requested: 1\.000 kg, Available: 0\.000 kg/);
      expect(mockPrisma.weighingLabel.create).not.toHaveBeenCalled();
    });

    it('should block second weighing request when active labels already reserve remaining stock', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: 'p-1',
        name: 'Tomatoes',
        sku: 'VEG-TOM-004',
        sellingPrice: new Prisma.Decimal(450),
        isActive: true,
      });
      mockPrisma.inventoryBatch.findMany.mockResolvedValue([
        { remainingQtyKg: new Prisma.Decimal('5.000') },
      ]);
      // Active label already reserved 4.000 kg -> only 1.000 kg remains
      mockPrisma.weighingLabel.findMany.mockResolvedValue([
        { weightKg: new Prisma.Decimal('4.000') },
      ]);

      await expect(
        service.generateLabel({ productId: 'p-1', weightKg: 2.0 }, 'u-2'),
      ).rejects.toThrow(/Insufficient unexpired stock.*Requested: 2\.000 kg, Available: 1\.000 kg/);
      expect(mockPrisma.weighingLabel.create).not.toHaveBeenCalled();
    });
  });

  describe('getWeighableProducts', () => {
    it('computes total, expired, unexpired, reserved, available stock and status badges', async () => {
      const future = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const past = new Date(Date.now() - 24 * 60 * 60 * 1000);

      mockPrisma.product.findMany.mockResolvedValue([
        {
          id: 'p-1',
          name: 'Tomatoes',
          sku: 'VEG-TOM-004',
          categoryId: 'cat-1',
          category: { id: 'cat-1', name: 'Nightshades' },
          sellingPrice: new Prisma.Decimal(450),
          purchaseCost: new Prisma.Decimal(300),
          shelfLifeDays: 5,
          safetyStockKg: new Prisma.Decimal(5),
          minStockKg: new Prisma.Decimal(3),
          imageUrl: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          inventoryBatches: [
            { remainingQtyKg: new Prisma.Decimal('6.000'), expiryDate: future },
            { remainingQtyKg: new Prisma.Decimal('2.000'), expiryDate: past },
          ],
          weighingLabels: [{ weightKg: new Prisma.Decimal('1.500') }],
        },
        {
          id: 'p-2',
          name: 'Beans',
          sku: 'VEG-BEN-008',
          categoryId: 'cat-1',
          category: { id: 'cat-1', name: 'Pods' },
          sellingPrice: new Prisma.Decimal(480),
          purchaseCost: new Prisma.Decimal(320),
          shelfLifeDays: 4,
          safetyStockKg: new Prisma.Decimal(5),
          minStockKg: new Prisma.Decimal(2),
          imageUrl: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          inventoryBatches: [
            { remainingQtyKg: new Prisma.Decimal('3.000'), expiryDate: past },
          ],
          weighingLabels: [],
        },
      ]);

      const res = await service.getWeighableProducts();
      expect(res.items).toHaveLength(2);
      expect(res.items[0]).toMatchObject({
        id: 'p-1',
        totalStockKg: 8,
        expiredStockKg: 2,
        unexpiredStockKg: 6,
        reservedLabelStockKg: 1.5,
        availableStockKg: 4.5,
        stockStatus: 'IN_STOCK',
      });
      expect(res.items[1]).toMatchObject({
        id: 'p-2',
        totalStockKg: 3,
        expiredStockKg: 3,
        unexpiredStockKg: 0,
        availableStockKg: 0,
        stockStatus: 'OUT_OF_STOCK',
      });
    });
  });

  describe('reprintLabel', () => {
    it('should enforce IDOR: deny weigher reprinting another weigher label', async () => {
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        createdById: 'other-weigher-id',
        status: LabelStatus.ACTIVE,
      });

      await expect(
        service.reprintLabel(
          'lbl-1',
          {},
          'current-weigher-id',
          Role.WEIGHER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should increment printCount and never create a new saleable label', async () => {
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        createdById: 'my-id',
        status: LabelStatus.ACTIVE,
        printCount: 1,
      });

      mockPrisma.weighingLabel.update.mockResolvedValue({
        id: 'lbl-1',
        printCount: 2,
        status: LabelStatus.ACTIVE,
      });

      const updated = await service.reprintLabel(
        'lbl-1',
        { reason: 'Printer paper jammed' },
        'my-id',
        Role.WEIGHER,
      );

      expect(updated.printCount).toBe(2);
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'REPRINT_LABEL',
        }),
      );
    });
  });

  describe('voidLabel', () => {
    it('should reject voiding an already sold label', async () => {
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        status: LabelStatus.SOLD,
      });

      await expect(
        service.voidLabel('lbl-1', { reason: 'Customer changed mind' }, 'admin-id'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully void an active label', async () => {
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        status: LabelStatus.ACTIVE,
      });

      mockPrisma.weighingLabel.update.mockResolvedValue({
        id: 'lbl-1',
        status: LabelStatus.VOID,
      });

      const result = await service.voidLabel(
        'lbl-1',
        { reason: 'Produce fell on floor' },
        'admin-id',
      );

      expect(result.status).toBe(LabelStatus.VOID);
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'VOID_LABEL',
        }),
      );
    });
  });
});

