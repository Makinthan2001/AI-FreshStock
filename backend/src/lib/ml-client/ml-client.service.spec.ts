import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MLClientService } from './ml-client.service.js';

describe('MLClientService (Timeout & No-Silent-Fallback)', () => {
  let service: MLClientService;
  const mockConfig = {
    get: vi.fn((key: string, defaultVal?: unknown) => {
      if (key === 'ML_SERVICE_URL') return 'http://localhost:8000';
      if (key === 'ML_SERVICE_KEY') return 'test-key';
      if (key === 'ML_SERVICE_TIMEOUT_MS') return 15000;
      return defaultVal;
    }),
  } as any;

  beforeEach(() => {
    service = new MLClientService(mockConfig);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns genuine v1.2.0-lgb batch predictions when ML service responds validly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          modelVersion: 'v1.2.0-lgb',
          count: 1,
          items: [
            {
              productId: 'P001',
              targetDate: '2026-12-06',
              forecastedQtyKg: 48.272,
              lowerBoundKg: 41.365,
              upperBoundKg: 55.179,
              confidence: 0.95,
              modelVersion: 'v1.2.0-lgb',
            },
          ],
        }),
      }),
    );

    const res = await service.predictBatch([{ productId: 'P001', targetDate: '2026-12-06' }]);
    expect(res.modelVersion).toBe('v1.2.0-lgb');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].forecastedQtyKg).toBe(48.272);
  });

  it('throws GatewayTimeoutException on AbortError instead of silent 15 kg fallback', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

    await expect(
      service.predictBatch([{ productId: 'P001', targetDate: '2026-12-06' }]),
    ).rejects.toThrow(GatewayTimeoutException);
  });

  it('throws ServiceUnavailableException when ML service is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:8000')));

    await expect(
      service.predictBatch([{ productId: 'P001', targetDate: '2026-12-06' }]),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('throws BadGatewayException on invalid or fallback-heuristic ML response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          modelVersion: 'fallback-heuristic',
          count: 1,
          items: [
            {
              productId: 'P001',
              targetDate: '2026-12-06',
              forecastedQtyKg: 15,
              lowerBoundKg: 10,
              upperBoundKg: 20,
              confidence: 0.85,
              modelVersion: 'fallback-heuristic',
            },
          ],
        }),
      }),
    );

    await expect(
      service.predictBatch([{ productId: 'P001', targetDate: '2026-12-06' }]),
    ).rejects.toThrow(BadGatewayException);
  });
});
