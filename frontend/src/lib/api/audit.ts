import { apiClient } from './client';
import { AuditLog } from './types';

export interface AuditLogFilterParams {
  page?: number;
  limit?: number;
  entity?: string;
  action?: string;
  actorId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AuditLogListResponse {
  items: AuditLog[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function getAuditLogs(params?: AuditLogFilterParams) {
  return apiClient<AuditLogListResponse>('/audit/logs', {
    params: {
      page: params?.page,
      limit: params?.limit,
      entity: params?.entity,
      action: params?.action,
      actorId: params?.actorId,
      search: params?.search,
      dateFrom: params?.dateFrom,
      dateTo: params?.dateTo,
    },
  });
}
