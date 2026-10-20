import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

export const SESSION_COOKIE_NAME = 'freshstock_session';
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes idle timeout

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<Request>();
    const rawToken = this.extractToken(request);

    if (!rawToken) {
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Authentication required');
    }

    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: true,
      },
    });

    if (!session) {
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Invalid or terminated session');
    }

    const now = new Date();

    // 1. Check absolute session expiration
    if (session.expiresAt <= now) {
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => null);
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Session has expired');
    }

    // 2. Check idle timeout (inactivity)
    const lastActivity = session.lastActivityAt ? new Date(session.lastActivityAt).getTime() : session.createdAt.getTime();
    if (now.getTime() - lastActivity > IDLE_TIMEOUT_MS) {
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => null);
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Session timed out due to inactivity');
    }

    // 3. Check user active status
    if (!session.user.isActive) {
      // User has been deactivated; terminate session immediately
      await this.prisma.session.delete({ where: { id: session.id } }).catch(() => null);
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('User account has been deactivated');
    }

    // Update last activity timestamp asynchronously
    this.prisma.session
      .update({
        where: { id: session.id },
        data: { lastActivityAt: now },
      })
      .catch(() => null);

    // Strip passwordHash before attaching user to request
    const { passwordHash: _, ...sanitizedUser } = session.user;
    (request as unknown as { user: typeof sanitizedUser; sessionId: string }).user = sanitizedUser;
    (request as unknown as { sessionId: string }).sessionId = session.id;

    return true;
  }

  private extractToken(request: Request): string | null {
    // 1. Priority: HttpOnly Cookie
    if (request.cookies && request.cookies[SESSION_COOKIE_NAME]) {
      return request.cookies[SESSION_COOKIE_NAME];
    }

    // 2. Fallback: Authorization Bearer header
    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7).trim();
    }

    return null;
  }
}
