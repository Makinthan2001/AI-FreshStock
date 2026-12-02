/**
 * Pure deterministic replenishment calculator for AI FreshStock (FR-054).
 *
 * Implements the shelf-life-aware formula specified in Project Documentation Section 12.1:
 *   H        = planning horizon = leadTimeDays + reviewPeriodDays (>= 1)
 *   F        = forecast demand over planning horizon (kg) (>= 0)
 *   U        = usable stock excluding expiring/spoiled batches (kg) (>= 0)
 *   E        = stock quantity at risk of expiry before sale (kg) (>= 0)
 *   I        = incoming deliveries expected within planning horizon (kg) (>= 0)
 *   SS       = safety stock buffer (kg) (>= 0)
 *   R_raw    = max(0, F + SS - U - I)
 *   S_max    = max(0, SellableDemandBeforeExpiry - RemainingStock)
 *   R_shelf  = min(R_raw, S_max)
 *   R_moq    = apply minimum order quantity / pack size if configured
 *   R_budget = scale down by budget cap if configured
 *   R_final  = round(R, 3)
 *
 * This pure function contains NO database or network dependencies.
 */

export type ForecastIntegrationMethod = 'MULTI_DAY' | 'FALLBACK_SINGLE_DAY_SCALED';

export interface DailyForecastPoint {
  date: string;
  qtyKg: number;
}

export interface FefoBatchInput {
  id?: string;
  remainingQtyKg: number;
  expiryDate: Date | null;
}

export interface FefoAllocationResult {
  totalRemainingStockKg: number;
  usableStockKg: number;
  expiringStockKg: number;
}

export interface ReplenishmentCalculationInput {
  productId: string;
  productName: string;
  sku: string;
  forecastDemandKg: number;
  usableStockKg: number;
  expiringStockKg?: number;
  incomingDeliveriesKg?: number;
  incomingExpectedArrivalNote?: string;
  safetyStockKg?: number;
  leadTimeDays?: number;
  shelfLifeDays?: number;
  reviewPeriodDays?: number;
  minOrderQtyKg?: number;
  budgetCapLkr?: number;
  unitCost?: number;
  dailyForecastsKg?: DailyForecastPoint[];
  forecastAnchorDate?: string;
  forecastRunDate?: string;
  forecastMethod?: ForecastIntegrationMethod;
  fallbackReason?: string;
}

export interface ReplenishmentCalculationResult {
  recommendedQtyKg: number;
  rawRequirementKg: number;
  shelfLifeCapKg: number;
  shelfCappedQtyKg: number;
  horizonDays: number;
  forecastDemandKg: number;
  usableStockKg: number;
  expiringStockKg: number;
  incomingDeliveriesKg: number;
  safetyStockKg: number;
  leadTimeDays: number;
  shelfLifeDays: number;
  estimatedCostLkr: number;
  riskFlags: string[];
  explanation: string;
  formulaInputsJson: {
    productId: string;
    productName: string;
    sku: string;
    F: number;
    U: number;
    E: number;
    I: number;
    SS: number;
    L: number;
    SL: number;
    H: number;
    R_raw: number;
    S_max: number;
    R_shelf: number;
    sellableDemandBeforeExpiry: number;
    survivingStock: number;
    MOQ?: number;
    budgetCapLkr?: number;
    unitCost?: number;
    R_final: number;
    forecastMethod: ForecastIntegrationMethod;
    forecastAnchorDate?: string;
    forecastRunDate?: string;
    fallbackReason?: string;
    dailyForecasts?: DailyForecastPoint[];
    incomingExpectedArrivalNote?: string;
    riskFlags: string[];
    explanation: string;
  };
}

