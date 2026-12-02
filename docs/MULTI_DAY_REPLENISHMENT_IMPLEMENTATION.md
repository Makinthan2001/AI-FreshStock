# AI FreshStock — Multi-Day Shelf-Life-Aware Replenishment Implementation

**Date:** 2026-12-02  
**Design References:** [TOMATO_SHELF_LIFE_FORMULA_AUDIT.md](file:///D:/Projects/AI%20FreshStock/docs/TOMATO_SHELF_LIFE_FORMULA_AUDIT.md), [MULTI_DAY_REPLENISHMENT_FORECAST_FEASIBILITY.md](file:///D:/Projects/AI%20FreshStock/docs/MULTI_DAY_REPLENISHMENT_FORECAST_FEASIBILITY.md)

---

## 1. Architecture Changes

- Imported `MLClientModule` into [replenishment.module.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.module.ts).
- Updated `ReplenishmentService.generateRecommendations()` ([replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)) to:
  1. Compute an explicit shared `forecastAnchorDate` across all products.
  2. Request multi-day forecasts (`d = 0 .. min(30, max(H, L + SL, maxBatchDays)) - 1`) via `MLClientService.predictBatch()`, chunked at `<= 100` requests per call.
  3. Allocate inventory batches cumulatively via `allocateFefoBatches()`.
  4. Filter incoming `PurchaseOrderItem` rows so orders with `PurchaseOrder.expectedAt > horizonEndDate` are excluded from `I`.
  5. Preserve all existing `v1.2.0-lgb` model artifacts, conformal intervals, TreeSHAP explanations, and transactional duplicate-prevention logic.

---

## 2. Exact Formulas Implemented (`calculateReplenishment`)

In [replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts):
- Planning horizon: $H = \max(1,\ L + \text{reviewPeriodDays})$
- Horizon demand: $F = \sum_{d=1}^{H} \hat{y}_{p, d}$ (or $F_{\text{day}} \times H$ in `FALLBACK_SINGLE_DAY_SCALED`)
- Raw requirement: $R_{\text{raw}} = \max(0,\ F + SS - U - I)$
- Sellable demand during new batch shelf life: $\text{SellableDemandBeforeExpiry} = \sum_{d=L+1}^{L+SL} \hat{y}_{p, d}$ (using daily series when $\ge L + SL$ days are present, or series average extension)
- Surviving stock past horizon: $\text{RemainingStock} = \max(0,\ U + I - F)$
- Shelf-life cap: $S_{\text{max}} = \max(0,\ \text{SellableDemandBeforeExpiry} - \text{RemainingStock})$
- Final order: $R_{\text{final}} = \text{round}(\text{adjustMOQ\_Budget}(\min(R_{\text{raw}},\ S_{\text{max}})),\ 3)$

---

## 3. Daily Forecast Integration & Date Alignment Strategy

- `todayUtc` = UTC midnight today; `tomorrowUtc` = `todayUtc + 1 day`.
- If a `COMPLETED` `ForecastRun` exists with `runDate >= todayUtc`, `anchorDate = runDate` (UTC midnight); otherwise `anchorDate = tomorrowUtc`.
- `forecastAnchorDate` (`YYYY-MM-DD`) is identical for every product in a single generation run, and day `d` maps to `anchorDate + d days` (`d = 0 .. neededDays - 1`) with zero skipped or duplicated days.

---

## 4. FEFO Allocation Algorithm (`allocateFefoBatches`)

1. Filters out batches with `remainingQtyKg <= 0`.
2. Sorts batches by `expiryDate ASC` (missing/null `expiryDate` treated cautiously as expiring immediately → `usable = 0`, `expiring = qty`).
3. Already expired batches (`daysUntilExpiry <= 0`) are assigned `usable = 0`, `expiring = qty`.
4. For each non-expired batch with $D_b = \text{daysUntilExpiry}$:
   - Computes cumulative demand capacity up to day $D_b$ from the daily forecast array (extending beyond array length via average daily rate if needed).
   - Subtracts `allocatedEarlierDemand` so no forecast demand is double-counted across multiple batches.
   - `usableFromBatch = min(qty, max(0, cumulativeCapacity - allocatedEarlierDemand))`
   - `expiringFromBatch = qty - usableFromBatch`
   - `U = sum(usableFromBatch)`, `E = sum(expiringFromBatch)`.

---

## 5. Fallback Behavior

- **Strict completeness check:** If `MLClientService` is unavailable, throws, or returns any missing/non-finite/negative prediction across any chunk, **all** partial multi-day results are discarded (never mixed).
- Falls back cleanly to `FALLBACK_SINGLE_DAY_SCALED` (`singleDayForecast * H` from `latestForecastRun.results`), recording `forecastMethod` and `fallbackReason` in `formulaInputsJson`.
- If both `MLClientService` fails **and** no completed `ForecastRun` exists in PostgreSQL, throws `ServiceUnavailableException` rather than fabricating values.

---

## 6. Formula Breakdown UI Changes

Updated [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx) and [replenishment.ts](file:///D:/Projects/AI%20FreshStock/frontend/src/lib/api/replenishment.ts) to display:
- `forecastAnchorDate`, `H`, and `forecastMethod` badge (`MULTI_DAY` vs `FALLBACK_SINGLE_DAY_SCALED`) + `fallbackReason` banner when applicable.
- `R_raw`, `S_max` (`Sellable` minus `Surviving`), `R_final`, `F`, `U`, `E`, `I` (with `incomingExpectedArrivalNote`), `SS`, `L / SL`, and **Daily Forecasts Used** pills (`date: qty kg`).

---

## 7. Files Changed

- [replenishment.module.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.module.ts)
- [replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts)
- [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)
- [replenishment.calculator.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.spec.ts)
- [replenishment.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.spec.ts)
- [replenishment.ts](file:///D:/Projects/AI%20FreshStock/frontend/src/lib/api/replenishment.ts)
- [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx)

---

## 8. Test Results

- `npm --prefix backend run build` → **Passed** (exit code `0`)
- `npm --prefix backend test` → **Passed** (`14` test files, `105/105` tests passed: `11/11` in `replenishment.calculator.spec.ts`, `9/9` in `replenishment.service.spec.ts`, `14/14` in `test/db/constraints.spec.ts`, plus all POS/FEFO/Forecast/Assistant specs)
- `npm --prefix frontend run build` → **Passed** (`33/33` routes compiled, exit code `0`)
- `Push-Location ml-service; .\.venv\Scripts\python.exe -m pytest tests; Pop-Location` → **Passed** (`17/17` ML regression tests passed)

---

## 9. Before / After Tomatoes Example (`P001`, `U = 0`, `E = 0`, `I = 0`, `SS = 15`, `L = 1`, `SL = 5`, `H = 2`)

Verified read-only against live `http://localhost:8000/v1/predict/batch` (`2026-12-03`..`2026-12-08`):
- **Daily predictions:** `43.167`, `46.376`, `53.793`, `48.272`, `41.501`, `40.943 kg`

| Metric | Before (1-Day `F` with `H = 2`) | After (`MULTI_DAY`, `2026-12-03..08`) |
|---|---:|---:|
| Horizon Demand (`F`) | `41.501 kg` | **`89.543 kg`** (`43.167 + 46.376`) |
| Raw Requirement (`R_raw`) | `56.501 kg` | **`104.543 kg`** |
| Shelf-Life Sellable (`L+1..L+SL`) | `103.753 kg` *(halved)* | **`230.885 kg`** |
| Final Recommendation (`R_final`) | `56.501 kg` | **`104.543 kg`** |

---

## 10. Remaining Limitations

- No dedicated frontend unit test suite exists (`frontend` has no test runner script; verified via production TypeScript + Next.js build).
- Live browser UI interaction on `/replenishment` was not executed in this task.
- As documented in [MULTI_DAY_REPLENISHMENT_FORECAST_FEASIBILITY.md](file:///D:/Projects/AI%20FreshStock/docs/MULTI_DAY_REPLENISHMENT_FORECAST_FEASIBILITY.md), LightGBM 2026 daily predictions vary by calendar/cyclical features while lag features remain anchored to the static 2024–2025 CSV tail.
