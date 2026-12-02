# AI FreshStock — Estimated Sales Range Calibration Implementation (`split-conformal-log-v1`)

**Date:** 2026-12-02  
**Model Preserved:** `v1.2.0-lgb` (LightGBM Regressor, 37 features, `log1p` target — no retraining, no weight changes, no feature pipeline changes)  
**Calibration Version:** `split-conformal-log-v1`

---

## 1. Implementation Summary

Replaced the global additive kg uncertainty margin (`± 1.96 × 3.524 = ± 6.907 kg`) with **validation-only Log-Space Split Conformal Prediction** based on [FORECAST_ESTIMATED_SALES_RANGE_CALIBRATION_AUDIT.md](file:///D:/Projects/AI%20FreshStock/docs/FORECAST_ESTIMATED_SALES_RANGE_CALIBRATION_AUDIT.md).

### 1.1 Backup & Validation-Only Calibration
- Backed up pre-change `metadata.json` to [ml-service/models/backups/v1.2.0-pre-conformal/metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/backups/v1.2.0-pre-conformal/metadata.json).
- Created [calibrate_conformal_v1_2.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/calibrate_conformal_v1_2.py), which evaluates nonconformity scores $s_i = |\log(1 + y_i) - \hat{z}_i|$ strictly on the chronological **Validation split** (`2025-10-01`..`2025-11-15`, `n=690`, zero Test or Train leakage) and computes `q95 = 0.297`.
- Stored explicit calibration fields in [metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/metadata.json) and [evaluation_report.json](file:///D:/Projects/AI%20FreshStock/ml-service/reports/evaluation_report.json):
  - `calibration_method`: `"split_conformal"`
  - `calibration_version`: `"split-conformal-log-v1"`
  - `calibration_split`: `"2025-10-01..2025-11-15"`
  - `calibration_sample_count`: `690`
  - `calibration_quantile`: `0.297`
  - `nominal_coverage`: `0.95`
  - `calibration_target_space`: `"log1p"`
  - `calibration_created_at`: ISO-8601 UTC timestamp

### 1.2 Shared Prediction Interval Logic (`ModelService`)
- Updated [model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py):
  - Added `_load_calibration_metadata()` with validation (`0 < q < 5.0`, finite) and safe fallback to `1.96 * residual_std` when missing or invalid.
  - Added a single shared `_compute_bounds(raw_pred, forecasted_qty)` helper called identically by both `predict_one()` and `predict_batch()`:
    - `lower = round(max(0.0, expm1(raw_pred - 0.297)), 3)`
    - `upper = round(expm1(min(raw_pred + 0.297, 15.0)), 3)`
  - Point predictions (`forecastedQtyKg`) and TreeSHAP explainability (`explain_one()`) remain completely unchanged.
- Updated [schemas.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/schemas.py) and [routes.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/api/routes.py) with backward-compatible optional `calibrationVersion` and `calibrationQuantile` fields.

### 1.3 Frontend Tooltip
- Updated [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L525-L526) keeping the **Estimated Sales Range** label and setting the tooltip to:  
  `"An estimated range around the predicted sales quantity. Actual sales may fall outside this range."`

---

## 2. Before vs. After Test Set Evaluation (`n = 690`, `2025-11-16`..`2025-12-31`)

*(Evaluated without tuning `q95` on Test; point predictions and `11.38%` WAPE unchanged.)*

| Metric | Old (`±6.907 kg` Additive) | New (`split-conformal-log-v1`, `q95=0.297`) |
|---|---:|---:|
| **Overall Test Coverage (95% nominal)** | `95.22%` | **`95.94%`** |
| **Mean Interval Width** | `13.720 kg` | **`12.405 kg`** |
| **Median Interval Width** | `13.814 kg` | **`9.352 kg`** |
| **Mean Relative Width (% of prediction)** | `107.8%` | **`65.0%`** |
| **Cauliflower (`P015`) Width / Coverage** | `12.89 kg` / `100.0%` | **`4.35 kg`** / `89.1%` |
| **Capsicum (`P014`) Width / Coverage** | `13.48 kg` / `100.0%` | **`4.86 kg`** / `93.5%` |
| **Tomato (`P001`) Width / Coverage** | `13.81 kg` / **`71.7%`** | `26.85 kg` / **`95.7%`** |
| **Red onion (`P003`) Width / Coverage** | `13.81 kg` / **`80.4%`** | `25.94 kg` / **`95.7%`** |
| **Potato (`P004`) Width / Coverage** | `13.81 kg` / **`82.6%`** | `31.92 kg` / **`100.0%`** |

---

## 3. Files Changed

- [ml-service/models/backups/v1.2.0-pre-conformal/metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/backups/v1.2.0-pre-conformal/metadata.json) *(backup)*
- [ml-service/scripts/calibrate_conformal_v1_2.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/calibrate_conformal_v1_2.py)
- [ml-service/models/metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/metadata.json)
- [ml-service/reports/evaluation_report.json](file:///D:/Projects/AI%20FreshStock/ml-service/reports/evaluation_report.json)
- [ml-service/src/schemas.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/schemas.py)
- [ml-service/src/api/routes.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/api/routes.py)
- [ml-service/src/model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py)
- [ml-service/tests/test_api.py](file:///D:/Projects/AI%20FreshStock/ml-service/tests/test_api.py)
- [frontend/src/app/(admin)/forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx)

---

## 4. Verification Results

- **ML Unit & API Tests (`pytest tests` in `ml-service`):** **17/17 passed** (including `test_health_reports_conformal_calibration`, `test_conformal_bounds_expm1_asymmetric_low_and_high_demand`, `test_batch_and_single_prediction_and_bounds_identical_and_deterministic`, and `test_missing_or_invalid_calibration_metadata_falls_back_safely`).
- **Backend Build (`npm --prefix backend run build`):** Passed (exit code `0`).
- **Backend Unit Tests (`npm --prefix backend test`):** Passed (`13` test files, `94/94` tests passed).
- **Frontend Production Build (`npm --prefix frontend run build`):** Passed (`33/33` routes compiled, exit code `0`).
- **Live ML Service (`http://127.0.0.1:8000`):**
  - `GET /health` → `modelVersion: "v1.2.0-lgb"`, `calibrationVersion: "split-conformal-log-v1"`, `calibrationQuantile: 0.297`.
  - `POST /v1/predict` (`P015`, `2026-12-04`) → `forecastedQtyKg: 8.903`, `lowerBoundKg: 6.358`, `upperBoundKg: 12.327`.
  - `POST /v1/predict` (`P001`, `2026-12-04`) → `forecastedQtyKg: 47.202`, `lowerBoundKg: 34.816`, `upperBoundKg: 63.87`.
  - Repeated single calls and `/v1/predict/batch` matched identically (`DETERMINISTIC: True`, `BATCH_MATCH: True`).

---

## 5. Limitations

- Split conformal prediction assumes exchangeability between the Validation period (`2025-10-01`..`2025-11-15`) and future forecast dates; real-world store shifts not present in the static 2024–2025 CSV reference history can still fall outside the estimated range.
- Existing historical `ForecastResult` rows in PostgreSQL retain their previously persisted bounds until a new forecast run is executed.
