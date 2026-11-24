import { apiClient } from './client';

export interface ReportFilterParams {
  dateFrom?: string;
  dateTo?: string;
  format?: 'json' | 'csv';
  supplierId?: string;
  reason?: string;
}

export async function getSalesReport(params?: ReportFilterParams) {
  return apiClient<any>('/reports/sales', {
    params: {
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
      format: params?.format,
    },
  });
}

export async function getWastageReport(params?: ReportFilterParams) {
  return apiClient<any>('/reports/wastage', {
    params: {
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
      reason: params?.reason,
      format: params?.format,
    },
  });
}

export async function getInventoryReport(params?: ReportFilterParams) {
  return apiClient<any>('/reports/inventory', {
    params: {
      format: params?.format,
    },
  });
}

export async function getPurchasesReport(params?: ReportFilterParams) {
  return apiClient<any>('/reports/purchases', {
    params: {
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
      supplierId: params?.supplierId,
      format: params?.format,
    },
  });
}

/**
 * Downloads a sanitized CSV report directly using authenticated fetch.
 */
export async function downloadReportCsv(
  reportType: 'sales' | 'wastage' | 'inventory' | 'purchases',
  params?: ReportFilterParams,
) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';
  const searchParams = new URLSearchParams();
  searchParams.append('format', 'csv');
  if (params?.dateFrom) searchParams.append('dateFrom', params.dateFrom);
  if (params?.dateTo) searchParams.append('dateTo', params.dateTo);
  if (params?.supplierId) searchParams.append('supplierId', params.supplierId);
  if (params?.reason) searchParams.append('reason', params.reason);

  const res = await fetch(`${baseUrl}/reports/${reportType}?${searchParams.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to download ${reportType} CSV export`);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${reportType}-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
