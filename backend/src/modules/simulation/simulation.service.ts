import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import {
  DailyDemandRecord,
  runDeterministicSimulation,
  SimulationParameters,
  SimulationProductConfig,
} from './simulation.engine.js';
import { RunSimulationDto } from './dto/run-simulation.dto.js';

const PRODUCT_NAME_MAP: Record<string, string> = {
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
  gotukola: 'P005',
  mukunuwenna: 'P005',
};

@Injectable()
export class SimulationService {
  private readonly logger = new Logger(SimulationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Loads canonical historical daily demand from read-only ML dataset source.
   */
  private async loadCanonicalDemandSeries(horizonDays: number): Promise<DailyDemandRecord[]> {
    const csvPath = path.resolve(process.cwd(), '..', 'ml-service', 'data', 'source', 'daily_demand.csv');
    let content: string;
    try {
      content = await fs.readFile(csvPath, 'utf-8');
    } catch {
      // Fallback path if process.cwd() is project root
      const fallbackPath = path.resolve(process.cwd(), 'ml-service', 'data', 'source', 'daily_demand.csv');
      content = await fs.readFile(fallbackPath, 'utf-8');
    }

    const lines = content.trim().split('\n');
    if (lines.length < 2) return [];

    // date,product_id,true_demand_kg,actual_sold_kg,...
    const allRecords: { date: string; code: string; demandKg: number }[] = [];
    const dateSet = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',');
      if (parts.length >= 3) {
        const date = parts[0].trim();
        const code = parts[1].trim();
        const demand = parseFloat(parts[2].trim()) || 0;
        dateSet.add(date);
        allRecords.push({ date, code, demandKg: demand });
      }
    }

    // Select the last N unique dates for a realistic evaluation window
    const sortedDates = Array.from(dateSet).sort();
    const evaluationDates = new Set(sortedDates.slice(-horizonDays));

    return allRecords
      .filter((r) => evaluationDates.has(r.date))
      .map((r) => ({
        date: r.date,
        productId: r.code,
        demandKg: r.demandKg,
      }));
  }

  /**
   * Runs a 4-strategy deterministic inventory simulation (FR-055).
   */
  async runSimulation(
    dto: RunSimulationDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const horizonDays = dto.horizonDays || 14;
    const dailyBudgetLkr = dto.dailyBudgetLkr || 20000;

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
      throw new NotFoundException('No active products found for strategy simulation');
    }

    // Load canonical demand series
    const rawDemand = await this.loadCanonicalDemandSeries(horizonDays);

    // Map DB products to ML codes (P001..P015)
    const productConfigs: SimulationProductConfig[] = [];
    const demandSeries: DailyDemandRecord[] = [];

    for (const prod of products) {
      let code: string | null = null;
      const lower = prod.name.toLowerCase();
      for (const [key, val] of Object.entries(PRODUCT_NAME_MAP)) {
        if (lower.includes(key)) {
          code = val;
          break;
        }
      }

      const simProdId = code || prod.id;
      productConfigs.push({
        productId: simProdId,
        name: prod.name,
        sku: prod.sku,
        sellingPrice: Number(prod.sellingPrice),
        purchaseCost: Number(prod.purchaseCost),
        shelfLifeDays: prod.shelfLifeDays || 7,
        safetyStockKg: Number(prod.safetyStockKg) || 2,
        minStockKg: Number(prod.minStockKg) || 5,
        leadTimeDays: 1,
      });

      // Map corresponding demand records
      const matchingDemand = rawDemand.filter((d) => d.productId === simProdId);
      for (const d of matchingDemand) {
        demandSeries.push({
          date: d.date,
          productId: simProdId,
          demandKg: d.demandKg,
        });
      }
    }

    const simParams: SimulationParameters = {
      horizonDays,
      dailyBudgetLkr,
      products: productConfigs,
      demandSeries,
    };

    // Execute pure deterministic simulation engine
    const simResult = runDeterministicSimulation(simParams);

    // Persist into PostgreSQL StrategySimulation and StrategySimulationResult
    const simulationRecord = await this.prisma.$transaction(async (tx) => {
      const simulation = await tx.strategySimulation.create({
        data: {
          name: dto.name || `Simulation-${new Date().toISOString().slice(0, 10)}-${horizonDays}d`,
          baselineStrategy: 'Strategy A: Static Min/Max Reorder',
          parametersJson: {
            horizonDays,
            dailyBudgetLkr,
            productCount: products.length,
            isSimulated: true,
            disclaimer: simResult.simulationDisclaimer,
          } as unknown as Prisma.InputJsonValue,
          createdById: actorId,
        },
      });

      const strategyEntries = [
        simResult.strategies.strategyA,
        simResult.strategies.strategyB,
        simResult.strategies.strategyC,
        simResult.strategies.strategyD,
      ];

      for (const st of strategyEntries) {
        await tx.strategySimulationResult.create({
          data: {
            strategySimulationId: simulation.id,
            strategyName: st.strategyName,
            totalRevenue: new Prisma.Decimal(st.totalRevenue),
            totalCost: new Prisma.Decimal(st.totalPurchaseCost),
            totalWastageCost: new Prisma.Decimal(st.totalWastageCost),
            grossProfit: new Prisma.Decimal(st.grossProfit),
            metricsJson: {
              strategyLabel: st.strategyLabel,
              description: st.description,
              isSimulated: true,
              totalWastageKg: st.totalWastageKg,
              totalStockoutKg: st.totalStockoutKg,
              totalDemandKg: st.totalDemandKg,
              totalSoldKg: st.totalSoldKg,
              serviceLevelPct: st.serviceLevelPct,
              cogsLkr: st.cogsLkr,
              endingInventoryValue: st.endingInventoryValue,
              dailyTimeline: st.dailyTimeline,
            } as unknown as Prisma.InputJsonValue,
          },
        });
      }

      return simulation;
    });

    // Record audit log
    await this.auditService.record({
      actorId,
      action: 'STRATEGY_SIMULATION_EXECUTED',
      entity: 'StrategySimulation',
      entityId: simulationRecord.id,
      newValues: {
        horizonDays,
        dailyBudgetLkr,
        productCount: products.length,
      },
      ipAddress,
      userAgent,
    });

    return {
      id: simulationRecord.id,
      name: simulationRecord.name,
      simulationDate: simulationRecord.simulationDate,
      ...simResult,
    };
  }

  /**
   * Retrieves paginated simulation runs.
   */
  async findAll() {
    return this.prisma.strategySimulation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
        results: {
          orderBy: { strategyName: 'asc' },
        },
      },
    });
  }

  /**
   * Retrieves single simulation run with complete results and timeline.
   */
  async findOne(id: string) {
    const sim = await this.prisma.strategySimulation.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
        results: {
          orderBy: { strategyName: 'asc' },
        },
      },
    });

    if (!sim) {
      throw new NotFoundException(`Strategy simulation with ID "${id}" not found`);
    }

    return sim;
  }

  /**
   * Retrieves the most recent simulation run.
   */
  async getLatest() {
    const sim = await this.prisma.strategySimulation.findFirst({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: {
          select: { id: true, username: true, fullName: true, role: true },
        },
        results: {
          orderBy: { strategyName: 'asc' },
        },
      },
    });

    if (!sim) {
      return null;
    }

    return sim;
  }
}
