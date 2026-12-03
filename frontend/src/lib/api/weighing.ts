import { apiClient } from './client';
import {
  GenerateLabelInput,
  LabelStatus,
  Product,
  ReprintLabelInput,
  VoidLabelInput,
  WeigherActivitySummary,
  WeighingLabel,
} from './types';

export interface WeighableProduct extends Product {
  totalStockKg: number;
  expiredStockKg: number;
  unexpiredStockKg: number;
  reservedLabelStockKg: number;
  availableStockKg: number;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export async function getWeighableProducts() {
  return apiClient<{ items: WeighableProduct[] }>('/weighing/products');
}

export interface WeighingLabelsFilterParams {
  status?: LabelStatus;
  productId?: string;
  createdById?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface WeighingLabelsListResponse {
  data: WeighingLabel[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function generateLabel(data: GenerateLabelInput) {
  return apiClient<WeighingLabel>('/weighing/labels', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getLabels(params?: WeighingLabelsFilterParams) {
  return apiClient<WeighingLabelsListResponse>('/weighing/labels', {
    params: {
      status: params?.status,
      productId: params?.productId,
      createdById: params?.createdById,
      startDate: params?.startDate,
      endDate: params?.endDate,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getLabelById(id: string) {
  return apiClient<WeighingLabel>(`/weighing/labels/${id}`);
}

export async function getLabelByCode(code: string) {
  return apiClient<WeighingLabel>(`/weighing/labels/code/${code}`);
}

export async function reprintLabel(id: string, data?: ReprintLabelInput) {
  return apiClient<WeighingLabel>(`/weighing/labels/${id}/reprint`, {
    method: 'POST',
    body: JSON.stringify(data || {}),
  });
}

export async function voidLabel(id: string, data: VoidLabelInput) {
  return apiClient<WeighingLabel>(`/weighing/labels/${id}/void`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getActivitySummary() {
  return apiClient<WeigherActivitySummary>('/weighing/activity');
}

