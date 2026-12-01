import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, RefundStatus, Role, SaleStatus } from '@prisma/client';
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
    const sale = await this.prisma.sale.findUnique({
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
        `Refund amount exceeds remaining refundable sale total (LKR ${Number(sale.totalAmount).toFixed(2)})`,
      );
    }

    const refund = await this.prisma.refund.create({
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

    await this.auditService.record({
      actorId,
      action: 'REFUND_REQUESTED',
      entity: 'Refund',
      entityId: refund.id,
      newValues: {
        refundNumber: refund.refundNumber,
        saleId: sale.id,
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
}
