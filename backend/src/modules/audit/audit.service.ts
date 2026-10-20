import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { Prisma } from '@prisma/client';

export interface CreateAuditLogParams {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Appends an immutable audit log record to PostgreSQL.
   * Note: The AuditLog table has a database-level trigger prohibiting UPDATE and DELETE.
   */
  async record(params: CreateAuditLogParams): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: params.actorId || null,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId || null,
          oldValuesJson: (params.oldValues as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          newValuesJson: (params.newValues as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
        },
      });
    } catch (error) {
      // Never let an audit logging failure crash the business transaction silently,
      // but log it with high severity.
      this.logger.error(
        `Failed to write audit log for action=${params.action} entity=${params.entity}:`,
        error,
      );
    }
  }
}
