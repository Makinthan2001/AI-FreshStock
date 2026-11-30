/**
 * Pure deterministic replenishment calculator for AI FreshStock (FR-054).
 * 
 * Implements the shelf-life-aware formula specified in Project Documentation Section 12.1:
 *   H        = planning horizon = leadTimeDays + reviewPeriodDays (>= 1)
 *   F        = forecast demand over planning horizon (kg) (>= 0)
 *   U        = usable stock excluding expiring/spoiled batches (kg) (>= 0)
 *   E        = stock quantity at risk of expiry before sale (kg) (>= 0)
 *   I        = incoming deliveries expected in time (kg) (>= 0)
 *   SS       = safety stock buffer (kg) (>= 0)
 *   R_raw    = max(0, F + SS - U - I)
 *   S_max    = max(0, expected sellable qty during batch shelf life - U_remaining)
 *   R_shelf  = min(R_raw, S_max)
 *   R_moq    = apply minimum order quantity / pack size if configured
 *   R_budget = scale down by budget cap if configured
 *   R_final  = round(R, 3)
 *
 * This pure function contains NO database or network dependencies.
 */

export interface ReplenishmentCalculationInput {
  productId: string;
  productName: string;
  sku: string;
  forecastDemandKg: number;
  usableStockKg: number;
  expiringStockKg?: number;
  incomingDeliveriesKg?: number;
  safetyStockKg?: number;
  leadTimeDays?: number;
  shelfLifeDays?: number;
  reviewPeriodDays?: number;
  minOrderQtyKg?: number;
  budgetCapLkr?: number;
  unitCost?: number;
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
    MOQ?: number;
    budgetCapLkr?: number;
    unitCost?: number;
    R_final: number;
    riskFlags: string[];
    explanation: string;
  };
}

function roundToPlaces(num: number, places: number): number {
  const factor = Math.pow(10, places);
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

export function calculateReplenishment(
  input: ReplenishmentCalculationInput,
): ReplenishmentCalculationResult {
  const F = Math.max(0, Number(input.forecastDemandKg) || 0);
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

  // 1. Raw requirement: R_raw = max(0, F + SS - U - I)
  const rawRequirement = Math.max(0, F + SS - U - I);

  // 2. Shelf-life cap: S_max
  // Daily rate of consumption = F / H
  const dailyRate = H > 0 ? F / H : 0;
  // Expected sellable quantity during new batch shelf-life window
  const sellableDuringShelfLife = dailyRate * SL;
  // Usable stock surviving past the delivery horizon
  const survivingStock = Math.max(0, U - F);
  const shelfLifeCap = dailyRate > 0
    ? Math.max(0, sellableDuringShelfLife - survivingStock)
    : 0;

  // R_shelf = min(R_raw, S_max)
  let currentQty = Math.min(rawRequirement, shelfLifeCap > 0 || F === 0 ? shelfLifeCap : rawRequirement);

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

  // Generate transparent deterministic explanation from template
  let explanation = `Forecast demand over ${H}-day planning horizon is ${roundToPlaces(F, 2)} kg. ` +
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
    MOQ,
    budgetCapLkr: budgetCap,
    unitCost: roundToPlaces(unitCost, 2),
    R_final,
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
