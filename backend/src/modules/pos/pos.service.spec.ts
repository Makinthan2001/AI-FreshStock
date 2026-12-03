import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  LabelStatus,
  MovementType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  Role,
  SaleStatus,
} from '@prisma/client';
import { PosService } from './pos.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FefoService } from '../inventory/fefo.service.js';

describe('PosService (Unit Tests)', () => {
  let service: PosService;
  let mockPrisma: any;
  let mockAudit: any;
  let mockFefo: any;

  beforeEach(() => {
    mockPrisma = {
      sale: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      saleItem: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(),
      },
      weighingLabel: {
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      payment: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
      },
      inventoryMovement: {
        create: vi.fn(),
      },
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([
          { remainingQtyKg: new Prisma.Decimal('100.000') },
        ]),
      },
      user: {
        findUnique: vi.fn(),
      },
      refund: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(async (cb) => cb(mockPrisma)),
      $queryRaw: vi.fn(),
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockFefo = {
      allocateFefo: vi.fn(),
    };

    service = new PosService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
      mockFefo as unknown as FefoService,
    );
  });

  describe('getOrCreateActiveCheckout', () => {
    it('returns existing open checkout if one exists', async () => {
      const existingSale = { id: 'sale-1', status: SaleStatus.OPEN, cashierId: 'cashier-1', items: [] };
      mockPrisma.sale.findFirst.mockResolvedValue(existingSale);

      const result = await service.getOrCreateActiveCheckout('cashier-1');
      expect(result).toBe(existingSale);
      expect(mockPrisma.sale.create).not.toHaveBeenCalled();
    });

    it('creates new open checkout if none exists', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);
      const newSale = { id: 'sale-2', status: SaleStatus.OPEN, cashierId: 'cashier-1', items: [] };
      mockPrisma.sale.create.mockResolvedValue(newSale);

      const result = await service.getOrCreateActiveCheckout('cashier-1');
      expect(result).toBe(newSale);
      expect(mockPrisma.sale.create).toHaveBeenCalled();
    });
  });

  describe('addItemToCart', () => {
    it('throws NotFoundException if sale does not exist', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue(null);
      await expect(
        service.addItemToCart('sale-x', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if sale is not OPEN', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.COMPLETED,
        cashierId: 'cashier-1',
      });
      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ForbiddenException if cashier does not own the sale and is not admin', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-2',
      });
      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException if weighing label code is not found', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue(null);

      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-NOTFOUND' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if label is already SOLD', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        labelCode: 'LBL-1',
        status: LabelStatus.SOLD,
      });

      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow('already been sold');
    });

    it('throws BadRequestException if label is EXPIRED', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        labelCode: 'LBL-1',
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() - 3600000), // expired 1 hour ago
      });

      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow('expired');
    });

    it('throws ConflictException if label is reserved by another checkout', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        labelCode: 'LBL-1',
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 3600000),
        reservedBySaleId: 'other-sale-999',
      });

      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException if label is already in this cart', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        labelCode: 'LBL-1',
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 3600000),
        reservedBySaleId: null,
      });
      mockPrisma.saleItem.findUnique.mockResolvedValue({ id: 'item-1', labelId: 'lbl-1' });

      await expect(
        service.addItemToCart('sale-1', { labelCode: 'LBL-1' }, 'cashier-1', Role.CASHIER),
      ).rejects.toThrow(ConflictException);
    });

    it('reserves label and adds item to cart, updating sale totals', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.weighingLabel.findUnique.mockResolvedValue({
        id: 'lbl-1',
        labelCode: 'LBL-1',
        productId: 'prod-1',
        weightKg: new Prisma.Decimal('1.500'),
        unitPrice: new Prisma.Decimal('100.00'),
        totalAmount: new Prisma.Decimal('150.00'),
        status: LabelStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 3600000),
        reservedBySaleId: null,
      });
      mockPrisma.saleItem.findUnique.mockResolvedValue(null);
      mockPrisma.saleItem.findMany.mockResolvedValue([
        {
          id: 'item-1',
          lineAmount: new Prisma.Decimal('150.00'),
        },
      ]);
      mockPrisma.sale.update.mockResolvedValue({
        id: 'sale-1',
        totalAmount: new Prisma.Decimal('150.00'),
        items: [{ id: 'item-1' }],
      });

      const res = await service.addItemToCart(
        'sale-1',
        { labelCode: 'LBL-1' },
        'cashier-1',
        Role.CASHIER,
      );

      expect(mockPrisma.weighingLabel.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'lbl-1',
          status: LabelStatus.ACTIVE,
          expiresAt: { gt: expect.any(Date) },
          reservedBySaleId: null,
        },
        data: { reservedBySaleId: 'sale-1' },
      });
      expect(mockPrisma.saleItem.create).toHaveBeenCalled();
      expect(res.id).toBe('sale-1');
    });
  });

  describe('removeItemFromCart', () => {
    it('releases label reservation, removes item and recalculates total', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
      });
      mockPrisma.saleItem.findFirst.mockResolvedValue({
        id: 'item-1',
        saleId: 'sale-1',
        labelId: 'lbl-1',
      });
      mockPrisma.saleItem.findMany.mockResolvedValue([]);
      mockPrisma.sale.update.mockResolvedValue({
        id: 'sale-1',
        totalAmount: new Prisma.Decimal(0),
        items: [],
      });

      const res = await service.removeItemFromCart('sale-1', 'item-1', 'cashier-1', Role.CASHIER);

      expect(mockPrisma.weighingLabel.update).toHaveBeenCalledWith({
        where: { id: 'lbl-1' },
        data: { reservedBySaleId: null },
      });
      expect(mockPrisma.saleItem.delete).toHaveBeenCalledWith({
        where: { id: 'item-1' },
      });
      expect(res.id).toBe('sale-1');
    });
  });

  describe('cancelCheckout', () => {
    it('releases all reserved labels and marks sale CANCELLED', async () => {
      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.OPEN,
        cashierId: 'cashier-1',
        items: [{ labelId: 'lbl-1' }, { labelId: 'lbl-2' }],
      });
      mockPrisma.sale.update.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.CANCELLED,
      });

      const res = await service.cancelCheckout('sale-1', 'cashier-1', Role.CASHIER);

      expect(mockPrisma.weighingLabel.update).toHaveBeenCalledTimes(2);
      expect(mockPrisma.sale.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: SaleStatus.CANCELLED }),
        }),
      );
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CANCEL_CHECKOUT' }),
      );
      expect(res.status).toBe(SaleStatus.CANCELLED);
    });
  });

  it('blocks addItemToCart when unexpired batch stock is insufficient for scanned label', async () => {
    mockPrisma.sale.findUnique.mockResolvedValue({
      id: 'sale-1',
      cashierId: 'cashier-1',
      status: SaleStatus.OPEN,
    });
    mockPrisma.weighingLabel.findUnique.mockResolvedValue({
      id: 'lbl-1',
      labelCode: 'LBL-20261203-111111',
      status: LabelStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 3600_000),
      reservedBySaleId: null,
      productId: 'prod-1',
      weightKg: new Prisma.Decimal('2.000'),
      unitPrice: new Prisma.Decimal('450.00'),
      totalAmount: new Prisma.Decimal('900.00'),
      product: { id: 'prod-1', name: 'Tomatoes', sku: 'VEG-TOM-004' },
    });
    mockPrisma.saleItem.findUnique.mockResolvedValue(null);
    mockPrisma.inventoryBatch.findMany.mockResolvedValue([
      { remainingQtyKg: new Prisma.Decimal('1.000') },
    ]);
    mockPrisma.saleItem.findMany.mockResolvedValue([]);

    await expect(
      service.addItemToCart(
        'sale-1',
        { labelCode: 'LBL-20261203-111111' },
        'cashier-1',
        Role.CASHIER,
      ),
    ).rejects.toThrow(/Insufficient unexpired stock.*Requested: 2\.000 kg, Available: 1\.000 kg/);
    expect(mockPrisma.weighingLabel.updateMany).not.toHaveBeenCalled();
  });

  describe('completeCheckoutPayment', () => {
    it('returns existing sale if idempotencyKey has already completed payment for this sale', async () => {
      const completedSale = { id: 'sale-1', status: SaleStatus.COMPLETED };
      mockPrisma.payment.findUnique.mockResolvedValue({
        id: 'pay-1',
        saleId: 'sale-1',
        sale: completedSale,
      });

      const res = await service.completeCheckoutPayment(
        'sale-1',
        { paymentMethod: PaymentMethod.CASH, amount: 150, idempotencyKey: 'key-1' },
        'cashier-1',
        Role.CASHIER,
      );

      expect(res).toBe(completedSale);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws BadRequestException if payment amount does not match server-calculated total', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue(null);
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'sale-1', status: SaleStatus.OPEN, cashierId: 'cashier-1' },
      ]);
      mockPrisma.saleItem.findMany.mockResolvedValue([
        {
          id: 'item-1',
          productId: 'prod-1',
          weightKg: new Prisma.Decimal('1.5'),
          lineAmount: new Prisma.Decimal('150.00'),
          product: { id: 'prod-1' },
          label: { id: 'lbl-1' },
        },
      ]);
      mockPrisma.payment.findFirst.mockResolvedValue(null);

      await expect(
        service.completeCheckoutPayment(
          'sale-1',
          { paymentMethod: PaymentMethod.CASH, amount: 99.99, idempotencyKey: 'key-diff' },
          'cashier-1',
          Role.CASHIER,
        ),
      ).rejects.toThrow('Payment amount mismatch');
    });

    it('completes checkout atomically: creates payment, marks sale COMPLETED, labels SOLD, allocates FEFO', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue(null);
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'sale-1', status: SaleStatus.OPEN, cashierId: 'cashier-1' },
      ]);
      mockPrisma.saleItem.findMany.mockResolvedValue([
        {
          id: 'item-1',
          productId: 'prod-1',
          weightKg: new Prisma.Decimal('2.000'),
          lineAmount: new Prisma.Decimal('300.00'),
          labelId: 'lbl-1',
        },
      ]);
      mockPrisma.payment.findFirst.mockResolvedValue(null);
      mockPrisma.payment.create.mockResolvedValue({ id: 'pay-1', amount: new Prisma.Decimal('300.00') });
      mockPrisma.sale.update.mockResolvedValue({ id: 'sale-1', status: SaleStatus.COMPLETED });

      mockFefo.allocateFefo.mockResolvedValue({
        allocations: [
          {
            batchId: 'batch-1',
            batchNumber: 'BATCH-001',
            allocatedQtyKg: new Prisma.Decimal('2.000'),
            unitCost: new Prisma.Decimal('80.00'),
          },
        ],
        totalAllocatedKg: new Prisma.Decimal('2.000'),
        totalCost: new Prisma.Decimal('160.00'),
        averageUnitCost: new Prisma.Decimal('80.00'),
      });

      mockPrisma.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: SaleStatus.COMPLETED,
        totalAmount: new Prisma.Decimal('300.00'),
      });

      const res = await service.completeCheckoutPayment(
        'sale-1',
        { paymentMethod: PaymentMethod.CASH, amount: 300.0, idempotencyKey: 'key-valid' },
        'cashier-1',
        Role.CASHIER,
      );

      expect(mockPrisma.payment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            saleId: 'sale-1',
            paymentMethod: PaymentMethod.CASH,
            status: PaymentStatus.PAID,
          }),
        }),
      );

      expect(mockPrisma.weighingLabel.update).toHaveBeenCalledWith({
        where: { id: 'lbl-1' },
        data: {
          status: LabelStatus.SOLD,
          saleId: 'sale-1',
          reservedBySaleId: null,
        },
      });

      expect(mockFefo.allocateFefo).toHaveBeenCalledWith(
        'prod-1',
        expect.any(Prisma.Decimal),
        expect.anything(),
      );

      expect(mockPrisma.inventoryMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            productId: 'prod-1',
            movementType: MovementType.SALE,
            quantityKg: new Prisma.Decimal('2.000'),
          }),
        }),
      );

      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CHECKOUT_SALE' }),
      );
      expect(res?.status).toBe(SaleStatus.COMPLETED);
    });
  });

  describe('getSales (IDOR security check)', () => {
    it('strictly scopes queries to currentUserId when role is CASHIER', async () => {
      mockPrisma.sale.findMany.mockResolvedValue([]);
      mockPrisma.sale.count.mockResolvedValue(0);

      await service.getSales(
        { cashierId: 'other-cashier-id' }, // Attacker trying to view another cashier
        'my-cashier-id',
        Role.CASHIER,
      );

      expect(mockPrisma.sale.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cashierId: 'my-cashier-id', // IDOR protection applied!
          }),
        }),
      );
    });

    it('allows ADMIN to query any cashierId', async () => {
      mockPrisma.sale.findMany.mockResolvedValue([]);
      mockPrisma.sale.count.mockResolvedValue(0);

      await service.getSales(
        { cashierId: 'target-cashier-id' },
        'admin-id',
        Role.ADMIN,
      );

      expect(mockPrisma.sale.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cashierId: 'target-cashier-id',
          }),
        }),
      );
    });
  });

  describe('getShiftSummary (Cash Drawer Refund Integration)', () => {
    it('subtracts only completed CASH refunds from netCashCollections and excludes SIMULATED/unknown from drawer', async () => {
      mockPrisma.sale.findMany.mockResolvedValue([
        {
          id: 's1',
          totalAmount: new Prisma.Decimal('1410.00'),
          items: [{ weightKg: new Prisma.Decimal('1.000') }],
          payments: [
            {
              paymentMethod: PaymentMethod.CASH,
              status: PaymentStatus.PAID,
              amount: new Prisma.Decimal('1410.00'),
            },
          ],
        },
        {
          id: 's2',
          totalAmount: new Prisma.Decimal('240.00'),
          items: [{ weightKg: new Prisma.Decimal('0.500') }],
          payments: [
            {
              paymentMethod: PaymentMethod.SIMULATED,
              status: PaymentStatus.PAID,
              amount: new Prisma.Decimal('240.00'),
            },
          ],
        },
      ]);

      mockPrisma.refund.findMany.mockResolvedValue([
        { amount: new Prisma.Decimal('100.00'), refundMethod: PaymentMethod.CASH },
        { amount: new Prisma.Decimal('40.00'), refundMethod: PaymentMethod.SIMULATED },
        { amount: new Prisma.Decimal('25.00'), refundMethod: null },
      ]);

      const summary = await service.getShiftSummary({}, 'cashier-1', Role.CASHIER);

      expect(mockPrisma.refund.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: RefundStatus.REFUNDED,
            refundedById: 'cashier-1',
            refundedAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );

      expect(summary.totalSalesAmount).toBe('1650.00');
      expect(summary.completedRefundsCount).toBe(3);
      expect(summary.completedRefundsAmount).toBe('165.00');
      expect(summary.netSalesAmount).toBe('1485.00');
      expect(summary.totalCashAmount).toBe('1410.00');
      expect(summary.cashRefundsAmount).toBe('100.00');
      expect(summary.netCashCollections).toBe('1310.00');
      expect(summary.totalSimulatedCardAmount).toBe('240.00');
      expect(summary.simulatedCardRefundsAmount).toBe('40.00');
      expect(summary.netSimulatedCardAmount).toBe('200.00');
      expect(summary.unknownMethodRefundsAmount).toBe('25.00');
    });
  });
});
