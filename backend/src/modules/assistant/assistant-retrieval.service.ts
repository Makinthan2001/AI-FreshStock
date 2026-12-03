import { Injectable } from '@nestjs/common';
import { ForecastRunStatus, PaymentMethod, RefundStatus, SaleStatus } from '@prisma/client';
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
  salesAndRefundsSummary: {
    completedSalesCount: number;
    grossSalesLkr: number;
    completedRefundsCount: number;
    completedRefundsLkr: number;
    netRevenueLkr: number;
    cashRefundsLkr: number;
    simulatedCardRefundsLkr: number;
    unknownMethodRefundsLkr: number;
    pendingRefundRequestsCount: number;
    pendingRefundRequestsLkr: number;
    approvedAwaitingRefundCount: number;
    approvedAwaitingRefundLkr: number;
  };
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

    const [activeProductCount, expiringBatchesRaw, latestForecastRun, latestRecommendations, latestSim, salesAgg, refundRows] =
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
        typeof (this.prisma as any).sale?.aggregate === 'function'
          ? this.prisma.sale.aggregate({
              where: { status: SaleStatus.COMPLETED },
              _sum: { totalAmount: true },
              _count: true,
            })
          : Promise.resolve({ _sum: { totalAmount: 0 }, _count: 0 }),
        typeof (this.prisma as any).refund?.findMany === 'function'
          ? this.prisma.refund.findMany({
              select: { amount: true, status: true, refundMethod: true },
            })
          : Promise.resolve([]),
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

    const grossSalesLkr = Number(Number(salesAgg?._sum?.totalAmount ?? 0).toFixed(2));
    const completedSalesCount = Number(salesAgg?._count ?? 0);

    let completedRefundsCount = 0;
    let completedRefundsLkr = 0;
    let cashRefundsLkr = 0;
    let simulatedCardRefundsLkr = 0;
    let unknownMethodRefundsLkr = 0;
    let pendingRefundRequestsCount = 0;
    let pendingRefundRequestsLkr = 0;
    let approvedAwaitingRefundCount = 0;
    let approvedAwaitingRefundLkr = 0;

    for (const r of refundRows) {
      const amt = Number(r.amount || 0);
      if (r.status === RefundStatus.REFUNDED) {
        completedRefundsCount += 1;
        completedRefundsLkr += amt;
        if (r.refundMethod === PaymentMethod.CASH) cashRefundsLkr += amt;
        else if (r.refundMethod === PaymentMethod.SIMULATED) simulatedCardRefundsLkr += amt;
        else unknownMethodRefundsLkr += amt;
      } else if (r.status === RefundStatus.REQUESTED) {
        pendingRefundRequestsCount += 1;
        pendingRefundRequestsLkr += amt;
      } else if (r.status === RefundStatus.APPROVED) {
        approvedAwaitingRefundCount += 1;
        approvedAwaitingRefundLkr += amt;
      }
    }

    const salesAndRefundsSummary = {
      completedSalesCount,
      grossSalesLkr,
      completedRefundsCount,
      completedRefundsLkr: Number(completedRefundsLkr.toFixed(2)),
      netRevenueLkr: Number((grossSalesLkr - completedRefundsLkr).toFixed(2)),
      cashRefundsLkr: Number(cashRefundsLkr.toFixed(2)),
      simulatedCardRefundsLkr: Number(simulatedCardRefundsLkr.toFixed(2)),
      unknownMethodRefundsLkr: Number(unknownMethodRefundsLkr.toFixed(2)),
      pendingRefundRequestsCount,
      pendingRefundRequestsLkr: Number(pendingRefundRequestsLkr.toFixed(2)),
      approvedAwaitingRefundCount,
      approvedAwaitingRefundLkr: Number(approvedAwaitingRefundLkr.toFixed(2)),
    };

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
      salesAndRefundsSummary,
    };
  }
}
