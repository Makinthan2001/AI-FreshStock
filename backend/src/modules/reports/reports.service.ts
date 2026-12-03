import { Injectable } from '@nestjs/common';
import { PaymentMethod, PaymentStatus, Prisma, RefundStatus, SaleStatus } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { QueryReportDto } from './dto/query-report.dto.js';
import { generateCsv } from './utils/csv-sanitizer.js';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Generates Sales Report (JSON summary or Sanitized CSV export).
   */
  async getSalesReport(
    query: QueryReportDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const where: Prisma.SaleWhereInput = {
      status: SaleStatus.COMPLETED,
    };

    if (query.dateFrom || query.dateTo) {
      where.completedAt = {};
      if (query.dateFrom) where.completedAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.completedAt.lte = toDate;
      }
    }

    const refundWhere: Prisma.RefundWhereInput = {
      status: RefundStatus.REFUNDED,
    };

    if (query.dateFrom || query.dateTo) {
      refundWhere.refundedAt = {};
      if (query.dateFrom) refundWhere.refundedAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        refundWhere.refundedAt.lte = toDate;
      }
    }

    const [sales, completedRefundRecords] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        orderBy: { completedAt: 'desc' },
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
            },
          },
          payments: true,
          cashier: { select: { id: true, username: true, fullName: true } },
        },
      }),
      this.prisma.refund.findMany({
        where: refundWhere,
        select: {
          id: true,
          amount: true,
          refundMethod: true,
          refundedAt: true,
        },
      }),
    ]);

    let grossRevenue = new Prisma.Decimal(0);
    let grossCash = new Prisma.Decimal(0);
    let grossSimulatedCard = new Prisma.Decimal(0);
    let totalWeightKg = new Prisma.Decimal(0);
    let totalItemsCount = 0;

    for (const sale of sales) {
      grossRevenue = grossRevenue.add(sale.totalAmount);

      for (const item of sale.items) {
        totalItemsCount += 1;
        totalWeightKg = totalWeightKg.add(item.weightKg);
      }

      for (const p of sale.payments) {
        if (p.status === PaymentStatus.PAID) {
          if (p.paymentMethod === PaymentMethod.CASH) {
            grossCash = grossCash.add(p.amount);
          } else if (p.paymentMethod === PaymentMethod.SIMULATED) {
            grossSimulatedCard = grossSimulatedCard.add(p.amount);
          }
        }
      }
    }

    let completedRefunds = new Prisma.Decimal(0);
    let cashRefunds = new Prisma.Decimal(0);
    let simulatedCardRefunds = new Prisma.Decimal(0);
    let unknownMethodRefunds = new Prisma.Decimal(0);

    for (const r of completedRefundRecords) {
      const amt = new Prisma.Decimal(r.amount);
      completedRefunds = completedRefunds.add(amt);
      if (r.refundMethod === PaymentMethod.CASH) {
        cashRefunds = cashRefunds.add(amt);
      } else if (r.refundMethod === PaymentMethod.SIMULATED) {
        simulatedCardRefunds = simulatedCardRefunds.add(amt);
      } else {
        unknownMethodRefunds = unknownMethodRefunds.add(amt);
      }
    }

    const netRevenue = grossRevenue.sub(completedRefunds);
    const netCash = grossCash.sub(cashRefunds);
    const netSimulatedCard = grossSimulatedCard.sub(simulatedCardRefunds);

    if (query.format === 'csv') {
      const headers = [
        'Sale Number',
        'Date & Time',
        'Cashier Username',
        'Cashier Name',
        'Items Count',
        'Total Amount (LKR)',
        'Payment Method',
        'Status',
      ];

      const rows = sales.map((s) => {
        const pMethod =
          s.payments.length > 0 ? s.payments[0].paymentMethod : 'N/A';
        return [
          s.saleNumber || s.id,
          s.completedAt ? new Date(s.completedAt).toISOString() : '',
          s.cashier?.username || '',
          s.cashier?.fullName || '',
          s.items.length,
          Number(s.totalAmount).toFixed(2),
          pMethod,
          s.status,
        ];
      });

      rows.push(
        ['SUMMARY: Gross Sales', '', '', '', sales.length, grossRevenue.toFixed(2), 'ALL', 'GROSS'],
        ['SUMMARY: Completed Refunds', '', '', '', completedRefundRecords.length, `-${completedRefunds.toFixed(2)}`, 'ALL', 'REFUNDED'],
        ['SUMMARY: Net Revenue', '', '', '', sales.length, netRevenue.toFixed(2), 'ALL', 'NET'],
        ['SUMMARY: Net Cash', '', '', '', '', netCash.toFixed(2), 'CASH', 'NET'],
        ['SUMMARY: Net Simulated Card', '', '', '', '', netSimulatedCard.toFixed(2), 'SIMULATED', 'NET'],
      );

      const csvData = generateCsv(headers, rows);

      await this.auditService.record({
        actorId,
        action: 'EXPORT_REPORT',
        entity: 'Report:Sales',
        newValues: { format: 'csv', recordCount: sales.length, dateFrom: query.dateFrom, dateTo: query.dateTo },
        ipAddress,
        userAgent,
      });

      return { isCsv: true, csvData, filename: `sales-report-${new Date().toISOString().slice(0, 10)}.csv` };
    }

    return {
      isCsv: false,
      summary: {
        totalSalesCount: sales.length,
        completedRefundsCount: completedRefundRecords.length,
        grossRevenue: grossRevenue.toFixed(2),
        completedRefunds: completedRefunds.toFixed(2),
        netRevenue: netRevenue.toFixed(2),
        grossCash: grossCash.toFixed(2),
        cashRefunds: cashRefunds.toFixed(2),
        netCash: netCash.toFixed(2),
        grossSimulatedCard: grossSimulatedCard.toFixed(2),
        simulatedCardRefunds: simulatedCardRefunds.toFixed(2),
        netSimulatedCard: netSimulatedCard.toFixed(2),
        unknownMethodRefunds: unknownMethodRefunds.toFixed(2),
        totalRevenue: netRevenue.toFixed(2),
        totalCash: netCash.toFixed(2),
        totalSimulatedCard: netSimulatedCard.toFixed(2),
        totalItemsCount,
        totalWeightKg: totalWeightKg.toFixed(3),
      },
      sales,
    };
  }

  /**
   * Generates Wastage Report (JSON summary or Sanitized CSV export).
   */
  async getWastageReport(
    query: QueryReportDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const where: Prisma.WastageRecordWhereInput = {};

    if (query.reason) {
      where.reason = query.reason;
    }
    if (query.dateFrom || query.dateTo) {
      where.recordedAt = {};
      if (query.dateFrom) where.recordedAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.recordedAt.lte = toDate;
      }
    }

    const records = await this.prisma.wastageRecord.findMany({
      where,
      orderBy: { recordedAt: 'desc' },
      include: {
        product: { select: { id: true, name: true, sku: true } },
        batch: { select: { id: true, batchNumber: true, expiryDate: true } },
        recordedBy: { select: { id: true, username: true, fullName: true } },
      },
    });

    let totalCost = new Prisma.Decimal(0);
    let totalQuantityKg = new Prisma.Decimal(0);

    for (const r of records) {
      totalCost = totalCost.add(r.totalCost);
      totalQuantityKg = totalQuantityKg.add(r.quantityKg);
    }

    if (query.format === 'csv') {
      const headers = [
        'ID',
        'Recorded Date',
        'Product Name',
        'Product SKU',
        'Batch Number',
        'Batch Expiry',
        'Quantity (kg)',
        'Unit Cost (LKR)',
        'Total Cost Loss (LKR)',
        'Wastage Reason',
        'Notes',
        'Recorded By',
      ];

      const rows = records.map((r) => [
        r.id,
        new Date(r.recordedAt).toISOString(),
        r.product?.name || '',
        r.product?.sku || '',
        r.batch?.batchNumber || 'N/A',
        r.batch?.expiryDate ? new Date(r.batch.expiryDate).toLocaleDateString() : 'N/A',
        Number(r.quantityKg).toFixed(3),
        Number(r.unitCost).toFixed(2),
        Number(r.totalCost).toFixed(2),
        r.reason,
        r.notes || '',
        r.recordedBy?.fullName || r.recordedBy?.username || '',
      ]);

      const csvData = generateCsv(headers, rows);

      await this.auditService.record({
        actorId,
        action: 'EXPORT_REPORT',
        entity: 'Report:Wastage',
        newValues: { format: 'csv', recordCount: records.length },
        ipAddress,
        userAgent,
      });

      return { isCsv: true, csvData, filename: `wastage-report-${new Date().toISOString().slice(0, 10)}.csv` };
    }

    return {
      isCsv: false,
      summary: {
        totalRecords: records.length,
        totalCost: totalCost.toFixed(2),
        totalQuantityKg: totalQuantityKg.toFixed(3),
      },
      records,
    };
  }

  /**
   * Generates Inventory Stock on Hand & Valuation Report.
   */
  async getInventoryReport(
    query: QueryReportDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const now = new Date();
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
        inventoryBatches: {
          where: { remainingQtyKg: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    let totalValuationCost = new Prisma.Decimal(0);
    let totalValuationRetail = new Prisma.Decimal(0);
    let totalUsableStockKg = new Prisma.Decimal(0);

    const inventoryItems = products.map((p) => {
      let usableStockKg = new Prisma.Decimal(0);
      let expiredStockKg = new Prisma.Decimal(0);
      let costValuation = new Prisma.Decimal(0);

      for (const b of p.inventoryBatches) {
        const remaining = new Prisma.Decimal(b.remainingQtyKg);
        if (new Date(b.expiryDate) > now) {
          usableStockKg = usableStockKg.add(remaining);
          costValuation = costValuation.add(remaining.mul(b.unitCost));
        } else {
          expiredStockKg = expiredStockKg.add(remaining);
        }
      }

      const retailValuation = usableStockKg.mul(p.sellingPrice);
      totalValuationCost = totalValuationCost.add(costValuation);
      totalValuationRetail = totalValuationRetail.add(retailValuation);
      totalUsableStockKg = totalUsableStockKg.add(usableStockKg);

      const isLowStock = usableStockKg.lte(p.minStockKg);

      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category.name,
        sellingPrice: Number(p.sellingPrice).toFixed(2),
        purchaseCost: Number(p.purchaseCost).toFixed(2),
        minStockKg: Number(p.minStockKg).toFixed(3),
        safetyStockKg: Number(p.safetyStockKg).toFixed(3),
        usableStockKg: usableStockKg.toFixed(3),
        expiredStockKg: expiredStockKg.toFixed(3),
        costValuation: costValuation.toFixed(2),
        retailValuation: retailValuation.toFixed(2),
        activeBatchesCount: p.inventoryBatches.filter((b) => new Date(b.expiryDate) > now).length,
        isLowStock,
      };
    });

    if (query.format === 'csv') {
      const headers = [
        'Product Name',
        'SKU',
        'Category',
        'Usable Stock (kg)',
        'Expired Stock (kg)',
        'Min Stock (kg)',
        'Selling Price (LKR)',
        'Purchase Cost (LKR)',
        'Cost Valuation (LKR)',
        'Retail Valuation (LKR)',
        'Low Stock Warning',
      ];

      const rows = inventoryItems.map((item) => [
        item.name,
        item.sku,
        item.category,
        item.usableStockKg,
        item.expiredStockKg,
        item.minStockKg,
        item.sellingPrice,
        item.purchaseCost,
        item.costValuation,
        item.retailValuation,
        item.isLowStock ? 'YES' : 'NO',
      ]);

      const csvData = generateCsv(headers, rows);

      await this.auditService.record({
        actorId,
        action: 'EXPORT_REPORT',
        entity: 'Report:Inventory',
        newValues: { format: 'csv', productCount: products.length },
        ipAddress,
        userAgent,
      });

      return { isCsv: true, csvData, filename: `inventory-report-${new Date().toISOString().slice(0, 10)}.csv` };
    }

    return {
      isCsv: false,
      summary: {
        totalProducts: products.length,
        totalUsableStockKg: totalUsableStockKg.toFixed(3),
        totalValuationCost: totalValuationCost.toFixed(2),
        totalValuationRetail: totalValuationRetail.toFixed(2),
      },
      items: inventoryItems,
    };
  }

  /**
   * Generates Purchases Report (JSON summary or Sanitized CSV export).
   */
  async getPurchasesReport(
    query: QueryReportDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const where: Prisma.PurchaseOrderWhereInput = {};

    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const toDate = new Date(query.dateTo);
        toDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = toDate;
      }
    }

    const pos = await this.prisma.purchaseOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: true,
        items: { include: { product: true } },
        createdBy: { select: { id: true, username: true, fullName: true } },
      },
    });

    let totalSpend = new Prisma.Decimal(0);
    for (const po of pos) {
      totalSpend = totalSpend.add(po.totalCost);
    }

    if (query.format === 'csv') {
      const headers = [
        'PO Number',
        'Created Date',
        'Supplier Name',
        'Supplier Code',
        'Status',
        'Total Cost (LKR)',
        'Items Count',
        'Created By',
      ];

      const rows = pos.map((po) => [
        po.poNumber,
        new Date(po.createdAt).toISOString(),
        po.supplier.name,
        po.supplier.code,
        po.status,
        Number(po.totalCost).toFixed(2),
        po.items.length,
        po.createdBy?.fullName || po.createdBy?.username || '',
      ]);

      const csvData = generateCsv(headers, rows);

      await this.auditService.record({
        actorId,
        action: 'EXPORT_REPORT',
        entity: 'Report:Purchases',
        newValues: { format: 'csv', poCount: pos.length },
        ipAddress,
        userAgent,
      });

      return { isCsv: true, csvData, filename: `purchases-report-${new Date().toISOString().slice(0, 10)}.csv` };
    }

    return {
      isCsv: false,
      summary: {
        totalPurchaseOrders: pos.length,
        totalSpend: totalSpend.toFixed(2),
      },
      purchaseOrders: pos,
    };
  }
}
