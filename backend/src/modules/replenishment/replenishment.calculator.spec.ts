import { describe, expect, it } from 'vitest';
import {
  allocateFefoBatches,
  calculateReplenishment,
  ReplenishmentCalculationInput,
} from './replenishment.calculator.js';

describe('Replenishment Calculator (Pure Function - Section 12.1 & FR-054)', () => {
  const baseInput: ReplenishmentCalculationInput = {
    productId: 'test-prod-1',
    productName: 'Tomatoes',
    sku: 'VEG-TOM-001',
    forecastDemandKg: 15,
    usableStockKg: 8,
    expiringStockKg: 0,
    incomingDeliveriesKg: 2,
    safetyStockKg: 3,
    leadTimeDays: 1,
    shelfLifeDays: 5,
    unitCost: 200,
  };

  it('correctly calculates the canonical worked example from docs (F=15, SS=3, U=8, I=2 -> 8 kg)', () => {
    // R_raw = 15 + 3 - 8 - 2 = 8 kg
    const result = calculateReplenishment(baseInput);

    expect(result.rawRequirementKg).toBe(8);
    expect(result.recommendedQtyKg).toBe(8);
    expect(result.riskFlags).not.toContain('HIGH_RISK_LEAD_TIME_EXCEEDS_SHELF_LIFE');
    expect(result.explanation.toLowerCase()).toContain('recommended order quantity is 8 kg');
  });

  it('adjusts order quantity upwards when 3 kg of existing stock is expiring (U=5 -> 11 kg)', () => {
    // If 3 kg of U is expiring, usable stock U = 8 - 3 = 5 kg
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      usableStockKg: 5,
      expiringStockKg: 3,
    };
    const result = calculateReplenishment(input);

    // R_raw = 15 + 3 - 5 - 2 = 11 kg
    expect(result.rawRequirementKg).toBe(11);
    expect(result.recommendedQtyKg).toBe(11);
    expect(result.expiringStockKg).toBe(3);
    expect(result.riskFlags).toContain('STOCK_EXPIRY_RISK');
    expect(result.explanation).toContain('excluding 3 kg expiring at risk');
  });

  it('adjusts order quantity when incoming delivery is delayed or zero (I=0 -> 13 kg)', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      usableStockKg: 5,
      expiringStockKg: 3,
      incomingDeliveriesKg: 0,
    };
    const result = calculateReplenishment(input);

    // R_raw = 15 + 3 - 5 - 0 = 13 kg
    expect(result.rawRequirementKg).toBe(13);
    expect(result.recommendedQtyKg).toBe(13);
  });

  it('returns 0 order quantity when zero forecast demand is predicted', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      forecastDemandKg: 0,
      usableStockKg: 10,
    };
    const result = calculateReplenishment(input);

    expect(result.recommendedQtyKg).toBe(0);
    expect(result.rawRequirementKg).toBe(0);
  });

  it('returns 0 when current usable stock exceeds forecast plus safety stock', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      forecastDemandKg: 10,
      safetyStockKg: 2,
      usableStockKg: 25,
      incomingDeliveriesKg: 0,
    };
    const result = calculateReplenishment(input);

    expect(result.recommendedQtyKg).toBe(0);
  });

  it('respects Minimum Order Quantity (MOQ) configuration', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      forecastDemandKg: 5,
      usableStockKg: 3,
      incomingDeliveriesKg: 0,
      safetyStockKg: 0,
      // R_raw = 5 - 3 = 2 kg, but MOQ is 10 kg
      minOrderQtyKg: 10,
    };
    const result = calculateReplenishment(input);

    expect(result.rawRequirementKg).toBe(2);
    expect(result.recommendedQtyKg).toBe(10);
    expect(result.explanation).toContain('Adjusted up to minimum order quantity (10 kg)');
  });

  it('scales down order quantity when budget cap is exceeded', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      forecastDemandKg: 50,
      usableStockKg: 0,
      incomingDeliveriesKg: 0,
      safetyStockKg: 0,
      unitCost: 100, // 50 kg * 100 = LKR 5,000
      budgetCapLkr: 2500, // Can only afford 25 kg
    };
    const result = calculateReplenishment(input);

    expect(result.rawRequirementKg).toBe(50);
    expect(result.recommendedQtyKg).toBe(25);
    expect(result.explanation).toContain('Scaled down to fit daily budget limit (LKR 2500)');
  });

  it('flags high risk when supplier lead time exceeds shelf life', () => {
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      leadTimeDays: 4,
      shelfLifeDays: 3,
    };
    const result = calculateReplenishment(input);

    expect(result.riskFlags).toContain('HIGH_RISK_LEAD_TIME_EXCEEDS_SHELF_LIFE');
    expect(result.explanation).toContain('WARNING: Supplier lead time (4 days) is greater than or equal to shelf life (3 days)');
  });

  it('correctly caps order quantity to shelf life max capacity (S_max)', () => {
    // Say forecast demand rate is 2 kg/day over 2-day horizon (F=4, H=2, dailyRate=2).
    // Shelf life is only 2 days, and surviving stock after horizon is 0.
    // Sellable during shelf life = 2 * 2 = 4 kg.
    // If safety stock was huge, say 20 kg, R_raw would be 4 + 20 = 24 kg.
    // But shop can only sell 4 kg before new batch expires! S_max = 4 kg.
    const input: ReplenishmentCalculationInput = {
      ...baseInput,
      forecastDemandKg: 4,
      leadTimeDays: 1,
      reviewPeriodDays: 1,
      usableStockKg: 0,
      incomingDeliveriesKg: 0,
      safetyStockKg: 20,
      shelfLifeDays: 2,
    };
    const result = calculateReplenishment(input);

    expect(result.rawRequirementKg).toBe(24);
    expect(result.shelfLifeCapKg).toBe(4);
    expect(result.recommendedQtyKg).toBe(4);
    expect(result.explanation).toContain('Capped at 4 kg to prevent produce exceeding shelf life');
  });

  it('aggregates multi-day daily forecasts including weekend spikes over horizon H', () => {
    const result = calculateReplenishment({
      ...baseInput,
      usableStockKg: 0,
      incomingDeliveriesKg: 0,
      safetyStockKg: 15,
      leadTimeDays: 1,
      reviewPeriodDays: 1,
      shelfLifeDays: 5,
      forecastMethod: 'MULTI_DAY',
      forecastAnchorDate: '2026-12-04',
      dailyForecastsKg: [
        { date: '2026-12-04', qtyKg: 46.376 }, // Fri
        { date: '2026-12-05', qtyKg: 53.793 }, // Sat (weekend spike)
        { date: '2026-12-06', qtyKg: 48.272 }, // Sun
        { date: '2026-12-07', qtyKg: 41.501 }, // Mon
        { date: '2026-12-08', qtyKg: 42.0 },   // Tue
        { date: '2026-12-09', qtyKg: 42.5 },   // Wed
      ],
    });

    // F = 46.376 + 53.793 = 100.169 kg
    expect(result.forecastDemandKg).toBe(100.169);
    expect(result.rawRequirementKg).toBe(115.169);
    // Sellable over L+1..L+SL (days 2..6) = 53.793 + 48.272 + 41.501 + 42.0 + 42.5 = 228.066
    expect(result.formulaInputsJson.sellableDemandBeforeExpiry).toBe(228.066);
    expect(result.recommendedQtyKg).toBe(115.169);
    expect(result.formulaInputsJson.forecastMethod).toBe('MULTI_DAY');
  });

  it('allocates FEFO batches cumulatively without double-counting demand across batches', () => {
    const anchor = new Date('2026-12-03T00:00:00.000Z');
    const batches = [
      { id: 'b-expired', remainingQtyKg: 5, expiryDate: new Date('2026-12-02T00:00:00.000Z') },
      { id: 'b-on-anchor', remainingQtyKg: 30, expiryDate: new Date('2026-12-03T00:00:00.000Z') },
      { id: 'b-day2', remainingQtyKg: 40, expiryDate: new Date('2026-12-04T00:00:00.000Z') },
      { id: 'b-null', remainingQtyKg: 3, expiryDate: null },
    ];
    // Day 1 (Dec 3) = 20 kg, Day 2 (Dec 4) = 25 kg -> cumulative 2-day capacity = 45 kg
    const alloc = allocateFefoBatches(batches, [20, 25], anchor);

    expect(alloc.totalRemainingStockKg).toBe(78);
    expect(alloc.usableStockKg).toBe(45);
    expect(alloc.expiringStockKg).toBe(33);
  });

  it('computes overlap-free S_max consistently across U+I < F, U+I = F, and U+I > F with L > 1 and reviewPeriod > 1', () => {
    // L = 2, reviewPeriod = 2 => H = 4 (days 0..3: 10, 12, 14, 16 => F = 52)
    // Pre-arrival demand (days 0..1) = 10 + 12 = 22
    // Post-arrival shelf-life window SL = 3 (days 2..4: 14, 16, 18 => D_window = 48)
    const daily = [
      { date: '2026-12-03', qtyKg: 10 },
      { date: '2026-12-04', qtyKg: 12 },
      { date: '2026-12-05', qtyKg: 14 },
      { date: '2026-12-06', qtyKg: 16 },
      { date: '2026-12-07', qtyKg: 18 },
    ];

    // Case 1: U + I < F (U=20, I=10 => 30 < 52; S_at_L = 30 - 22 = 8 => S_max = 48 - 8 = 40)
    const resLt = calculateReplenishment({
      ...baseInput,
      usableStockKg: 20,
      incomingDeliveriesKg: 10,
      safetyStockKg: 10,
      leadTimeDays: 2,
      reviewPeriodDays: 2,
      shelfLifeDays: 3,
      dailyForecastsKg: daily,
    });
    expect(resLt.forecastDemandKg).toBe(52);
    expect(resLt.formulaInputsJson.survivingStock).toBe(8);
    expect(resLt.shelfLifeCapKg).toBe(40);
    expect(resLt.rawRequirementKg).toBe(32); // 52 + 10 - 30
    expect(resLt.recommendedQtyKg).toBe(32);

    // Case 2: U + I == F (U=52, I=0 => S_at_L = 52 - 22 = 30 => S_max = 48 - 30 = 18)
    const resEq = calculateReplenishment({
      ...baseInput,
      usableStockKg: 52,
      incomingDeliveriesKg: 0,
      safetyStockKg: 10,
      leadTimeDays: 2,
      reviewPeriodDays: 2,
      shelfLifeDays: 3,
      dailyForecastsKg: daily,
    });
    expect(resEq.formulaInputsJson.survivingStock).toBe(30);
    expect(resEq.shelfLifeCapKg).toBe(18);
    expect(resEq.rawRequirementKg).toBe(10);
    expect(resEq.recommendedQtyKg).toBe(10);

    // Case 3: U + I > F (U=65, I=0 => S_at_L = 65 - 22 = 43 => S_max = 48 - 43 = 5)
    const resGt = calculateReplenishment({
      ...baseInput,
      usableStockKg: 65,
      incomingDeliveriesKg: 0,
      safetyStockKg: 20,
      leadTimeDays: 2,
      reviewPeriodDays: 2,
      shelfLifeDays: 3,
      dailyForecastsKg: daily,
    });
    expect(resGt.formulaInputsJson.survivingStock).toBe(43);
    expect(resGt.shelfLifeCapKg).toBe(5);
    expect(resGt.rawRequirementKg).toBe(7); // 52 + 20 - 65
    expect(resGt.recommendedQtyKg).toBe(5); // Capped by S_max = 5
  });
});
