# AI FreshStock — Multi-Day Forecast Integration for Shelf-Life-Aware Replenishment

**Date:** 2026-12-02  
**Mode:** Strictly Read-Only Feasibility & Architecture Design (no source files, model artifacts, metadata, datasets, or database records modified)

---

## 1. Existing Architecture & Verified Capabilities

### 1.1 Current Flow
- **Replenishment Orchestration:** `ReplenishmentService.generateRecommendations()` ([replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts#L61-L195)) queries the latest `COMPLETED` `ForecastRun` (`orderBy: [{ createdAt: 'desc' }, { runDate: 'desc' }]`), reads `ForecastResult.forecastedQtyKg` (a **1-day** prediction), and passes it as `F` alongside `H = max(1, leadTimeDays + reviewPeriodDays)` (`2` days when `L=1, reviewPeriod=1`).
- **Calculator:** `calculateReplenishment()` ([replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts#L83-L212)) computes `R_raw = max(0, F + SS - U - I)`, `dailyRate = F / H`, and `S_max = max(0, dailyRate * SL - max(0, U - F))`.
- **ML Service Batch API:** `POST /v1/predict/batch` ([routes.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/api/routes.py#L58-L80), [schemas.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/schemas.py#L25-L33)) accepts **`1` to `100` `PredictRequest` items** in a single vectorized LightGBM batch call (`ModelService.predict_batch()`).

### 1.2 Verified Multi-Day LightGBM Behavior (Read-Only Test on `P001` Tomatoes, `sellingPrice = 450`)
Executed `ModelService.predict_batch()` for `2026-12-03` through `2026-12-07`:

| Target Date | `day_of_week` | `is_weekend` | `lag_1` | `rolling_mean_7` | Predicted (kg) |
|---|---:|---:|---:|---:|---:|
| `2026-12-03` (Thu) | 3 | 0 | 72.9 | 57.36 | `43.167` |
| `2026-12-04` (Fri) | 4 | 0 | 72.9 | 57.36 | `46.376` |
| `2026-12-05` (Sat) | 5 | 1 | 72.9 | 57.36 | **`53.793`** |
| `2026-12-06` (Sun) | 6 | 1 | 72.9 | 57.36 | **`48.272`** |
| `2026-12-07` (Mon) | 0 | 0 | 72.9 | 57.36 | **`41.501`** |

- **Key Finding 1:** `v1.2.0-lgb` supports multi-day 2026 dates immediately without retraining or changing the 37-feature pipeline, and uses **zero future actual sales**.
- **Key Finding 2:** Because static CSV history ends at `2025-12-31`, `lag_1..lag_28` and `rolling_mean_*` stay anchored to the `2025-12-31` tail across all 2026 dates; day-to-day variation comes from calendar/cyclical features (`day_of_week`, `is_weekend`, `dow_sin/cos`, `doy_sin/cos`).

---

## 2. Option Comparison

| Dimension | Option A: Multi-Day Batch Forecasts (`H` + `SL` days) | Option B: Single-Day Forecast Scaling (`F_day × H`) |
|---|---|---|
| **Accuracy on Weekends/Holidays** | Captures day-of-week & weekend spikes (e.g. Fri+Sat = `46.376 + 53.793 = 100.169 kg`) | Misses weekend spikes (`46.376 × 2 = 92.752 kg`, `-7.4 kg` error) |
| **Shelf-Life & Batch Expiry** | Sums exact daily predictions `d_1..d_SL` and `d_1..daysUntilExpiry` | Assumes constant flat rate `F_day` across all days |
| **ML Service Changes** | **None** (`POST /v1/predict/batch` already supports `100` items; `15 × 5 = 75` fits in 1–2 calls) | **None** |
| **Latency / Complexity** | 1 extra batch ML call during replenishment generation (~20–40 ms) + optional fallback to Option B if ML is offline | Zero extra ML calls; reads existing `ForecastResult` only |
| **Consistency** | 100% deterministic; zero model changes | 100% deterministic; zero model changes |

---

## 3. Proposed Mathematical Formulas (Option A with Option B Fallback)

Let $\hat{y}_{p, d}$ be the LightGBM prediction for product $p$ on future day $d \in \{1, 2, \dots, \max(H, SL, \max\text{daysUntilExpiry})\}$, starting from `anchorDate` (tomorrow / `latestForecastRun.runDate`):

1. **Horizon Demand (`F`):**
   $$F = \sum_{d=1}^{H} \hat{y}_{p, d}$$
2. **Batch Usable & Expiring Stock (`U`, `E`) via FEFO:**
   For each `InventoryBatch` $b$ (ordered by `expiryDate ASC`) with remaining quantity $q_b > 0$ and $D_b = \text{daysUntilExpiry}(b)$:
   - If $D_b \le 0$: $q_b$ is added to $E$ ($0$ usable).
   - Else: cumulative sellable capacity up to day $D_b$ is $\sum_{d=1}^{D_b} \hat{y}_{p, d}$, minus stock already allocated to earlier-expiring FEFO batches!
     $$\text{usable}_b = \min\!\left(q_b,\ \max\!\left(0,\ \sum_{d=1}^{D_b} \hat{y}_{p, d} - \text{allocatedEarlierStock}\right)\right)$$
     $$U = \sum_b \text{usable}_b, \qquad E = \sum_b (q_b - \text{usable}_b)$$
   *(This fixes a subtle double-counting flaw in the current per-batch loop, where each batch independently claims `daysUntilExpiry * dailyRate` without subtracting earlier FEFO batches!)*
3. **Incoming Purchase Orders (`I`):**
   Sum `max(0, orderedQtyKg - receivedQtyKg)` for open PO items (`ORDERED`, `PARTIALLY_RECEIVED`) expected within horizon $H$.
4. **Raw Requirement & Shelf-Life Cap (`R_raw`, `S_max`, `R_final`):**
   $$R_{\text{raw}} = \max(0,\ F + SS - U - I)$$
   $$\text{SellableDuringShelfLife} = \sum_{d=H+1}^{H+SL} \hat{y}_{p, d} \quad (\text{or } \sum_{d=1}^{SL} \hat{y}_{p, d}\text{ from receipt})$$
   $$\text{SurvivingStock} = \max(0,\ U + I - F)$$
   $$S_{\text{max}} = \max(0,\ \text{SellableDuringShelfLife} - \text{SurvivingStock})$$
   $$R_{\text{final}} = \text{adjustMOQ\_Budget}(\min(R_{\text{raw}},\ S_{\text{max}}))$$

---

## 4. Required Changes (If Approved for Future Implementation)

- **ML Service:** **Zero changes required** (`POST /v1/predict/batch` already handles up to 100 items; chunk by 100 if `products × maxHorizon > 100`).
- **Database Schema:** **Zero schema changes required** (`formulaInputsJson` already stores `F`, `H`, `SL`, `U`, `E`, `I`, `R_raw`, `S_max`, `R_final`; optionally include `dailyForecastsUsed` inside `formulaInputsJson`).
- **Backend (`ReplenishmentService` & `calculateReplenishment`):**
  - Fetch multi-day predictions via `MLClientService.predictBatch()` for `d = 1..max(H, SL, maxBatchExpiryDays)` starting from `anchorDate`, with **automatic fallback to Option B** (`F_day × H`) if `ml-service` is unavailable.
  - Update `calculateReplenishment()` to accept optional `horizonForecastsKg?: number[]` / `shelfLifeDemandKg?: number` while keeping backward compatibility for scalar `forecastDemandKg`.

---

## 5. Testing Strategy

1. Unit tests for `calculateReplenishment()`: multi-day `F` sum, `S_max` using `SL` daily sum, FEFO cumulative capacity across multiple expiring batches, and `MOQ` / `budgetCap` edge cases.
2. Unit tests for `ReplenishmentService.generateRecommendations()`: batch chunking (`<= 100` items/call), weekend spike capture, and graceful fallback to `F_day × H` when `ml-service` is offline.
3. Verify existing `v1.2.0-lgb` point predictions and `ForecastRun` records remain unchanged.

---

## 6. Recommended Implementation Approach

**Recommend Option A (Multi-Day Batch Forecasts via existing `POST /v1/predict/batch`) with Option B (`F_day × H`) as an automatic offline fallback.** It requires zero ML model changes, zero DB migrations, captures weekend demand spikes accurately, and fixes both the `F`-vs-`H` mismatch and FEFO cumulative batch allocation.
