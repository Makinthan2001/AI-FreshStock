/**
 * Pure deterministic strategy simulation engine for AI FreshStock (FR-055 & Section 12.2).
 * 
 * Compares 4 deterministic purchasing strategies over an identical daily demand series:
 *   - Strategy A: Static Min/Max Reorder Policy (Baseline without ML)
 *   - Strategy B: Demand Forecast Only (ML-driven, oblivious to shelf life)
 *   - Strategy C: AI FreshStock (Shelf-Life Aware + ML Forecast)
 *   - Strategy D: Budget-Constrained AI FreshStock (Shelf-Life Aware + Daily Cash Cap)
 *
 * ALL figures are strictly marked as isSimulated: true.
 * Pure function: NO database or network dependencies.
 */

export interface SimulationProductConfig {
  productId: string;
  name: string;
  sku: string;
  sellingPrice: number;
  purchaseCost: number;
  shelfLifeDays: number;
  safetyStockKg: number;
  minStockKg: number;
  leadTimeDays: number;
}

export interface DailyDemandRecord {
  date: string; // YYYY-MM-DD
  productId: string;
  demandKg: number;
}

export interface SimulationParameters {
  horizonDays: number; // e.g. 14, 30 days
  dailyBudgetLkr?: number; // e.g. 15000 for Strategy D
  products: SimulationProductConfig[];
  demandSeries: DailyDemandRecord[]; // daily demand per product
}

export interface SimulatedBatch {
  id: string;
  productId: string;
  remainingQtyKg: number;
  unitCost: number;
  receivedDay: number;
  expiryDay: number;
}

export interface SimulatedPendingOrder {
  productId: string;
  orderedQtyKg: number;
  unitCost: number;
  orderDay: number;
  arrivalDay: number;
}

export interface DailyStrategyMetric {
  day: number;
  date: string;
  demandKg: number;
  soldKg: number;
  orderedKg: number;
  purchaseCostLkr: number;
  revenueLkr: number;
  wastageKg: number;
  wastageCostLkr: number;
  stockoutKg: number;
  closingStockKg: number;
}

export interface StrategyResult {
  strategyName: string;
  strategyLabel: string;
  description: string;
  isSimulated: true;
  totalRevenue: number;
  totalPurchaseCost: number;
  totalWastageCost: number;
  totalWastageKg: number;
  totalStockoutKg: number;
  totalDemandKg: number;
  totalSoldKg: number;
  serviceLevelPct: number;
  cogsLkr: number;
  grossProfit: number;
  endingInventoryValue: number;
  dailyTimeline: DailyStrategyMetric[];
}

export interface SimulationOutput {
  isSimulated: true;
  simulationDisclaimer: string;
  horizonDays: number;
  productCount: number;
  parameters: {
    horizonDays: number;
    dailyBudgetLkr: number;
    productsCount: number;
  };
  strategies: {
    strategyA: StrategyResult;
    strategyB: StrategyResult;
    strategyC: StrategyResult;
    strategyD: StrategyResult;
  };
}

