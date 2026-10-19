export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  requestId?: string;
  timestamp?: string;
}

export class ApiError extends Error {
  public readonly details?: string | string[];

  constructor(
    public readonly statusCode: number,
    public readonly error: string,
    message: string | string[],
    public readonly requestId?: string,
  ) {
    super(Array.isArray(message) ? message.join(', ') : message);
    this.name = 'ApiError';
    this.details = message;
  }
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  service: string;
  checks?: Record<string, string>;
}
