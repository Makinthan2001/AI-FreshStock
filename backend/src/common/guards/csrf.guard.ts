import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly frontendOrigin: string;

  constructor(private readonly configService: ConfigService) {
    this.frontendOrigin = this.configService.get<string>('FRONTEND_ORIGIN') || 'http://localhost:3000';
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();

    // Safe idempotent methods do not mutate state
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return true;
    }

    // 1. Verify custom anti-CSRF request header
    // Browsers cannot set custom headers cross-origin without explicit CORS preflight consent.
    const customHeader =
      request.headers['x-requested-with'] ||
      request.headers['x-csrf-token'] ||
      request.headers['x-freshstock-csrf'];

    if (!customHeader) {
      throw new ForbiddenException(
        'CSRF validation failed: State-changing requests require a custom header (e.g., X-Requested-With)',
      );
    }

    // 2. Verify Origin / Referer header if present
    const origin = request.headers['origin'];
    if (origin && typeof origin === 'string') {
      const allowedOrigins = [this.frontendOrigin, 'http://localhost:3000', 'http://127.0.0.1:3000'];
      const isAllowedOrigin = allowedOrigins.some((allowed) => origin === allowed || origin.startsWith(allowed));

      if (!isAllowedOrigin && this.configService.get('NODE_ENV') === 'production') {
        throw new ForbiddenException('CSRF validation failed: Unauthorized Origin header');
      }
    }

    return true;
  }
}
