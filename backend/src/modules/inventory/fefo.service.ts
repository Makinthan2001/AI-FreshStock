import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';

export interface BatchAllocation {
  batchId: string;
  batchNumber: string;
  allocatedQtyKg: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  expiryDate: Date;
}

export interface FefoAllocationResult {
  allocations: BatchAllocation[];
  totalAllocatedKg: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  averageUnitCost: Prisma.Decimal;
}

@Injectable()
export class FefoService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Preview FEFO allocation without modifying batches or locking rows.
   */
  async previewFefo(
    productId: string,
    requestedQtyKg: number | Prisma.Decimal,
  ): Promise<FefoAllocationResult> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException(`Product with ID "${productId}" not found`);
    }

    const neededQty = new Prisma.Decimal(requestedQtyKg);
    if (neededQty.lte(0)) {
      throw new BadRequestException('Requested quantity must be greater than 0');
    }

    const batches = await this.prisma.inventoryBatch.findMany({
      where: {
        productId,
        remainingQtyKg: { gt: 0 },
        expiryDate: { gt: new Date() },
      },
      orderBy: [{ expiryDate: 'asc' }, { receivedAt: 'asc' }],
    });

    const totalAvailable = batches.reduce(
      (sum, b) => sum.add(b.remainingQtyKg),
      new Prisma.Decimal(0),
    );

    if (totalAvailable.lt(neededQty)) {
      throw new BadRequestException(
        `Insufficient unexpired stock for product "${product.name}". Requested: ${neededQty.toFixed(3)} kg, Available: ${totalAvailable.toFixed(3)} kg`,
      );
    }

    let needed = new Prisma.Decimal(neededQty);
    let totalCost = new Prisma.Decimal(0);
    const allocations: BatchAllocation[] = [];

    for (const b of batches) {
      if (needed.isZero()) break;
      const deduct = Prisma.Decimal.min(b.remainingQtyKg, needed);
      totalCost = totalCost.add(deduct.mul(b.unitCost));

      allocations.push({
        batchId: b.id,
        batchNumber: b.batchNumber,
        allocatedQtyKg: deduct,
        unitCost: b.unitCost,
        expiryDate: b.expiryDate,
      });

      needed = needed.sub(deduct);
    }

    const totalAllocatedKg = new Prisma.Decimal(neededQty);
    const averageUnitCost = totalCost.div(totalAllocatedKg);

    return {
      allocations,
      totalAllocatedKg,
      totalCost,
      averageUnitCost,
    };
  }

  /**
   * Allocate and consume stock from batches using FEFO with PostgreSQL row locking (FOR UPDATE).
   * Earliest expiry date first, then earliest received date (FIFO fallback). Expired batches are never allocated.
   */
  async allocateFefo(
    productId: string,
    requestedQtyKg: number | Prisma.Decimal,
    externalTx?: Prisma.TransactionClient,
  ): Promise<FefoAllocationResult> {
    const runInTx = async (tx: Prisma.TransactionClient): Promise<FefoAllocationResult> => {
      const neededQty = new Prisma.Decimal(requestedQtyKg);
      if (neededQty.lte(0)) {
        throw new BadRequestException('Requested quantity must be greater than 0');
      }

      // Lock eligible unexpired batches with row-level FOR UPDATE
      const batches = await tx.$queryRaw<
        Array<{
          id: string;
          batchNumber: string;
          remainingQtyKg: string | number;
          unitCost: string | number;
          expiryDate: Date;
        }>
      >`
        SELECT "id", "batchNumber", "remainingQtyKg", "unitCost", "expiryDate"
        FROM "InventoryBatch"
        WHERE "productId" = ${productId}::uuid
          AND "remainingQtyKg" > 0
          AND "expiryDate" > NOW()
        ORDER BY "expiryDate" ASC, "receivedAt" ASC
        FOR UPDATE
      `;

      const totalAvailable = batches.reduce(
        (sum, b) => sum.add(new Prisma.Decimal(b.remainingQtyKg)),
        new Prisma.Decimal(0),
      );

      if (totalAvailable.lt(neededQty)) {
        throw new BadRequestException(
          `Insufficient unexpired stock for product. Requested: ${neededQty.toFixed(3)} kg, Available: ${totalAvailable.toFixed(3)} kg`,
        );
      }

      let needed = new Prisma.Decimal(neededQty);
      let totalCost = new Prisma.Decimal(0);
      const allocations: BatchAllocation[] = [];

      for (const b of batches) {
        if (needed.isZero()) break;
        const bRemaining = new Prisma.Decimal(b.remainingQtyKg);
        const deduct = Prisma.Decimal.min(bRemaining, needed);
        const newRemaining = bRemaining.sub(deduct);

        await tx.inventoryBatch.update({
          where: { id: b.id },
          data: { remainingQtyKg: newRemaining },
        });

        const bUnitCost = new Prisma.Decimal(b.unitCost);
        totalCost = totalCost.add(deduct.mul(bUnitCost));

        allocations.push({
          batchId: b.id,
          batchNumber: b.batchNumber,
          allocatedQtyKg: deduct,
          unitCost: bUnitCost,
          expiryDate: b.expiryDate,
        });

        needed = needed.sub(deduct);
      }

      const totalAllocatedKg = new Prisma.Decimal(neededQty);
      const averageUnitCost = totalCost.div(totalAllocatedKg);

      return {
        allocations,
        totalAllocatedKg,
        totalCost,
        averageUnitCost,
      };
    };

    if (externalTx) {
      return runInTx(externalTx);
    }
    return this.prisma.$transaction(runInTx);
  }
}

