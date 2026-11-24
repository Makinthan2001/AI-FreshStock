import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MovementType, Prisma, WastageReason } from '@prisma/client';
import { WastageService } from './wastage.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FefoService } from '../inventory/fefo.service.js';

describe('WastageService (Unit Tests)', () => {
  let service: WastageService;
  let mockPrisma: any;
  let mockAudit: any;
  let mockFefo: any;

  beforeEach(() => {
    mockPrisma = {
      product: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      inventoryBatch: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      wastageRecord: {
        create: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      inventoryMovement: {
        create: vi.fn(),
      },
      $transaction: vi.fn(async (cb) => cb(mockPrisma)),
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockFefo = {
      allocateFefo: vi.fn(),
    };

    service = new WastageService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
      mockFefo as unknown as FefoService,
    );
  });

  describe('recordWastage', () => {
    it('throws NotFoundException if product does not exist', async () => {
      mockPrisma.product.findUnique.mockResolvedValue(null);

      await expect(
        service.recordWastage(
          { productId: 'p-none', quantityKg: 2, reason: WastageReason.SPOILED },
          'admin-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if quantity <= 0', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Spinach' });

      await expect(
        service.recordWastage(
          { productId: 'p-1', quantityKg: 0, reason: WastageReason.SPOILED },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException if batchId does not exist', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Spinach' });
      mockPrisma.inventoryBatch.findUnique.mockResolvedValue(null);

      await expect(
        service.recordWastage(
          { productId: 'p-1', batchId: 'b-none', quantityKg: 2, reason: WastageReason.SPOILED },
          'admin-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if batch belongs to another product', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Spinach' });
      mockPrisma.inventoryBatch.findUnique.mockResolvedValue({
        id: 'b-2',
        productId: 'different-product-id',
      });

      await expect(
        service.recordWastage(
          { productId: 'p-1', batchId: 'b-2', quantityKg: 2, reason: WastageReason.SPOILED },
          'admin-1',
        ),
      ).rejects.toThrow('Selected batch does not belong');
    });

    it('throws BadRequestException if batch remaining quantity is insufficient', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Spinach' });
      mockPrisma.inventoryBatch.findUnique.mockResolvedValue({
        id: 'b-1',
        batchNumber: 'BATCH-001',
        productId: 'p-1',
        remainingQtyKg: new Prisma.Decimal('1.500'),
      });

      await expect(
        service.recordWastage(
          { productId: 'p-1', batchId: 'b-1', quantityKg: 5.0, reason: WastageReason.SPOILED },
          'admin-1',
        ),
      ).rejects.toThrow('only has 1.500 kg remaining');
    });

    it('records wastage for a specific batch, reduces batch remaining stock and writes WASTAGE movement', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Spinach' });
      mockPrisma.inventoryBatch.findUnique.mockResolvedValue({
        id: 'b-1',
        batchNumber: 'BATCH-001',
        productId: 'p-1',
        remainingQtyKg: new Prisma.Decimal('10.000'),
        unitCost: new Prisma.Decimal('80.00'),
      });

      mockPrisma.wastageRecord.create.mockResolvedValue({
        id: 'w-1',
        productId: 'p-1',
        batchId: 'b-1',
        quantityKg: new Prisma.Decimal('2.500'),
        unitCost: new Prisma.Decimal('80.00'),
        totalCost: new Prisma.Decimal('200.00'),
        reason: WastageReason.SPOILED,
      });

      const res = await service.recordWastage(
        { productId: 'p-1', batchId: 'b-1', quantityKg: 2.5, reason: WastageReason.SPOILED },
        'admin-1',
      );

      // Verify batch reduction (10 - 2.5 = 7.5 kg)
      expect(mockPrisma.inventoryBatch.update).toHaveBeenCalledWith({
        where: { id: 'b-1' },
        data: { remainingQtyKg: new Prisma.Decimal('7.500') },
      });

      // Verify WASTAGE movement created
      expect(mockPrisma.inventoryMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            productId: 'p-1',
            batchId: 'b-1',
            movementType: MovementType.WASTAGE,
            quantityKg: new Prisma.Decimal('2.5'),
            totalCost: new Prisma.Decimal('200.00'),
          }),
        }),
      );

      // Verify audit logged
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'RECORD_WASTAGE' }),
      );

      expect(res.id).toBe('w-1');
    });

    it('records wastage via FEFO auto-allocation when batchId is omitted', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p-1', name: 'Carrots' });

      mockFefo.allocateFefo.mockResolvedValue({
        allocations: [
          {
            batchId: 'b-1',
            batchNumber: 'BATCH-001',
            allocatedQtyKg: new Prisma.Decimal('3.000'),
            unitCost: new Prisma.Decimal('90.00'),
          },
        ],
        totalAllocatedKg: new Prisma.Decimal('3.000'),
        totalCost: new Prisma.Decimal('270.00'),
        averageUnitCost: new Prisma.Decimal('90.00'),
      });

      mockPrisma.wastageRecord.create.mockResolvedValue({
        id: 'w-2',
        productId: 'p-1',
        quantityKg: new Prisma.Decimal('3.000'),
        totalCost: new Prisma.Decimal('270.00'),
      });

      const res = await service.recordWastage(
        { productId: 'p-1', quantityKg: 3.0, reason: WastageReason.EXPIRED },
        'admin-1',
      );

      expect(mockFefo.allocateFefo).toHaveBeenCalledWith(
        'p-1',
        new Prisma.Decimal('3'),
        expect.anything(),
      );

      expect(mockPrisma.inventoryMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            movementType: MovementType.WASTAGE,
            batchId: 'b-1',
          }),
        }),
      );

      expect(res.id).toBe('w-2');
    });
  });

  describe('getWastageSummary', () => {
    it('aggregates total cost, total quantity, and breakdown by reason accurately', async () => {
      mockPrisma.wastageRecord.findMany.mockResolvedValue([
        {
          id: 'w-1',
          productId: 'p-1',
          quantityKg: new Prisma.Decimal('2.000'),
          totalCost: new Prisma.Decimal('160.00'),
          reason: WastageReason.SPOILED,
          product: { id: 'p-1', name: 'Spinach', sku: 'SKU-SPINACH' },
        },
        {
          id: 'w-2',
          productId: 'p-1',
          quantityKg: new Prisma.Decimal('1.500'),
          totalCost: new Prisma.Decimal('120.00'),
          reason: WastageReason.DAMAGED,
          product: { id: 'p-1', name: 'Spinach', sku: 'SKU-SPINACH' },
        },
        {
          id: 'w-3',
          productId: 'p-2',
          quantityKg: new Prisma.Decimal('4.000'),
          totalCost: new Prisma.Decimal('400.00'),
          reason: WastageReason.EXPIRED,
          product: { id: 'p-2', name: 'Carrots', sku: 'SKU-CARROT' },
        },
      ]);

      const summary = await service.getWastageSummary();

      expect(summary.totalRecords).toBe(3);
      expect(summary.totalCost).toBe('680.00'); // 160 + 120 + 400
      expect(summary.totalQuantityKg).toBe('7.500'); // 2 + 1.5 + 4
      expect(summary.reasonBreakdown.SPOILED.count).toBe(1);
      expect(summary.reasonBreakdown.SPOILED.cost).toBe('160.00');
      expect(summary.reasonBreakdown.DAMAGED.count).toBe(1);
      expect(summary.reasonBreakdown.EXPIRED.count).toBe(1);
      expect(summary.topProducts).toHaveLength(2);
      expect(summary.topProducts[0].name).toBe('Carrots'); // highest cost lost (400.00)
    });
  });
});
