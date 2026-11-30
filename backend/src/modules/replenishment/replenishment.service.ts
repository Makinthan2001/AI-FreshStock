import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ForecastRunStatus,
  Prisma,
  PurchaseOrderStatus,
  RecommendationStatus,
} from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import {
  calculateReplenishment,
  ReplenishmentCalculationInput,
} from './replenishment.calculator.js';
import { GenerateRecommendationsDto } from './dto/generate-recommendations.dto.js';
import { QueryRecommendationsDto } from './dto/query-recommendations.dto.js';
import { UpdateRecommendationStatusDto } from './dto/update-recommendation-status.dto.js';
import { ConvertRecommendationToPoDto } from './dto/convert-to-po.dto.js';

@Injectable()
export class ReplenishmentService {
  private readonly logger = new Logger(ReplenishmentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly purchasesService: PurchasesService,
  ) {}

  /**
   * Generates deterministic, shelf-life-aware replenishment recommendations for active products.
   */
  async generateRecommendations(
    dto: GenerateRecommendationsDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const whereClause: Prisma.ProductWhereInput = { isActive: true };
    if (dto.productIds && dto.productIds.length > 0) {
      whereClause.id = { in: dto.productIds };
    }

    const products = await this.prisma.product.findMany({
      where: whereClause,
      include: {
        category: true,
      },
      orderBy: { name: 'asc' },
    });

    if (products.length === 0) {
      throw new NotFoundException('No active products found to generate replenishment recommendations');
    }

    // Get the latest completed forecast run
    const latestForecastRun = await this.prisma.forecastRun.findFirst({
      where: { status: ForecastRunStatus.COMPLETED },
      orderBy: { runDate: 'desc' },
      include: {
        results: true,
      },
    });

    const forecastMap = new Map<string, number>();
    if (latestForecastRun) {
      for (const res of latestForecastRun.results) {
        forecastMap.set(res.productId, Number(res.forecastedQtyKg));
      }
    }

    const now = new Date();
    const createdRecommendations: any[] = [];

    // Default supplier for lead time lookup if product doesn't have an explicit PO history
    const defaultSupplier = await this.prisma.supplier.findFirst({
      where: { isActive: true },
      orderBy: { leadTimeDays: 'asc' },
    });
    const fallbackLeadTime = defaultSupplier?.leadTimeDays ?? 1;

    for (const prod of products) {
      // 1. Forecast Demand (F)
      const forecastDemand = forecastMap.get(prod.id) ?? 0;

      // 2. Lead Time (L)
      // Attempt to retrieve lead time from product's most recent PO supplier, or fallback supplier
      const recentPoItem = await this.prisma.purchaseOrderItem.findFirst({
        where: { productId: prod.id },
        include: { purchaseOrder: { include: { supplier: true } } },
        orderBy: { createdAt: 'desc' },
      });
      const leadTimeDays = recentPoItem?.purchaseOrder.supplier.leadTimeDays ?? fallbackLeadTime;
      const reviewPeriod = dto.reviewPeriodDays ?? 1;
      const horizonDays = Math.max(1, leadTimeDays + reviewPeriod);

      // 3. Current Batches & Usable vs Expiring Stock (U & E)
      const batches = await this.prisma.inventoryBatch.findMany({
        where: {
          productId: prod.id,
          remainingQtyKg: { gt: 0 },
        },
        orderBy: { expiryDate: 'asc' },
      });

      let totalRemainingStock = 0;
      let totalUsableStock = 0;
      let totalExpiringStock = 0;

      const dailyDemandRate = horizonDays > 0 ? forecastDemand / horizonDays : 0;

      for (const b of batches) {
        const batchRemaining = Number(b.remainingQtyKg);
        totalRemainingStock += batchRemaining;

        const msUntilExpiry = b.expiryDate.getTime() - now.getTime();
        const daysUntilExpiry = Math.ceil(msUntilExpiry / (24 * 60 * 60 * 1000));

        if (daysUntilExpiry <= 0) {
          // Already expired: zero usable stock, full wastage risk
          totalExpiringStock += batchRemaining;
        } else {
          // Realistic sellable quantity before batch expires
          const sellableBeforeExpiry = dailyDemandRate > 0
            ? daysUntilExpiry * dailyDemandRate
            : batchRemaining; // if 0 forecast, assume current stock can hold unless expired
          const usableFromBatch = Math.min(batchRemaining, sellableBeforeExpiry);
          totalUsableStock += usableFromBatch;
          totalExpiringStock += Math.max(0, batchRemaining - usableFromBatch);
        }
      }

      // 4. Incoming Deliveries (I) from open purchase orders
      const openPoItems = await this.prisma.purchaseOrderItem.findMany({
        where: {
          productId: prod.id,
          purchaseOrder: {
            status: { in: [PurchaseOrderStatus.ORDERED, PurchaseOrderStatus.PARTIALLY_RECEIVED] },
          },
        },
      });

      let totalIncomingDeliveries = 0;
      for (const item of openPoItems) {
        const remainingToDeliver = Math.max(0, Number(item.orderedQtyKg) - Number(item.receivedQtyKg));
        totalIncomingDeliveries += remainingToDeliver;
      }

      // 5. Execute Pure Calculator
      const calcInput: ReplenishmentCalculationInput = {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        forecastDemandKg: forecastDemand,
        usableStockKg: totalUsableStock,
        expiringStockKg: totalExpiringStock,
        incomingDeliveriesKg: totalIncomingDeliveries,
        safetyStockKg: Number(prod.safetyStockKg) || 0,
        leadTimeDays,
        shelfLifeDays: prod.shelfLifeDays || 7,
        reviewPeriodDays: reviewPeriod,
        minOrderQtyKg: dto.minOrderQtyKg,
        budgetCapLkr: dto.budgetCapLkr,
        unitCost: Number(prod.purchaseCost) || 0,
      };

      const calcResult = calculateReplenishment(calcInput);

      // 6. Persist Recommendation into Database
      const savedRec = await this.prisma.replenishmentRecommendation.create({
        data: {
          productId: prod.id,
          forecastRunId: latestForecastRun?.id ?? null,
          recommendedQtyKg: new Prisma.Decimal(calcResult.recommendedQtyKg),
          currentStockKg: new Prisma.Decimal(totalRemainingStock),
          leadTimeDays: calcResult.leadTimeDays,
          safetyStockKg: new Prisma.Decimal(calcResult.safetyStockKg),
          formulaInputsJson: calcResult.formulaInputsJson as unknown as Prisma.InputJsonValue,
          status: RecommendationStatus.PENDING,
        },
        include: {
          product: {
            include: { category: true },
          },
          forecastRun: true,
        },
      });

      createdRecommendations.push({
        ...savedRec,
        recommendedQtyKg: Number(savedRec.recommendedQtyKg),
        currentStockKg: Number(savedRec.currentStockKg),
        safetyStockKg: Number(savedRec.safetyStockKg),
        explanation: calcResult.explanation,
        riskFlags: calcResult.riskFlags,
      });
    }

    // Record Immutable Audit Log
    await this.auditService.record({
      actorId,
      action: 'REPLENISHMENT_RECOMMENDATIONS_GENERATED',
      entity: 'ReplenishmentRecommendation',
      newValues: {
        count: createdRecommendations.length,
        forecastRunId: latestForecastRun?.id ?? null,
      },
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      count: createdRecommendations.length,
      forecastRunId: latestForecastRun?.id ?? null,
      recommendations: createdRecommendations,
    };
  }

  /**
   * Retrieves paginated replenishment recommendations with filters.
   */
  async findAll(query: QueryRecommendationsDto) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const skip = (page - 1) * limit;

    const where: Prisma.ReplenishmentRecommendationWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.productId) {
      where.productId = query.productId;
    }

