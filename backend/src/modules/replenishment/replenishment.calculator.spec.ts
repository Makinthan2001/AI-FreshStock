import { describe, expect, it } from 'vitest';
import {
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
});
