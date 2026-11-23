import { apiClient } from './client';
import {
  FefoPreviewInput,
  FefoPreviewResult,
  InventoryBatchItem,
  InventoryMovementItem,
  StockAdjustmentInput,
  StockOnHandItem,
  StockReconciliationResult,
} from './types';

export interface StockOnHandFilterParams {
  categoryId?: string;
  search?: string;
  lowStockOnly?: boolean;
}

export interface BatchesFilterParams {
  productId?: string;
  status?: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED';
  page?: number;
  limit?: number;
}

export interface BatchesListResponse {
  data: InventoryBatchItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface MovementsFilterParams {
  productId?: string;
  movementType?: string;
  batchId?: string;
  page?: number;
  limit?: number;
}

export interface MovementsListResponse {
  data: InventoryMovementItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function getStockOnHand(params?: StockOnHandFilterParams) {
  return apiClient<StockOnHandItem[]>('/inventory/stock', {
    params: {
      categoryId: params?.categoryId,
      search: params?.search,
      lowStockOnly: params?.lowStockOnly ? 'true' : undefined,
    },
  });
}

export async function getBatches(params?: BatchesFilterParams) {
  return apiClient<BatchesListResponse>('/inventory/batches', {
    params: {
      productId: params?.productId,
      status: params?.status,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getBatchById(id: string) {
  return apiClient<InventoryBatchItem>(`/inventory/batches/${id}`);
}

export async function getMovements(params?: MovementsFilterParams) {
  return apiClient<MovementsListResponse>('/inventory/movements', {
    params: {
      productId: params?.productId,
      movementType: params?.movementType,
      batchId: params?.batchId,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function adjustStock(data: StockAdjustmentInput) {
  return apiClient<{ movement: InventoryMovementItem; adjustedQuantityKg: number }>(
    '/inventory/adjust',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
  );
}

export async function getReconciliation(productId?: string) {
  return apiClient<StockReconciliationResult>('/inventory/reconciliation', {
    params: {
      productId,
    },
  });
}

export async function previewFefo(data: FefoPreviewInput) {
  return apiClient<FefoPreviewResult>('/inventory/fefo/preview', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

