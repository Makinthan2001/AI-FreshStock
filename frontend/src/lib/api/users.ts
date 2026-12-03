import { apiClient } from './client';
import { Role } from './types';

export interface StaffUser {
  id: string;
  username: string;
  role: Role;
  fullName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UsersListResponse {
  users: StaffUser[];
  items?: StaffUser[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getUsers(params?: {
  role?: Role;
  isActive?: boolean;
  page?: number;
  limit?: number;
}) {
  return apiClient<UsersListResponse>('/users', {
    params: {
      role: params?.role,
      isActive: params?.isActive !== undefined ? String(params.isActive) : undefined,
      page: params?.page,
      limit: params?.limit,
    },
  });
}

export async function createUser(payload: {
  username: string;
  password: string;
  role: Role;
  fullName?: string;
}) {
  return apiClient<StaffUser>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateUser(
  id: string,
  payload: {
    role?: Role;
    fullName?: string;
    password?: string;
  },
) {
  return apiClient<StaffUser>(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function toggleUserActive(id: string, isActive: boolean) {
  return apiClient<StaffUser>(`/users/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}
