import { apiClient } from './client';

export interface ReplenishmentRecommendation {
  id: string;
  productId: string;
  forecastRunId?: string | null;
  recommendedQtyKg: number;
  currentStockKg: number;
  leadTimeDays: number;
  safetyStockKg: number;
  formulaInputsJson: {
    productId: string;
    productName: string;
    sku: string;
    F: number;
    U: number;
    E: number;
    I: number;
    SS: number;
    L: number;
    SL: number;
    H: number;
    R_raw: number;
    S_max: number;
    R_shelf: number;
    sellableDemandBeforeExpiry?: number;
    survivingStock?: number;
    MOQ?: number;
    budgetCapLkr?: number;
    unitCost?: number;
    R_final: number;
    forecastMethod?: 'MULTI_DAY' | 'FALLBACK_SINGLE_DAY_SCALED';
    forecastAnchorDate?: string;
    forecastRunDate?: string;
    fallbackReason?: string;
    dailyForecasts?: Array<{ date: string; qtyKg: number }>;
    incomingExpectedArrivalNote?: string;
    riskFlags: string[];
    explanation: string;
  };
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ORDERED';
  approvedPoId?: string | null;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    name: string;
    sku: string;
    sellingPrice: string | number;
    purchaseCost: string | number;
    shelfLifeDays: number;
    category?: {
      id: string;
      name: string;
    };
  };
  forecastRun?: {
    id: string;
    runDate: string;
    modelVersion: string;
  } | null;
  approvedPo?: {
    id: string;
    poNumber: string;
    supplier?: {
      name: string;
    };
  } | null;
  explanation?: string;
  riskFlags?: string[];
  unitCost?: number;
  estimatedCostLkr?: number;
}

export interface GenerateRecommendationsParams {
  productIds?: string[];
  budgetCapLkr?: number;
  minOrderQtyKg?: number;
  reviewPeriodDays?: number;
}

export interface ConvertRecommendationToPoParams {
  supplierId: string;
  overrideQtyKg?: number;
  notes?: string;
}

export interface QueryRecommendationsParams {
  status?: string;
  productId?: string;
  page?: number;
  limit?: number;
}

export interface RecommendationsListResponse {
  data: ReplenishmentRecommendation[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function generateRecommendations(params?: GenerateRecommendationsParams) {
  return apiClient<{
    success: boolean;
    count: number;
    supersededCount?: number;
    skippedApprovedCount?: number;
    forecastRunId: string | null;
    recommendations: ReplenishmentRecommendation[];
  }>('/replenishment/generate', {
    method: 'POST',
    body: JSON.stringify(params || {}),
  });
}

export async function getRecommendations(params?: QueryRecommendationsParams) {
  return apiClient<RecommendationsListResponse>('/replenishment/recommendations', {
    params: {
      status: params?.status,
      productId: params?.productId,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function updateRecommendationStatus(id: string, status: string) {
  return apiClient<ReplenishmentRecommendation>(`/replenishment/recommendations/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function convertRecommendationToPo(
  id: string,
  params: ConvertRecommendationToPoParams,
) {
  return apiClient<{
    success: boolean;
    recommendation: ReplenishmentRecommendation;
    purchaseOrder: any;
  }>(`/replenishment/recommendations/${id}/convert-to-po`, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
