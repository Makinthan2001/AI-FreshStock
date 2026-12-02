import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ForecastRunStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { MLClientService } from '../../lib/ml-client/ml-client.service.js';
import { MLPredictRequest } from '../../lib/ml-client/interfaces/ml-client.interface.js';
import { RunForecastDto } from './dto/run-forecast.dto.js';
import { QueryForecastDto } from './dto/query-forecast.dto.js';

export const PRODUCT_NAME_MAP: Record<string, string> = {
  tomato: 'P001',
  tomatoes: 'P001',
  carrot: 'P002',
  carrots: 'P002',
  'red onion': 'P003',
  potato: 'P004',
  potatoes: 'P004',
  cabbage: 'P005',
  bean: 'P006',
  beans: 'P006',
  brinjal: 'P007',
  eggplant: 'P007',
  'green chilli': 'P008',
  chilli: 'P008',
  cucumber: 'P009',
  pumpkin: 'P010',
  beetroot: 'P011',
  "ladies' fingers": 'P012',
  'ladies fingers': 'P012',
  okra: 'P012',
  bandakka: 'P012',
  leek: 'P013',
  leeks: 'P013',
  capsicum: 'P014',
  cauliflower: 'P015',
};

@Injectable()
export class ForecastsService {
  private readonly logger = new Logger(ForecastsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly mlClientService: MLClientService,
  ) {}

  /**
   * Executes a Day-Ahead Demand Forecast run for active produce catalog.
   */
  async runDayAheadForecast(
    dto: RunForecastDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const targetDateObj = dto.targetDate
      ? new Date(dto.targetDate)
      : new Date(Date.now() + 24 * 60 * 60 * 1000); // Tomorrow
    const targetDateStr = targetDateObj.toISOString().slice(0, 10);

    const whereClause: Prisma.ProductWhereInput = { isActive: true };
    if (dto.productIds && dto.productIds.length > 0) {
      whereClause.id = { in: dto.productIds };
    }

    const products = await this.prisma.product.findMany({
      where: whereClause,
      include: { category: true },
      orderBy: { name: 'asc' },
    });

    if (products.length === 0) {
      throw new NotFoundException('No active products found to generate forecast');
    }

    // Map each DB product to canonical ML code (P001..P015)
    const requests: (MLPredictRequest & { dbProductId: string })[] = [];
    for (const prod of products) {
      let code: string | null = null;
      const lower = prod.name.toLowerCase();
      for (const [key, val] of Object.entries(PRODUCT_NAME_MAP)) {
        if (lower.includes(key)) {
          code = val;
          break;
        }
      }

      if (!code) {
        this.logger.warn(
          `Product "${prod.name}" (${prod.sku}) does not match canonical ML dataset products (P001..P015); skipping unmapped demand forecast.`,
        );
        continue;
      }

      requests.push({
        dbProductId: prod.id,
        productId: code,
        targetDate: targetDateStr,
        sellingPrice: Number(prod.sellingPrice),
      });
    }

    if (requests.length === 0) {
      throw new NotFoundException('No active products with valid ML dataset mappings found to generate forecast');
    }

    // Call ML microservice batch prediction (never silently fall back to fake 15 kg COMPLETED runs)
    const startedAt = new Date();
    let mlBatchRes;
    let evalReport;
    try {
      mlBatchRes = await this.mlClientService.predictBatch(requests);
      evalReport = await this.mlClientService.getEvaluation();
    } catch (err: any) {
      await this.prisma.forecastRun.create({
        data: {
          runDate: targetDateObj,
          modelVersion: 'ml-unavailable',
          status: ForecastRunStatus.FAILED,
          startedAt,
          completedAt: new Date(),
          triggeredById: actorId,
        },
      });
      await this.auditService.record({
        actorId,
        action: 'RUN_FORECAST_FAILED',
        entity: 'ForecastRun',
        newValues: {
          runDate: targetDateStr,
          reason: err?.message || 'ML service failure',
        },
        ipAddress,
        userAgent,
      });
      throw err;
    }

    const completedAt = new Date();

    // Persist ForecastRun and ForecastResult items in a single atomic transaction
    const forecastRun = await this.prisma.$transaction(async (tx) => {
      const run = await tx.forecastRun.create({
        data: {
          runDate: targetDateObj,
          modelVersion: mlBatchRes.modelVersion,
          status: ForecastRunStatus.COMPLETED,
          metricsJson: evalReport.testMetrics as unknown as Prisma.InputJsonValue,
          startedAt,
          completedAt,
          triggeredById: actorId,
        },
      });

      for (let i = 0; i < requests.length; i++) {
        const req = requests[i];
        const res = mlBatchRes.items[i];
        if (!res) {
          throw new Error(`Missing ML prediction item for ${req.productId}`);
        }

        await tx.forecastResult.create({
          data: {
            forecastRunId: run.id,
            productId: req.dbProductId,
            targetDate: targetDateObj,
            forecastedQtyKg: new Prisma.Decimal(res.forecastedQtyKg.toFixed(3)),
            lowerBoundKg: new Prisma.Decimal(res.lowerBoundKg.toFixed(3)),
            upperBoundKg: new Prisma.Decimal(res.upperBoundKg.toFixed(3)),
          },
        });
      }

      return run;
    });

    // Record audit event
    await this.auditService.record({
      actorId,
      action: 'RUN_FORECAST',
      entity: 'ForecastRun',
      entityId: forecastRun.id,
      newValues: {
        runDate: targetDateStr,
        modelVersion: mlBatchRes.modelVersion,
        productsCount: products.length,
      },
      ipAddress,
      userAgent,
    });

    return this.prisma.forecastRun.findUnique({
      where: { id: forecastRun.id },
      include: {
        results: {
          include: {
            product: { select: { id: true, name: true, sku: true, sellingPrice: true } },
          },
        },
        triggeredBy: { select: { id: true, username: true, fullName: true } },
      },
    });
  }

