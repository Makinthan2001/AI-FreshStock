import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LabelStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { GenerateLabelDto } from './dto/generate-label.dto.js';
import { VoidLabelDto } from './dto/void-label.dto.js';
import { ReprintLabelDto } from './dto/reprint-label.dto.js';

@Injectable()
export class WeighingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private generateLabelCode(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `LBL-${dateStr}-${rand}`;
  }

  async getWeighableProducts() {
    const now = new Date();
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        category: { select: { id: true, name: true } },
        inventoryBatches: {
          where: { remainingQtyKg: { gt: 0 } },
          select: { remainingQtyKg: true, expiryDate: true },
        },
        weighingLabels: {
          where: {
            status: LabelStatus.ACTIVE,
            expiresAt: { gt: now },
          },
          select: { weightKg: true },
        },
      },
    });

    const items = products.map((p) => {
      let totalStock = new Prisma.Decimal(0);
      let expiredStock = new Prisma.Decimal(0);
      let unexpiredStock = new Prisma.Decimal(0);

      for (const batch of p.inventoryBatches) {
        const qty = new Prisma.Decimal(batch.remainingQtyKg);
        totalStock = totalStock.add(qty);
        if (new Date(batch.expiryDate) <= now) {
          expiredStock = expiredStock.add(qty);
        } else {
          unexpiredStock = unexpiredStock.add(qty);
        }
      }

      const reservedLabelStock = p.weighingLabels.reduce(
        (acc, lbl) => acc.add(lbl.weightKg),
        new Prisma.Decimal(0),
      );

      const rawAvailable = unexpiredStock.sub(reservedLabelStock);
      const availableStock = rawAvailable.gt(0)
        ? rawAvailable
        : new Prisma.Decimal(0);
      const minThreshold = new Prisma.Decimal(p.minStockKg);

      const stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' =
        availableStock.lte(0)
          ? 'OUT_OF_STOCK'
          : availableStock.lte(minThreshold)
          ? 'LOW_STOCK'
          : 'IN_STOCK';

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        categoryId: p.categoryId,
        category: p.category,
        sellingPrice: p.sellingPrice,
        purchaseCost: p.purchaseCost,
        shelfLifeDays: p.shelfLifeDays,
        safetyStockKg: p.safetyStockKg,
        minStockKg: p.minStockKg,
        imageUrl: p.imageUrl,
        isActive: p.isActive,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        totalStockKg: Number(totalStock.toFixed(3)),
        expiredStockKg: Number(expiredStock.toFixed(3)),
        unexpiredStockKg: Number(unexpiredStock.toFixed(3)),
        reservedLabelStockKg: Number(reservedLabelStock.toFixed(3)),
        availableStockKg: Number(availableStock.toFixed(3)),
        stockStatus,
      };
    });

    return { items };
  }

  async generateLabel(
    dto: GenerateLabelDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const weightKgDec = new Prisma.Decimal(dto.weightKg);
    if (weightKgDec.lte(0)) {
      throw new BadRequestException('Weight must be greater than 0 kg');
    }

    const label = await this.prisma.$transaction(async (tx) => {
      // Lock the Product row FOR UPDATE to serialize concurrent weighing requests
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "Product" WHERE "id" = ${dto.productId}::uuid FOR UPDATE
        `;
      }

      const product = await tx.product.findUnique({
        where: { id: dto.productId },
        include: { category: true },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID "${dto.productId}" not found`);
      }
      if (!product.isActive) {
        throw new BadRequestException(
          `Cannot generate label for inactive product "${product.name}"`,
        );
      }

      const now = new Date();

      const unexpiredBatches = await tx.inventoryBatch.findMany({
        where: {
          productId: product.id,
          remainingQtyKg: { gt: 0 },
          expiryDate: { gt: now },
        },
        select: { remainingQtyKg: true },
      });

      const unexpiredStock = unexpiredBatches.reduce(
        (acc, b) => acc.add(b.remainingQtyKg),
        new Prisma.Decimal(0),
      );

      const activeLabels = await tx.weighingLabel.findMany({
        where: {
          productId: product.id,
          status: LabelStatus.ACTIVE,
          expiresAt: { gt: now },
        },
        select: { weightKg: true },
      });

      const reservedLabelStock = activeLabels.reduce(
        (acc, lbl) => acc.add(lbl.weightKg),
        new Prisma.Decimal(0),
      );

      const rawAvailable = unexpiredStock.sub(reservedLabelStock);
      const availableStock = rawAvailable.gt(0)
        ? rawAvailable
        : new Prisma.Decimal(0);

      if (availableStock.lt(weightKgDec)) {
        throw new BadRequestException(
          `Insufficient unexpired stock for product "${product.name}". Requested: ${weightKgDec.toFixed(3)} kg, Available: ${availableStock.toFixed(3)} kg`,
        );
      }

      // Server-authoritative selling price from DB
      const unitPrice = product.sellingPrice;

      // Rule: Amount = ROUND(weight * price, 2)
      const totalAmount = weightKgDec
        .mul(unitPrice)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

      // Default label expiry: 48 hours
      const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000);
      const labelCode = this.generateLabelCode();

      return tx.weighingLabel.create({
        data: {
          labelCode,
          productId: product.id,
          weightKg: weightKgDec,
          unitPrice,
          totalAmount,
          status: LabelStatus.ACTIVE,
          printCount: 1,
          printedAt: now,
          expiresAt,
          createdById: actorId,
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              sellingPrice: true,
              imageUrl: true,
              category: { select: { name: true } },
            },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });
    });

    await this.auditService.record({
      actorId,
      action: 'GENERATE_LABEL',
      entity: 'WeighingLabel',
      entityId: label.id,
      newValues: {
        labelCode: label.labelCode,
        productId: label.productId,
        productName: label.product?.name,
        weightKg: weightKgDec.toString(),
        unitPrice: label.unitPrice.toString(),
        totalAmount: label.totalAmount.toString(),
      },
      ipAddress,
      userAgent,
    });

    return label;
  }

  async getLabels(params: {
    userRole: Role;
    currentUserId: string;
    status?: LabelStatus;
    productId?: string;
    createdById?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    const {
      userRole,
      currentUserId,
      status,
      productId,
      createdById,
      startDate,
      endDate,
      page = 1,
      limit = 50,
    } = params;

    const now = new Date();
    const where: Prisma.WeighingLabelWhereInput = {};

    // IDOR protection: Weighers can ONLY view their own records
    if (userRole === Role.WEIGHER) {
      where.createdById = currentUserId;
    } else if (userRole === Role.ADMIN && createdById) {
      where.createdById = createdById;
    }

    if (status === LabelStatus.ACTIVE) {
      where.status = LabelStatus.ACTIVE;
      where.expiresAt = { gt: now };
    } else if (status === LabelStatus.EXPIRED) {
      where.OR = [
        { status: LabelStatus.EXPIRED },
        { status: LabelStatus.ACTIVE, expiresAt: { lte: now } },
      ];
    } else if (status) {
      where.status = status;
    }
    if (productId) where.productId = productId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [total, items] = await Promise.all([
      this.prisma.weighingLabel.count({ where }),
      this.prisma.weighingLabel.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: { id: true, name: true, sku: true, category: { select: { name: true } } },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      }),
    ]);

    // Lazy expiry check on active items that passed expiresAt
    const updatedItems = items.map((item) => {
      if (item.status === LabelStatus.ACTIVE && item.expiresAt <= now) {
        return { ...item, status: LabelStatus.EXPIRED };
      }
      return item;
    });

    return {
      data: updatedItems,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getLabelById(id: string, currentUserId: string, userRole: Role) {
    const label = await this.prisma.weighingLabel.findUnique({
      where: { id },
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: { select: { name: true } } },
        },
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });

    if (!label) {
      throw new NotFoundException(`Weighing label with ID "${id}" not found`);
    }

    // IDOR protection: Weighers can ONLY view their own labels
    if (userRole === Role.WEIGHER && label.createdById !== currentUserId) {
      throw new ForbiddenException('You do not have permission to view another weigher\'s label');
    }

    // Lazy expiry check
    if (label.status === LabelStatus.ACTIVE && label.expiresAt <= new Date()) {
      const updated = await this.prisma.weighingLabel.update({
        where: { id },
        data: { status: LabelStatus.EXPIRED },
        include: {
          product: {
            select: { id: true, name: true, sku: true, category: { select: { name: true } } },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });
      return updated;
    }

    return label;
  }

  async getLabelByCode(labelCode: string) {
    const label = await this.prisma.weighingLabel.findUnique({
      where: { labelCode },
      include: {
        product: {
          select: { id: true, name: true, sku: true, sellingPrice: true, category: { select: { name: true } } },
        },
      },
    });

    if (!label) {
      throw new NotFoundException(`Weighing label with code "${labelCode}" not found`);
    }

    // Lazy expiry check
    if (label.status === LabelStatus.ACTIVE && label.expiresAt <= new Date()) {
      return this.prisma.weighingLabel.update({
        where: { id: label.id },
        data: { status: LabelStatus.EXPIRED },
        include: {
          product: {
            select: { id: true, name: true, sku: true, sellingPrice: true, category: { select: { name: true } } },
          },
        },
      });
    }

    return label;
  }

  async reprintLabel(
    id: string,
    dto: ReprintLabelDto,
    currentUserId: string,
    userRole: Role,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const label = await this.prisma.weighingLabel.findUnique({
      where: { id },
    });

    if (!label) {
      throw new NotFoundException(`Weighing label with ID "${id}" not found`);
    }

    // IDOR check: Weighers can only reprint their own labels
    if (userRole === Role.WEIGHER && label.createdById !== currentUserId) {
      throw new ForbiddenException('You can only reprint your own weighing labels');
    }

    if (label.status === LabelStatus.VOID) {
      throw new BadRequestException('Cannot reprint a voided label');
    }
    if (label.status === LabelStatus.EXPIRED) {
      throw new BadRequestException('Cannot reprint an expired label');
    }

    // Crucial rule: Never creates a new saleable label; reprints same label ID and increments printCount
    const updated = await this.prisma.weighingLabel.update({
      where: { id },
      data: {
        printCount: { increment: 1 },
      },
      include: {
        product: {
          select: { id: true, name: true, sku: true, sellingPrice: true, category: { select: { name: true } } },
        },
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });

    await this.auditService.record({
      actorId: currentUserId,
      action: 'REPRINT_LABEL',
      entity: 'WeighingLabel',
      entityId: id,
      newValues: {
        labelCode: label.labelCode,
        newPrintCount: updated.printCount,
        reason: dto.reason || 'Label reprint',
      },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async voidLabel(
    id: string,
    dto: VoidLabelDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const label = await this.prisma.weighingLabel.findUnique({
      where: { id },
    });

    if (!label) {
      throw new NotFoundException(`Weighing label with ID "${id}" not found`);
    }

    // FR-041: Only ACTIVE labels can be voided. SOLD labels cannot be voided.
    if (label.status === LabelStatus.SOLD) {
      throw new BadRequestException('Cannot void an already sold label');
    }
    if (label.status === LabelStatus.VOID) {
      throw new BadRequestException('Label is already void');
    }

    const updated = await this.prisma.weighingLabel.update({
      where: { id },
      data: {
        status: LabelStatus.VOID,
      },
      include: {
        product: true,
      },
    });

    await this.auditService.record({
      actorId,
      action: 'VOID_LABEL',
      entity: 'WeighingLabel',
      entityId: id,
      oldValues: { status: label.status },
      newValues: { status: LabelStatus.VOID, reason: dto.reason },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async getActivitySummary(userId: string, userRole: Role) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const where: Prisma.WeighingLabelWhereInput = {
      createdAt: { gte: startOfToday },
    };

    if (userRole === Role.WEIGHER) {
      where.createdById = userId;
    }

    const labelsToday = await this.prisma.weighingLabel.findMany({
      where,
      select: {
        id: true,
        weightKg: true,
        totalAmount: true,
        status: true,
        printCount: true,
      },
    });

    let totalWeightKg = new Prisma.Decimal(0);
    let totalAmount = new Prisma.Decimal(0);
    let totalReprints = 0;
    let activeCount = 0;
    let soldCount = 0;
    let voidCount = 0;
    let expiredCount = 0;

    for (const l of labelsToday) {
      totalWeightKg = totalWeightKg.add(l.weightKg);
      totalAmount = totalAmount.add(l.totalAmount);
      if (l.printCount > 1) {
        totalReprints += l.printCount - 1;
      }
      switch (l.status) {
        case LabelStatus.ACTIVE:
          activeCount++;
          break;
        case LabelStatus.SOLD:
          soldCount++;
          break;
        case LabelStatus.VOID:
          voidCount++;
          break;
        case LabelStatus.EXPIRED:
          expiredCount++;
          break;
      }
    }

    return {
      totalLabelsCount: labelsToday.length,
      totalWeightKg,
      totalAmount,
      totalReprints,
      activeCount,
      soldCount,
      voidCount,
      expiredCount,
    };
  }
}

