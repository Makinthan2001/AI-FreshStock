import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ForecastRunStatus, Prisma, RecommendationStatus } from '@prisma/client';
import { ReplenishmentService } from './replenishment.service.js';

describe('ReplenishmentService (Unit)', () => {
  let service: ReplenishmentService;
  let prisma: any;
  let auditService: any;
  let purchasesService: any;
  let mlClientService: any;
  let txMock: any;

  const mockProducts = [
    {
      id: 'prod-1',
      name: 'Tomatoes',
      sku: 'VEG-TOM-001',
      sellingPrice: new Prisma.Decimal('450.00'),
      purchaseCost: new Prisma.Decimal('320.00'),
      safetyStockKg: new Prisma.Decimal('15.000'),
      shelfLifeDays: 5,
      isActive: true,
      category: { id: 'cat-1', name: 'Vegetables' },
    },
    {
      id: 'prod-2',
      name: 'Beans',
      sku: 'VEG-BEA-006',
      sellingPrice: new Prisma.Decimal('480.00'),
      purchaseCost: new Prisma.Decimal('320.00'),
      safetyStockKg: new Prisma.Decimal('4.000'),
      shelfLifeDays: 5,
      isActive: true,
      category: { id: 'cat-1', name: 'Vegetables' },
    },
  ];

  const futureRunDate = new Date(Date.now() + 2 * 86_400_000);
  const futureAnchorStr = futureRunDate.toISOString().slice(0, 10);

  const mockForecastRun = {
    id: 'run-latest-created',
    runDate: futureRunDate,
    createdAt: new Date('2026-12-02T12:00:00.000Z'),
    status: ForecastRunStatus.COMPLETED,
    results: [
      { productId: 'prod-1', forecastedQtyKg: new Prisma.Decimal('41.501') },
      { productId: 'prod-2', forecastedQtyKg: new Prisma.Decimal('19.700') },
    ],
  };

  beforeEach(() => {
    txMock = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      replenishmentRecommendation: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: `rec-${data.productId}`,
          ...data,
          product: mockProducts.find((p) => p.id === data.productId),
          forecastRun: mockForecastRun,
        })),
      },
    };

    prisma = {
      product: {
        findMany: vi.fn().mockResolvedValue(mockProducts),
      },
      forecastRun: {
        findFirst: vi.fn().mockResolvedValue(mockForecastRun),
      },
      supplier: {
        findFirst: vi.fn().mockResolvedValue({ id: 'sup-1', leadTimeDays: 1 }),
      },
      purchaseOrderItem: {
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      replenishmentRecommendation: {
        count: vi.fn().mockResolvedValue(2),
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(async (cb: any) => cb(txMock)),
    };

    auditService = { record: vi.fn().mockResolvedValue(undefined) };
    purchasesService = { createPurchaseOrder: vi.fn() };
    mlClientService = {
      predictBatch: vi.fn().mockImplementation(async (items: any[]) => ({
        items: items.map((it) => ({
          productId: it.productId,
          targetDate: it.targetDate,
          forecastedQtyKg: it.productId === 'P001' ? 45.0 : 20.0,
          lowerBoundKg: 10,
          upperBoundKg: 60,
          confidence: 0.95,
          modelVersion: 'v1.2.0-lgb',
        })),
        modelVersion: 'v1.2.0-lgb',
        count: items.length,
      })),
    };

    service = new ReplenishmentService(prisma, auditService, purchasesService, mlClientService);
  });

  it('uses complete multi-day ML batch forecasts for horizon F and shelf-life calculations', async () => {
    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');

    expect(mlClientService.predictBatch).toHaveBeenCalled();
    const tom = res.recommendations.find((r: any) => r.productId === 'prod-1');
    // H = 2 days -> F = 45 + 45 = 90 kg, SS = 15 -> R_raw = 105 kg
    expect(tom.formulaInputsJson.forecastMethod).toBe('MULTI_DAY');
    expect(tom.formulaInputsJson.forecastAnchorDate).toBe(futureAnchorStr);
    expect(tom.formulaInputsJson.F).toBe(90);
    expect(tom.recommendedQtyKg).toBe(105);
  });

  it('chunks ML batch requests at 100 items when total requests exceed 100', async () => {
    // 18 products * 6 days = 108 requests -> 2 batch calls (100 + 8)
    const manyProducts = Array.from({ length: 18 }, (_, idx) => ({
      ...mockProducts[0],
      id: `prod-${idx + 1}`,
      name: 'Tomatoes',
    }));
    prisma.product.findMany.mockResolvedValue(manyProducts);

    await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');

    expect(mlClientService.predictBatch).toHaveBeenCalledTimes(2);
    expect(mlClientService.predictBatch.mock.calls[0][0]).toHaveLength(100);
    expect(mlClientService.predictBatch.mock.calls[1][0]).toHaveLength(8);
  });

  it('falls back cleanly to FALLBACK_SINGLE_DAY_SCALED when ML service fails or returns partial batch', async () => {
    mlClientService.predictBatch.mockRejectedValue(new Error('ML offline'));

    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');
    const tom = res.recommendations.find((r: any) => r.productId === 'prod-1');

    expect(tom.formulaInputsJson.forecastMethod).toBe('FALLBACK_SINGLE_DAY_SCALED');
    expect(tom.formulaInputsJson.fallbackReason).toContain('ML offline');
    // 41.501 * 2 = 83.002 + 15 = 98.002
    expect(tom.formulaInputsJson.F).toBe(83.002);
    expect(tom.recommendedQtyKg).toBe(98.002);
  });

  it('fails safely when ML service is unavailable and no completed ForecastRun exists', async () => {
    mlClientService.predictBatch.mockRejectedValue(new Error('ML offline'));
    prisma.forecastRun.findFirst.mockResolvedValue(null);

    await expect(
      service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1'),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('selects latest COMPLETED ForecastRun by createdAt desc and supersedes prior PENDING rows', async () => {
    txMock.replenishmentRecommendation.updateMany.mockResolvedValue({ count: 2 });

    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');

    expect(prisma.forecastRun.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: ForecastRunStatus.COMPLETED },
        orderBy: [{ createdAt: 'desc' }, { runDate: 'desc' }],
      }),
    );
    expect(txMock.$executeRaw).toHaveBeenCalledTimes(1);
    expect(txMock.replenishmentRecommendation.updateMany).toHaveBeenCalledWith({
      where: {
        productId: { in: ['prod-1', 'prod-2'] },
        status: RecommendationStatus.PENDING,
      },
      data: { status: RecommendationStatus.REJECTED },
    });
    expect(res.supersededCount).toBe(2);
  });

  it('rejects stale ForecastRun (runDate < today) when ML service is unavailable', async () => {
    mlClientService.predictBatch.mockRejectedValue(new Error('ML offline'));
    const yesterday = new Date(Date.now() - 2 * 86_400_000);
    prisma.forecastRun.findFirst.mockResolvedValue({
      ...mockForecastRun,
      runDate: yesterday,
    });

    await expect(
      service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1'),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('aligns FEFO batch expiry and daily forecast dates to a future ForecastRun anchorDate', async () => {
    const fiveDaysAhead = new Date(Date.now() + 5 * 86_400_000);
    const threeDaysAhead = new Date(Date.now() + 3 * 86_400_000);
    const sixDaysAhead = new Date(Date.now() + 6 * 86_400_000);
    prisma.forecastRun.findFirst.mockResolvedValue({
      ...mockForecastRun,
      runDate: fiveDaysAhead,
    });
    // Batch 1 expires BEFORE future anchor (3d < 5d) => expiring E; Batch 2 expires AFTER (6d > 5d) => usable U
    prisma.inventoryBatch.findMany.mockResolvedValue([
      { id: 'b-before', remainingQtyKg: new Prisma.Decimal('10.000'), expiryDate: threeDaysAhead },
      { id: 'b-after', remainingQtyKg: new Prisma.Decimal('15.000'), expiryDate: sixDaysAhead },
    ]);

    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');
    const tom = res.recommendations.find((r: any) => r.productId === 'prod-1');
    expect(tom.formulaInputsJson.forecastAnchorDate).toBe(fiveDaysAhead.toISOString().slice(0, 10));
    expect(tom.formulaInputsJson.E).toBe(10);
    expect(tom.formulaInputsJson.U).toBe(15);
  });

  it('excludes open POs whose expectedDeliveryDate is after the planning horizon', async () => {
    const farFuture = new Date(Date.now() + 15 * 86_400_000);
    prisma.purchaseOrderItem.findMany.mockResolvedValue([
      {
        orderedQtyKg: new Prisma.Decimal('20.000'),
        receivedQtyKg: new Prisma.Decimal('0.000'),
        purchaseOrder: { expectedAt: farFuture },
      },
    ]);

    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');
    const tom = res.recommendations.find((r: any) => r.productId === 'prod-1');
    expect(tom.formulaInputsJson.I).toBe(0);
  });

  it('skips creating duplicate PENDING recommendation when APPROVED exists for same ForecastRun', async () => {
    txMock.replenishmentRecommendation.findMany.mockResolvedValue([{ productId: 'prod-1' }]);

    const res = await service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1');

    expect(res.skippedApprovedCount).toBe(1);
    expect(res.count).toBe(1);
  });

  it('throws NotFoundException when no active products exist', async () => {
    prisma.product.findMany.mockResolvedValue([]);

    await expect(
      service.generateRecommendations({ reviewPeriodDays: 1 }, 'actor-1'),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('filters recommendations by status and computes estimatedCostLkr accurately in findAll', async () => {
    prisma.replenishmentRecommendation.count.mockResolvedValue(1);
    prisma.replenishmentRecommendation.findMany.mockResolvedValue([
      {
        id: 'rec-1',
        productId: 'prod-1',
        recommendedQtyKg: new Prisma.Decimal('10.000'),
        currentStockKg: new Prisma.Decimal('2.000'),
        safetyStockKg: new Prisma.Decimal('5.000'),
        status: RecommendationStatus.APPROVED,
        formulaInputsJson: {
          unitCost: 320,
          riskFlags: ['EXPIRY_RISK'],
          explanation: 'Test',
        },
        product: mockProducts[0],
      },
    ]);

    const res = await service.findAll({ status: RecommendationStatus.APPROVED, page: 1, limit: 100 });

    expect(res.data).toHaveLength(1);
    expect(res.data[0].estimatedCostLkr).toBe(3200);
  });
});
