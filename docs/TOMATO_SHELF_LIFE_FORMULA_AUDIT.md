# AI FreshStock — Tomatoes Shelf-Life-Aware Replenishment Formula Audit

**Date:** 2026-12-02  
**Audit Mode:** Strictly Read-Only (no source files, database records, recommendations, or purchase orders modified)  
**Audited Record:** `ReplenishmentRecommendation` `ee9c48aa-f7f7-4137-a1e7-5a6d307a5d7e` (`Tomatoes`, `VEG-TOM-004`, linked to `ForecastRun` `01e4497a-b9a0-4599-8714-f7a87477cf8e`, `runDate = 2026-12-07`)

---

## 1. Source Files & Functions Audited

- **Orchestration & DB Inputs:** `ReplenishmentService.generateRecommendations()` in [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts#L61-L195)
- **Pure Formula Calculator:** `calculateReplenishment()` in [replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts#L83-L212)
- **Frontend Trigger:** `handleGenerate()` in [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L103-L116) (sends `{ reviewPeriodDays: 1 }`)

---

## 2. Exact Runtime Values & Step-by-Step Calculation (`Tomatoes`)

From PostgreSQL `formulaInputsJson`:
- `F = 41.501 kg` (displayed as `41.50 kg` in UI)
- `U = 0 kg`, `E = 0 kg`, `I = 0 kg` (no active `InventoryBatch` rows or open PO items for Tomatoes)
- `SS = 15 kg` (`Product.safetyStockKg`)
- `L = 1 day` (`defaultSupplier.leadTimeDays` or most recent PO supplier)
- `reviewPeriodDays = 1 day` (passed by frontend)
- `SL = 5 days` (`Product.shelfLifeDays`)
- `unitCost = LKR 320` (`Product.purchaseCost`)
- `MOQ = undefined`, `budgetCapLkr = undefined`

**Executed Formulas:**
1. **Planning Horizon (`H`):**
   $$H = \max(1,\ L + \text{reviewPeriodDays}) = \max(1,\ 1 + 1) = 2\text{ days}$$
2. **Raw Requirement (`R_raw`):**
   $$R_{\text{raw}} = \max(0,\ F + SS - U - I) = \max(0,\ 41.501 + 15 - 0 - 0) = 56.501\text{ kg}$$
3. **Daily Consumption Rate & Shelf-Life Cap (`S_max`):**
   $$\text{dailyRate} = \frac{F}{H} = \frac{41.501}{2} = 20.7505\text{ kg/day}$$
   $$\text{sellableDuringShelfLife} = \text{dailyRate} \times SL = 20.7505 \times 5 = 103.7525\text{ kg}$$
   $$\text{survivingStock} = \max(0,\ U - F) = \max(0,\ 0 - 41.501) = 0\text{ kg}$$
   $$S_{\text{max}} = \text{round}(\max(0,\ 103.7525 - 0),\ 3) = 103.753\text{ kg}$$
4. **Shelf-Capped & Final Quantity (`R_shelf`, `R_final`):**
   $$R_{\text{shelf}} = \min(R_{\text{raw}},\ S_{\text{max}}) = \min(56.501,\ 103.753) = 56.501\text{ kg}$$
   No `MOQ` or `budgetCap` is configured, so **`R_final = 56.501 kg`**.
5. **Operational Flag:** `U + I < F` (`0 + 0 < 41.501`) → `STOCKOUT_RISK`.

---

## 3. Verification Against All 10 Audit Questions

1. **Is the 5-day shelf-life cap genuinely enforced?**
   - **Mathematically enforced in code** (`Math.min(rawRequirement, shelfLifeCap)`), **but did not bind for Tomatoes** because `R_raw (56.501 kg) < S_max (103.753 kg)`. It only binds when `R_raw > S_max` (e.g., if `SS` were very large or `SL` were `<= 2` days).
2. **Are existing stock batches and individual expiry dates considered?**
   - **Yes, for `U` and `E`** ([replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts#L103-L136)): batches with `remainingQtyKg > 0` are ordered by `expiryDate ASC`, and each batch computes `daysUntilExpiry` and `sellableBeforeExpiry = daysUntilExpiry * (F / H)`. Here, Tomatoes had `0` remaining stock batches, so `U = 0` and `E = 0`.
3. **Is `SellableDemandBeforeExpiry` calculated using daily forecasts up to the expiry date?**
   - **No.** It uses a single constant `dailyRate = F / H` multiplied by `SL`, not separate day-by-day LightGBM forecasts for `t+1 .. t+SL`.
4. **What does `RemainingStock` (`U_remaining`) mean in `S_max`?**
   - In `calculateReplenishment()` line 110, `survivingStock = Math.max(0, U - F)` — i.e., **usable stock expected to remain after covering horizon demand `F`**, not total `currentStockKg` and not expiring stock `E`.
5. **Are MOQ and budget adjustments applied?**
   - Supported in `calculateReplenishment()` lines 118–129, **not applied** because `replenishment/page.tsx` does not pass `minOrderQtyKg` or `budgetCapLkr`.

---

## 4. Confirmed Modeling / Assumption Mismatch vs. Section 12.1

**Critical Finding — 1-Day Forecast Used as 2-Day Horizon Demand (`F`):**
- Section 12.1 (documented in `replenishment.calculator.ts` lines 5–6) defines `F` as **"forecast demand over planning horizon (kg)"** (`H = 2` days).
- However, `ReplenishmentService.generateRecommendations()` sets `forecastDemand = forecastMap.get(prod.id)` directly from `ForecastResult.forecastedQtyKg`, which is a **single 1-day** day-ahead LightGBM forecast (`41.501 kg` for `2026-12-07`).
- Because `F = 41.501` (1 day of demand) is paired with `H = 2` days:
  - `R_raw` only covers **1 day** of forecast demand (`41.501 kg`) + `SS` (`15 kg`), rather than 2 days (`83.002 kg`) + `SS`.
  - `dailyRate = F / H = 41.501 / 2 = 20.7505 kg/day` **underestimates daily tomato sales by 50%**!
  - Both `S_max` (`103.753 kg` vs `207.505 kg` at `41.501 kg/day`) and `sellableBeforeExpiry` for existing batches are **halved**.

---

## 5. Worked Numerical Comparison (Current vs. Horizon-Scaled `F`)

| Quantity | Current Implementation (`F = 1-day = 41.501`, `H = 2`) | Horizon-Consistent (`F_H = 41.501 × 2 = 83.002`, `H = 2`) |
|---|---:|---:|
| `dailyRate = F / H` | `20.7505 kg/day` *(50% underestimated)* | `41.501 kg/day` |
| `R_raw = F + SS - U - I` | `56.501 kg` | `98.002 kg` |
| `S_max = dailyRate × SL - max(0, U - F)` | `103.753 kg` | `207.505 kg` |
| `R_final = min(R_raw, S_max)` | `56.501 kg` | `98.002 kg` |

---

## 6. Recommended Corrections (For Future Implementation)

1. **Align `F` and `H`:** Either run multi-day forecasts for `t+1 .. t+H` and sum them for `F`, or scale the 1-day forecast (`F_horizon = F_day * H`) so `F` truly represents demand over `H` days and `dailyRate = F_horizon / H = F_day`.
2. **Consider Lead Time in Shelf-Life Window:** If shelf life (`SL`) begins upon supplier harvest/dispatch rather than store receipt, use `effectiveShelfLife = max(1, SL - L)` when computing `S_max`.
3. **Expose optional MOQ / Budget Cap inputs** in the `/replenishment` UI if store admins need to enforce supplier pack sizes or daily procurement budgets.
