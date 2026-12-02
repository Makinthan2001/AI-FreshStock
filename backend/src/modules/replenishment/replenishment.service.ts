import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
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
import { MLClientService } from '../../lib/ml-client/ml-client.service.js';
import { MLPredictRequest } from '../../lib/ml-client/interfaces/ml-client.interface.js';
import { PRODUCT_NAME_MAP } from '../forecasts/forecasts.service.js';
import {
  allocateFefoBatches,
  calculateReplenishment,
  DailyForecastPoint,
  ForecastIntegrationMethod,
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
    @Optional() private readonly mlClientService?: MLClientService,
  ) {}

  private mapProductNameToMlCode(name: string): string | null {
    const lower = name.toLowerCase();
    for (const [key, val] of Object.entries(PRODUCT_NAME_MAP)) {
      if (lower.includes(key)) {
        return val;
      }
    }
    return null;
  }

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

    // Get the latest completed forecast run by creation timestamp (then runDate)
    const latestForecastRun = await this.prisma.forecastRun.findFirst({
      where: { status: ForecastRunStatus.COMPLETED },
      orderBy: [{ createdAt: 'desc' }, { runDate: 'desc' }],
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
    const productIds = products.map((p) => p.id);

    // Explicit forecast anchor date shared consistently across all products
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const tomorrowUtc = new Date(todayUtc.getTime() + 86_400_000);
    const runDateUtc = latestForecastRun
      ? new Date(
          Date.UTC(
            latestForecastRun.runDate.getUTCFullYear(),
            latestForecastRun.runDate.getUTCMonth(),
            latestForecastRun.runDate.getUTCDate(),
          ),
        )
      : null;
    const anchorDate = runDateUtc && runDateUtc >= todayUtc ? runDateUtc : tomorrowUtc;
    const anchorUtcMs = anchorDate.getTime();
    const forecastAnchorDate = anchorDate.toISOString().slice(0, 10);
    const forecastRunDate = latestForecastRun
      ? latestForecastRun.runDate.toISOString().slice(0, 10)
      : undefined;
    const isFallbackRunEligible = Boolean(
      latestForecastRun &&
        latestForecastRun.status === ForecastRunStatus.COMPLETED &&
        runDateUtc &&
        runDateUtc >= todayUtc &&
        forecastMap.size > 0,
    );

    // Default supplier for lead time lookup if product doesn't have an explicit PO history
    const defaultSupplier = await this.prisma.supplier.findFirst({
      where: { isActive: true },
      orderBy: { leadTimeDays: 'asc' },
    });
    const fallbackLeadTime = defaultSupplier?.leadTimeDays ?? 1;

    // Gather per-product metadata, batches, and open PO items first
    const reviewPeriod = Math.max(1, dto.reviewPeriodDays ?? 1);
    const productContexts: Array<{
      prod: (typeof products)[number];
      mlCode: string | null;
      leadTimeDays: number;
      horizonDays: number;
      shelfLifeDays: number;
      batches: Array<{ id: string; remainingQtyKg: Prisma.Decimal; expiryDate: Date }>;
      incomingDeliveriesKg: number;
      incomingExpectedArrivalNote: string;
      neededDays: number;
    }> = [];

    for (const prod of products) {
      const recentPoItem = await this.prisma.purchaseOrderItem.findFirst({
        where: { productId: prod.id },
        include: { purchaseOrder: { include: { supplier: true } } },
        orderBy: { createdAt: 'desc' },
      });
      const leadTimeDays = recentPoItem?.purchaseOrder.supplier.leadTimeDays ?? fallbackLeadTime;
      const horizonDays = Math.max(1, leadTimeDays + reviewPeriod);
      const shelfLifeDays = Math.max(1, prod.shelfLifeDays || 7);

      const batches = await this.prisma.inventoryBatch.findMany({
        where: {
          productId: prod.id,
          remainingQtyKg: { gt: 0 },
        },
        orderBy: { expiryDate: 'asc' },
      });

      let maxBatchDays = 0;
      for (const b of batches) {
        const expUtc = Date.UTC(
          b.expiryDate.getUTCFullYear(),
          b.expiryDate.getUTCMonth(),
          b.expiryDate.getUTCDate(),
        );
        const diffDays = Math.floor((expUtc - anchorUtcMs) / 86_400_000);
        if (diffDays >= 0 && diffDays + 1 > maxBatchDays) {
          maxBatchDays = diffDays + 1;
        }
      }

      // Inclusive end of planning horizon H: anchorDate + (H - 1) days at 23:59:59.999Z
      const horizonEndDate = new Date(anchorUtcMs + (horizonDays - 1) * 86_400_000 + 86_399_999);
      const openPoItems = await this.prisma.purchaseOrderItem.findMany({
        where: {
          productId: prod.id,
          purchaseOrder: {
            status: { in: [PurchaseOrderStatus.ORDERED, PurchaseOrderStatus.PARTIALLY_RECEIVED] },
          },
        },
        include: {
          purchaseOrder: { select: { expectedAt: true } },
        },
      });

      let incomingDeliveriesKg = 0;
      let earliestArrivalStr: string | null = null;
      for (const item of openPoItems) {
        const expDate = item.purchaseOrder?.expectedAt;
        if (expDate && expDate > horizonEndDate) {
          continue; // Arrives after the planning horizon
        }
        const remainingToDeliver = Math.max(0, Number(item.orderedQtyKg) - Number(item.receivedQtyKg));
        if (remainingToDeliver > 0) {
          incomingDeliveriesKg += remainingToDeliver;
          if (expDate) {
            const dStr = expDate.toISOString().slice(0, 10);
            if (!earliestArrivalStr || dStr < earliestArrivalStr) {
              earliestArrivalStr = dStr;
            }
          }
        }
      }

      const incomingExpectedArrivalNote =
        incomingDeliveriesKg > 0
          ? earliestArrivalStr
            ? `Expected by ${earliestArrivalStr}`
            : `Expected within ${horizonDays}-day horizon`
          : 'No open deliveries within horizon';

      const neededDays = Math.min(30, Math.max(horizonDays, leadTimeDays + shelfLifeDays, maxBatchDays));
      productContexts.push({
        prod,
        mlCode: this.mapProductNameToMlCode(prod.name),
        leadTimeDays,
        horizonDays,
        shelfLifeDays,
        batches,
        incomingDeliveriesKg,
        incomingExpectedArrivalNote,
        neededDays,
      });
    }

    // Attempt complete multi-day batch forecast via ML service (Option A), chunked at <= 100 items
    const multiDayMap = new Map<string, DailyForecastPoint[]>();
    let forecastMethod: ForecastIntegrationMethod = 'FALLBACK_SINGLE_DAY_SCALED';
    let fallbackReason: string | undefined;

    const batchRequests: MLPredictRequest[] = [];
    const expectedKeys = new Set<string>();

    for (const ctx of productContexts) {
      if (!ctx.mlCode) continue;
      for (let d = 0; d < ctx.neededDays; d++) {
        const targetDate = new Date(anchorDate.getTime() + d * 86_400_000).toISOString().slice(0, 10);
        batchRequests.push({
          productId: ctx.mlCode,
          targetDate,
          sellingPrice: Number(ctx.prod.sellingPrice),
        });
        expectedKeys.add(`${ctx.mlCode}|${targetDate}`);
      }
    }

    if (batchRequests.length > 0 && this.mlClientService) {
      try {
        const ML_BATCH_LIMIT = 100;
        const predLookup = new Map<string, number>();

        for (let i = 0; i < batchRequests.length; i += ML_BATCH_LIMIT) {
          const chunk = batchRequests.slice(i, i + ML_BATCH_LIMIT);
          const batchRes = await this.mlClientService.predictBatch(chunk);
          if (!batchRes?.items || batchRes.items.length !== chunk.length) {
            throw new Error('Incomplete ML multi-day batch response');
          }
          for (const item of batchRes.items) {
            if (
              typeof item.forecastedQtyKg !== 'number' ||
              !Number.isFinite(item.forecastedQtyKg) ||
              item.forecastedQtyKg < 0
            ) {
              throw new Error(`Invalid ML prediction value for ${item.productId} on ${item.targetDate}`);
            }
            predLookup.set(`${item.productId}|${item.targetDate}`, item.forecastedQtyKg);
          }
        }

        // Verify 100% completeness (no silent mixing of partial multi-day + scaled fallback)
        for (const key of expectedKeys) {
          if (!predLookup.has(key)) {
            throw new Error(`Missing multi-day ML prediction for ${key}`);
          }
        }

        for (const ctx of productContexts) {
          if (!ctx.mlCode) continue;
          const series: DailyForecastPoint[] = [];
          for (let d = 0; d < ctx.neededDays; d++) {
            const targetDate = new Date(anchorDate.getTime() + d * 86_400_000).toISOString().slice(0, 10);
            series.push({
              date: targetDate,
              qtyKg: predLookup.get(`${ctx.mlCode}|${targetDate}`)!,
            });
          }
          multiDayMap.set(ctx.prod.id, series);
        }

        forecastMethod = 'MULTI_DAY';
      } catch (err: any) {
        fallbackReason = err?.message || 'ML multi-day batch prediction unavailable';
        this.logger.warn(`Multi-day ML forecast failed (${fallbackReason}); evaluating controlled single-day fallback.`);
        multiDayMap.clear();
      }
    } else if (!this.mlClientService) {
      fallbackReason = 'ML client service not configured';
    }

    if (forecastMethod === 'FALLBACK_SINGLE_DAY_SCALED' && !isFallbackRunEligible) {
      const eligibilityDetail = !latestForecastRun
        ? 'no completed forecast run exists in the database'
        : runDateUtc && runDateUtc < todayUtc
        ? `latest completed forecast run (${forecastRunDate}) is stale (earlier than today)`
        : 'latest completed forecast run has no product results';
      throw new ServiceUnavailableException(
        `Cannot generate replenishment recommendations: ML service is unavailable and ${eligibilityDetail}.`,
      );
    }

    // Pre-compute deterministic calculations before entering the write transaction
    const preparedItems: Array<{
      prod: (typeof products)[number];
      totalRemainingStock: number;
      calcResult: ReturnType<typeof calculateReplenishment>;
    }> = [];

    for (const ctx of productContexts) {
      const { prod, leadTimeDays, horizonDays, shelfLifeDays, batches, incomingDeliveriesKg, incomingExpectedArrivalNote } = ctx;

      let dailyForecastsKg: DailyForecastPoint[];
      let horizonForecastDemand: number;

      const multiDaySeries = multiDayMap.get(prod.id);
      if (forecastMethod === 'MULTI_DAY' && multiDaySeries && multiDaySeries.length >= horizonDays) {
        dailyForecastsKg = multiDaySeries;
        horizonForecastDemand = multiDaySeries
          .slice(0, horizonDays)
          .reduce((acc, d) => acc + d.qtyKg, 0);
      } else {
        const singleDayForecast = forecastMap.get(prod.id) ?? 0;
        dailyForecastsKg = Array.from({ length: horizonDays }, (_, d) => ({
          date: new Date(anchorDate.getTime() + d * 86_400_000).toISOString().slice(0, 10),
          qtyKg: singleDayForecast,
        }));
        horizonForecastDemand = singleDayForecast * horizonDays;
      }

      const dailyQtyNumbers = dailyForecastsKg.map((d) => d.qtyKg);
      const avgDailyRate = horizonDays > 0 ? horizonForecastDemand / horizonDays : 0;
      const fefo = allocateFefoBatches(
        batches.map((b) => ({
          id: b.id,
          remainingQtyKg: Number(b.remainingQtyKg),
          expiryDate: b.expiryDate,
        })),
        dailyQtyNumbers,
        anchorDate,
        avgDailyRate,
      );

      const calcInput: ReplenishmentCalculationInput = {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        forecastDemandKg: horizonForecastDemand,
        usableStockKg: fefo.usableStockKg,
        expiringStockKg: fefo.expiringStockKg,
        incomingDeliveriesKg,
        incomingExpectedArrivalNote,
        safetyStockKg: Number(prod.safetyStockKg) || 0,
        leadTimeDays,
        shelfLifeDays,
        reviewPeriodDays: reviewPeriod,
        minOrderQtyKg: dto.minOrderQtyKg,
        budgetCapLkr: dto.budgetCapLkr,
        unitCost: Number(prod.purchaseCost) || 0,
        dailyForecastsKg,
        forecastAnchorDate,
        forecastRunDate,
        forecastMethod: multiDaySeries ? 'MULTI_DAY' : 'FALLBACK_SINGLE_DAY_SCALED',
        fallbackReason: multiDaySeries ? undefined : fallbackReason,
      };

      const calcResult = calculateReplenishment(calcInput);
      preparedItems.push({ prod, totalRemainingStock: fefo.totalRemainingStockKg, calcResult });
    }

    // 6. Atomically supersede prior PENDING recommendations and persist new ones
    const { createdRecommendations, supersededCount, skippedApprovedCount } =
      await this.prisma.$transaction(async (tx) => {
        if (typeof (tx as any).$executeRaw === 'function') {
          await (tx as any).$executeRaw`SELECT pg_advisory_xact_lock(7429101)`;
        }

        const superseded = await tx.replenishmentRecommendation.updateMany({
          where: {
            productId: { in: productIds },
            status: RecommendationStatus.PENDING,
          },
          data: { status: RecommendationStatus.REJECTED },
        });

        const approvedSameRun = latestForecastRun
          ? await tx.replenishmentRecommendation.findMany({
              where: {
                productId: { in: productIds },
                forecastRunId: latestForecastRun.id,
                status: RecommendationStatus.APPROVED,
              },
              select: { productId: true },
            })
          : [];
        const approvedProductIds = new Set(approvedSameRun.map((r) => r.productId));

        const created: any[] = [];
        let skipped = 0;

        for (const { prod, totalRemainingStock, calcResult } of preparedItems) {
          if (approvedProductIds.has(prod.id)) {
            skipped++;
            continue;
          }

          const savedRec = await tx.replenishmentRecommendation.create({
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

          created.push({
            ...savedRec,
            recommendedQtyKg: Number(savedRec.recommendedQtyKg),
            currentStockKg: Number(savedRec.currentStockKg),
            safetyStockKg: Number(savedRec.safetyStockKg),
            explanation: calcResult.explanation,
            riskFlags: calcResult.riskFlags,
          });
        }

        return {
          createdRecommendations: created,
          supersededCount: superseded.count,
          skippedApprovedCount: skipped,
        };
      });

    // Record Immutable Audit Log
    await this.auditService.record({
      actorId,
      action: 'REPLENISHMENT_RECOMMENDATIONS_GENERATED',
      entity: 'ReplenishmentRecommendation',
      newValues: {
        count: createdRecommendations.length,
        supersededCount,
        skippedApprovedCount,
        forecastRunId: latestForecastRun?.id ?? null,
      },
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      count: createdRecommendations.length,
      supersededCount,
      skippedApprovedCount,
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
