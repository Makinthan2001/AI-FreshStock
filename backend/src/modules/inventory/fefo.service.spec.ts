import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { FefoService } from './fefo.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('FefoService (Unit Tests)', () => {
  let service: FefoService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      product: {
        findUnique: vi.fn(),
      },
      inventoryBatch: {
        findMany: vi.fn(),
        update: vi.fn(),
      },
      $queryRaw: vi.fn(),
      $transaction: vi.fn((cb) => cb(mockPrisma)),
    };

    service = new FefoService(mockPrisma as unknown as PrismaService);
  });

  describe('previewFefo', () => {
    it('should throw NotFoundException if product does not exist', async () => {
      mockPrisma.product.findUnique.mockResolvedValue(null);

      await expect(service.previewFefo('non-existent-id', 5)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if requested quantity is <= 0', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p1', name: 'Carrot' });

      await expect(service.previewFefo('p1', 0)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if available unexpired stock is insufficient', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p1', name: 'Carrot' });
      mockPrisma.inventoryBatch.findMany.mockResolvedValue([
        {
          id: 'b1',
          batchNumber: 'BATCH-1',
          remainingQtyKg: new Prisma.Decimal(3.0),
          unitCost: new Prisma.Decimal(50.0),
          expiryDate: new Date(Date.now() + 86400000 * 2),
        },
      ]);

      await expect(service.previewFefo('p1', 5.0)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should allocate batches in FEFO order (earliest expiry first)', async () => {
      mockPrisma.product.findUnique.mockResolvedValue({ id: 'p1', name: 'Carrot' });

      const expiry1 = new Date(Date.now() + 86400000 * 2);
      const expiry2 = new Date(Date.now() + 86400000 * 5);

      mockPrisma.inventoryBatch.findMany.mockResolvedValue([
        {
          id: 'b1',
          batchNumber: 'BATCH-1',
          remainingQtyKg: new Prisma.Decimal(4.0),
          unitCost: new Prisma.Decimal(50.0),
          expiryDate: expiry1,
        },
        {
          id: 'b2',
          batchNumber: 'BATCH-2',
          remainingQtyKg: new Prisma.Decimal(6.0),
          unitCost: new Prisma.Decimal(60.0),
          expiryDate: expiry2,
        },
      ]);

      const result = await service.previewFefo('p1', 7.0);

      expect(result.allocations).toHaveLength(2);
      // Batch 1: all 4.0 kg taken
      expect(result.allocations[0].batchId).toBe('b1');
      expect(result.allocations[0].allocatedQtyKg.toNumber()).toBe(4.0);
      // Batch 2: remaining 3.0 kg taken
      expect(result.allocations[1].batchId).toBe('b2');
      expect(result.allocations[1].allocatedQtyKg.toNumber()).toBe(3.0);

      // Total cost: 4 * 50 + 3 * 60 = 200 + 180 = 380
      expect(result.totalCost.toNumber()).toBe(380);
      // Average cost: 380 / 7 = 54.2857...
      expect(result.totalAllocatedKg.toNumber()).toBe(7.0);
    });
  });
});

