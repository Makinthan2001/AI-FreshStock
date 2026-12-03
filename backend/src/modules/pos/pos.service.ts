import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LabelStatus,
  MovementType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  Role,
  SaleStatus,
} from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FefoService } from '../inventory/fefo.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { CreateCheckoutDto } from './dto/create-checkout.dto.js';
import { CompletePaymentDto } from './dto/complete-payment.dto.js';
import { QuerySalesDto } from './dto/query-sales.dto.js';
import { QueryShiftDto } from './dto/query-shift.dto.js';

@Injectable()
export class PosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly fefoService: FefoService,
  ) {}

  private generateSaleNumber(): string {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SALE-${dateStr}-${rand}`;
  }

  /**
   * Retrieves the currently active OPEN checkout session for the cashier,
   * or creates a new one if none exists.
   */
  async getOrCreateActiveCheckout(
    cashierId: string,
    dto?: CreateCheckoutDto,
  ) {
    const active = await this.prisma.sale.findFirst({
      where: {
        cashierId,
        status: SaleStatus.OPEN,
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                sellingPrice: true, imageUrl: true,
                category: { select: { name: true } },
              },
            },
            label: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        cashier: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });

    if (active) {
      return active;
    }

    return this.prisma.sale.create({
      data: {
        cashierId,
        status: SaleStatus.OPEN,
        subtotalAmount: new Prisma.Decimal(0),
        taxAmount: new Prisma.Decimal(0),
        discountAmount: new Prisma.Decimal(0),
        totalAmount: new Prisma.Decimal(0),
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                sellingPrice: true, imageUrl: true,
                category: { select: { name: true } },
              },
            },
            label: true,
          },
        },
        cashier: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });
  }

  /**
   * Returns the cashier's active checkout session, or null if none is open.
   */
  async getActiveCheckout(cashierId: string) {
    return this.prisma.sale.findFirst({
      where: {
        cashierId,
        status: SaleStatus.OPEN,
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                sellingPrice: true, imageUrl: true,
                category: { select: { name: true } },
              },
            },
            label: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        cashier: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });
  }

  /**
   * Scans a weighing label QR code and atomically adds it to the checkout cart.
   * Performs server-authoritative validations:
   * 1. Label existence and ACTIVE status
   * 2. Expiry check
   * 3. Label not reserved by another sale
   * 4. Label not already present in this or any sale cart
   * 5. Atomically reserves label and recalculates cart totals.
   */
  async addItemToCart(
    saleId: string,
    dto: AddCartItemDto,
    cashierId: string,
    userRole: Role,
  ) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
    });

    if (!sale) {
      throw new NotFoundException(`Checkout session "${saleId}" not found`);
    }
    if (sale.status !== SaleStatus.OPEN) {
      throw new BadRequestException('Cannot add items to a checkout that is not open');
    }
    if (userRole !== Role.ADMIN && sale.cashierId !== cashierId) {
      throw new ForbiddenException('You cannot modify a checkout belonging to another cashier');
    }

    const cleanCode = dto.labelCode
      .trim()
      .replace(/\.png$/i, '')
      .replace(/-full-label$/i, '');
    const label = await this.prisma.weighingLabel.findUnique({
      where: { labelCode: cleanCode },
      include: { product: true },
    });

    if (!label) {
      throw new NotFoundException(`Weighing label with code "${cleanCode}" not found`);
    }

    if (label.status === LabelStatus.SOLD) {
      throw new BadRequestException('This weighing label has already been sold');
    }
    if (label.status === LabelStatus.VOID) {
      throw new BadRequestException('This weighing label has been voided');
    }
    if (label.status === LabelStatus.EXPIRED || new Date(label.expiresAt) <= new Date()) {
      throw new BadRequestException('This weighing label has expired');
    }
    if (label.status !== LabelStatus.ACTIVE) {
      throw new BadRequestException(`Weighing label is not active (status: ${label.status})`);
    }

    // Check if label is reserved by another active sale
    if (label.reservedBySaleId && label.reservedBySaleId !== sale.id) {
      throw new ConflictException('This weighing label is currently reserved in another checkout');
    }

    // Check if already in this checkout cart
    const existingItem = await this.prisma.saleItem.findUnique({
      where: { labelId: label.id },
    });
    if (existingItem) {
      throw new ConflictException('This item is already added to a checkout cart');
    }

    // Execute atomic reservation and cart addition
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();

      // 0. Revalidate unexpired inventory batch stock before reserving label
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "Product" WHERE "id" = ${label.productId}::uuid FOR UPDATE
        `;
      }

      const unexpiredBatches = await tx.inventoryBatch.findMany({
        where: {
          productId: label.productId,
          remainingQtyKg: { gt: 0 },
          expiryDate: { gt: now },
        },
        select: { remainingQtyKg: true },
      });

      const unexpiredStock = unexpiredBatches.reduce(
        (sum, b) => sum.add(b.remainingQtyKg),
        new Prisma.Decimal(0),
      );

      const existingCartItemsForProduct = await tx.saleItem.findMany({
        where: {
          saleId: sale.id,
          productId: label.productId,
        },
        select: { weightKg: true },
      });

      const existingCartWeight = existingCartItemsForProduct.reduce(
        (sum, it) => sum.add(it.weightKg ?? 0),
        new Prisma.Decimal(0),
      );

      const totalRequestedForProduct = existingCartWeight.add(label.weightKg);
      if (unexpiredStock.lt(totalRequestedForProduct)) {
        throw new BadRequestException(
          `Insufficient unexpired stock for product "${label.product.name}". Requested: ${totalRequestedForProduct.toFixed(3)} kg, Available: ${unexpiredStock.toFixed(3)} kg`,
        );
      }

      // 1. Atomic conditional claim of label to prevent parallel scan race conditions
      const claimResult = await tx.weighingLabel.updateMany({
        where: {
          id: label.id,
          status: LabelStatus.ACTIVE,
          expiresAt: { gt: now },
          reservedBySaleId: null,
        },
        data: { reservedBySaleId: sale.id },
      });

      if (claimResult.count === 0) {
        throw new ConflictException(
          'This weighing label is currently reserved in another checkout',
        );
      }

      // 2. Create SaleItem
      try {
        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            labelId: label.id,
            productId: label.productId,
            weightKg: label.weightKg,
            unitPrice: label.unitPrice,
            lineAmount: label.totalAmount,
          },
        });
      } catch (err: any) {
        if (err?.code === 'P2002') {
          throw new ConflictException('This item is already added to a checkout cart');
        }
        throw err;
      }

      // 3. Recalculate sale totals authoritatively
      const allItems = await tx.saleItem.findMany({
        where: { saleId: sale.id },
      });

      const subtotal = allItems.reduce(
        (sum, it) => sum.add(it.lineAmount),
        new Prisma.Decimal(0),
      );
      const tax = new Prisma.Decimal(0);
      const total = subtotal;

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          subtotalAmount: subtotal,
          taxAmount: tax,
          totalAmount: total,
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  sellingPrice: true, imageUrl: true,
                  category: { select: { name: true } },
                },
              },
              label: true,
            },
            orderBy: { createdAt: 'asc' },
          },
          cashier: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });
    });
  }

  /**
   * Removes an item from the checkout cart and releases the weighing label reservation.
   */
  async removeItemFromCart(
    saleId: string,
    saleItemId: string,
    cashierId: string,
    userRole: Role,
  ) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
    });

    if (!sale) {
      throw new NotFoundException(`Checkout session "${saleId}" not found`);
    }
    if (sale.status !== SaleStatus.OPEN) {
      throw new BadRequestException('Cannot remove items from a checkout that is not open');
    }
    if (userRole !== Role.ADMIN && sale.cashierId !== cashierId) {
      throw new ForbiddenException('You cannot modify a checkout belonging to another cashier');
    }

    const item = await this.prisma.saleItem.findFirst({
      where: { id: saleItemId, saleId: sale.id },
    });

    if (!item) {
      throw new NotFoundException(`Cart item "${saleItemId}" not found in this checkout`);
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Release label reservation
      await tx.weighingLabel.update({
        where: { id: item.labelId },
        data: { reservedBySaleId: null },
      });

      // 2. Delete item
      await tx.saleItem.delete({
        where: { id: item.id },
      });

      // 3. Recalculate totals
      const remainingItems = await tx.saleItem.findMany({
        where: { saleId: sale.id },
      });

      const subtotal = remainingItems.reduce(
        (sum, it) => sum.add(it.lineAmount),
        new Prisma.Decimal(0),
      );
      const total = subtotal;

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          subtotalAmount: subtotal,
          totalAmount: total,
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  sellingPrice: true, imageUrl: true,
                  category: { select: { name: true } },
                },
              },
              label: true,
            },
            orderBy: { createdAt: 'asc' },
          },
          cashier: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });
    });
  }

  /**
   * Cancels an open checkout session and releases all reserved weighing labels.
   */
  async cancelCheckout(
    saleId: string,
    cashierId: string,
    userRole: Role,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
      include: { items: true },
    });

    if (!sale) {
      throw new NotFoundException(`Checkout session "${saleId}" not found`);
    }
    if (sale.status !== SaleStatus.OPEN) {
      throw new BadRequestException('Cannot cancel a checkout that is not open');
    }
    if (userRole !== Role.ADMIN && sale.cashierId !== cashierId) {
      throw new ForbiddenException('You cannot cancel a checkout belonging to another cashier');
    }

    const cancelledSale = await this.prisma.$transaction(async (tx) => {
      // Release all reserved labels
      for (const item of sale.items) {
        await tx.weighingLabel.update({
          where: { id: item.labelId },
          data: { reservedBySaleId: null },
        });
      }

      // Clear cart items from cancelled sale so labels can be sold in future checkouts
      await tx.saleItem.deleteMany({
        where: { saleId: sale.id },
      });

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: SaleStatus.CANCELLED,
          cancelledAt: new Date(),
          subtotalAmount: new Prisma.Decimal(0),
          totalAmount: new Prisma.Decimal(0),
        },
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              label: true,
            },
          },
          cashier: { select: { id: true, username: true, fullName: true } },
        },
      });
    });

    await this.auditService.record({
      actorId: cashierId,
      action: 'CANCEL_CHECKOUT',
      entity: 'Sale',
      entityId: sale.id,
      oldValues: { status: SaleStatus.OPEN },
      newValues: { status: SaleStatus.CANCELLED, itemsReleased: sale.items.length },
      ipAddress,
      userAgent,
    });

    return cancelledSale;
  }

  /**
   * Completes checkout and processes payment in a single atomic database transaction:
   * 1. Locks the sale row FOR UPDATE and verifies it is OPEN and has items.
   * 2. Authoritatively re-sums cart items on the backend.
   * 3. Validates payment amount against authoritative total.
   * 4. Enforces idempotency via idempotencyKey.
   * 5. Creates the Payment record (CASH or SIMULATED).
   * 6. Marks the Sale as COMPLETED and assigns saleNumber: SALE-YYYYMMDD-XXXX.
   * 7. Marks all cart WeighingLabels as SOLD.
   * 8. Consumes batch quantities via FEFO (FefoService.allocateFefo).
   * 9. Creates immutable InventoryMovement records (movementType: SALE).
   * 10. Records AuditLog.
   */
  async completeCheckoutPayment(
    saleId: string,
    dto: CompletePaymentDto,
    cashierId: string,
    userRole: Role,
    ipAddress?: string,
    userAgent?: string,
  ) {
    // 1. Idempotency pre-check
    if (dto.idempotencyKey) {
      const existingPayment = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: {
          sale: {
            include: {
              items: {
                include: {
                  product: {
                    select: {
                      id: true,
                      name: true,
                      sku: true,
                      sellingPrice: true, imageUrl: true,
                      category: { select: { name: true } },
                    },
                  },
                  label: true,
                },
              },
              payments: true,
              cashier: {
                select: { id: true, username: true, fullName: true, role: true },
              },
            },
          },
        },
      });

      if (existingPayment) {
        if (existingPayment.saleId === saleId && existingPayment.sale.status === SaleStatus.COMPLETED) {
          // Idempotent duplicate request: safely return previously completed sale
          return existingPayment.sale;
        }
        throw new ConflictException('Idempotency key collision: this key has already been used for another payment');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      // Lock the Sale row FOR UPDATE
      const [lockedSale] = await tx.$queryRaw<Array<{ id: string; status: SaleStatus; cashierId: string }>>`
        SELECT id, status, "cashierId"
        FROM "Sale"
        WHERE id = ${saleId}::uuid
        FOR UPDATE
      `;

      if (!lockedSale) {
        throw new NotFoundException(`Checkout session "${saleId}" not found`);
      }
      if (lockedSale.status === SaleStatus.COMPLETED) {
        throw new BadRequestException('Checkout has already been completed');
      }
      if (lockedSale.status === SaleStatus.CANCELLED) {
        throw new BadRequestException('Checkout has been cancelled');
      }
      if (lockedSale.status !== SaleStatus.OPEN) {
        throw new BadRequestException(`Cannot complete checkout with status "${lockedSale.status}"`);
      }
      if (userRole !== Role.ADMIN && lockedSale.cashierId !== cashierId) {
        throw new ForbiddenException('You cannot complete a checkout belonging to another cashier');
      }

      // Fetch cart items
      const cartItems = await tx.saleItem.findMany({
        where: { saleId },
        include: {
          product: true,
          label: true,
        },
        orderBy: { createdAt: 'asc' },
      });

      if (cartItems.length === 0) {
        throw new BadRequestException('Cannot complete checkout with an empty cart');
      }

      // Re-sum authoritative total from DB
      const authoritativeTotal = cartItems.reduce(
        (sum, it) => sum.add(it.lineAmount),
        new Prisma.Decimal(0),
      );

      const paymentAmount = new Prisma.Decimal(dto.amount);
      if (!paymentAmount.equals(authoritativeTotal)) {
        throw new BadRequestException(
          `Payment amount mismatch. Expected: ${authoritativeTotal.toFixed(2)}, Received: ${paymentAmount.toFixed(2)}`,
        );
      }

      // Check if a paid payment already exists for this sale
      const existingPaid = await tx.payment.findFirst({
        where: {
          saleId,
          status: PaymentStatus.PAID,
        },
      });
      if (existingPaid) {
        throw new BadRequestException('This sale already has a completed payment');
      }

      const saleNumber = this.generateSaleNumber();
      const now = new Date();

      // Create Payment record
      const paymentNote =
        dto.paymentMethod === PaymentMethod.SIMULATED
          ? `[SIMULATED PAYMENT] ${dto.notes || 'Simulated card transaction'}`
          : dto.notes || null;

      const payment = await tx.payment.create({
        data: {
          saleId,
          amount: authoritativeTotal,
          paymentMethod: dto.paymentMethod,
          status: PaymentStatus.PAID,
          idempotencyKey: dto.idempotencyKey,
          referenceNumber: dto.referenceNumber || null,
          notes: paymentNote,
        },
      });

      // Mark Sale as COMPLETED
      await tx.sale.update({
        where: { id: saleId },
        data: {
          saleNumber,
          status: SaleStatus.COMPLETED,
          subtotalAmount: authoritativeTotal,
          totalAmount: authoritativeTotal,
          completedAt: now,
        },
      });

      // Update WeighingLabels, consume inventory via FEFO, and create InventoryMovement records
      for (const item of cartItems) {
        // Mark label as SOLD
        await tx.weighingLabel.update({
          where: { id: item.labelId },
          data: {
            status: LabelStatus.SOLD,
            saleId: saleId,
            reservedBySaleId: null,
          },
        });

        // Allocate stock from unexpired batches in FEFO order
        const fefoResult = await this.fefoService.allocateFefo(
          item.productId,
          item.weightKg,
          tx,
        );

        // Record immutable inventory movements for each consumed batch
        for (const alloc of fefoResult.allocations) {
          await tx.inventoryMovement.create({
            data: {
              productId: item.productId,
              batchId: alloc.batchId,
              movementType: MovementType.SALE,
              quantityKg: alloc.allocatedQtyKg,
              unitCost: alloc.unitCost,
              totalCost: alloc.allocatedQtyKg.mul(alloc.unitCost),
              referenceId: saleNumber,
              notes: `POS Sale ${saleNumber} - Batch ${alloc.batchNumber}`,
              createdById: cashierId,
            },
          });
        }
      }

      // Write Audit Log
      await this.auditService.record({
        actorId: cashierId,
        action: 'CHECKOUT_SALE',
        entity: 'Sale',
        entityId: saleId,
        newValues: {
          saleNumber,
          totalAmount: authoritativeTotal.toString(),
          paymentMethod: dto.paymentMethod,
          paymentId: payment.id,
          itemCount: cartItems.length,
        },
        ipAddress,
        userAgent,
      });

      // Return completed sale with full relations
      return tx.sale.findUnique({
        where: { id: saleId },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  sellingPrice: true, imageUrl: true,
                  category: { select: { name: true } },
                },
              },
              label: true,
            },
            orderBy: { createdAt: 'asc' },
          },
          payments: true,
          refunds: {
            select: {
              id: true,
              refundNumber: true,
              amount: true,
              status: true,
              reason: true,
              refundMethod: true,
              refundedAt: true,
              createdAt: true,
              refundedBy: {
                select: { id: true, username: true, fullName: true },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
          cashier: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      });
    });
  }

  /**
   * Retrieves paginated list of sales.
   * Cashiers can only view their own sales (IDOR protection).
   * Admins can view all sales across the store or filter by cashier.
   */
  async getSales(
    query: QuerySalesDto,
    currentUserId: string,
    currentUserRole: Role,
  ) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.SaleWhereInput = {};

    // IDOR Enforcement: Cashiers only see their own sales
    if (currentUserRole === Role.CASHIER) {
      where.cashierId = currentUserId;
    } else if (query.cashierId) {
      where.cashierId = query.cashierId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.saleNumber = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) {
        where.createdAt.gte = new Date(query.dateFrom);
      }
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = toDate;
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  sellingPrice: true, imageUrl: true,
                  category: { select: { name: true } },
                },
              },
              label: true,
            },
          },
          payments: true,
          refunds: {
            select: {
              id: true,
              refundNumber: true,
              amount: true,
              status: true,
              reason: true,
              refundMethod: true,
              refundedAt: true,
              createdAt: true,
              refundedBy: {
                select: { id: true, username: true, fullName: true },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
          cashier: {
            select: { id: true, username: true, fullName: true, role: true },
          },
        },
      }),
      this.prisma.sale.count({ where }),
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
   * Retrieves single sale transaction by ID.
   * IDOR protected: Cashier can only view their own sale.
   */
  async getSaleById(
    saleId: string,
    currentUserId: string,
    currentUserRole: Role,
  ) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                sellingPrice: true, imageUrl: true,
                category: { select: { name: true } },
              },
            },
            label: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        payments: true,
        cashier: {
          select: { id: true, username: true, fullName: true, role: true },
        },
      },
    });

    if (!sale) {
      throw new NotFoundException(`Sale with ID "${saleId}" not found`);
    }

    if (currentUserRole === Role.CASHIER && sale.cashierId !== currentUserId) {
      throw new ForbiddenException('You do not have permission to view this sale');
    }

    return sale;
  }

  /**
   * Cashier shift summary and cash drawer balance calculation.
   * Scoped to cashier's shift (or storewide if admin).
   */
  async getShiftSummary(
    query: QueryShiftDto,
    currentUserId: string,
    currentUserRole: Role,
  ) {
    const targetCashierId =
      currentUserRole === Role.CASHIER ? currentUserId : query.cashierId || null;

    const baseDate = query.date ? new Date(query.date) : new Date();
    const startOfDay = new Date(baseDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(baseDate);
    endOfDay.setHours(23, 59, 59, 999);

    const where: Prisma.SaleWhereInput = {
      completedAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
      status: SaleStatus.COMPLETED,
    };

    if (targetCashierId) {
      where.cashierId = targetCashierId;
    }

    const [completedSales, cancelledSalesCount, cashierUser, completedRefunds] =
      await Promise.all([
        this.prisma.sale.findMany({
          where,
          include: {
            items: true,
            payments: {
              where: { status: PaymentStatus.PAID },
            },
          },
        }),
        this.prisma.sale.count({
          where: {
            ...(targetCashierId ? { cashierId: targetCashierId } : {}),
            status: SaleStatus.CANCELLED,
            cancelledAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
        }),
        targetCashierId
          ? this.prisma.user.findUnique({
              where: { id: targetCashierId },
              select: { id: true, username: true, fullName: true, role: true },
            })
          : null,
        this.prisma.refund.findMany({
          where: {
            status: RefundStatus.REFUNDED,
            refundedAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
            ...(targetCashierId ? { refundedById: targetCashierId } : {}),
          },
          select: {
            id: true,
            amount: true,
            refundMethod: true,
          },
        }),
      ]);

    let totalSalesAmount = new Prisma.Decimal(0);
    let totalCashAmount = new Prisma.Decimal(0);
    let totalSimulatedCardAmount = new Prisma.Decimal(0);
    let totalItemsSold = 0;
    let totalWeightSoldKg = new Prisma.Decimal(0);

    for (const sale of completedSales) {
      totalSalesAmount = totalSalesAmount.add(sale.totalAmount);

      for (const item of sale.items) {
        totalItemsSold += 1;
        totalWeightSoldKg = totalWeightSoldKg.add(item.weightKg);
      }

      for (const p of sale.payments) {
        if (p.paymentMethod === PaymentMethod.CASH) {
          totalCashAmount = totalCashAmount.add(p.amount);
        } else if (p.paymentMethod === PaymentMethod.SIMULATED) {
          totalSimulatedCardAmount = totalSimulatedCardAmount.add(p.amount);
        }
      }
    }

    let totalCompletedRefunds = new Prisma.Decimal(0);
    let cashRefunds = new Prisma.Decimal(0);
    let simulatedCardRefunds = new Prisma.Decimal(0);
    let unknownMethodRefunds = new Prisma.Decimal(0);

    for (const r of completedRefunds) {
      const amt = new Prisma.Decimal(r.amount);
      totalCompletedRefunds = totalCompletedRefunds.add(amt);
      if (r.refundMethod === PaymentMethod.CASH) {
        cashRefunds = cashRefunds.add(amt);
      } else if (r.refundMethod === PaymentMethod.SIMULATED) {
        simulatedCardRefunds = simulatedCardRefunds.add(amt);
      } else {
        unknownMethodRefunds = unknownMethodRefunds.add(amt);
      }
    }

    const netCashCollections = totalCashAmount.sub(cashRefunds);
    const netSimulatedCardAmount = totalSimulatedCardAmount.sub(simulatedCardRefunds);
    const netSalesAmount = totalSalesAmount.sub(totalCompletedRefunds);

    return {
      shiftDate: startOfDay.toISOString().slice(0, 10),
      cashier: cashierUser,
      totalSalesCount: completedSales.length,
      completedRefundsCount: completedRefunds.length,
      totalSalesAmount: totalSalesAmount.toFixed(2),
      completedRefundsAmount: totalCompletedRefunds.toFixed(2),
      netSalesAmount: netSalesAmount.toFixed(2),
      totalCashAmount: totalCashAmount.toFixed(2),
      cashRefundsAmount: cashRefunds.toFixed(2),
      netCashCollections: netCashCollections.toFixed(2),
      totalSimulatedCardAmount: totalSimulatedCardAmount.toFixed(2),
      simulatedCardRefundsAmount: simulatedCardRefunds.toFixed(2),
      netSimulatedCardAmount: netSimulatedCardAmount.toFixed(2),
      unknownMethodRefundsAmount: unknownMethodRefunds.toFixed(2),
      totalItemsSold,
      totalWeightSoldKg: totalWeightSoldKg.toFixed(3),
      cancelledSalesCount,
    };
  }
}
