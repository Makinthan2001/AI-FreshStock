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
