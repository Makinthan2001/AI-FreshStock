import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import argon2 from 'argon2';
import { Role } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ToggleActiveDto } from './dto/toggle-active.dto.js';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a new staff member account. Enforces strict password hashing and audit trails.
   */
  async create(
    dto: CreateUserDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthenticatedUser> {
    const existing = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });

    if (existing) {
      throw new ConflictException('Username already taken');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        passwordHash,
        role: dto.role,
        fullName: dto.fullName || null,
        isActive: true,
        mustChangePassword: true,
      },
    });

    await this.auditService.record({
      actorId,
      action: 'USER_CREATE',
      entity: 'User',
      entityId: user.id,
      newValues: {
        username: user.username,
        role: user.role,
        fullName: user.fullName,
      },
      ipAddress,
      userAgent,
    });

    const { passwordHash: _, ...sanitizedUser } = user;
    return sanitizedUser;
  }

  /**
   * Lists staff users with optional filtering and pagination.
   */
  async findAll(role?: Role, isActive?: boolean, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = {
      ...(role ? { role } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    };

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          username: true,
          role: true,
          fullName: true,
          isActive: true,
          mustChangePassword: true,
          failedLoginAttempts: true,
          lockedUntil: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves single user details by ID.
   */
  async findOne(id: string): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { passwordHash: _, ...sanitizedUser } = user;
    return sanitizedUser;
  }

  /**
   * Updates user role, full name, or sets a new password.
   */
  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    let passwordHash: string | undefined;
    if (dto.password) {
      passwordHash = await argon2.hash(dto.password, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.role ? { role: dto.role } : {}),
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(passwordHash ? { passwordHash, mustChangePassword: true } : {}),
      },
    });

    await this.auditService.record({
      actorId,
      action: 'USER_UPDATE',
      entity: 'User',
      entityId: id,
      oldValues: { role: user.role, fullName: user.fullName },
      newValues: { role: updated.role, fullName: updated.fullName },
      ipAddress,
      userAgent,
    });

    const { passwordHash: _, ...sanitizedUser } = updated;
    return sanitizedUser;
  }

  /**
   * Toggles account activation. Deactivating immediately terminates all active sessions.
   */
  async setActive(
    id: string,
    dto: ToggleActiveDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: dto.isActive },
    });

    // SECURITY: If account is deactivated, immediately purge all active sessions
    if (!dto.isActive) {
      const revoked = await this.prisma.session.deleteMany({
        where: { userId: id },
      });

      await this.auditService.record({
        actorId,
        action: 'USER_SESSIONS_REVOKED',
        entity: 'Session',
        entityId: id,
        newValues: { revokedSessionCount: revoked.count },
        ipAddress,
        userAgent,
      });
    }

    await this.auditService.record({
      actorId,
      action: dto.isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
      entity: 'User',
      entityId: id,
      oldValues: { isActive: user.isActive },
      newValues: { isActive: updated.isActive },
      ipAddress,
      userAgent,
    });

    const { passwordHash: _, ...sanitizedUser } = updated;
    return sanitizedUser;
  }
}
