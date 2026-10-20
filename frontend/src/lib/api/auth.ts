import { apiClient } from './client';
import { AuthResponse } from './types';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    return apiClient<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRedirect: true, // Let the login component handle errors
    });
  },

  async logout(): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/logout', {
      method: 'POST',
      skipAuthRedirect: true,
    });
  },

  async getMe(): Promise<AuthResponse> {
    return apiClient<AuthResponse>('/auth/me', {
      method: 'GET',
      skipAuthRedirect: true, // Avoid redirect loops during initial auth check
    });
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
