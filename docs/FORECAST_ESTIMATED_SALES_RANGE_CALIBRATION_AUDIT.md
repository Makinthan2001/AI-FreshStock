# AI FreshStock — Forecast Estimated Sales Range / Prediction Interval Calibration Audit

**Date:** 2026-12-02  
**Audit Mode:** Read-Only (no production code, model artifacts, datasets, or database records modified)  
**Model Audited:** `v1.2.0-lgb` (`log1p(true_demand_kg)` target, 37 features, 2024+2025 combined dataset)

---

## 1. Executive Summary

The **Estimated Sales Range** displayed on `/forecasts` is excessively wide for low- and medium-volume vegetables (e.g. `0.58 kg – 14.40 kg`, `8.98 kg – 16.64 kg`, up to **246% of predicted sales**) and simultaneously **under-covers** high-volume vegetables (only **71.7%** coverage on Tomato vs. the claimed **95%** confidence level).

**Primary Root Cause:** The uncertainty calculation in [model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py#L158-L203) applies a **single global additive kg margin** (`± 1.96 × 3.524 = ± 6.907 kg`, total width **`13.814 kg`**) to every vegetable regardless of scale, even though `v1.2.0-lgb` is trained in `log1p` space where errors are **multiplicative (heteroscedastic in kg, homoscedastic in `log1p`)**. Additionally, `residualStd = 3.524` in [metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/metadata.json#L39) was computed on the **Test set** ([promote_v1_2_metadata.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/promote_v1_2_metadata.py#L38)) rather than Validation.

**Recommended Solution:** **Validation-Only Log-Space Split Conformal Prediction** (`expm1(raw_pred ± q_log)`), which achieves **95.94% test coverage** (or **90.43%** at 90% target), cuts median interval width from **`13.814 kg` to `9.352 kg`**, reduces mean relative width from **`107.8%` to `65.0%`**, eliminates zero-clipping distortion on low-volume vegetables, and fixes Tomato/Red Onion/Potato under-coverage.

---

## 2. Current Range Calculation & Source-Code References

1. **FastAPI ML Service ([model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py#L155-L203)):**
   - `ModelService.predict_one()` and `ModelService.predict_batch()` compute:
     ```python
     margin = 1.96 * self.residual_std
     lower_bound = round(max(0.0, forecasted_qty - margin), 3)
     upper_bound = round(forecasted_qty + margin, 3)
     ```
   - `self.residual_std` is loaded from `metadata.json` (`residualStd = 3.524`).
   - `confidence` is hardcoded to `0.95` in `PredictResponse`.
2. **Metadata Generation ([promote_v1_2_metadata.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/promote_v1_2_metadata.py#L35-L38)):**
   - `residual_std = float(np.std(y_test - kg_pred))` — computed in **kg space** on the **Test set** (`2025-11-16` to `2025-12-31`).
3. **NestJS Backend ([forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L163-L172)):**
   - Persists `res.lowerBoundKg` and `res.upperBoundKg` verbatim into PostgreSQL `ForecastResult` (`Decimal(12, 3)`). No recalculation occurs in NestJS.
4. **Frontend UI ([forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L535-L567)):**
   - Formats `lower.toFixed(2) kg – upper.toFixed(2) kg` directly from the API response. No bug in frontend formatting.

---

## 3. Complete Mathematical Formula

Let $\hat{z} = f_{\text{LGB}}(x)$ be the raw `log1p`-space prediction, and $\hat{y} = \text{round}(\max(0, e^{\hat{z}} - 1), 3)$ be the predicted demand in kg. Currently:

$$m = 1.96 \times \sigma_{\text{test, kg}} = 1.96 \times 3.524 = 6.90704\text{ kg}$$

$$\text{Lower} = \text{round}(\max(0,\ \hat{y} - 6.90704),\ 3), \qquad \text{Upper} = \text{round}(\hat{y} + 6.90704,\ 3)$$

- Symmetric around $\hat{y}$ whenever $\hat{y} \ge 6.907\text{ kg}$ (constant width $13.814\text{ kg}$).
- Asymmetric and clipped to $0.000\text{ kg}$ whenever $\hat{y} < 6.907\text{ kg}$ (`100/690` Val rows, `77/690` Test rows).

---

## 4. Actual Validation & Test Interval Statistics (Current Method)

Evaluated on `v1.2.0-lgb` (`Val: 2025-10-01..2025-11-15, n=690`; `Test: 2025-11-16..2025-12-31, n=690`):

| Metric | Validation (`n=690`) | Test (`n=690`) |
|---|---:|---:|
| Residual Std (kg) | `3.492 kg` | `3.524 kg` |
| Residual Std (`log1p`) | `0.1501` | `0.1483` |
| **Overall Coverage (claimed 95%)** | **94.06%** | **95.22%** |
| Mean Interval Width | `13.660 kg` | `13.720 kg` |
| Median Interval Width | `13.814 kg` | `13.814 kg` |
| Clipped at `0.000 kg` | `100` rows (`14.5%`) | `77` rows (`11.2%`) |
| Width as % of Predicted Sales (Mean / Med / Max) | `115.6%` / `108.6%` / `253.0%` | `107.8%` / `95.2%` / `246.0%` |
| Coverage: Weekday / Weekend | `95.35%` / `90.77%` | `95.76%` / `93.85%` |
| Coverage: Non-Promo / Promo | `94.52%` / `88.24%` | `95.22%` / `95.24%` |
| Coverage: Non-Holiday / Holiday | `93.95%` / `95.56%` | `96.14%` / `90.83%` |
| **Coverage by Demand Level (Low / Med / High)** | **`100.0%` / `99.13%` / `83.04%`** | **`100.0%` / `99.57%` / `86.09%`** |

---

## 5. Product-Wise Test Set Interval Analysis (Current vs. Log-Space Conformal)

| Code | Vegetable | Mean Pred (kg) | Val Std (kg) | Test Std (kg) | Val `log1p` Std | Current Width (kg) | Current Rel % | Current Cov % | Log-Conformal 95% Width | Log-Conformal 95% Cov |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `P015` | Cauliflower | 6.21 | 1.190 | 1.283 | 0.1666 | 12.89 | 211.9% | **100.0%** | **4.35** | 89.1% |
| `P014` | Capsicum | 7.07 | 1.307 | 1.394 | 0.1729 | 13.48 | 194.0% | **100.0%** | **4.86** | 93.5% |
| `P008` | Green chilli | 7.86 | 1.289 | 1.499 | 0.1510 | 13.74 | 178.3% | **100.0%** | **5.34** | 93.5% |
| `P011` | Beetroot | 8.07 | 1.440 | 1.218 | 0.1430 | 13.74 | 173.3% | **100.0%** | **5.47** | 95.7% |
| `P013` | Leeks | 9.58 | 1.339 | 1.864 | 0.1383 | 13.81 | 148.5% | **100.0%** | **6.38** | 95.7% |
| `P012` | Ladies' fingers | 12.08 | 2.154 | 1.915 | 0.1692 | 13.81 | 116.5% | **100.0%** | **7.88** | 93.5% |
| `P009` | Cucumber | 13.63 | 2.036 | 2.058 | 0.1535 | 13.81 | 104.3% | **100.0%** | **8.82** | 97.8% |
| `P007` | Brinjal | 14.49 | 2.045 | 2.265 | 0.1481 | 13.81 | 98.4% | **100.0%** | **9.34** | 100.0% |
| `P006` | Beans | 16.50 | 3.212 | 2.717 | 0.1603 | 13.81 | 85.5% | **100.0%** | **10.55** | 97.8% |
| `P010` | Pumpkin | 18.16 | 2.644 | 2.563 | 0.1576 | 13.81 | 78.9% | **100.0%** | **11.55** | 95.7% |
| `P005` | Cabbage | 19.52 | 2.677 | 2.949 | 0.1513 | 13.81 | 72.2% | 97.8% | 12.36 | 97.8% |
| `P002` | Carrot | 23.01 | 2.569 | 3.719 | 0.1168 | 13.81 | 62.2% | 95.7% | 14.47 | 97.8% |
| `P003` | Red onion | 42.04 | 6.284 | 6.655 | 0.1348 | 13.81 | 33.5% | **80.4%** | 25.94 | **95.7%** |
| `P001` | Tomato | 43.55 | 7.297 | 7.376 | 0.1561 | 13.81 | 32.4% | **71.7%** | 26.85 | **95.7%** |
| `P004` | Potato | 51.96 | 6.042 | 4.583 | 0.1101 | 13.81 | 27.0% | **82.6%** | 31.92 | **100.0%** |

---

## 6. Root Causes Confirmed

**Confirmed Problems:**
1. **Additive kg-space interval applied to a `log1p`-trained model:** Errors scale proportionally with demand (`val_std` ranges from `1.19 kg` on Cauliflower to `7.30 kg` on Tomato), whereas `val_log_std` is nearly constant (`0.1101`–`0.1729`). Applying `±6.91 kg` in kg space grossly over-widens low-demand vegetables and under-covers high-demand vegetables.
2. **Test-set leakage in `residualStd`:** `metadata.json` (`3.524`) was computed on the Test split instead of Validation.
3. **Zero-clipping distortion:** `max(0, y_hat - 6.907)` clips `11.2%` of Test predictions (`14.5%` Val) to `0.000 kg`.

**Ruled Out:**
- **Not a frontend bug:** `forecasts/page.tsx` formats backend values accurately.
- **Not a LightGBM point-forecast accuracy issue:** Point WAPE is `11.38%`.

---

## 7. Comparison of Calibration Methods (Calibrated on Validation `n=690`, Evaluated on Test `n=690`)

| Method | Test Cov % | Mean Width (kg) | Median Width (kg) | Mean Rel Width % | Verdict |
|---|---:|---:|---:|---:|---|
| **A1. Global Normal 95% (`1.96 × val_std`)** | 95.22% | 13.602 | 13.689 | 106.9% | Fails low/high demand balance |
| **B1. Product Normal 95% (`n=46`/product)** | 93.77% | 11.500 | 8.537 | 63.6% | Unstable (`n=46` per product, assumes Gaussian kg errors) |
| **C1. Global Val Quantile 95%** | 95.94% | 15.907 | 15.950 | 125.6% | Even wider for low-demand items |
| **D1. Global Split Conformal 95%** | 96.96% | 15.670 | 15.930 | 121.9% | Constant width in kg; over-wide for small items |
| **D3. Demand-Scaled Split Conformal 95%** | 95.07% | 12.261 | 9.243 | 64.3% | Good, though symmetric in kg |
| **E1. Global Log-Space Normal 95% (`expm1`)** | 95.80% | 12.284 | 9.261 | 64.4% | Assumes Gaussian `log1p` residuals |
| **E3. Log-Space Split Conformal 95% (`expm1`)** | **95.94%** | **12.405** | **9.352** | **65.0%** | **Distribution-free, finite-sample guarantee, proportional, non-negative** |
| **E3. Log-Space Split Conformal 90% (`expm1`)** | **90.43%** | **10.252** | **7.729** | **53.8%** | **Best option if 90% operational intervals are desired** |

---

## 8. Recommended Method & Implementation Plan (For Future Approval)

**Recommendation:** **Validation-Only Log-Space Split Conformal Prediction (`E3`)** using `q95 = 0.2970` (or `q90 = 0.2465` if 90% intervals are preferred):
1. During metadata generation (`promote_v1_2_metadata.py`), compute nonconformity scores $s_i = |\log(1 + y_i) - \hat{z}_i|$ strictly on the **Validation set** (`n=690`, `2025-10-01`..`2025-11-15`), and store `conformalQuantileLog95` (`0.2970`) and `conformalQuantileLog90` (`0.2465`) in `metadata.json`.
2. In `ModelService.predict_one()` and `predict_batch()`, compute:
   - `lower_bound = round(max(0.0, np.expm1(raw_pred - q_log)), 3)`
   - `upper_bound = round(np.expm1(min(raw_pred + q_log, 15.0)), 3)`
3. **Fallback:** If `conformalQuantileLog95` is absent in `metadata.json` or `target_transformation != "log1p"`, fall back to `1.96 * val_residual_std`.
4. **UI Copy:** Label the range clearly as an **Estimated 95% Sales Range (statistical uncertainty band, not a guaranteed sales outcome)**.

---

## 9. Expected Benefits & Limitations

- **Benefits:** Eliminates `180%–246%` over-wide intervals on Cauliflower/Capsicum/Green Chilli (`12.9–13.7 kg` → `4.4–5.3 kg`), fixes `71.7%–82.6%` under-coverage on Tomato/Red Onion/Potato (`→ 95.7%–100.0%`), removes test-set leakage, and supports all 15 vegetables with `n=690` pooled calibration samples.
- **Limitations:** Assumes future forecast errors have a similar distribution (exchangeability) to the Validation period; because production 2026 forecasts currently rely on static 2024–2025 CSV lags (see [LIGHTGBM_TRAINING_AND_PREDICTION_DATA_SOURCE_AUDIT.md](file:///D:/Projects/AI%20FreshStock/docs/LIGHTGBM_TRAINING_AND_PREDICTION_DATA_SOURCE_AUDIT.md)), real-world shifts not reflected in static history can still fall outside the band.

---

## 10. Testing & Acceptance Criteria (When Implemented)

1. Validation-only calibration (`residualStd` / `conformalQuantileLog95` computed strictly on `Val`, zero Test leakage).
2. Test-set overall coverage within `[93%, 97%]` for 95% target, and per-product coverage `≥ 85%` across all 15 vegetables.
3. `0 <= lowerBoundKg <= forecastedQtyKg <= upperBoundKg` for all 15 products.
4. `pytest` and backend `vitest` pass with no regressions to point predictions (`forecastedQtyKg` unchanged).
