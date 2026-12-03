import { apiClient } from './client';
import { PaymentMethod } from './types';

export type RefundStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'REFUNDED';

export interface RefundRecord {
  id: string;
  refundNumber: string;
  saleId: string;
  saleItemId?: string | null;
  amount: string | number;
  reason: string;
  status: RefundStatus;
  refundMethod?: PaymentMethod | null;
  refundedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  sale?: {
    id: string;
    saleNumber?: string | null;
    totalAmount: string | number;
    completedAt?: string | null;
  };
  requestedBy?: {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
  };
  approvedBy?: {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
  } | null;
  refundedBy?: {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
  } | null;
}

export interface RefundsListResponse {
  items: RefundRecord[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function getRefunds(params?: {
  status?: RefundStatus;
  page?: number;
  limit?: number;
}) {
  return apiClient<RefundsListResponse>('/refunds', {
    params: {
      status: params?.status,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function createRefundRequest(payload: {
  saleId: string;
  saleItemId?: string;
  amount: number;
  reason: string;
}) {
  return apiClient<RefundRecord>('/refunds', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function approveRefund(id: string) {
  return apiClient<RefundRecord>(`/refunds/${id}/approve`, {
    method: 'PATCH',
  });
}

export async function rejectRefund(id: string, note?: string) {
  return apiClient<RefundRecord>(`/refunds/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ note }),
  });
}

export async function completeRefund(id: string, refundMethod: PaymentMethod) {
  return apiClient<RefundRecord>(`/refunds/${id}/complete`, {
    method: 'PATCH',
    body: JSON.stringify({ refundMethod }),
  });
}
