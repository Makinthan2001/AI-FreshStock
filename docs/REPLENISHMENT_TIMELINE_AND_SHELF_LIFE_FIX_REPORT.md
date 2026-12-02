# AI FreshStock — Replenishment Timeline & Shelf-Life Calibration Fix Report

**Date:** 2026-12-02  
**Audit Addressed:** `docs/MULTI_DAY_REPLENISHMENT_POST_IMPLEMENTATION_AUDIT.md`

---

## 1. Exact Old vs. New Formulas

### 1.1 Reference Date (`anchorDate`) & FEFO Inventory Expiry
- **Old:** `dailyForecasts` started at `anchorDate` (`latestForecastRun.runDate` when `>= todayUtc`, else `tomorrowUtc`), while `allocateFefoBatches()` and `maxBatchDays` used `now` (`today`), creating a timeline mismatch whenever `latestForecastRun.runDate` was further ahead than tomorrow.
- **New:** **One explicit UTC reference date `anchorDate` (`D_0`)** is used consistently across:
  - Daily forecast series (`D_0, D_1, ..., D_{N-1}`)
  - FEFO batch expiry (`allocateFefoBatches(..., anchorDate)`):
    - `expiryDate < anchorDate` → `0` usable days (`expiringStockKg`)
    - `expiryDate == anchorDate` → `1` inclusive usable day (`D_0`)
    - `expiryDate > anchorDate` → `diffDays + 1` inclusive usable days (`D_0 .. expiryDate`)
  - Incoming PO horizon cutoff (`anchorDate + (H - 1)` days at `23:59:59.999Z`)
  - Shelf-life cap window (`D_L .. D_{L + SL - 1}`).

### 1.2 Overlap-Free Shelf-Life Cap (`S_max`)
- **Old:**
  - `survivingStock = max(0, U + I - F)` (after `H = L + reviewPeriod` days)
  - `sellableDuringShelfLife = sum(dailyForecasts[L .. L + SL - 1])` (starting at `L`)
  - When `U + I > F` and `reviewPeriod > 0`, day `L .. H - 1` was counted in both `F` and `sellableDuringShelfLife`.
- **New (Overlap-Free):**
  - Pre-arrival demand (`D_0 .. D_{L-1}`): $F_{\text{pre}} = \sum_{d=0}^{L-1} \hat{y}_d$
  - Stock surviving at order arrival date `D_L`: $S_{\text{at\_L}} = \max(0,\ U + I - F_{\text{pre}})$
  - Post-arrival shelf-life demand (`D_L .. D_{L+SL-1}`): $D_{\text{window}} = \sum_{d=L}^{L+SL-1} \hat{y}_d$
  - **Shelf-life cap:** $S_{\text{max}} = \max(0,\ D_{\text{window}} - S_{\text{at\_L}})$
  - Every day's demand is allocated **at most once**.

---

## 2. Calendar-Date Timeline Example (`anchorDate = 2026-12-03`, `L = 2`, `reviewPeriod = 2`, `H = 4`, `SL = 3`)

- **Pre-arrival (`D_0..D_1`):** `2026-12-03` (`10 kg`), `2026-12-04` (`12 kg`) → $F_{\text{pre}} = 22\text{ kg}$
- **Planning Horizon End (`D_3`):** `2026-12-06` ($F = 10 + 12 + 14 + 16 = 52\text{ kg}$)
- **New Order Arrival Date (`D_L = D_2`):** `2026-12-05`
- **New Order Shelf-Life Window (`D_2..D_4`):** `2026-12-05` (`14 kg`), `2026-12-06` (`16 kg`), `2026-12-07` (`18 kg`) → $D_{\text{window}} = 48\text{ kg}$
- **If `U + I = 65 kg` (`> F`):**
  - Stock at arrival `2026-12-05`: $S_{\text{at\_L}} = \max(0,\ 65 - 22) = 43\text{ kg}$
  - $S_{\text{max}} = \max(0,\ 48 - 43) = 5\text{ kg}$ (zero double-counting of `2026-12-05` or `2026-12-06`).

---

## 3. How Stale Fallback Is Prevented

In [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts):
- Fallback (`FALLBACK_SINGLE_DAY_SCALED`) is eligible **only** if:
  1. `latestForecastRun !== null`
  2. `status === ForecastRunStatus.COMPLETED`
  3. `runDate >= todayUtc` (not stale / earlier than today)
  4. `forecastMap.size > 0`
- If `MULTI_DAY` fails and the latest `ForecastRun` is missing, stale (`runDate < todayUtc`), or empty, `generateRecommendations()` throws `ServiceUnavailableException` with an explicit reason instead of silently using stale demand.

---

## 4. Tomatoes (`P001`) Calculation Before vs. After

With `U = 0`, `E = 0`, `I = 0`, `SS = 15`, `L = 1`, `SL = 5`, `reviewPeriod = 1` (`H = 2`), `anchorDate = 2026-12-03`:
- **Before (Post-Multi-Day):** `F = 89.543`, `R_raw = 104.543`, `S_max = 230.885`, `R_final = 104.543 kg`.
- **After:** Since `U + I = 0 <= F_pre (43.167)`, $S_{\text{at\_L}} = 0$, $D_{\text{window}} = 230.885$, so `F = 89.543`, `R_raw = 104.543`, `S_max = 230.885`, and `R_final = 104.543 kg` remain identical for `U=0, I=0`, while `U + I > F_pre` cases are now exact and overlap-free.

---

## 5. Files Changed

- [replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts)
- [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)
- [replenishment.calculator.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.spec.ts)
- [replenishment.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.spec.ts)
- [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx)

*(Zero changes to LightGBM model artifacts, metadata, conformal calibration, TreeSHAP, datasets, or existing DB records.)*

---

## 6. Test Results

- `npm --prefix backend run build` → **Passed** (exit code `0`)
- `npm --prefix backend test` → **Passed** (`14` test files, `108/108` tests passed: `12/12` in `replenishment.calculator.spec.ts`, `11/11` in `replenishment.service.spec.ts`)
- `npm --prefix frontend run build` → **Passed** (`33/33` routes compiled, exit code `0`)
- `Push-Location ml-service; .\.venv\Scripts\python.exe -m pytest tests; Pop-Location` → **Passed** (`17/17` ML regression tests passed)

---

## 7. Remaining Limitations

- Shelf life `SL` for newly ordered stock is still assumed to begin on store receipt (`D_L`); supplier-provided pre-delivery expiry dates are not modeled.
- Live browser UI verification on `/replenishment` was not executed in this task.
