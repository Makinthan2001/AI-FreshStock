import { apiClient } from './client';

export type AssistantScope = 'ALL' | 'FORECAST' | 'REPLENISHMENT' | 'EXPIRY' | 'SIMULATION';

export interface AssistantStatusResponse {
  configured: boolean;
  model: string;
  readOnly: boolean;
  limitationNotice: string;
}

export interface AssistantAnswerResponse {
  answer: string;
  model: string;
  usedFallback: boolean;
  numberValidationPassed: boolean;
  limitationNotice: string;
  readOnlyNotice: string;
  verifiedFactsSummary: {
    activeProductCount: number;
    expiringBatchesCount: number;
    forecastDate: string | null;
    totalForecastKg: number | null;
    pendingRecommendations: number;
    hasSimulation: boolean;
  };
}

export async function getAssistantStatus() {
  return apiClient<AssistantStatusResponse>('/assistant/status');
}

export async function askAssistant(params: {
  question: string;
  productId?: string;
  scope?: AssistantScope;
}) {
  return apiClient<AssistantAnswerResponse>('/assistant/ask', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