  /**
   * Retrieves the most recent forecast run with item results.
   */
  async getLatestForecastRun() {
    const latest = await this.prisma.forecastRun.findFirst({
      where: { status: ForecastRunStatus.COMPLETED },
      orderBy: { createdAt: 'desc' },
      include: {
        results: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                sellingPrice: true,
                category: { select: { name: true } },
              },
            },
          },
          orderBy: { product: { name: 'asc' } },
        },
        triggeredBy: { select: { id: true, username: true, fullName: true } },
      },
    });

    if (!latest) {
      return null;
    }

    return latest;
  }

  /**
   * Retrieves paginated historical forecast runs.
   */
  async getForecastRuns(query: QueryForecastDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ForecastRunWhereInput = {};
    if (query.targetDate) {
      const d = new Date(query.targetDate);
      where.runDate = {
        gte: new Date(d.setHours(0, 0, 0, 0)),
        lte: new Date(d.setHours(23, 59, 59, 999)),
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.forecastRun.findMany({
        where,
        skip,
        take: limit,
        orderBy: { runDate: 'desc' },
        include: {
          triggeredBy: { select: { id: true, username: true, fullName: true } },
          _count: { select: { results: true } },
        },
      }),
      this.prisma.forecastRun.count({ where }),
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

  /**
   * Retrieves verified model benchmark evaluation metrics.
   */
  async getEvaluationReport() {
    return this.mlClientService.getEvaluation();
  }

  /**
   * Explains a day-ahead forecast for a specific DB product using TreeSHAP.
   */
  async explainProductForecast(productId: string, targetDate?: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });
    if (!product) {
      throw new NotFoundException(`Product with ID "${productId}" not found`);
    }

    let code: string | null = null;
    const lower = product.name.toLowerCase();
    for (const [key, val] of Object.entries(PRODUCT_NAME_MAP)) {
      if (lower.includes(key)) {
        code = val;
        break;
      }
    }

    if (!code) {
      return {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        mappedCode: null,
        targetDate: targetDate || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        forecastedQtyKg: 0,
        baseValueKg: 0,
        modelVersion: 'unmapped',
        method: 'Not Mapped to Canonical ML Dataset',
        nonCausalNotice:
          'This product is outside the 15 canonical ML dataset vegetables and has no ML model explanation.',
        topFeatures: [],
      };
    }

    const targetDateStr =
      targetDate || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const explain = await this.mlClientService.explainPrediction({
      productId: code,
      targetDate: targetDateStr,
      sellingPrice: Number(product.sellingPrice),
    });

    return {
      ...explain,
      dbProductId: product.id,
      productName: product.name,
      sku: product.sku,
      mappedCode: code,
    };
  }

  /**
   * Retrieves global feature importance rankings from the ML service.
   */
  async getGlobalExplainability() {
    return this.mlClientService.getGlobalExplainability();
  }
}