function roundToPlaces(num: number, places: number): number {
  const factor = Math.pow(10, places);
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

export function runDeterministicSimulation(
  params: SimulationParameters,
): SimulationOutput {
  const { products, demandSeries, horizonDays } = params;
  const dailyBudget = params.dailyBudgetLkr && params.dailyBudgetLkr > 0
    ? params.dailyBudgetLkr
    : 20000;

  // Extract unique sorted days from demandSeries
  const uniqueDates = Array.from(new Set(demandSeries.map((d) => d.date))).sort();
  const simulationDates = uniqueDates.slice(0, horizonDays);
  const totalDays = simulationDates.length > 0 ? simulationDates.length : horizonDays;

  // Map product demands by date and productId for O(1) lookup
  const demandMap = new Map<string, number>();
  for (const d of demandSeries) {
    demandMap.set(`${d.date}_${d.productId}`, Math.max(0, d.demandKg));
  }

  // Helper to execute a single strategy simulation
  function simulateStrategy(
    strategyKey: 'A' | 'B' | 'C' | 'D',
    strategyLabel: string,
    description: string,
  ): StrategyResult {
    // Inventory state: active batches
    let batches: SimulatedBatch[] = [];
    // Pending orders in transit
    let pendingOrders: SimulatedPendingOrder[] = [];
    let nextBatchId = 1;

    let cumulativeRevenue = 0;
    let cumulativePurchaseCost = 0;
    let cumulativeWastageCost = 0;
    let cumulativeWastageKg = 0;
    let cumulativeStockoutKg = 0;
    let cumulativeDemandKg = 0;
    let cumulativeSoldKg = 0;
    let cumulativeCogs = 0;

    const dailyTimeline: DailyStrategyMetric[] = [];

    for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
      const currentDate = simulationDates[dayIdx] || `Day-${dayIdx + 1}`;

      // 1. Deliveries arrive at start of day
      const arriving = pendingOrders.filter((po) => po.arrivalDay <= dayIdx);
      pendingOrders = pendingOrders.filter((po) => po.arrivalDay > dayIdx);

      for (const order of arriving) {
        const prod = products.find((p) => p.productId === order.productId);
        const shelfLife = prod?.shelfLifeDays || 7;
        batches.push({
          id: `batch-${nextBatchId++}`,
          productId: order.productId,
          remainingQtyKg: order.orderedQtyKg,
          unitCost: order.unitCost,
          receivedDay: dayIdx,
          expiryDay: dayIdx + shelfLife,
        });
      }

      // 2. Wastage check at morning (batches whose expiryDay <= dayIdx)
      let dayWastageKg = 0;
      let dayWastageCost = 0;
      const survivingBatches: SimulatedBatch[] = [];

      for (const b of batches) {
        if (b.expiryDay <= dayIdx) {
          dayWastageKg += b.remainingQtyKg;
          dayWastageCost += b.remainingQtyKg * b.unitCost;
        } else if (b.remainingQtyKg > 0.0001) {
          survivingBatches.push(b);
        }
      }
      batches = survivingBatches;
      cumulativeWastageKg += dayWastageKg;
      cumulativeWastageCost += dayWastageCost;

      // 3. Fulfill daily customer demand
      let dayDemandKg = 0;
      let daySoldKg = 0;
      let dayRevenue = 0;
      let dayCogs = 0;
      let dayStockoutKg = 0;

      for (const prod of products) {
        const demand = demandMap.get(`${currentDate}_${prod.productId}`) || 0;
        dayDemandKg += demand;

        if (demand <= 0) continue;

        // FEFO consumption: sort batches by expiryDay ASC
        const prodBatches = batches
          .filter((b) => b.productId === prod.productId && b.remainingQtyKg > 0)
          .sort((a, b) => a.expiryDay - b.expiryDay);

        let remainingDemand = demand;
        for (const b of prodBatches) {
          if (remainingDemand <= 0) break;
          const consume = Math.min(b.remainingQtyKg, remainingDemand);
          b.remainingQtyKg -= consume;
          remainingDemand -= consume;
          daySoldKg += consume;
          dayRevenue += consume * prod.sellingPrice;
          dayCogs += consume * b.unitCost;
        }

        if (remainingDemand > 0) {
          dayStockoutKg += remainingDemand;
        }
      }

      cumulativeDemandKg += dayDemandKg;
      cumulativeSoldKg += daySoldKg;
      cumulativeRevenue += dayRevenue;
      cumulativeCogs += dayCogs;
      cumulativeStockoutKg += dayStockoutKg;

      // 4. Ordering Decision for next replenishment
      let dayOrderedKg = 0;
      let dayPurchaseCost = 0;

      // Calculate planned order for each product
      const proposedOrders: { product: SimulationProductConfig; qty: number }[] = [];

      for (const prod of products) {
        // Current inventory on hand
        const currentStock = batches
          .filter((b) => b.productId === prod.productId)
          .reduce((acc, b) => acc + b.remainingQtyKg, 0);

        // In-transit stock
        const inTransit = pendingOrders
          .filter((po) => po.productId === prod.productId)
          .reduce((acc, po) => acc + po.orderedQtyKg, 0);

        // Day-ahead expected demand (next day demand or average)
        const nextDate = simulationDates[dayIdx + 1];
        const nextDayDemand = nextDate
          ? (demandMap.get(`${nextDate}_${prod.productId}`) || 0)
          : (demandMap.get(`${currentDate}_${prod.productId}`) || 0);

        let orderQty = 0;

        if (strategyKey === 'A') {
          // STRATEGY A: Static Min/Max Reorder Policy
          // If stock + inTransit <= minStockKg, order up to maxStockKg (2 * minStockKg)
          const effectiveStock = currentStock + inTransit;
          const minStock = Math.max(5, prod.minStockKg);
          const maxStock = minStock * 2.5;
          if (effectiveStock <= minStock) {
            orderQty = Math.max(0, maxStock - effectiveStock);
          }
        } else if (strategyKey === 'B') {
          // STRATEGY B: Demand Forecast Only (Oblivious to Expiry)
          // Orders based purely on expected demand over lead time + 1 day
          const leadTime = Math.max(1, prod.leadTimeDays);
          const expectedHorizonDemand = nextDayDemand * (leadTime + 1);
          const required = expectedHorizonDemand + prod.safetyStockKg - currentStock - inTransit;
          orderQty = Math.max(0, required);
        } else if (strategyKey === 'C' || strategyKey === 'D') {
          // STRATEGY C & D: AI FreshStock (Shelf-Life Aware)
          const leadTime = Math.max(1, prod.leadTimeDays);
          const horizon = leadTime + 1;
          const expectedHorizonDemand = nextDayDemand * horizon;

          // Usable stock: discount batches expiring before they can be sold
          let usableStock = 0;
          for (const b of batches.filter((b) => b.productId === prod.productId)) {
            const daysLeft = b.expiryDay - dayIdx;
            if (daysLeft > 0) {
              const sellable = daysLeft * Math.max(0.1, nextDayDemand);
              usableStock += Math.min(b.remainingQtyKg, sellable);
            }
          }

          // R_raw = max(0, F + SS - U - I)
          const rawRequired = Math.max(0, expectedHorizonDemand + prod.safetyStockKg - usableStock - inTransit);

          // Shelf-life cap: S_max = expected sellable during shelf life - surviving stock
          const sellableDuringShelfLife = nextDayDemand * prod.shelfLifeDays;
          const survivingStock = Math.max(0, usableStock - expectedHorizonDemand);
          const shelfLifeCap = Math.max(0, sellableDuringShelfLife - survivingStock);

          orderQty = Math.min(rawRequired, shelfLifeCap > 0 ? shelfLifeCap : rawRequired);
        }

        if (orderQty > 0) {
          proposedOrders.push({ product: prod, qty: orderQty });
        }
      }

      // If Strategy D, apply daily budget constraint across all proposed orders
      if (strategyKey === 'D') {
        const totalProposedSpend = proposedOrders.reduce(
          (sum, o) => sum + o.qty * o.product.purchaseCost,
          0,
        );

        if (totalProposedSpend > dailyBudget) {
          // Scale down orders proportionally or prioritize higher margin
          const scaleFactor = dailyBudget / totalProposedSpend;
          for (const o of proposedOrders) {
            o.qty = o.qty * scaleFactor;
          }
        }
      }

      // Enqueue approved orders into pendingOrders
      for (const o of proposedOrders) {
        const qty = roundToPlaces(o.qty, 3);
        if (qty <= 0) continue;

        const cost = roundToPlaces(qty * o.product.purchaseCost, 2);
        dayOrderedKg += qty;
        dayPurchaseCost += cost;

        pendingOrders.push({
          productId: o.product.productId,
          orderedQtyKg: qty,
          unitCost: o.product.purchaseCost,
          orderDay: dayIdx,
          arrivalDay: dayIdx + Math.max(1, o.product.leadTimeDays),
        });
      }

      cumulativePurchaseCost += dayPurchaseCost;

      // Closing stock at end of day
      const closingStock = batches.reduce((acc, b) => acc + b.remainingQtyKg, 0);

      dailyTimeline.push({
        day: dayIdx + 1,
        date: currentDate,
        demandKg: roundToPlaces(dayDemandKg, 2),
        soldKg: roundToPlaces(daySoldKg, 2),
        orderedKg: roundToPlaces(dayOrderedKg, 2),
        purchaseCostLkr: roundToPlaces(dayPurchaseCost, 2),
        revenueLkr: roundToPlaces(dayRevenue, 2),
        wastageKg: roundToPlaces(dayWastageKg, 2),
        wastageCostLkr: roundToPlaces(dayWastageCost, 2),
        stockoutKg: roundToPlaces(dayStockoutKg, 2),
        closingStockKg: roundToPlaces(closingStock, 2),
      });
    }

    // Ending inventory valuation
    const endingInventoryValue = batches.reduce(
      (sum, b) => sum + b.remainingQtyKg * b.unitCost,
      0,
    );

    // Gross profit = Revenue - COGS - WastageCost
    const grossProfit = cumulativeRevenue - cumulativeCogs - cumulativeWastageCost;
    const serviceLevelPct = cumulativeDemandKg > 0
      ? (cumulativeSoldKg / cumulativeDemandKg) * 100
      : 100;

    return {
      strategyName: strategyKey,
      strategyLabel,
      description,
      isSimulated: true,
      totalRevenue: roundToPlaces(cumulativeRevenue, 2),
      totalPurchaseCost: roundToPlaces(cumulativePurchaseCost, 2),
      totalWastageCost: roundToPlaces(cumulativeWastageCost, 2),
      totalWastageKg: roundToPlaces(cumulativeWastageKg, 3),
      totalStockoutKg: roundToPlaces(cumulativeStockoutKg, 3),
      totalDemandKg: roundToPlaces(cumulativeDemandKg, 3),
      totalSoldKg: roundToPlaces(cumulativeSoldKg, 3),
      serviceLevelPct: roundToPlaces(serviceLevelPct, 1),
      cogsLkr: roundToPlaces(cumulativeCogs, 2),
      grossProfit: roundToPlaces(grossProfit, 2),
      endingInventoryValue: roundToPlaces(endingInventoryValue, 2),
      dailyTimeline,
    };
  }

  const strategyA = simulateStrategy(
    'A',
    'Strategy A: Static Min/Max Reorder',
    'Traditional rule-based inventory ordering up to a fixed maximum stock level whenever stock drops below the minimum reorder threshold.',
  );

  const strategyB = simulateStrategy(
    'B',
    'Strategy B: Demand Forecast Only',
    'ML demand forecast-driven ordering without considering batch expiration dates or perishability constraints.',
  );

  const strategyC = simulateStrategy(
    'C',
    'Strategy C: AI FreshStock (Shelf-Life Aware)',
    'Full AI FreshStock engine balancing day-ahead ML forecasts, batch expiration schedules, supplier lead times, and shelf-life caps.',
  );

  const strategyD = simulateStrategy(
    'D',
    'Strategy D: Budget-Constrained AI FreshStock',
    `Shelf-life-aware AI FreshStock replenishment capped by a strict daily procurement budget limit of LKR ${dailyBudget.toLocaleString()}.`,
  );

  return {
    isSimulated: true,
    simulationDisclaimer: 'SIMULATED SCENARIO ANALYSIS — All figures are deterministic mathematical estimates comparing purchasing policies over historical demand. They do NOT represent or guarantee realized real-world profits.',
    horizonDays: totalDays,
    productCount: products.length,
    parameters: {
      horizonDays: totalDays,
      dailyBudgetLkr: dailyBudget,
      productsCount: products.length,
    },
    strategies: {
      strategyA,
      strategyB,
      strategyC,
      strategyD,
    },
  };
}
