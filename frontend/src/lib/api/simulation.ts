import { apiClient } from './client';

export interface DailyStrategyMetric {
  day: number;
  date: string;
  demandKg: number;
  soldKg: number;
  orderedKg: number;
  purchaseCostLkr: number;
  revenueLkr: number;
  wastageKg: number;
  wastageCostLkr: number;
  stockoutKg: number;
  closingStockKg: number;
}

export interface StrategyResult {
  strategyName: string;
  strategyLabel: string;
  description: string;
  isSimulated: true;
  totalRevenue: number;
  totalPurchaseCost: number;
  totalWastageCost: number;
  totalWastageKg: number;
  totalStockoutKg: number;
  totalDemandKg: number;
  totalSoldKg: number;
  serviceLevelPct: number;
  cogsLkr: number;
  grossProfit: number;
  endingInventoryValue: number;
  dailyTimeline: DailyStrategyMetric[];
}

export interface SimulationResponse {
  id?: string;
  name?: string;
  simulationDate?: string;
  isSimulated: true;
  simulationDisclaimer: string;
  horizonDays: number;
  productCount: number;
  parameters: {
    horizonDays: number;
    dailyBudgetLkr: number;
    productsCount: number;
  };
  strategies: {
    strategyA: StrategyResult;
    strategyB: StrategyResult;
    strategyC: StrategyResult;
    strategyD: StrategyResult;
  };
}

export interface RunSimulationParams {
  name?: string;
  horizonDays?: number;
  dailyBudgetLkr?: number;
  productIds?: string[];
}

export async function runSimulation(params?: RunSimulationParams) {
  return apiClient<SimulationResponse>('/simulation/run', {
    method: 'POST',
    body: JSON.stringify(params || {}),
  });
}

export async function getLatestSimulation() {
  return apiClient<any>('/simulation/latest');
}

export async function getSimulations() {
  return apiClient<any[]>('/simulation');
}
