import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FefoService } from './fefo.service.js';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto.js';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly fefoService: FefoService,
  ) {}

  private generateAdjustmentBatchNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `BATCH-ADJ-${dateStr}-${rand}`;
  }

  async getStockOnHand(categoryId?: string, search?: string, lowStockOnly = false) {
    const where: Prisma.ProductWhereInput = {
      isActive: true,
    };
    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { sku: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const products = await this.prisma.product.findMany({
      where,
      include: {
        category: true,
        inventoryBatches: {
          where: { remainingQtyKg: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const now = new Date();
    const fortyEightHoursAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const stockItems = products.map((product) => {
      let usableStockKg = new Prisma.Decimal(0);
      let expiredStockKg = new Prisma.Decimal(0);
      let totalStockKg = new Prisma.Decimal(0);
      let expiringSoonBatchesCount = 0;

      for (const batch of product.inventoryBatches) {
        totalStockKg = totalStockKg.add(batch.remainingQtyKg);
        if (batch.expiryDate > now) {
          usableStockKg = usableStockKg.add(batch.remainingQtyKg);
          if (batch.expiryDate <= fortyEightHoursAhead) {
            expiringSoonBatchesCount++;
          }
        } else {
          expiredStockKg = expiredStockKg.add(batch.remainingQtyKg);
        }
      }

      const isLowStock =
        usableStockKg.lt(product.minStockKg) ||
        usableStockKg.lt(product.safetyStockKg);

      let stockStatus: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'EXPIRING_SOON' | 'OPTIMAL' =
        'OPTIMAL';
      if (usableStockKg.isZero()) {
        stockStatus = 'OUT_OF_STOCK';
      } else if (usableStockKg.lte(product.minStockKg)) {
        stockStatus = 'LOW_STOCK';
      } else if (expiringSoonBatchesCount > 0) {
        stockStatus = 'EXPIRING_SOON';
      }

      return {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        categoryName: product.category.name,
        categoryId: product.categoryId,
        sellingPrice: product.sellingPrice,
        purchaseCost: product.purchaseCost,
        shelfLifeDays: product.shelfLifeDays,
        safetyStockKg: product.safetyStockKg,
        minStockKg: product.minStockKg,
        usableStockKg,
        expiredStockKg,
        totalStockKg,
        activeBatchesCount: product.inventoryBatches.length,
        expiringSoonBatchesCount,
        stockStatus,
        isLowStock,
      };
    });

    if (lowStockOnly) {
      return stockItems.filter((item) => item.isLowStock);
    }

    return stockItems;
  }

  async getBatches(params: {
    productId?: string;
    status?: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED';
    page?: number;
    limit?: number;
  }) {
    const { productId, status, page = 1, limit = 50 } = params;
    const now = new Date();
    const fortyEightHoursAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const where: Prisma.InventoryBatchWhereInput = {};
    if (productId) {
      where.productId = productId;
    }

    if (status === 'ACTIVE') {
      where.remainingQtyKg = { gt: 0 };
      where.expiryDate = { gt: fortyEightHoursAhead };
    } else if (status === 'EXPIRING_SOON') {
      where.remainingQtyKg = { gt: 0 };
      where.expiryDate = { gt: now, lte: fortyEightHoursAhead };
    } else if (status === 'EXPIRED') {
      where.remainingQtyKg = { gt: 0 };
      where.expiryDate = { lte: now };
    } else if (status === 'DEPLETED') {
      where.remainingQtyKg = { equals: 0 };
    }

    const [total, batches] = await Promise.all([
      this.prisma.inventoryBatch.count({ where }),
      this.prisma.inventoryBatch.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ expiryDate: 'asc' }, { receivedAt: 'desc' }],
        include: {
          product: {
            select: { id: true, name: true, sku: true, shelfLifeDays: true },
          },
          purchaseOrderItem: {
            select: {
              id: true,
              purchaseOrderId: true,
              orderedQtyKg: true,
              receivedQtyKg: true,
              purchaseOrder: {
                select: { id: true, poNumber: true, supplier: { select: { name: true } } },
              },
            },
          },
        },
      }),
    ]);

    const formattedBatches = batches.map((batch) => {
      let batchStatus: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED' = 'ACTIVE';
      if (batch.remainingQtyKg.isZero()) {
        batchStatus = 'DEPLETED';
      } else if (batch.expiryDate <= now) {
        batchStatus = 'EXPIRED';
      } else if (batch.expiryDate <= fortyEightHoursAhead) {
        batchStatus = 'EXPIRING_SOON';
      }

      const hoursUntilExpiry = (batch.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60);

      return {
        ...batch,
        batchStatus,
        hoursUntilExpiry: Math.round(hoursUntilExpiry * 10) / 10,
        daysUntilExpiry: Math.round((hoursUntilExpiry / 24) * 10) / 10,
      };
    });

    return {
      data: formattedBatches,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getBatchById(id: string) {
    const batch = await this.prisma.inventoryBatch.findUnique({
      where: { id },
      include: {
        product: true,
        purchaseOrderItem: {
          include: {
            purchaseOrder: {
              include: { supplier: true },
            },
          },
        },
        movements: {
          orderBy: { createdAt: 'desc' },
          include: {
            createdBy: {
              select: { id: true, username: true, fullName: true },
            },
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException(`Inventory batch with ID "${id}" not found`);
    }

    return batch;
  }

  async getMovements(params: {
    productId?: string;
    movementType?: MovementType;
    batchId?: string;
    page?: number;
    limit?: number;
  }) {
    const { productId, movementType, batchId, page = 1, limit = 50 } = params;
    const where: Prisma.InventoryMovementWhereInput = {};
    if (productId) where.productId = productId;
    if (movementType) where.movementType = movementType;
    if (batchId) where.batchId = batchId;

    const [total, items] = await Promise.all([
      this.prisma.inventoryMovement.count({ where }),
      this.prisma.inventoryMovement.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: { id: true, name: true, sku: true },
          },
          batch: {
            select: { id: true, batchNumber: true, expiryDate: true },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async adjustStock(
    dto: StockAdjustmentDto,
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

    const qty = new Prisma.Decimal(dto.quantityKg);
    const absQty = qty.abs();
    const isDeduction = qty.lt(0);
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      let affectedBatchId: string | null = null;
      let unitCost: Prisma.Decimal = product.purchaseCost;

      if (isDeduction) {
        if (dto.batchId) {
          const batch = await tx.inventoryBatch.findUnique({
            where: { id: dto.batchId },
          });
          if (!batch || batch.productId !== dto.productId) {
            throw new NotFoundException(
              `Batch with ID "${dto.batchId}" not found for product "${product.name}"`,
            );
          }
          if (batch.remainingQtyKg.lt(absQty)) {
            throw new BadRequestException(
              `Cannot deduct ${absQty.toFixed(3)} kg from batch "${batch.batchNumber}". Remaining: ${batch.remainingQtyKg.toFixed(3)} kg`,
            );
          }
          await tx.inventoryBatch.update({
            where: { id: batch.id },
            data: { remainingQtyKg: batch.remainingQtyKg.sub(absQty) },
          });
          affectedBatchId = batch.id;
          unitCost = batch.unitCost;
        } else {
          // Deduct using FEFO service across unexpired batches
          const allocation = await this.fefoService.allocateFefo(
            dto.productId,
            absQty,
            tx,
          );
          affectedBatchId = allocation.allocations[0]?.batchId ?? null;
          unitCost = allocation.averageUnitCost;
        }

        // Record InventoryMovement
        const movement = await tx.inventoryMovement.create({
          data: {
            productId: dto.productId,
            batchId: affectedBatchId,
            movementType: MovementType.ADJUSTMENT,
            quantityKg: absQty,
            unitCost,
            totalCost: absQty.mul(unitCost),
            notes: `[DECREASE] ${dto.reason.trim()}${dto.notes ? ' - ' + dto.notes.trim() : ''}`,
            createdById: actorId,
          },
        });

        await this.auditService.record({
          actorId,
          action: 'STOCK_ADJUSTMENT',
          entity: 'Product',
          entityId: dto.productId,
          newValues: {
            type: 'DECREASE',
            quantityKg: absQty.toString(),
            reason: dto.reason,
            batchId: affectedBatchId,
            movementId: movement.id,
          },
          ipAddress,
          userAgent,
        });

        return { movement, adjustedQuantityKg: qty };
      } else {
        // Stock addition
        let batchId: string;
        if (dto.batchId) {
          const batch = await tx.inventoryBatch.findUnique({
            where: { id: dto.batchId },
          });
          if (!batch || batch.productId !== dto.productId) {
            throw new NotFoundException(
              `Batch with ID "${dto.batchId}" not found for product "${product.name}"`,
            );
          }
          // Check DB constraint remainingQtyKg <= receivedQtyKg
          if (batch.remainingQtyKg.add(absQty).lte(batch.receivedQtyKg)) {
            await tx.inventoryBatch.update({
              where: { id: batch.id },
              data: { remainingQtyKg: batch.remainingQtyKg.add(absQty) },
            });
            batchId = batch.id;
            unitCost = batch.unitCost;
          } else {
            // Create a dedicated adjustment batch to respect CHECK constraints
            const newBatch = await tx.inventoryBatch.create({
              data: {
                batchNumber: this.generateAdjustmentBatchNumber(),
                productId: product.id,
                receivedQtyKg: absQty,
                remainingQtyKg: absQty,
                unitCost: product.purchaseCost,
                receivedAt: now,
                expiryDate: batch.expiryDate,
              },
            });
            batchId = newBatch.id;
            unitCost = product.purchaseCost;
          }
        } else {
          // Create new adjustment batch
          const expiryDate = new Date(
            now.getTime() + product.shelfLifeDays * 24 * 60 * 60 * 1000,
          );
          const newBatch = await tx.inventoryBatch.create({
            data: {
              batchNumber: this.generateAdjustmentBatchNumber(),
              productId: product.id,
              receivedQtyKg: absQty,
              remainingQtyKg: absQty,
              unitCost: product.purchaseCost,
              receivedAt: now,
              expiryDate,
            },
          });
          batchId = newBatch.id;
          unitCost = product.purchaseCost;
        }

        const movement = await tx.inventoryMovement.create({
          data: {
            productId: dto.productId,
            batchId,
            movementType: MovementType.ADJUSTMENT,
            quantityKg: absQty,
            unitCost,
            totalCost: absQty.mul(unitCost),
            notes: `[INCREASE] ${dto.reason.trim()}${dto.notes ? ' - ' + dto.notes.trim() : ''}`,
            createdById: actorId,
          },
        });

        await this.auditService.record({
          actorId,
          action: 'STOCK_ADJUSTMENT',
          entity: 'Product',
          entityId: dto.productId,
          newValues: {
            type: 'INCREASE',
            quantityKg: absQty.toString(),
            reason: dto.reason,
            batchId,
            movementId: movement.id,
          },
          ipAddress,
          userAgent,
        });

        return { movement, adjustedQuantityKg: qty };
      }
    });

    return result;
  }

  async getReconciliation(productId?: string) {
    const productWhere: Prisma.ProductWhereInput = productId ? { id: productId } : {};
    const products = await this.prisma.product.findMany({
      where: productWhere,
      select: { id: true, name: true, sku: true },
      orderBy: { name: 'asc' },
    });

    const reconciliationResults = await Promise.all(
      products.map(async (p) => {
        // 1. Sum of remaining stock across all batches
        const batches = await this.prisma.inventoryBatch.findMany({
          where: { productId: p.id },
          select: { remainingQtyKg: true },
        });
        const batchStockKg = batches.reduce(
          (sum, b) => sum.add(b.remainingQtyKg),
          new Prisma.Decimal(0),
        );

        // 2. Net sum of all inventory movements
        const movements = await this.prisma.inventoryMovement.findMany({
          where: { productId: p.id },
          select: { movementType: true, quantityKg: true, notes: true },
        });

        let movementStockKg = new Prisma.Decimal(0);
        for (const m of movements) {
          switch (m.movementType) {
            case MovementType.RECEIPT:
            case MovementType.REFUND_RETURN:
              movementStockKg = movementStockKg.add(m.quantityKg);
              break;
            case MovementType.SALE:
            case MovementType.WASTAGE:
              movementStockKg = movementStockKg.sub(m.quantityKg);
              break;
            case MovementType.ADJUSTMENT:
              if (m.notes && m.notes.startsWith('[DECREASE]')) {
                movementStockKg = movementStockKg.sub(m.quantityKg);
              } else {
                movementStockKg = movementStockKg.add(m.quantityKg);
              }
              break;
          }
        }

        const discrepancyKg = batchStockKg.sub(movementStockKg);
        const isMatched = discrepancyKg.abs().lt(0.001);

        return {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          batchStockKg,
          movementStockKg,
          discrepancyKg,
          status: isMatched ? ('MATCH' as const) : ('MISMATCH' as const),
        };
      }),
    );

    const totalProducts = reconciliationResults.length;
    const matchedCount = reconciliationResults.filter((r) => r.status === 'MATCH').length;
    const mismatchCount = totalProducts - matchedCount;

    return {
      summary: {
        totalProducts,
        matchedCount,
        mismatchCount,
        overallStatus: mismatchCount === 0 ? 'HEALTHY' : 'DISCREPANCY_DETECTED',
      },
      details: reconciliationResults,
    };
  }
}
