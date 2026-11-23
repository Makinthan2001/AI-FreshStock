import { apiClient } from './client';
import {
  CompletePaymentInput,
  Sale,
  ShiftSummary,
} from './types';

export interface SalesFilterParams {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  cashierId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface SalesListResponse {
  items: Sale[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ShiftFilterParams {
  cashierId?: string;
  date?: string;
}

/**
 * Retrieves the currently active OPEN checkout session for the logged-in cashier.
 */
export async function getActiveCheckout() {
  return apiClient<Sale | null>('/pos/checkout/active');
}

/**
 * Creates a new checkout session or returns the existing active one.
 */
export async function openCheckout(notes?: string) {
  return apiClient<Sale>('/pos/checkout', {
    method: 'POST',
    body: JSON.stringify({ notes }),
  });
}

/**
 * Atomically scans and adds a weighing label code to the checkout cart.
 */
export async function addItemToCart(saleId: string, labelCode: string) {
  return apiClient<Sale>(`/pos/checkout/${saleId}/items`, {
    method: 'POST',
    body: JSON.stringify({ labelCode: labelCode.trim() }),
  });
}

/**
 * Removes an item from the checkout cart and releases its weighing label reservation.
 */
export async function removeItemFromCart(saleId: string, itemId: string) {
  return apiClient<Sale>(`/pos/checkout/${saleId}/items/${itemId}`, {
    method: 'DELETE',
  });
}

/**
 * Cancels an open checkout session and releases all reserved labels.
 */
export async function cancelCheckout(saleId: string) {
  return apiClient<Sale>(`/pos/checkout/${saleId}/cancel`, {
    method: 'POST',
  });
}

/**
 * Atomically completes checkout payment (CASH or SIMULATED).
 */
export async function completePayment(saleId: string, data: CompletePaymentInput) {
  return apiClient<Sale>(`/pos/checkout/${saleId}/pay`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Retrieves paginated sales history.
 * Cashiers are restricted to their own sales (IDOR protected).
 * Admins can query storewide sales.
 */
export async function getSales(params?: SalesFilterParams) {
  return apiClient<SalesListResponse>('/pos/sales', {
    params: {
      page: params?.page,
      limit: params?.limit,
      status: params?.status,
      search: params?.search,
      cashierId: params?.cashierId,
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
    },
  });
}

/**
 * Retrieves a single sale by ID.
 */
export async function getSaleById(saleId: string) {
  return apiClient<Sale>(`/pos/sales/${saleId}`);
}

/**
 * Retrieves shift summary and cash drawer balance.
 */
export async function getShiftSummary(params?: ShiftFilterParams) {
  return apiClient<ShiftSummary>('/pos/shift', {
    params: {
      cashierId: params?.cashierId,
      date: params?.date,
    },
  });
}

