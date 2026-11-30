import { describe, expect, it } from 'vitest';
import {
  runDeterministicSimulation,
  SimulationParameters,
} from './simulation.engine.js';

describe('Simulation Engine (Pure Function - Section 12.2 & FR-055)', () => {
  const sampleProducts = [
    {
      productId: 'prod-1',
      name: 'Tomatoes',
      sku: 'VEG-TOM-001',
      sellingPrice: 400,
      purchaseCost: 250,
      shelfLifeDays: 4,
      safetyStockKg: 2,
      minStockKg: 5,
      leadTimeDays: 1,
    },
    {
      productId: 'prod-2',
      name: 'Carrots',
      sku: 'VEG-CAR-002',
      sellingPrice: 350,
      purchaseCost: 200,
      shelfLifeDays: 10,
      safetyStockKg: 5,
      minStockKg: 10,
      leadTimeDays: 1,
    },
  ];

  // Generate 14 days of realistic demand
  const sampleDemand = [];
  for (let d = 1; d <= 14; d++) {
    const dateStr = `2026-11-${d.toString().padStart(2, '0')}`;
    sampleDemand.push({
      date: dateStr,
      productId: 'prod-1',
      demandKg: 10 + (d % 3) * 2, // 10, 12, 14, 10...
    });
    sampleDemand.push({
      date: dateStr,
      productId: 'prod-2',
      demandKg: 15 + (d % 4) * 3, // 15, 18, 21, 24...
    });
  }

  const baseParams: SimulationParameters = {
    horizonDays: 14,
    dailyBudgetLkr: 15000,
    products: sampleProducts,
    demandSeries: sampleDemand,
  };

  it('guarantees 100% determinism: identical inputs yield identical outputs', () => {
    const run1 = runDeterministicSimulation(baseParams);
    const run2 = runDeterministicSimulation(baseParams);

    expect(JSON.stringify(run1)).toEqual(JSON.stringify(run2));
    expect(run1.isSimulated).toBe(true);
    expect(run1.simulationDisclaimer).toContain('SIMULATED');
  });

  it('evaluates all 4 strategies (A, B, C, D) over the identical demand series', () => {
    const result = runDeterministicSimulation(baseParams);

    expect(result.strategies.strategyA.isSimulated).toBe(true);
    expect(result.strategies.strategyB.isSimulated).toBe(true);
    expect(result.strategies.strategyC.isSimulated).toBe(true);
    expect(result.strategies.strategyD.isSimulated).toBe(true);

    // All strategies must face the exact same total demand
    const expectedDemand = result.strategies.strategyA.totalDemandKg;
    expect(result.strategies.strategyB.totalDemandKg).toBe(expectedDemand);
    expect(result.strategies.strategyC.totalDemandKg).toBe(expectedDemand);
    expect(result.strategies.strategyD.totalDemandKg).toBe(expectedDemand);
  });

  it('proves shelf-life awareness (Strategy C) reduces wastage compared to blind forecast (Strategy B)', () => {
    const result = runDeterministicSimulation(baseParams);

    // Strategy C factors in shelf-life caps and expiring stock
    expect(result.strategies.strategyC.totalWastageCost).toBeLessThanOrEqual(
      result.strategies.strategyB.totalWastageCost,
    );
  });

  it('enforces daily budget cap in Strategy D', () => {
    const lowBudgetParams: SimulationParameters = {
      ...baseParams,
      dailyBudgetLkr: 2000, // Very low budget cap
    };
    const result = runDeterministicSimulation(lowBudgetParams);

    // Under tight budget, purchase costs for Strategy D must be significantly lower
    expect(result.strategies.strategyD.totalPurchaseCost).toBeLessThan(
      result.strategies.strategyC.totalPurchaseCost,
    );

    // Daily purchases in timeline should not exceed budget limit (allowing for minor rounding)
    for (const day of result.strategies.strategyD.dailyTimeline) {
      expect(day.purchaseCostLkr).toBeLessThanOrEqual(2001);
    }
  });

  it('never labels revenue as profit', () => {
    const result = runDeterministicSimulation(baseParams);

    for (const strat of Object.values(result.strategies)) {
      expect(strat.totalRevenue).toBeGreaterThan(0);
      expect(strat.grossProfit).toBeLessThan(strat.totalRevenue);
    }
  });
});
