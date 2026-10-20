export type Role = 'ADMIN' | 'WEIGHER' | 'CASHIER';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  mustChangePassword?: boolean;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  requestId?: string;
  timestamp?: string;
  fieldErrors?: Record<string, string>;
}

export class ApiError extends Error {
  public readonly details?: string | string[];
  public readonly fieldErrors: Record<string, string>;

  constructor(
    public readonly statusCode: number,
    public readonly error: string,
    message: string | string[],
    public readonly requestId?: string,
  ) {
    super(Array.isArray(message) ? message.join(', ') : message);
    this.name = 'ApiError';
    this.details = message;
    this.fieldErrors = {};

    // Parse class-validator style field errors if present
    if (Array.isArray(message)) {
      message.forEach((msg) => {
        // e.g., "username must be longer than 3 characters" or "username: is required"
        const match = msg.match(/^([a-zA-Z0-9_]+)\s*(?::|\s)(.+)$/);
        if (match) {
          const field = match[1].toLowerCase();
          if (!this.fieldErrors[field]) {
            this.fieldErrors[field] = msg;
          }
        }
      });
    }
  }
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  service: string;
  checks?: Record<string, string>;
}
