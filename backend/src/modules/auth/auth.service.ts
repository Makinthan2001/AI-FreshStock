import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';

// Pre-computed dummy Argon2id hash for constant-time comparison on nonexistent accounts
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$ZHVtbXlzYWx0ZHVtbXlzYWx0$x1k7y3Kq3i5W7dFzZ1Q4wA';

export const ABSOLUTE_SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000; // 12 hours
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export interface LoginResult {
  rawToken: string;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Authenticates user credentials with Argon2id, timing-safe checks, and account lockout.
   */
  async login(
    loginDto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({
      where: { username: loginDto.username },
    });

    // Constant-ish timing protection: execute argon2.verify even if user does not exist
    if (!user) {
      await argon2.verify(DUMMY_ARGON2_HASH, loginDto.password).catch(() => false);
      await this.auditService.record({
        action: 'AUTH_LOGIN_FAILURE',
        entity: 'User',
        entityId: null,
        oldValues: { username: loginDto.username, reason: 'Unknown user' },
        ipAddress,
        userAgent,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    const now = new Date();

    // Check account lockout
    if (user.lockedUntil && user.lockedUntil > now) {
      await this.auditService.record({
        actorId: user.id,
        action: 'AUTH_LOGIN_LOCKED',
        entity: 'User',
        entityId: user.id,
        oldValues: { username: user.username, lockedUntil: user.lockedUntil.toISOString() },
        ipAddress,
        userAgent,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if account is active
    if (!user.isActive) {
      await this.auditService.record({
        actorId: user.id,
        action: 'AUTH_LOGIN_INACTIVE',
        entity: 'User',
        entityId: user.id,
        oldValues: { username: user.username, isActive: false },
        ipAddress,
        userAgent,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify Argon2id password hash
    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(user.passwordHash, loginDto.password);
    } catch (err) {
      this.logger.error(`Argon2 verification failed for user=${user.username}`, err);
    }

    if (!passwordMatches) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= MAX_FAILED_LOGIN_ATTEMPTS;
      const lockedUntil = shouldLock ? new Date(now.getTime() + LOCKOUT_DURATION_MS) : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil,
        },
      });

      await this.auditService.record({
        actorId: user.id,
        action: shouldLock ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_LOGIN_FAILURE',
        entity: 'User',
        entityId: user.id,
        oldValues: { username: user.username, attempts, lockedUntil: lockedUntil?.toISOString() },
        ipAddress,
        userAgent,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // Login successful: reset failed attempts and update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now,
      },
    });

    // Generate cryptographically strong 256-bit session token
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
        expiresAt: new Date(now.getTime() + ABSOLUTE_SESSION_LIFETIME_MS),
        lastActivityAt: now,
      },
    });

    await this.auditService.record({
      actorId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entity: 'User',
      entityId: user.id,
      newValues: { username: user.username, role: user.role },
      ipAddress,
      userAgent,
    });

    const { passwordHash: _, ...sanitizedUser } = user;
    return {
      rawToken,
      user: sanitizedUser,
    };
  }

  /**
   * Terminates active session and records logout audit trail.
   */
  async logout(
    rawToken: string,
    userId?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    await this.prisma.session.deleteMany({
      where: { tokenHash },
    });

    await this.auditService.record({
      actorId: userId || null,
      action: 'AUTH_LOGOUT',
      entity: 'Session',
      ipAddress,
      userAgent,
    });
  }

  /**
   * Updates user password, enforcing Argon2id hashing and revoking stale sessions.
   */
  async changePassword(
    userId: string,
    changePasswordDto: ChangePasswordDto,
    currentRawToken?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const currentMatches = await argon2.verify(
      user.passwordHash,
      changePasswordDto.currentPassword,
    );

    if (!currentMatches) {
      throw new UnauthorizedException('Invalid current password');
    }

    const newPasswordHash = await argon2.hash(changePasswordDto.newPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    });

    // Revoke all other sessions for security
    if (currentRawToken) {
      const currentTokenHash = createHash('sha256').update(currentRawToken).digest('hex');
      await this.prisma.session.deleteMany({
        where: {
          userId,
          tokenHash: { not: currentTokenHash },
        },
      });
    }

    await this.auditService.record({
      actorId: userId,
      action: 'AUTH_PASSWORD_CHANGE',
      entity: 'User',
      entityId: userId,
      ipAddress,
      userAgent,
    });
  }
}
