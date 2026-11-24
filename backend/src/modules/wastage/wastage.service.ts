import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MovementType, Prisma, WastageReason } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FefoService } from '../inventory/fefo.service.js';
import { RecordWastageDto } from './dto/record-wastage.dto.js';
import { QueryWastageDto } from './dto/query-wastage.dto.js';

@Injectable()
export class WastageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly fefoService: FefoService,
  ) {}

  /**
   * Records a produce spoilage, damage, or expiry event.
   * Decrements batch remaining quantity and writes an immutable WASTAGE InventoryMovement.
   */
  async recordWastage(
    dto: RecordWastageDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID "${dto.productId}" not found`);
    }

    const qtyDec = new Prisma.Decimal(dto.quantityKg);
    if (qtyDec.lte(0)) {
      throw new BadRequestException('Wastage quantity must be greater than 0');
    }

    if (dto.batchId) {
      // 1. Direct Batch Wastage
      const batch = await this.prisma.inventoryBatch.findUnique({
        where: { id: dto.batchId },
      });

      if (!batch) {
        throw new NotFoundException(`Inventory batch with ID "${dto.batchId}" not found`);
      }
      if (batch.productId !== product.id) {
        throw new BadRequestException('Selected batch does not belong to the specified product');
      }

      const remaining = new Prisma.Decimal(batch.remainingQtyKg);
      if (remaining.lt(qtyDec)) {
        throw new BadRequestException(
          `Cannot record wastage of ${qtyDec.toFixed(3)} kg. Batch "${batch.batchNumber}" only has ${remaining.toFixed(3)} kg remaining.`,
        );
      }

      return this.prisma.$transaction(async (tx) => {
        const newRemaining = remaining.sub(qtyDec);
        await tx.inventoryBatch.update({
          where: { id: batch.id },
          data: { remainingQtyKg: newRemaining },
        });

        const unitCost = batch.unitCost;
        const totalCost = qtyDec
          .mul(unitCost)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

        const wastage = await tx.wastageRecord.create({
          data: {
            productId: product.id,
            batchId: batch.id,
            quantityKg: qtyDec,
            unitCost,
            totalCost,
            reason: dto.reason,
            notes: dto.notes || null,
            recordedById: actorId,
          },
          include: {
            product: { select: { id: true, name: true, sku: true } },
            batch: { select: { id: true, batchNumber: true, expiryDate: true } },
            recordedBy: { select: { id: true, username: true, fullName: true } },
          },
        });

        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            batchId: batch.id,
            movementType: MovementType.WASTAGE,
            quantityKg: qtyDec,
            unitCost,
            totalCost,
            referenceId: wastage.id,
            notes: `Wastage (${dto.reason}): ${dto.notes || 'Recorded via admin portal'}`,
            createdById: actorId,
          },
        });

        await this.auditService.record({
          actorId,
          action: 'RECORD_WASTAGE',
          entity: 'WastageRecord',
          entityId: wastage.id,
          newValues: {
            productId: product.id,
            productName: product.name,
            batchId: batch.id,
            batchNumber: batch.batchNumber,
            quantityKg: qtyDec.toString(),
            reason: dto.reason,
            totalCost: totalCost.toString(),
          },
          ipAddress,
          userAgent,
        });

        return wastage;
      });
    }

    // 2. FIFO / FEFO Automatic Allocation if batchId is omitted
    return this.prisma.$transaction(async (tx) => {
      const fefoResult = await this.fefoService.allocateFefo(
        product.id,
        qtyDec,
        tx,
      );

      const totalCost = fefoResult.totalCost.toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP,
      );
      const averageUnitCost = fefoResult.averageUnitCost.toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP,
      );

      // Primary linked batch is the first batch allocated
      const primaryBatchId =
        fefoResult.allocations.length > 0
          ? fefoResult.allocations[0].batchId
          : null;

      const wastage = await tx.wastageRecord.create({
        data: {
          productId: product.id,
          batchId: primaryBatchId,
          quantityKg: qtyDec,
          unitCost: averageUnitCost,
          totalCost,
          reason: dto.reason,
          notes: dto.notes || null,
          recordedById: actorId,
        },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          batch: { select: { id: true, batchNumber: true, expiryDate: true } },
          recordedBy: { select: { id: true, username: true, fullName: true } },
        },
      });

      for (const alloc of fefoResult.allocations) {
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            batchId: alloc.batchId,
            movementType: MovementType.WASTAGE,
            quantityKg: alloc.allocatedQtyKg,
            unitCost: alloc.unitCost,
            totalCost: alloc.allocatedQtyKg.mul(alloc.unitCost),
            referenceId: wastage.id,
            notes: `Wastage (${dto.reason}) from batch ${alloc.batchNumber}`,
            createdById: actorId,
          },
        });
      }

      await this.auditService.record({
        actorId,
        action: 'RECORD_WASTAGE',
        entity: 'WastageRecord',
        entityId: wastage.id,
        newValues: {
          productId: product.id,
          productName: product.name,
          quantityKg: qtyDec.toString(),
          reason: dto.reason,
          totalCost: totalCost.toString(),
          allocatedBatchesCount: fefoResult.allocations.length,
        },
        ipAddress,
        userAgent,
      });

      return wastage;
    });
  }

  /**
   * Retrieves paginated list of wastage records with optional filters.
   */
  async getWastageRecords(query: QueryWastageDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.WastageRecordWhereInput = {};

    if (query.productId) {
      where.productId = query.productId;
    }
    if (query.reason) {
      where.reason = query.reason;
    }
    if (query.dateFrom || query.dateTo) {
      where.recordedAt = {};
      if (query.dateFrom) {
        where.recordedAt.gte = new Date(query.dateFrom);
      }
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.recordedAt.lte = toDate;
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.wastageRecord.findMany({
        where,
        skip,
        take: limit,
        orderBy: { recordedAt: 'desc' },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              category: { select: { name: true } },
            },
          },
          batch: {
            select: { id: true, batchNumber: true, expiryDate: true },
          },
          recordedBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.wastageRecord.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Aggregates wastage loss metrics and reason breakdown.
   */
  async getWastageSummary(dateFrom?: string, dateTo?: string) {
    const where: Prisma.WastageRecordWhereInput = {};
    if (dateFrom || dateTo) {
      where.recordedAt = {};
      if (dateFrom) where.recordedAt.gte = new Date(dateFrom);
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.recordedAt.lte = toDate;
      }
    }

    const records = await this.prisma.wastageRecord.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true } },
      },
    });

    let totalCost = new Prisma.Decimal(0);
    let totalQuantityKg = new Prisma.Decimal(0);

    const reasonBreakdown: Record<WastageReason, { count: number; cost: Prisma.Decimal; quantityKg: Prisma.Decimal }> = {
      SPOILED: { count: 0, cost: new Prisma.Decimal(0), quantityKg: new Prisma.Decimal(0) },
      DAMAGED: { count: 0, cost: new Prisma.Decimal(0), quantityKg: new Prisma.Decimal(0) },
      EXPIRED: { count: 0, cost: new Prisma.Decimal(0), quantityKg: new Prisma.Decimal(0) },
    };

    const productMap = new Map<
      string,
      { productId: string; name: string; sku: string; cost: Prisma.Decimal; quantityKg: Prisma.Decimal }
    >();

    for (const r of records) {
      totalCost = totalCost.add(r.totalCost);
      totalQuantityKg = totalQuantityKg.add(r.quantityKg);

      const br = reasonBreakdown[r.reason];
      if (br) {
        br.count += 1;
        br.cost = br.cost.add(r.totalCost);
        br.quantityKg = br.quantityKg.add(r.quantityKg);
      }

      const pEntry = productMap.get(r.productId) || {
        productId: r.productId,
        name: r.product.name,
        sku: r.product.sku,
        cost: new Prisma.Decimal(0),
        quantityKg: new Prisma.Decimal(0),
      };
      pEntry.cost = pEntry.cost.add(r.totalCost);
      pEntry.quantityKg = pEntry.quantityKg.add(r.quantityKg);
      productMap.set(r.productId, pEntry);
    }

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.cost.comparedTo(a.cost))
      .slice(0, 5)
      .map((p) => ({
        ...p,
        cost: p.cost.toFixed(2),
        quantityKg: p.quantityKg.toFixed(3),
      }));

    return {
      totalRecords: records.length,
      totalCost: totalCost.toFixed(2),
      totalQuantityKg: totalQuantityKg.toFixed(3),
      reasonBreakdown: {
        SPOILED: {
          count: reasonBreakdown.SPOILED.count,
          cost: reasonBreakdown.SPOILED.cost.toFixed(2),
          quantityKg: reasonBreakdown.SPOILED.quantityKg.toFixed(3),
        },
        DAMAGED: {
          count: reasonBreakdown.DAMAGED.count,
          cost: reasonBreakdown.DAMAGED.cost.toFixed(2),
          quantityKg: reasonBreakdown.DAMAGED.quantityKg.toFixed(3),
        },
        EXPIRED: {
          count: reasonBreakdown.EXPIRED.count,
          cost: reasonBreakdown.EXPIRED.cost.toFixed(2),
          quantityKg: reasonBreakdown.EXPIRED.quantityKg.toFixed(3),
        },
      },
      topProducts,
    };
  }
}
