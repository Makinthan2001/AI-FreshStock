import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForecastsService } from './forecasts.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { MLClientService } from '../../lib/ml-client/ml-client.service.js';
import { Prisma } from '@prisma/client';

describe('ForecastsService (Unit)', () => {
  let service: ForecastsService;
  let prisma: any;
  let auditService: any;
  let mlClientService: any;

  beforeEach(() => {
    prisma = {
      product: {
        findMany: vi.fn(),
      },
      forecastRun: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      forecastResult: {
        create: vi.fn(),
      },
      $transaction: vi.fn(async (cb) => cb(prisma)),
    };

    auditService = {
      record: vi.fn(),
    };

    mlClientService = {
      predictBatch: vi.fn(),
      getEvaluation: vi.fn(),
    };

    service = new ForecastsService(prisma, auditService, mlClientService);
  });

  it('should run day-ahead forecast, map products to ML canonical codes, and persist results', async () => {
    const mockProducts = [
      { id: 'prod-uuid-1', name: 'Fresh Tomatoes', sku: 'VEG-TOM-001', sellingPrice: new Prisma.Decimal('340.00') },
      { id: 'prod-uuid-2', name: 'Carrots Grade A', sku: 'VEG-CAR-002', sellingPrice: new Prisma.Decimal('390.00') },
    ];
    prisma.product.findMany.mockResolvedValue(mockProducts);

    mlClientService.predictBatch.mockResolvedValue({
      items: [
        { productId: 'P001', targetDate: '2025-12-02', forecastedQtyKg: 38.5, lowerBoundKg: 30.5, upperBoundKg: 46.5, confidence: 0.95, modelVersion: 'v1.0.0-lgb' },
        { productId: 'P002', targetDate: '2025-12-02', forecastedQtyKg: 22.0, lowerBoundKg: 14.0, upperBoundKg: 30.0, confidence: 0.95, modelVersion: 'v1.0.0-lgb' },
      ],
      modelVersion: 'v1.0.0-lgb',
      count: 2,
    });

    mlClientService.getEvaluation.mockResolvedValue({
      modelVersion: 'v1.0.0-lgb',
      testMetrics: { mae: 2.521, rmse: 3.94, wape: 12.74 },
    });

    const mockCreatedRun = {
      id: 'run-uuid-123',
      runDate: new Date('2025-12-02'),
      modelVersion: 'v1.0.0-lgb',
      status: 'COMPLETED',
      results: [
        { id: 'res-1', productId: 'prod-uuid-1', forecastedQtyKg: new Prisma.Decimal('38.500') },
        { id: 'res-2', productId: 'prod-uuid-2', forecastedQtyKg: new Prisma.Decimal('22.000') },
      ],
    };
    prisma.forecastRun.create.mockResolvedValue(mockCreatedRun);
    prisma.forecastRun.findUnique.mockResolvedValue(mockCreatedRun);

    const result = await service.runDayAheadForecast(
      { targetDate: '2025-12-02' },
      'actor-uuid-1',
      '127.0.0.1',
      'Mozilla/5.0',
    );

    expect(prisma.product.findMany).toHaveBeenCalled();
    expect(mlClientService.predictBatch).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ productId: 'P001', dbProductId: 'prod-uuid-1' }),
        expect.objectContaining({ productId: 'P002', dbProductId: 'prod-uuid-2' }),
      ]),
    );

    expect(prisma.forecastRun.create).toHaveBeenCalled();
    expect(prisma.forecastResult.create).toHaveBeenCalledTimes(2);
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'RUN_FORECAST',
        entity: 'ForecastRun',
        entityId: 'run-uuid-123',
      }),
    );
    expect(result).toHaveProperty('id', 'run-uuid-123');
  });

  it('should retrieve latest forecast run with product relations', async () => {
    const mockLatest = {
      id: 'run-uuid-999',
      runDate: new Date('2025-12-01'),
      modelVersion: 'v1.0.0-lgb',
      results: [],
    };
    prisma.forecastRun.findFirst.mockResolvedValue(mockLatest);

    const result = await service.getLatestForecastRun();
    expect(prisma.forecastRun.findFirst).toHaveBeenCalled();
    expect(result).toEqual(mockLatest);
  });

  it('should return model evaluation metrics from ML service', async () => {
    const mockEval = {
      modelVersion: 'v1.0.0-lgb',
      testMetrics: { mae: 2.521, rmse: 3.94, wape: 12.74 },
      baselineComparison: {
        seasonalNaive7: { mae: 3.399, rmse: 5.034, wape: 17.18 },
      },
    };
    mlClientService.getEvaluation.mockResolvedValue(mockEval);

    const result = await service.getEvaluationReport();
    expect(mlClientService.getEvaluation).toHaveBeenCalled();
    expect(result).toEqual(mockEval);
  });
});
