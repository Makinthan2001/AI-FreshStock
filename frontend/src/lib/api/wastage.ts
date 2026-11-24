import { apiClient } from './client';
import { RecordWastageInput, WastageRecord, WastageSummary } from './types';

export interface WastageFilterParams {
  productId?: string;
  reason?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface WastageListResponse {
  items: WastageRecord[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function recordWastage(data: RecordWastageInput) {
  return apiClient<WastageRecord>('/wastage', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getWastageRecords(params?: WastageFilterParams) {
  return apiClient<WastageListResponse>('/wastage', {
    params: {
      productId: params?.productId,
      reason: params?.reason,
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getWastageSummary(dateFrom?: string, dateTo?: string) {
  return apiClient<WastageSummary>('/wastage/summary', {
    params: { dateFrom, dateTo },
  });
}
