import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ForecastExplainService } from './forecast-explain.service.js';

describe('ForecastExplainService (Unit)', () => {
  let service: ForecastExplainService;
  let prisma: any;
  let mlClientService: any;
  let openAiService: any;

  const mockRun = {
    id: 'run-uuid-1',
    runDate: new Date('2026-12-04T00:00:00.000Z'),
    modelVersion: 'v1.2.0-lgb',
    status: 'COMPLETED',
  };

  const mockResult = {
    id: 'res-uuid-1',
    forecastRunId: 'run-uuid-1',
    productId: 'prod-uuid-beans',
    targetDate: new Date('2026-12-04T00:00:00.000Z'),
    forecastedQtyKg: new Prisma.Decimal('21.958'),
    lowerBoundKg: new Prisma.Decimal('15.051'),
    upperBoundKg: new Prisma.Decimal('28.865'),
    product: {
      id: 'prod-uuid-beans',
      name: 'Beans',
      sku: 'VEG-BEA-006',
      sellingPrice: new Prisma.Decimal('420.00'),
      category: { name: 'Vegetables' },
    },
  };

  const mockMlExplain = {
    productId: 'P006',
    targetDate: '2026-12-04',
    forecastedQtyKg: 21.958,
    baseValueKg: 14.727,
    modelVersion: 'v1.2.0-lgb',
    method: 'LightGBM TreeSHAP (log1p-to-kg proportional attribution)',
    nonCausalNotice:
      'Feature contributions reflect statistical model associations, not proof of real-world causation.',
    topFeatures: [
      {
        feature: 'rolling_mean_14',
        label: '14-Day Average Sales',
        value: 17.979,
        contributionKg: 2.132,
        direction: 'positive',
      },
      {
        feature: 'lag_14',
        label: 'Sales 2 Weeks Ago (Lag 14)',
        value: 11.1,
        contributionKg: -0.391,
        direction: 'negative',
      },
    ],
  };

  beforeEach(() => {
    prisma = {
      forecastRun: { findUnique: vi.fn().mockResolvedValue(mockRun) },
      forecastResult: { findFirst: vi.fn().mockResolvedValue(mockResult) },
      inventoryBatch: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { remainingQtyKg: new Prisma.Decimal('18.500') } }),
      },
    };
    mlClientService = {
      explainPrediction: vi.fn().mockResolvedValue(mockMlExplain),
    };
    openAiService = {
      isConfigured: vi.fn().mockReturnValue(true),
      createChatCompletion: vi.fn(),
    };

    service = new ForecastExplainService(prisma, mlClientService, openAiService);
  });

  it('returns verified OpenAI explanation while keeping persisted forecast and TreeSHAP numbers unchanged', async () => {
    openAiService.createChatCompletion.mockResolvedValue({
      success: true,
      model: 'gpt-4o-mini',
      providerAvailable: true,
      content: JSON.stringify({
        summary: 'Beans are expected to sell approximately 21.96 kg on 2026-12-04.',
        whyWeExpectThis:
          'Recent 14-day sales around 17.98 kg/day lifted the forecast, while softer sales two weeks ago pulled it down slightly.',
        positiveInsights: [
          {
            feature: 'rolling_mean_14',
            description: 'Strong recent 14-day demand supports a higher estimate.',
          },
        ],
        negativeInsights: [
          {
            feature: 'lag_14',
            description: 'Lower sales two weeks ago slightly reduced the estimate.',
          },
        ],
        historicalPatternNote: 'Recent 14-day average sales averaged 17.98 kg/day compared with 11.10 kg two weeks ago.',
        practicalInterpretation: 'Use 21.96 kg as a planning estimate alongside your 18.50 kg in stock.',
        limitations: ['Statistical associations do not prove causation.'],
      }),
    });

    const res = await service.explainRunProduct('run-uuid-1', 'prod-uuid-beans');

    expect(res.runId).toBe('run-uuid-1');
    expect(res.productId).toBe('prod-uuid-beans');
    expect(res.targetDate).toBe('2026-12-04');
    expect(res.modelVersion).toBe('v1.2.0-lgb');
    expect(res.forecastedQtyKg).toBe(21.958);
    expect(res.baseValueKg).toBe(14.727);
    expect(res.positiveFactors[0].contributionKg).toBe(2.132);
    expect(res.negativeFactors[0].contributionKg).toBe(-0.391);
    expect(res.aiExplanation.source).toBe('openai');
    expect(res.aiExplanation.fallbackUsed).toBe(false);
    expect(res.positiveFactors[0].plainDescription).toBe(
      'Strong recent 14-day demand supports a higher estimate.',
    );
  });

  it('falls back deterministically when OPENAI_API_KEY is missing', async () => {
    openAiService.isConfigured.mockReturnValue(false);

    const res = await service.explainRunProduct('run-uuid-1', 'prod-uuid-beans');

    expect(openAiService.createChatCompletion).not.toHaveBeenCalled();
    expect(res.aiExplanation.source).toBe('deterministic-fallback');
    expect(res.aiExplanation.fallbackUsed).toBe(true);
    expect(res.forecastedQtyKg).toBe(21.958);
    expect(res.shapAvailable).toBe(true);
  });

  it('falls back deterministically when OpenAI is unavailable or fails', async () => {
    openAiService.createChatCompletion.mockResolvedValue({
      success: false,
      content: '',
      model: 'gpt-4o-mini',
      providerAvailable: false,
      errorReason: 'OpenAI request timed out',
    });

    const res = await service.explainRunProduct('run-uuid-1', 'prod-uuid-beans');

    expect(res.aiExplanation.source).toBe('deterministic-fallback');
    expect(res.aiExplanation.fallbackUsed).toBe(true);
    expect(res.aiExplanation.errorReason).toContain('timed out');
    expect(res.forecastedQtyKg).toBe(21.958);
  });

  it('rejects invalid or ungrounded OpenAI responses and falls back safely', async () => {
    openAiService.createChatCompletion.mockResolvedValue({
      success: true,
      model: 'gpt-4o-mini',
      providerAvailable: true,
      content: JSON.stringify({
        summary: 'Beans will sell 999.00 kg so you must buy 500 kg immediately.',
        whyWeExpectThis: 'Weather caused a 999 kg spike.',
        historicalPatternNote: 'Sales were 500 kg.',
        practicalInterpretation: 'Order 500 kg.',
        limitations: ['None.'],
      }),
    });

    const res = await service.explainRunProduct('run-uuid-1', 'prod-uuid-beans');

    expect(res.aiExplanation.source).toBe('deterministic-fallback');
    expect(res.aiExplanation.fallbackUsed).toBe(true);
    expect(res.forecastedQtyKg).toBe(21.958);
  });

  it('preserves persisted forecast quantity when ML TreeSHAP service is unavailable', async () => {
    mlClientService.explainPrediction.mockResolvedValue({
      productId: 'P006',
      targetDate: '2026-12-04',
      forecastedQtyKg: 15.0,
      baseValueKg: 15.0,
      modelVersion: 'fallback-heuristic',
      method: 'Heuristic Fallback (ML Service Unavailable)',
      nonCausalNotice: 'Non-causal notice.',
      topFeatures: [],
    });
    openAiService.isConfigured.mockReturnValue(false);

    const res = await service.explainRunProduct('run-uuid-1', 'prod-uuid-beans');

    expect(res.shapAvailable).toBe(false);
    expect(res.forecastedQtyKg).toBe(21.958);
    expect(res.baseValueKg).toBeNull();
    expect(res.topFeatures).toEqual([]);
  });

  it('throws NotFoundException when runId or productId does not exist', async () => {
    prisma.forecastRun.findUnique.mockResolvedValue(null);
    await expect(service.explainRunProduct('missing-run', 'prod-uuid-beans')).rejects.toThrow(
      NotFoundException,
    );

    prisma.forecastRun.findUnique.mockResolvedValue(mockRun);
    prisma.forecastResult.findFirst.mockResolvedValue(null);
    await expect(service.explainRunProduct('run-uuid-1', 'missing-prod')).rejects.toThrow(
      NotFoundException,
    );
  });
});