    const [total, items] = await Promise.all([
      this.prisma.replenishmentRecommendation.count({ where }),
      this.prisma.replenishmentRecommendation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            include: { category: true },
          },
          forecastRun: true,
          approvedPo: {
            include: { supplier: true },
          },
        },
      }),
    ]);

    return {
      data: items.map((rec) => {
        const inputs = rec.formulaInputsJson as Record<string, any>;
        return {
          ...rec,
          recommendedQtyKg: Number(rec.recommendedQtyKg),
          currentStockKg: Number(rec.currentStockKg),
          safetyStockKg: Number(rec.safetyStockKg),
          explanation: inputs?.explanation || '',
          riskFlags: inputs?.riskFlags || [],
          unitCost: inputs?.unitCost || Number(rec.product.purchaseCost),
          estimatedCostLkr: Number(rec.recommendedQtyKg) * (inputs?.unitCost || Number(rec.product.purchaseCost)),
        };
      }),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves single recommendation by ID.
   */
  async findOne(id: string) {
    const rec = await this.prisma.replenishmentRecommendation.findUnique({
      where: { id },
      include: {
        product: { include: { category: true } },
        forecastRun: true,
        approvedPo: { include: { supplier: true, items: true } },
      },
    });

    if (!rec) {
      throw new NotFoundException(`Replenishment recommendation with ID "${id}" not found`);
    }

    const inputs = rec.formulaInputsJson as Record<string, any>;
    return {
      ...rec,
      recommendedQtyKg: Number(rec.recommendedQtyKg),
      currentStockKg: Number(rec.currentStockKg),
      safetyStockKg: Number(rec.safetyStockKg),
      explanation: inputs?.explanation || '',
      riskFlags: inputs?.riskFlags || [],
    };
  }

  /**
   * Updates recommendation status (e.g. APPROVED, REJECTED, PENDING).
   */
  async updateStatus(
    id: string,
    dto: UpdateRecommendationStatusDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.replenishmentRecommendation.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Replenishment recommendation with ID "${id}" not found`);
    }

    const updated = await this.prisma.replenishmentRecommendation.update({
      where: { id },
      data: { status: dto.status },
      include: {
        product: { include: { category: true } },
      },
    });

    await this.auditService.record({
      actorId,
      action: 'REPLENISHMENT_RECOMMENDATION_STATUS_UPDATED',
      entity: 'ReplenishmentRecommendation',
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status: dto.status },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  /**
   * Converts a recommended replenishment into a draft purchase order (1-click PO creation).
   */
  async convertToPurchaseOrder(
    id: string,
    dto: ConvertRecommendationToPoDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const recommendation = await this.prisma.replenishmentRecommendation.findUnique({
      where: { id },
      include: { product: true },
    });

    if (!recommendation) {
      throw new NotFoundException(`Replenishment recommendation with ID "${id}" not found`);
    }

    if (recommendation.status === RecommendationStatus.ORDERED && recommendation.approvedPoId) {
      throw new BadRequestException('This recommendation has already been converted to a purchase order');
    }

    const orderQty = dto.overrideQtyKg && dto.overrideQtyKg > 0
      ? dto.overrideQtyKg
      : Number(recommendation.recommendedQtyKg);

    if (orderQty <= 0) {
      throw new BadRequestException('Cannot create a purchase order with zero or negative quantity');
    }

    // Call PurchasesService to create draft PO
    const createdPo = await this.purchasesService.create(
      {
        supplierId: dto.supplierId,
        notes: dto.notes || `Generated from Replenishment Recommendation ${recommendation.id}`,
        items: [
          {
            productId: recommendation.productId,
            orderedQtyKg: orderQty,
            unitCost: Number(recommendation.product.purchaseCost),
          },
        ],
      },
      actorId,
      ipAddress,
      userAgent,
    );

    // Link PO to recommendation and update status to ORDERED
    const updatedRecommendation = await this.prisma.replenishmentRecommendation.update({
      where: { id },
      data: {
        status: RecommendationStatus.ORDERED,
        approvedPoId: createdPo.id,
      },
      include: {
        product: true,
        approvedPo: { include: { supplier: true } },
      },
    });

    await this.auditService.record({
      actorId,
      action: 'REPLENISHMENT_RECOMMENDATION_CONVERTED_TO_PO',
      entity: 'ReplenishmentRecommendation',
      entityId: id,
      newValues: {
        purchaseOrderId: createdPo.id,
        poNumber: createdPo.poNumber,
        orderedQtyKg: orderQty,
      },
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      recommendation: updatedRecommendation,
      purchaseOrder: createdPo,
    };
  }
}
