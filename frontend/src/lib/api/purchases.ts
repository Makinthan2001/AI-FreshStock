import { apiClient } from './client';
import {
  CreatePurchaseOrderInput,
  PurchaseOrder,
  PurchaseOrderStatus,
  ReceiveDeliveryInput,
} from './types';

export interface PurchaseOrderFilterParams {
  supplierId?: string;
  status?: PurchaseOrderStatus;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface PurchaseOrdersListResponse {
  data: PurchaseOrder[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function getPurchases(params?: PurchaseOrderFilterParams) {
  return apiClient<PurchaseOrdersListResponse>('/purchases', {
    params: {
      supplierId: params?.supplierId,
      status: params?.status,
      startDate: params?.startDate,
      endDate: params?.endDate,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function getPurchaseById(id: string) {
  return apiClient<PurchaseOrder>(`/purchases/${id}`);
}

export async function createPurchaseOrder(data: CreatePurchaseOrderInput) {
  return apiClient<PurchaseOrder>('/purchases', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePurchaseOrderStatus(
  id: string,
  status: PurchaseOrderStatus,
  notes?: string,
) {
  return apiClient<PurchaseOrder>(`/purchases/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, notes }),
  });
}

export async function receiveDelivery(id: string, data: ReceiveDeliveryInput) {
  return apiClient<{ purchaseOrder: PurchaseOrder; batches: any[] }>(
    `/purchases/${id}/receive`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
  );
}

