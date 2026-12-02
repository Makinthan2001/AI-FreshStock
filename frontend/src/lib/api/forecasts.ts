import { apiClient } from './client';
import { ForecastRun, ModelEvaluationMetrics } from './types';

export interface RunForecastParams {
  targetDate?: string;
  productIds?: string[];
}

export interface QueryForecastRunsParams {
  targetDate?: string;
  page?: number;
  limit?: number;
}

export interface ForecastRunsListResponse {
  items: ForecastRun[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function runForecast(params?: RunForecastParams) {
  return apiClient<ForecastRun>('/forecasts/run', {
    method: 'POST',
    body: JSON.stringify(params || {}),
  });
}

export async function getLatestForecast() {
  return apiClient<ForecastRun | null>('/forecasts/latest');
}

export async function getForecastRuns(params?: QueryForecastRunsParams) {
  return apiClient<ForecastRunsListResponse>('/forecasts/runs', {
    params: {
      targetDate: params?.targetDate,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getEvaluationMetrics() {
  return apiClient<ModelEvaluationMetrics>('/forecasts/evaluation');
}

export interface FeatureContributionItem {
  feature: string;
  label: string;
  value: number;
  contributionKg: number;
  direction: 'positive' | 'negative' | 'neutral';
}

export interface ForecastExplainResponse {
  dbProductId?: string;
  productName?: string;
  sku?: string;
  mappedCode?: string | null;
  productId: string;
  targetDate: string;
  forecastedQtyKg: number;
  baseValueKg: number;
  modelVersion: string;
  method: string;
  nonCausalNotice: string;
  topFeatures: FeatureContributionItem[];
}

export interface GlobalExplainResponse {
  modelVersion: string;
  method: string;
  nonCausalNotice: string;
  features: Array<{
    feature: string;
    label: string;
    importance: number;
    sharePct: number;
  }>;
}

export interface ExplainedFactorItem {
  feature: string;
  label: string;
  simpleLabel: string;
  value: number;
  unit: string;
  contributionKg: number;
  direction: 'positive' | 'negative' | 'neutral';
  plainDescription: string;
}

export interface ForecastAiExplanationBlock {
  summary: string;
  whyWeExpectThis: string;
  historicalPatternNote: string;
  practicalInterpretation: string;
  limitations: string[];
  source: 'openai' | 'deterministic-fallback';
  model: string;
  fallbackUsed: boolean;
  errorReason?: string;
}

export interface RunProductExplainResponse {
  runId: string;
  productId: string;
  productName: string;
  sku: string;
  mappedCode: string | null;
  targetDate: string;
  forecastedQtyKg: number;
  lowerBoundKg: number | null;
  upperBoundKg: number | null;
  modelVersion: string;
  explanationModelVersion: string;
  baseValueKg: number | null;
  method: string;
  nonCausalNotice: string;
  attributionNote: string;
  shapAvailable: boolean;
  currentStockKg: number | null;
  positiveFactors: ExplainedFactorItem[];
  negativeFactors: ExplainedFactorItem[];
  topFeatures: ExplainedFactorItem[];
  aiExplanation: ForecastAiExplanationBlock;
}

export async function explainProductForecast(productId: string, targetDate?: string) {
  return apiClient<ForecastExplainResponse>(`/forecasts/explain/${productId}`, {
    params: targetDate ? { targetDate } : undefined,
  });
}

export async function explainRunProductForecast(runId: string, productId: string) {
  return apiClient<RunProductExplainResponse>(`/forecasts/${runId}/explain`, {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });
}

export async function getGlobalExplainability() {
  return apiClient<GlobalExplainResponse>('/forecasts/explain/global');
}
