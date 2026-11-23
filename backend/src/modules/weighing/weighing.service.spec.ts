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
      product: {
        findUnique: vi.fn(),
      },
      weighingLabel: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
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

