import { apiClient } from './client';
import { Notification, NotificationType } from './types';

export interface NotificationsFilterParams {
  page?: number;
  limit?: number;
  isRead?: boolean;
  type?: NotificationType;
}

export interface NotificationsListResponse {
  items: Notification[];
  unreadCount: number;
  supportedTypes?: NotificationType[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ScanAlertsResponse {
  lowStockAlertsCreated: number;
  expiryAlertsCreated: number;
  totalUnread: number;
}

export async function scanAndGenerateAlerts() {
  return apiClient<ScanAlertsResponse>('/notifications/scan', {
    method: 'POST',
  });
}

export async function getNotifications(params?: NotificationsFilterParams) {
  return apiClient<NotificationsListResponse>('/notifications', {
    params: {
      page: params?.page,
      limit: params?.limit,
      isRead: params?.isRead,
      type: params?.type,
    },
  });
}

export async function markNotificationAsRead(id: string) {
  return apiClient<Notification>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsAsRead() {
  return apiClient<{ success: boolean }>('/notifications/read-all', {
    method: 'POST',
  });
}

export async function deleteNotification(id: string) {
  return apiClient<{ success: boolean }>(`/notifications/${id}`, {
    method: 'DELETE',
  });
}