function roundToPlaces(num: number, places: number): number {
  const factor = Math.pow(10, places);
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

/**
 * Cumulative FEFO batch allocator:
 * - Sorts batches by expiryDate ascending (missing/null expiry treated as expiring immediately).
 * - Measures expiry inclusively against anchorDate (D_0):
 *   - expiryDate < anchorDate  => expired before anchorDate (0 usable days, all expiring E)
 *   - expiryDate == anchorDate => 1 usable day (D_0)
 *   - expiryDate > anchorDate  => (diffDays + 1) usable days (D_0 .. expiryDate inclusive)
 * - Uses daily forecast series when provided, subtracting demand already allocated to earlier batches
 *   so the same forecast demand is never double-counted across multiple batches.
 */
export function allocateFefoBatches(
  batches: FefoBatchInput[],
  dailyForecastsKg: number[],
  anchorDate: Date,
  fallbackDailyRateKg = 0,
): FefoAllocationResult {
  const anchorUtcMidnight = Date.UTC(
    anchorDate.getUTCFullYear(),
    anchorDate.getUTCMonth(),
    anchorDate.getUTCDate(),
  );

  const validBatches = batches
    .filter((b) => Number(b.remainingQtyKg) > 0)
    .slice()
    .sort((a, b) => {
      if (!a.expiryDate && !b.expiryDate) return 0;
      if (!a.expiryDate) return -1;
      if (!b.expiryDate) return 1;
      return a.expiryDate.getTime() - b.expiryDate.getTime();
    });

  const avgDailyRate =
    dailyForecastsKg.length > 0
      ? dailyForecastsKg.reduce((acc, q) => acc + Math.max(0, q), 0) / dailyForecastsKg.length
      : Math.max(0, fallbackDailyRateKg);

  const cumulativeDemandForDays = (days: number): number => {
    if (days <= 0) return 0;
    const directDays = Math.min(days, dailyForecastsKg.length);
    let total = 0;
    for (let i = 0; i < directDays; i++) {
      total += Math.max(0, dailyForecastsKg[i]);
    }
    if (days > dailyForecastsKg.length) {
      total += (days - dailyForecastsKg.length) * avgDailyRate;
    }
    return total;
  };

  let totalRemainingStockKg = 0;
  let usableStockKg = 0;
  let expiringStockKg = 0;
  let allocatedEarlierDemand = 0;

  for (const batch of validBatches) {
    const qty = Number(batch.remainingQtyKg);
    totalRemainingStockKg += qty;

    if (!batch.expiryDate) {
      expiringStockKg += qty;
      continue;
    }

    const expiryUtcMidnight = Date.UTC(
      batch.expiryDate.getUTCFullYear(),
      batch.expiryDate.getUTCMonth(),
      batch.expiryDate.getUTCDate(),
    );
    const diffDays = Math.floor((expiryUtcMidnight - anchorUtcMidnight) / 86_400_000);

    if (diffDays < 0) {
      expiringStockKg += qty;
      continue;
    }

    const inclusiveSellableDays = diffDays + 1;

    if (dailyForecastsKg.length === 0 && avgDailyRate <= 0) {
      // Zero forecast demand: treat non-expired stock as usable
      usableStockKg += qty;
      continue;
    }

    const cumulativeCapacity = cumulativeDemandForDays(inclusiveSellableDays);
    const remainingCapacity = Math.max(0, cumulativeCapacity - allocatedEarlierDemand);
    const usableFromBatch = Math.min(qty, remainingCapacity);

    usableStockKg += usableFromBatch;
    allocatedEarlierDemand += usableFromBatch;
    expiringStockKg += Math.max(0, qty - usableFromBatch);
  }

  return {
    totalRemainingStockKg: roundToPlaces(totalRemainingStockKg, 3),
    usableStockKg: roundToPlaces(usableStockKg, 3),
    expiringStockKg: roundToPlaces(expiringStockKg, 3),
  };
}

export function calculateReplenishment(
  input: ReplenishmentCalculationInput,
): ReplenishmentCalculationResult {
  const U = Math.max(0, Number(input.usableStockKg) || 0);
  const E = Math.max(0, Number(input.expiringStockKg) || 0);
  const I = Math.max(0, Number(input.incomingDeliveriesKg) || 0);
  const SS = Math.max(0, Number(input.safetyStockKg) || 0);
  const L = Math.max(0, Number(input.leadTimeDays) || 0);
  const reviewPeriod = Math.max(1, Number(input.reviewPeriodDays) || 1);
  const SL = Math.max(1, Number(input.shelfLifeDays) || 7);
  const MOQ = input.minOrderQtyKg && input.minOrderQtyKg > 0 ? Number(input.minOrderQtyKg) : undefined;
  const budgetCap = input.budgetCapLkr && input.budgetCapLkr > 0 ? Number(input.budgetCapLkr) : undefined;
  const unitCost = input.unitCost && input.unitCost > 0 ? Number(input.unitCost) : 0;

  // Horizon H = lead time + review period (at least 1 day)
  const H = Math.max(1, L + reviewPeriod);

  const dailySeries = (input.dailyForecastsKg || []).map((d) => ({
    date: d.date,
    qtyKg: Math.max(0, Number(d.qtyKg) || 0),
  }));

  const hasMultiDaySeries = dailySeries.length >= H;
  const F = hasMultiDaySeries
    ? dailySeries.slice(0, H).reduce((acc, d) => acc + d.qtyKg, 0)
    : Math.max(0, Number(input.forecastDemandKg) || 0);

  const forecastMethod: ForecastIntegrationMethod =
    input.forecastMethod || (hasMultiDaySeries ? 'MULTI_DAY' : 'FALLBACK_SINGLE_DAY_SCALED');

  // 1. Raw requirement: R_raw = max(0, F + SS - U - I)
  const rawRequirement = Math.max(0, F + SS - U - I);

  // 2. Overlap-free shelf-life cap: S_max
  // Pre-arrival demand covers D_0 .. D_{L-1} (L days before new order arrives)
  const avgDailyRate = H > 0 ? F / H : 0;
  let preArrivalDemand = 0;
  let sellableDuringShelfLife = 0;

  if (dailySeries.length > 0) {
    const seriesAvg = dailySeries.reduce((acc, d) => acc + d.qtyKg, 0) / dailySeries.length;
    const sumWindow = (startIdx: number, count: number): number => {
      if (count <= 0) return 0;
      let total = 0;
      for (let i = startIdx; i < startIdx + count; i++) {
        total += i < dailySeries.length ? dailySeries[i].qtyKg : seriesAvg;
      }
      return total;
    };
    preArrivalDemand = sumWindow(0, L);
    sellableDuringShelfLife = sumWindow(L, SL);
  } else {
    preArrivalDemand = avgDailyRate * L;
    sellableDuringShelfLife = avgDailyRate * SL;
  }

  // Stock remaining at order arrival date D_L (no overlap with post-arrival shelf-life demand)
  const survivingStock = Math.max(0, U + I - preArrivalDemand);
  const shelfLifeCap =
    sellableDuringShelfLife > 0 || F > 0
      ? Math.max(0, sellableDuringShelfLife - survivingStock)
      : 0;

  // R_shelf = min(R_raw, S_max)
  let currentQty = Math.min(
    rawRequirement,
    shelfLifeCap > 0 || F === 0 ? shelfLifeCap : rawRequirement,
  );

  // 3. MOQ constraint
  if (MOQ && currentQty > 0 && currentQty < MOQ) {
    currentQty = MOQ;
  }

  // 4. Budget constraint
  if (budgetCap && unitCost > 0) {
    const maxAffordableQty = budgetCap / unitCost;
    if (currentQty > maxAffordableQty) {
      currentQty = maxAffordableQty;
    }
  }

  const R_final = roundToPlaces(Math.max(0, currentQty), 3);
  const rawQtyRounded = roundToPlaces(rawRequirement, 3);
  const capQtyRounded = roundToPlaces(shelfLifeCap, 3);
  const sellableRounded = roundToPlaces(sellableDuringShelfLife, 3);
  const survivingRounded = roundToPlaces(survivingStock, 3);
  const estimatedCost = roundToPlaces(R_final * unitCost, 2);

  // Identify operational risk flags
  const riskFlags: string[] = [];
  if (L >= SL) {
    riskFlags.push('HIGH_RISK_LEAD_TIME_EXCEEDS_SHELF_LIFE');
  }
  if (E > 0) {
    riskFlags.push('STOCK_EXPIRY_RISK');
  }
  if (U + I < F) {
    riskFlags.push('STOCKOUT_RISK');
  }

  const methodLabel =
    forecastMethod === 'MULTI_DAY'
      ? 'multi-day LightGBM forecasts'
      : 'scaled single-day fallback forecast';

  let explanation =
    `Forecast demand over ${H}-day planning horizon (${methodLabel}) is ${roundToPlaces(F, 2)} kg. ` +
    `Usable current stock is ${roundToPlaces(U, 2)} kg${E > 0 ? ` (excluding ${roundToPlaces(E, 2)} kg expiring at risk)` : ''}. ` +
    `Incoming scheduled deliveries are ${roundToPlaces(I, 2)} kg. ` +
    `With a safety stock buffer of ${roundToPlaces(SS, 2)} kg, preliminary order requirement is ${rawQtyRounded} kg. `;

  if (rawRequirement > shelfLifeCap && shelfLifeCap > 0) {
    explanation += `Capped at ${capQtyRounded} kg to prevent produce exceeding shelf life (${SL} days). `;
  }

  if (MOQ && R_final === MOQ && rawRequirement < MOQ) {
    explanation += `Adjusted up to minimum order quantity (${MOQ} kg). `;
  }

  if (budgetCap && unitCost > 0 && currentQty < rawRequirement) {
    explanation += `Scaled down to fit daily budget limit (LKR ${budgetCap}). `;
  }

  explanation += `Recommended order quantity is ${R_final} kg.`;

  if (L >= SL) {
    explanation += ` WARNING: Supplier lead time (${L} days) is greater than or equal to shelf life (${SL} days).`;
  }

  const formulaInputsJson = {
    productId: input.productId,
    productName: input.productName,
    sku: input.sku,
    F: roundToPlaces(F, 3),
    U: roundToPlaces(U, 3),
    E: roundToPlaces(E, 3),
    I: roundToPlaces(I, 3),
    SS: roundToPlaces(SS, 3),
    L,
    SL,
    H,
    R_raw: rawQtyRounded,
    S_max: capQtyRounded,
    R_shelf: roundToPlaces(Math.min(rawRequirement, shelfLifeCap), 3),
    sellableDemandBeforeExpiry: sellableRounded,
    survivingStock: survivingRounded,
    MOQ,
    budgetCapLkr: budgetCap,
    unitCost: roundToPlaces(unitCost, 2),
    R_final,
    forecastMethod,
    forecastAnchorDate: input.forecastAnchorDate,
    forecastRunDate: input.forecastRunDate,
    fallbackReason: input.fallbackReason,
    dailyForecasts: dailySeries.length > 0 ? dailySeries : undefined,
    incomingExpectedArrivalNote: input.incomingExpectedArrivalNote,
    riskFlags,
    explanation,
  };

  return {
    recommendedQtyKg: R_final,
    rawRequirementKg: rawQtyRounded,
    shelfLifeCapKg: capQtyRounded,
    shelfCappedQtyKg: roundToPlaces(Math.min(rawRequirement, shelfLifeCap), 3),
    horizonDays: H,
    forecastDemandKg: roundToPlaces(F, 3),
    usableStockKg: roundToPlaces(U, 3),
    expiringStockKg: roundToPlaces(E, 3),
    incomingDeliveriesKg: roundToPlaces(I, 3),
    safetyStockKg: roundToPlaces(SS, 3),
    leadTimeDays: L,
    shelfLifeDays: SL,
    estimatedCostLkr: estimatedCost,
    riskFlags,
    explanation,
    formulaInputsJson,
  };
}
