import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PaymentMethod, Prisma, RefundStatus, Role, SaleStatus } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateRefundDto } from './dto/refund.dto.js';

@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private generateRefundNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `REF-${dateStr}-${rand}`;
  }

  async create(
    dto: CreateRefundDto,
    actorId: string,
    actorRole: Role,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new UnprocessableEntityException('Refund amount must be greater than 0');
    }

    const refund = await this.prisma.$transaction(async (tx) => {
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "Sale" WHERE "id" = ${dto.saleId}::uuid FOR UPDATE
        `;
      }

      const sale = await tx.sale.findUnique({
        where: { id: dto.saleId },
        include: { refunds: true },
      });

      if (!sale) {
        throw new NotFoundException(`Sale with ID "${dto.saleId}" not found`);
      }

      if (sale.status !== SaleStatus.COMPLETED) {
        throw new ConflictException('Refunds can only be requested for COMPLETED sales');
      }

      if (actorRole === Role.CASHIER && sale.cashierId !== actorId) {
        throw new ForbiddenException('Cashiers can only request refunds for their own sales');
      }

      const existingTotal = sale.refunds
        .filter((r) => r.status !== RefundStatus.REJECTED)
        .reduce((sum, r) => sum + Number(r.amount), 0);

      if (existingTotal + dto.amount > Number(sale.totalAmount) + 0.001) {
        throw new UnprocessableEntityException(
          `Refund amount exceeds remaining refundable sale total (LKR ${Math.max(0, Number(sale.totalAmount) - existingTotal).toFixed(2)})`,
        );
      }

      return tx.refund.create({
        data: {
          refundNumber: this.generateRefundNumber(),
          saleId: sale.id,
          saleItemId: dto.saleItemId ?? null,
          amount: new Prisma.Decimal(dto.amount.toFixed(2)),
          reason: dto.reason.trim(),
          status: RefundStatus.REQUESTED,
          requestedById: actorId,
        },
        include: {
          sale: { select: { id: true, saleNumber: true, totalAmount: true } },
          requestedBy: { select: { id: true, username: true, fullName: true, role: true } },
        },
      });
    });

    await this.auditService.record({
      actorId,
      action: 'REFUND_REQUESTED',
      entity: 'Refund',
      entityId: refund.id,
      newValues: {
        refundNumber: refund.refundNumber,
        saleId: refund.saleId,
        amount: dto.amount,
        reason: dto.reason.trim(),
      },
      ipAddress,
      userAgent,
    });

    return refund;
  }

  async findAll(
    actorId: string,
    actorRole: Role,
    status?: RefundStatus,
    page = 1,
    limit = 50,
  ) {
    const skip = (page - 1) * limit;
    const where: Prisma.RefundWhereInput = {};
    if (status) {
      where.status = status;
    }
    if (actorRole === Role.CASHIER) {
      where.requestedById = actorId;
    }

    const [total, items] = await Promise.all([
      this.prisma.refund.count({ where }),
      this.prisma.refund.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          sale: { select: { id: true, saleNumber: true, totalAmount: true, completedAt: true } },
          requestedBy: { select: { id: true, username: true, fullName: true, role: true } },
          approvedBy: { select: { id: true, username: true, fullName: true, role: true } },
          refundedBy: { select: { id: true, username: true, fullName: true, role: true } },
        },
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async approve(
    id: string,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.refund.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Refund "${id}" not found`);
    }
    if (existing.status !== RefundStatus.REQUESTED) {
      throw new ConflictException(`Refund is already ${existing.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id },
      data: {
        status: RefundStatus.APPROVED,
        approvedById: actorId,
      },
      include: {
        sale: { select: { id: true, saleNumber: true, totalAmount: true } },
        requestedBy: { select: { id: true, username: true, fullName: true, role: true } },
        approvedBy: { select: { id: true, username: true, fullName: true, role: true } },
        refundedBy: { select: { id: true, username: true, fullName: true, role: true } },
      },
    });

    await this.auditService.record({
      actorId,
      action: 'REFUND_APPROVED',
      entity: 'Refund',
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status: RefundStatus.APPROVED },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async reject(
    id: string,
    actorId: string,
    note?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.refund.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Refund "${id}" not found`);
    }
    if (existing.status !== RefundStatus.REQUESTED) {
      throw new ConflictException(`Refund is already ${existing.status}`);
    }

    const updated = await this.prisma.refund.update({
      where: { id },
      data: {
        status: RefundStatus.REJECTED,
        approvedById: actorId,
        reason: note ? `${existing.reason} [Rejected: ${note.trim()}]` : existing.reason,
      },
      include: {
        sale: { select: { id: true, saleNumber: true, totalAmount: true } },
        requestedBy: { select: { id: true, username: true, fullName: true, role: true } },
        approvedBy: { select: { id: true, username: true, fullName: true, role: true } },
        refundedBy: { select: { id: true, username: true, fullName: true, role: true } },
      },
    });

    await this.auditService.record({
      actorId,
      action: 'REFUND_REJECTED',
      entity: 'Refund',
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status: RefundStatus.REJECTED, note: note?.trim() || null },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async complete(
    id: string,
    refundMethod: PaymentMethod,
    actorId: string,
    actorRole: Role,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (
      refundMethod !== PaymentMethod.CASH &&
      refundMethod !== PaymentMethod.SIMULATED
    ) {
      throw new UnprocessableEntityException(
        'refundMethod must be CASH or SIMULATED',
      );
    }

    const now = new Date();

    const { previousStatus, updated } = await this.prisma.$transaction(async (tx) => {
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "Refund" WHERE "id" = ${id}::uuid FOR UPDATE
        `;
      }

      const existing = await tx.refund.findUnique({
        where: { id },
        include: {
          sale: { select: { id: true, saleNumber: true, cashierId: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException(`Refund "${id}" not found`);
      }

      if (
        actorRole === Role.CASHIER &&
        existing.sale?.cashierId !== actorId &&
        existing.requestedById !== actorId
      ) {
        throw new ForbiddenException(
          'Cashiers can only complete refunds for their own sales',
        );
      }

      if (existing.status === RefundStatus.REFUNDED) {
        throw new ConflictException('Refund has already been completed');
      }

      if (existing.status !== RefundStatus.APPROVED) {
        throw new ConflictException(
          `Only APPROVED refunds can be marked as refunded (current status: ${existing.status})`,
        );
      }

      const completed = await tx.refund.update({
        where: { id },
        data: {
          status: RefundStatus.REFUNDED,
          refundMethod,
          refundedById: actorId,
          refundedAt: now,
        },
        include: {
          sale: { select: { id: true, saleNumber: true, totalAmount: true } },
          requestedBy: { select: { id: true, username: true, fullName: true, role: true } },
          approvedBy: { select: { id: true, username: true, fullName: true, role: true } },
          refundedBy: { select: { id: true, username: true, fullName: true, role: true } },
        },
      });

      return { previousStatus: existing.status, updated: completed };
    });

    await this.auditService.record({
      actorId,
      action: 'REFUND_COMPLETED',
      entity: 'Refund',
      entityId: id,
      oldValues: { status: previousStatus },
      newValues: {
        status: RefundStatus.REFUNDED,
        refundMethod,
        refundedById: actorId,
        refundedAt: now.toISOString(),
      },
      ipAddress,
      userAgent,
    });

    return updated;
  }
}
