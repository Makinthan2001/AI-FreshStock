import { Injectable } from '@nestjs/common';
import { ForecastRunStatus } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AssistantScope } from './dto/ask-assistant.dto.js';
import { sanitizeUntrustedText } from './assistant-validator.js';

export interface VerifiedAssistantContext {
  generatedAt: string;
  scope: AssistantScope;
  inventorySummary: {
    activeProductCount: number;
    expiringWithin5DaysCount: number;
    expiringBatches: Array<{
      productName: string;
      sku: string;
      remainingQtyKg: number;
      expiryDate: string;
      daysRemaining: number;
    }>;
  };
  latestForecast: {
    runDate: string;
    modelVersion: string;
    totalForecastKg: number;
    itemCount: number;
    topItems: Array<{
      productName: string;
      sku: string;
      forecastedQtyKg: number;
      lowerBoundKg: number | null;
      upperBoundKg: number | null;
      sellingPriceLkr: number;
    }>;
  } | null;
  latestReplenishment: {
    pendingCount: number;
    totalRecommendedKg: number;
    items: Array<{
      productName: string;
      sku: string;
      recommendedQtyKg: number;
      currentStockKg: number;
      leadTimeDays: number;
      safetyStockKg: number;
      status: string;
    }>;
  };
  latestSimulation: {
    simulationName: string;
    simulationDate: string;
    isSimulated: true;
    strategies: Array<{
      strategyName: string;
      totalRevenue: number;
      totalCost: number;
      totalWastageCost: number;
      grossProfit: number;
    }>;
  } | null;
}

@Injectable()
export class AssistantRetrievalService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves minimal, verified read-only facts from PostgreSQL.
   * Explicitly excludes all user credentials, emails, customer PII, and raw audit logs.
   */
  async retrieveVerifiedFacts(
    scope: AssistantScope = AssistantScope.ALL,
    productId?: string,
  ): Promise<VerifiedAssistantContext> {
    const now = new Date();
    const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    const productFilter = productId ? { id: productId, isActive: true } : { isActive: true };

    const [activeProductCount, expiringBatchesRaw, latestForecastRun, latestRecommendations, latestSim] =
      await Promise.all([
        this.prisma.product.count({ where: { isActive: true } }),
        scope === AssistantScope.ALL || scope === AssistantScope.EXPIRY
          ? this.prisma.inventoryBatch.findMany({
              where: {
                remainingQtyKg: { gt: 0 },
                expiryDate: { lte: fiveDaysFromNow },
                ...(productId ? { productId } : {}),
              },
              include: {
                product: { select: { name: true, sku: true } },
              },
              orderBy: { expiryDate: 'asc' },
              take: 10,
            })
          : Promise.resolve([]),
        scope === AssistantScope.ALL || scope === AssistantScope.FORECAST
          ? this.prisma.forecastRun.findFirst({
              where: { status: ForecastRunStatus.COMPLETED },
              orderBy: { runDate: 'desc' },
              include: {
                results: {
                  where: productId ? { productId } : undefined,
                  include: {
                    product: { select: { name: true, sku: true, sellingPrice: true } },
                  },
                  orderBy: { forecastedQtyKg: 'desc' },
                  take: 15,
                },
              },
            })
          : Promise.resolve(null),
        scope === AssistantScope.ALL || scope === AssistantScope.REPLENISHMENT
          ? this.prisma.replenishmentRecommendation.findMany({
              where: productId ? { productId } : undefined,
              include: {
                product: { select: { name: true, sku: true } },
              },
              orderBy: { createdAt: 'desc' },
              take: 15,
            })
          : Promise.resolve([]),
        scope === AssistantScope.ALL || scope === AssistantScope.SIMULATION
          ? this.prisma.strategySimulation.findFirst({
              orderBy: { createdAt: 'desc' },
              include: {
                results: { orderBy: { strategyName: 'asc' } },
              },
            })
          : Promise.resolve(null),
      ]);

    const expiringBatches = expiringBatchesRaw.map((b) => {
      const daysRemaining = Math.ceil(
        (b.expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
      );
      return {
        productName: sanitizeUntrustedText(b.product.name, 80),
        sku: sanitizeUntrustedText(b.product.sku, 40),
        remainingQtyKg: Number(b.remainingQtyKg),
        expiryDate: b.expiryDate.toISOString().slice(0, 10),
        daysRemaining,
      };
    });

    const latestForecast = latestForecastRun
      ? {
          runDate: latestForecastRun.runDate.toISOString().slice(0, 10),
          modelVersion: latestForecastRun.modelVersion,
          totalForecastKg: Number(
            latestForecastRun.results
              .reduce((sum, r) => sum + Number(r.forecastedQtyKg), 0)
              .toFixed(2),
          ),
          itemCount: latestForecastRun.results.length,
          topItems: latestForecastRun.results.slice(0, 10).map((r) => ({
            productName: sanitizeUntrustedText(r.product.name, 80),
            sku: sanitizeUntrustedText(r.product.sku, 40),
            forecastedQtyKg: Number(r.forecastedQtyKg),
            lowerBoundKg: r.lowerBoundKg ? Number(r.lowerBoundKg) : null,
            upperBoundKg: r.upperBoundKg ? Number(r.upperBoundKg) : null,
            sellingPriceLkr: Number(r.product.sellingPrice),
          })),
        }
      : null;

    const latestReplenishment = {
      pendingCount: latestRecommendations.filter((r) => r.status === 'PENDING').length,
      totalRecommendedKg: Number(
        latestRecommendations
          .reduce((sum, r) => sum + Number(r.recommendedQtyKg), 0)
          .toFixed(2),
      ),
      items: latestRecommendations.slice(0, 10).map((r) => ({
        productName: sanitizeUntrustedText(r.product.name, 80),
        sku: sanitizeUntrustedText(r.product.sku, 40),
        recommendedQtyKg: Number(r.recommendedQtyKg),
        currentStockKg: Number(r.currentStockKg),
        leadTimeDays: r.leadTimeDays,
        safetyStockKg: Number(r.safetyStockKg),
        status: r.status,
      })),
    };

    const latestSimulation = latestSim
      ? {
          simulationName: sanitizeUntrustedText(latestSim.name, 80),
          simulationDate: latestSim.simulationDate.toISOString().slice(0, 10),
          isSimulated: true as const,
          strategies: latestSim.results.map((res) => ({
            strategyName: sanitizeUntrustedText(res.strategyName, 20),
            totalRevenue: Number(res.totalRevenue),
            totalCost: Number(res.totalCost),
            totalWastageCost: Number(res.totalWastageCost),
            grossProfit: Number(res.grossProfit),
          })),
        }
      : null;

    // Suppress unused variable warning for productFilter
    void productFilter;

    return {
      generatedAt: now.toISOString(),
      scope,
      inventorySummary: {
        activeProductCount,
        expiringWithin5DaysCount: expiringBatches.length,
        expiringBatches,
      },
      latestForecast,
      latestReplenishment,
      latestSimulation,
    };
  }
}
