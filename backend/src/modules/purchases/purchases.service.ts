import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MovementType, Prisma, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto.js';
import { UpdatePoStatusDto } from './dto/update-po-status.dto.js';
import { ReceiveDeliveryDto } from './dto/receive-delivery.dto.js';

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private generatePoNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PO-${dateStr}-${rand}`;
  }

  private generateBatchNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `BATCH-${dateStr}-${rand}`;
  }

  async create(
    dto: CreatePurchaseOrderDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) {
      throw new NotFoundException(`Supplier with ID "${dto.supplierId}" not found`);
    }
    if (!supplier.isActive) {
      throw new BadRequestException(`Cannot create PO for inactive supplier "${supplier.name}"`);
    }

    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
    });
    if (products.length !== productIds.length) {
      throw new NotFoundException('One or more products specified in the purchase order were not found');
    }
    const inactiveProduct = products.find((p) => !p.isActive);
    if (inactiveProduct) {
      throw new BadRequestException(`Cannot order inactive product "${inactiveProduct.name}"`);
    }

    // Calculate line totals and total cost using Decimal
    let poTotalCost = new Prisma.Decimal(0);
    const preparedItems = dto.items.map((item) => {
      const orderedQty = new Prisma.Decimal(item.orderedQtyKg);
      const unitCost = new Prisma.Decimal(item.unitCost);
      const lineTotal = orderedQty.mul(unitCost);
      poTotalCost = poTotalCost.add(lineTotal);
      return {
        productId: item.productId,
        orderedQtyKg: orderedQty,
        receivedQtyKg: new Prisma.Decimal(0),
        unitCost,
        lineTotal,
      };
    });

    const poNumber = this.generatePoNumber();

    const purchaseOrder = await this.prisma.$transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({
        data: {
          poNumber,
          supplierId: dto.supplierId,
          status: PurchaseOrderStatus.DRAFT,
          totalCost: poTotalCost,
          notes: dto.notes?.trim() || null,
          expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
          createdById: actorId,
          items: {
            create: preparedItems,
          },
        },
        include: {
          supplier: true,
          items: {
            include: {
              product: true,
            },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });

      await this.auditService.record({
        actorId,
        action: 'CREATE_PURCHASE_ORDER',
        entity: 'PurchaseOrder',
        entityId: created.id,
        newValues: {
          poNumber: created.poNumber,
          supplierId: created.supplierId,
          totalCost: created.totalCost.toString(),
          itemCount: created.items.length,
        },
        ipAddress,
        userAgent,
      });

      return created;
    });

    return purchaseOrder;
  }

  async findAll(
    supplierId?: string,
    status?: PurchaseOrderStatus,
    startDate?: string,
    endDate?: string,
    page = 1,
    limit = 50,
  ) {
    const where: Prisma.PurchaseOrderWhereInput = {};
    if (supplierId) where.supplierId = supplierId;
    if (status) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [total, items] = await Promise.all([
      this.prisma.purchaseOrder.count({ where }),
      this.prisma.purchaseOrder.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: true,
          items: {
            include: {
              product: {
                select: { id: true, name: true, sku: true, shelfLifeDays: true },
              },
            },
          },
          createdBy: {
            select: { id: true, username: true, fullName: true },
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

  async findOne(id: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
            inventoryBatches: {
              orderBy: { receivedAt: 'desc' },
            },
          },
        },
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });

    if (!po) {
      throw new NotFoundException(`Purchase order with ID "${id}" not found`);
    }

    return po;
  }

  async updateStatus(
    id: string,
    dto: UpdatePoStatusDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
    });
    if (!po) {
      throw new NotFoundException(`Purchase order with ID "${id}" not found`);
    }

    if (po.status === PurchaseOrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot change status of an already cancelled purchase order');
    }
    if (po.status === PurchaseOrderStatus.RECEIVED) {
      throw new BadRequestException('Cannot change status of an already received purchase order');
    }
    if (po.status === PurchaseOrderStatus.PARTIALLY_RECEIVED && dto.status === PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException('Cannot revert partially received purchase order to draft');
    }
    if (po.status === PurchaseOrderStatus.PARTIALLY_RECEIVED && dto.status === PurchaseOrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot cancel a partially received purchase order');
    }

    const data: Prisma.PurchaseOrderUpdateInput = {
      status: dto.status,
    };
    if (dto.notes) {
      data.notes = dto.notes.trim();
    }
    if (dto.status === PurchaseOrderStatus.ORDERED && !po.orderedAt) {
      data.orderedAt = new Date();
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseOrder.update({
        where: { id },
        data,
        include: {
          supplier: true,
          items: {
            include: { product: true },
          },
        },
      });

      await this.auditService.record({
        actorId,
        action: 'UPDATE_PO_STATUS',
        entity: 'PurchaseOrder',
        entityId: id,
        oldValues: { status: po.status },
        newValues: { status: dto.status, notes: dto.notes },
        ipAddress,
        userAgent,
      });

      return updated;
    });
  }

  async receiveDelivery(
    id: string,
    dto: ReceiveDeliveryDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true },
        },
      },
    });
    if (!po) {
      throw new NotFoundException(`Purchase order with ID "${id}" not found`);
    }

    if (
      po.status !== PurchaseOrderStatus.ORDERED &&
      po.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED
    ) {
      throw new BadRequestException(
        `Cannot receive deliveries for purchase order with status "${po.status}". PO must be ORDERED or PARTIALLY_RECEIVED.`,
      );
    }

    // Idempotency verification: check if receiveKey was already used
    if (dto.receiveKey) {
      const existingBatch = await this.prisma.inventoryBatch.findFirst({
        where: {
          OR: [
            { receiveKey: dto.receiveKey },
            { receiveKey: { startsWith: `${dto.receiveKey}_` } },
          ],
        },
      });
      if (existingBatch) {
        throw new ConflictException(
          `A delivery receipt with receiveKey "${dto.receiveKey}" has already been processed (idempotency key violation).`,
        );
      }
    }

    // Validate that all items exist on this purchase order
    const poItemMap = new Map(po.items.map((it) => [it.id, it]));
    for (const itemDto of dto.items) {
      if (!poItemMap.has(itemDto.purchaseOrderItemId)) {
        throw new BadRequestException(
          `Purchase order item "${itemDto.purchaseOrderItemId}" does not belong to purchase order "${po.poNumber}"`,
        );
      }
    }

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const createdBatches: any[] = [];

      for (const itemDto of dto.items) {
        const poItem = poItemMap.get(itemDto.purchaseOrderItemId)!;
        const product = poItem.product;

        // Calculate expiry date: use provided or calculate from shelfLifeDays
        let expiryDate: Date;
        if (itemDto.expiryDate) {
          expiryDate = new Date(itemDto.expiryDate);
          if (isNaN(expiryDate.getTime())) {
            throw new BadRequestException(`Invalid expiryDate format for item ${product.name}`);
          }
          if (expiryDate <= now) {
            throw new BadRequestException(`Expiry date for ${product.name} must be in the future`);
          }
        } else {
          expiryDate = new Date(now.getTime() + product.shelfLifeDays * 24 * 60 * 60 * 1000);
        }

        const receivedQtyDec = new Prisma.Decimal(itemDto.receivedQtyKg);
        const unitCostDec = itemDto.unitCost != null
          ? new Prisma.Decimal(itemDto.unitCost)
          : poItem.unitCost;
        const totalCostDec = receivedQtyDec.mul(unitCostDec);

        const batchNumber = itemDto.batchNumber?.trim() || this.generateBatchNumber();
        const batchReceiveKey: string | undefined = dto.receiveKey
          ? `${dto.receiveKey}_${poItem.id}_${createdBatches.length}`
          : undefined;

        // 1. Create InventoryBatch
        const batch = await tx.inventoryBatch.create({
          data: {
            batchNumber,
            productId: product.id,
            purchaseOrderItemId: poItem.id,
            receivedQtyKg: receivedQtyDec,
            remainingQtyKg: receivedQtyDec,
            unitCost: unitCostDec,
            receivedAt: now,
            expiryDate,
            receiveKey: batchReceiveKey,
          },
        });

        // 2. Create InventoryMovement (RECEIPT)
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            batchId: batch.id,
            movementType: MovementType.RECEIPT,
            quantityKg: receivedQtyDec,
            unitCost: unitCostDec,
            totalCost: totalCostDec,
            referenceId: po.poNumber,
            notes: dto.notes?.trim() ? `Receipt PO ${po.poNumber}: ${dto.notes.trim()}` : `Receipt for PO ${po.poNumber}`,
            createdById: actorId,
          },
        });

        // 3. Update PurchaseOrderItem received quantity
        const updatedPoItem = await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: {
            receivedQtyKg: poItem.receivedQtyKg.add(receivedQtyDec),
          },
        });
        // Update local map for status calculation
        poItem.receivedQtyKg = updatedPoItem.receivedQtyKg;

        createdBatches.push(batch);
      }

      // 4. Update PurchaseOrder status
      const allFullyReceived = po.items.every((it) =>
        it.receivedQtyKg.gte(it.orderedQtyKg),
      );
      const newStatus = allFullyReceived
        ? PurchaseOrderStatus.RECEIVED
        : PurchaseOrderStatus.PARTIALLY_RECEIVED;

      const updatedPo = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: newStatus,
          receivedAt: allFullyReceived ? now : po.receivedAt,
          notes: dto.notes?.trim()
            ? po.notes
              ? `${po.notes}\nDelivery note: ${dto.notes.trim()}`
              : dto.notes.trim()
            : po.notes,
        },
        include: {
          supplier: true,
          items: {
            include: { product: true },
          },
        },
      });

      // 5. Audit Log
      await this.auditService.record({
        actorId,
        action: 'RECEIVE_DELIVERY',
        entity: 'PurchaseOrder',
        entityId: id,
        newValues: {
          poNumber: po.poNumber,
          newStatus,
          receivedBatchesCount: createdBatches.length,
          batchNumbers: createdBatches.map((b) => b.batchNumber),
          receiveKey: dto.receiveKey,
        },
        ipAddress,
        userAgent,
      });

      return {
        purchaseOrder: updatedPo,
        batches: createdBatches,
      };
    });

    return result;
  }
}
