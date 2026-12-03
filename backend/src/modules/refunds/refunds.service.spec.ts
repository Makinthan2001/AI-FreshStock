import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PaymentMethod, Prisma, RefundStatus, Role, SaleStatus } from '@prisma/client';
import { RefundsService } from './refunds.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('RefundsService (Unit Tests)', () => {
  let service: RefundsService;
  let mockPrisma: any;
  let mockAudit: any;

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn((cb: any) => cb(mockPrisma)),
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'sale-1' }]),
      sale: {
        findUnique: vi.fn(),
      },
      refund: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        update: vi.fn(),
      },
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new RefundsService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
    );
  });

  it('creates a refund request for cashier own completed sale and logs audit', async () => {
    mockPrisma.sale.findUnique.mockResolvedValue({
      id: 'sale-1',
      saleNumber: 'SALE-20261203-1001',
      status: SaleStatus.COMPLETED,
      cashierId: 'cashier-1',
      totalAmount: new Prisma.Decimal('1000.00'),
      refunds: [{ amount: new Prisma.Decimal('200.00'), status: RefundStatus.REJECTED }],
    });
    mockPrisma.refund.create.mockImplementation(({ data }: any) =>
      Promise.resolve({
        id: 'ref-1',
        ...data,
        sale: { id: 'sale-1', saleNumber: 'SALE-20261203-1001', totalAmount: '1000.00' },
      }),
    );

    const res = await service.create(
      { saleId: 'sale-1', amount: 400, reason: 'Damaged produce returned' },
      'cashier-1',
      Role.CASHIER,
    );

    expect(res.status).toBe(RefundStatus.REQUESTED);
    expect(res.amount.toString()).toBe('400');
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'REFUND_REQUESTED', entity: 'Refund' }),
    );
  });

  it('forbids cashier from requesting a refund for another cashier sale', async () => {
    mockPrisma.sale.findUnique.mockResolvedValue({
      id: 'sale-1',
      status: SaleStatus.COMPLETED,
      cashierId: 'other-cashier',
      totalAmount: new Prisma.Decimal('500.00'),
      refunds: [],
    });

    await expect(
      service.create(
        { saleId: 'sale-1', amount: 100, reason: 'Customer return' },
        'cashier-1',
        Role.CASHIER,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects zero and negative refund amounts', async () => {
    await expect(
      service.create(
        { saleId: 'sale-1', amount: 0, reason: 'Zero amount' },
        'cashier-1',
        Role.CASHIER,
      ),
    ).rejects.toThrow(UnprocessableEntityException);

    await expect(
      service.create(
        { saleId: 'sale-1', amount: -50, reason: 'Negative amount' },
        'cashier-1',
        Role.CASHIER,
      ),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('rejects refund amount exceeding remaining refundable balance', async () => {
    mockPrisma.sale.findUnique.mockResolvedValue({
      id: 'sale-1',
      status: SaleStatus.COMPLETED,
      cashierId: 'cashier-1',
      totalAmount: new Prisma.Decimal('1000.00'),
      refunds: [
        { amount: new Prisma.Decimal('400.00'), status: RefundStatus.APPROVED },
        { amount: new Prisma.Decimal('300.00'), status: RefundStatus.REQUESTED },
      ],
    });

    await expect(
      service.create(
        { saleId: 'sale-1', amount: 350, reason: 'Exceeds remaining 300' },
        'cashier-1',
        Role.CASHIER,
      ),
    ).rejects.toThrow(/remaining refundable sale total \(LKR 300\.00\)/);
    expect(mockPrisma.refund.create).not.toHaveBeenCalled();
  });

  it('approves and rejects REQUESTED refunds and blocks double-processing', async () => {
    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.REQUESTED,
    });
    mockPrisma.refund.update.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.APPROVED,
    });

    const approved = await service.approve('ref-1', 'admin-1');
    expect(approved.status).toBe(RefundStatus.APPROVED);

    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.APPROVED,
    });
    await expect(service.reject('ref-1', 'admin-1', 'Too late')).rejects.toThrow(
      ConflictException,
    );

    mockPrisma.refund.findUnique.mockResolvedValueOnce(null);
    await expect(service.approve('missing', 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('scopes findAll to requestedById for CASHIER and returns all for ADMIN', async () => {
    await service.findAll('cashier-1', Role.CASHIER);
    expect(mockPrisma.refund.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { requestedById: 'cashier-1' },
      }),
    );

    await service.findAll('admin-1', Role.ADMIN);
    expect(mockPrisma.refund.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
  });

  it('completes an APPROVED refund to REFUNDED with refundedById/refundedAt and blocks invalid/duplicate completions', async () => {
    // 1. Valid APPROVED -> REFUNDED
    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.APPROVED,
      requestedById: 'cashier-1',
      sale: { id: 'sale-1', saleNumber: 'SALE-1', cashierId: 'cashier-1' },
    });
    mockPrisma.refund.update.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.REFUNDED,
      refundMethod: PaymentMethod.CASH,
      refundedById: 'cashier-1',
      refundedAt: new Date(),
    });

    const completed = await service.complete(
      'ref-1',
      PaymentMethod.CASH,
      'cashier-1',
      Role.CASHIER,
    );
    expect(completed.status).toBe(RefundStatus.REFUNDED);
    expect(completed.refundMethod).toBe(PaymentMethod.CASH);
    expect(mockPrisma.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: RefundStatus.REFUNDED,
          refundMethod: PaymentMethod.CASH,
          refundedById: 'cashier-1',
        }),
      }),
    );
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'REFUND_COMPLETED',
        entity: 'Refund',
        newValues: expect.objectContaining({
          status: RefundStatus.REFUNDED,
          refundMethod: PaymentMethod.CASH,
        }),
      }),
    );

    // 2. Duplicate completion (already REFUNDED)
    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-1',
      status: RefundStatus.REFUNDED,
      requestedById: 'cashier-1',
      sale: { id: 'sale-1', saleNumber: 'SALE-1', cashierId: 'cashier-1' },
    });
    await expect(
      service.complete('ref-1', PaymentMethod.CASH, 'cashier-1', Role.CASHIER),
    ).rejects.toThrow(ConflictException);

    // 3. Invalid transition (REQUESTED or REJECTED)
    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-2',
      status: RefundStatus.REQUESTED,
      requestedById: 'cashier-1',
      sale: { id: 'sale-1', saleNumber: 'SALE-1', cashierId: 'cashier-1' },
    });
    await expect(
      service.complete('ref-2', PaymentMethod.SIMULATED, 'cashier-1', Role.CASHIER),
    ).rejects.toThrow(ConflictException);

    // 4. Cross-cashier forbidden
    mockPrisma.refund.findUnique.mockResolvedValueOnce({
      id: 'ref-3',
      status: RefundStatus.APPROVED,
      requestedById: 'other-cashier',
      sale: { id: 'sale-2', saleNumber: 'SALE-2', cashierId: 'other-cashier' },
    });
    await expect(
      service.complete('ref-3', PaymentMethod.CASH, 'cashier-1', Role.CASHIER),
    ).rejects.toThrow(ForbiddenException);
  });
});
