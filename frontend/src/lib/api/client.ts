import { ApiError, ApiErrorResponse } from './types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  skipAuthRedirect?: boolean;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { params, headers, skipAuthRedirect, ...restOptions } = options;

  let url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest', // CSRF protection header required by backend CsrfGuard
  };

  const response = await fetch(url, {
    ...restOptions,
    headers: {
      ...defaultHeaders,
      ...(headers as Record<string, string>),
    },
    credentials: 'include', // Always send HttpOnly session cookies
  });

  if (!response.ok) {
    let errorData: ApiErrorResponse;
    try {
      errorData = await response.json();
    } catch {
      errorData = {
        statusCode: response.status,
        error: response.statusText,
        message: 'Network request failed',
      };
    }

    if (!skipAuthRedirect && typeof window !== 'undefined') {
      if (response.status === 401 && !window.location.pathname.startsWith('/login')) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/login';
      } else if (response.status === 403 && !window.location.pathname.startsWith('/access-denied')) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/access-denied';
      }
    }

    throw new ApiError(
      response.status,
      errorData.error || response.statusText,
      errorData.message || 'An error occurred',
      errorData.requestId,
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  // Handle responses with empty bodies or null content gracefully
  const text = await response.text();
  if (!text || !text.trim()) {
    return null as unknown as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch (parseError) {
    console.error('Failed to parse API JSON response:', parseError);
    return null as unknown as T;
  }
}
