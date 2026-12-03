import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, RefundStatus } from '@prisma/client';
import { ReportsService } from './reports.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('ReportsService - Refund Financial Integration', () => {
  let service: ReportsService;
  let mockPrisma: any;
  let mockAudit: any;

  const sampleSales = [
    {
      id: 'sale-1',
      saleNumber: 'SALE-20261203-0001',
      totalAmount: 1000,
      completedAt: new Date('2026-12-03T09:00:00Z'),
      status: 'COMPLETED',
      cashier: { id: 'c1', username: 'cashier1', fullName: 'Cashier One' },
      items: [{ weightKg: 2.5 }],
      payments: [{ paymentMethod: PaymentMethod.CASH, amount: 1000, status: PaymentStatus.PAID }],
    },
    {
      id: 'sale-2',
      saleNumber: 'SALE-20261203-0002',
      totalAmount: 500,
      completedAt: new Date('2026-12-03T10:00:00Z'),
      status: 'COMPLETED',
      cashier: { id: 'c1', username: 'cashier1', fullName: 'Cashier One' },
      items: [{ weightKg: 1.0 }],
      payments: [{ paymentMethod: PaymentMethod.SIMULATED, amount: 500, status: PaymentStatus.PAID }],
    },
  ];

  beforeEach(() => {
    mockPrisma = {
      sale: {
        findMany: vi.fn().mockResolvedValue(sampleSales),
      },
      refund: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    mockAudit = {
      record: vi.fn().mockResolvedValue({}),
    };
    service = new ReportsService(
      mockPrisma as unknown as PrismaService,
      mockAudit as unknown as AuditService,
    );
  });

  it('queries strictly RefundStatus.REFUNDED and computes Gross Sales, Completed Refunds, and Net Revenue accurately', async () => {
    mockPrisma.refund.findMany.mockResolvedValueOnce([
      { amount: 150, refundMethod: PaymentMethod.CASH },
      { amount: 50, refundMethod: PaymentMethod.CASH },
      { amount: 100, refundMethod: PaymentMethod.SIMULATED },
    ]);

    const res: any = await service.getSalesReport(
      { dateFrom: '2026-12-03', dateTo: '2026-12-03', format: 'json' },
      'admin-1',
    );

    expect(mockPrisma.refund.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: RefundStatus.REFUNDED,
          refundedAt: expect.objectContaining({
            gte: expect.any(Date),
            lte: expect.any(Date),
          }),
        }),
      }),
    );

    expect(res.summary.grossRevenue).toBe('1500.00');
    expect(res.summary.completedRefunds).toBe('300.00');
    expect(res.summary.netRevenue).toBe('1200.00');
    expect(res.summary.grossCash).toBe('1000.00');
    expect(res.summary.cashRefunds).toBe('200.00');
    expect(res.summary.netCash).toBe('800.00');
    expect(res.summary.grossSimulatedCard).toBe('500.00');
    expect(res.summary.simulatedCardRefunds).toBe('100.00');
    expect(res.summary.netSimulatedCard).toBe('400.00');
    expect(res.summary.unknownMethodRefunds).toBe('0.00');
  });

  it('deducts historical refunds with null refundMethod from netRevenue without misclassifying as CASH or SIMULATED', async () => {
    mockPrisma.refund.findMany.mockResolvedValueOnce([
      { amount: 40, refundMethod: null },
    ]);

    const res: any = await service.getSalesReport({ format: 'json' }, 'admin-1');

    expect(res.summary.grossRevenue).toBe('1500.00');
    expect(res.summary.completedRefunds).toBe('40.00');
    expect(res.summary.netRevenue).toBe('1460.00');
    expect(res.summary.unknownMethodRefunds).toBe('40.00');
    expect(res.summary.cashRefunds).toBe('0.00');
    expect(res.summary.netCash).toBe('1000.00');
    expect(res.summary.simulatedCardRefunds).toBe('0.00');
    expect(res.summary.netSimulatedCard).toBe('500.00');
  });

  it('includes matching Gross, Completed Refunds, Net Revenue, Net Cash, and Net Simulated Card summary rows in CSV export', async () => {
    mockPrisma.refund.findMany.mockResolvedValueOnce([
      { amount: 200, refundMethod: PaymentMethod.CASH },
      { amount: 50, refundMethod: PaymentMethod.SIMULATED },
    ]);

    const res: any = await service.getSalesReport({ format: 'csv' }, 'admin-1');

    expect(res.isCsv).toBe(true);
    expect(res.csvData).toContain('SUMMARY: Gross Sales');
    expect(res.csvData).toContain('1500.00');
    expect(res.csvData).toContain('SUMMARY: Completed Refunds');
    expect(res.csvData).toContain("'-250.00");
    expect(res.csvData).toContain('SUMMARY: Net Revenue');
    expect(res.csvData).toContain('1250.00');
    expect(res.csvData).toContain('SUMMARY: Net Cash');
    expect(res.csvData).toContain('800.00');
    expect(res.csvData).toContain('SUMMARY: Net Simulated Card');
    expect(res.csvData).toContain('450.00');
  });
});
