# AI FreshStock — LightGBM `v1.2.0-lgb` Production Deployment Readiness Audit

**Audit Date:** 2026-12-01  
**Audit Mode:** Strictly Read-Only (no production files, `pipeline.py`, `model_loader.py`, `model.joblib`, FastAPI, NestJS, or Next.js files were modified).  
**Production Model:** `v1.0.0-lgb` (`ml-service/models/model.joblib`, 24 features, Test WAPE `12.74%`)  
**Candidate Model:** `v1.2.0-lgb` (`ml-service/models/experiments/model_v1_2_0_lgb.joblib`, 37 features, `log1p` target, Test WAPE `11.38%`)

---

## 1. Deployment Readiness Status

**FINAL RECOMMENDATION: `NOT READY` FOR DIRECT DROP-IN REPLACEMENT (READY AFTER 4 TARGETED CODE UPDATES IN `ml-service`)**

`v1.2.0-lgb` **cannot** be deployed by simply copying `model_v1_2_0_lgb.joblib` over `model.joblib`. Doing so would immediately crash inference (`ValueError`) and corrupt `/v1/evaluation` and TreeSHAP outputs. However, **zero changes are needed in NestJS or Next.js** once the 4 blockers inside `ml-service` are updated and tested.

---

## 2. Critical Blockers Verified

1. **Feature Count & Schema Mismatch (`24` vs `37` features) — `CRITICAL`:**
   - Current `ml-service/src/features/pipeline.py` generates `24` features (`FEATURE_COLUMNS`), whereas `v1.2.0-lgb` requires `37` features (`n_features_in_ = 37`).
   - Verified in Python: passing the current 24-feature vector to `v1.2.0-lgb` raises `ValueError: train and valid dataset categorical_feature do not match`.
2. **Categorical Dtype Requirement (`product_idx`, `holiday_type`) — `CRITICAL`:**
   - `v1.2.0-lgb` was trained with `categorical_feature=["product_idx", "holiday_type"]`.
   - Verified in Python: passing `int` instead of `pd.Categorical(..., categories=...)` raises `ValueError: train and valid dataset categorical_feature do not match`.
3. **Missing `np.expm1()` Inverse Transformation in `model_loader.py` — `CRITICAL`:**
   - Current `ModelService.predict_one()` returns `float(self.model.predict(features_df)[0])` directly.
   - Verified in Python (`P001` on `2025-12-20`): raw `v1.2.0-lgb` output is `4.0736` (`log1p` space), whereas `np.expm1(4.0736)` is **`57.766 kg`**. Without `np.expm1()`, predictions would be ~14× too small.
4. **TreeSHAP `log1p` Space & Missing `FEATURE_LABELS` (`explain_one`) — `HIGH`:**
   - Verified in Python: `m12.predict(vec37, pred_contrib=True)` returns `base_value = 2.7554` and `sum(contribs) = 1.3182` (`base + sum = 4.0736` in `log1p` space, **not** `57.766 kg`).
   - `model_loader.py` iterates `FEATURE_COLUMNS` (24 items) and lacks human-readable `FEATURE_LABELS` for the 13 new features (`holiday_type`, `is_pre_holiday`, `is_post_holiday`, `holiday_x_promo`, `dow_sin/cos`, `month_sin/cos`, `doy_sin/cos`, `price_change_7d`, `lag_3`, `ewm_mean_7`).
5. **Metadata Schema Missing `/v1/evaluation` Keys — `HIGH`:**
   - `metadata_v1_2_0_lgb.json` currently lacks `trainDates`, `testDates`, `testMetrics`, `baselineComparison`, and `residualStd` required by `GET /v1/evaluation` (`EvaluationMetricsResponse`) and `ModelService.load()` (95% confidence bounds).

---

## 3. Feature Parity, Warm-Up & Leakage Checks

- **Training/Inference Parity:** Verified (`atol=1e-6`) across all 37 features between `build_combined_feature_matrix()` and `extract_single_feature_vector_v1_2()` in `ml-service/scripts/experiment_v1_2_combined.py`.
- **Warm-Up & Future Leakage:**
  - All lag/rolling/EWM features use `.shift(1)` per product (`compute_past_only_features_v1_2`).
  - Training excludes the initial 28-day warm-up (`2024-01-01`–`2024-01-28`), and `extract_single_feature_vector_v1_2` enforces `len(prod_hist) >= 28` (no `.bfill()`).
  - Note for post-2025 dates (`targetDate > 2025-12-31`): production `pipeline.py` falls back to `tail(30)` of `daily_demand.csv` when no rows exist for `date < targetDate` (unless live PostgreSQL sales are synced).
- **Non-Negativity & Invalid Values:** `np.expm1(raw_pred)` with `max(0.0, ...)` guarantees non-negative `kg` predictions; `np.isfinite()` guard should be added before `expm1` to prevent overflow on extreme inputs.

---

## 4. API, Backend & Frontend Compatibility

| Layer | Contract / Component | Compatible With `v1.2.0-lgb`? | Changes Required? |
|---|---|---|---|
| **FastAPI Schemas** (`schemas.py`, `routes.py`) | `PredictResponse`, `BatchPredictResponse`, `EvaluationMetricsResponse`, `ExplainResponse`, `GlobalExplainResponse` | **Yes** (once `model_loader.py` & `metadata.json` populate exact fields) | **No** |
| **NestJS ML Client & Service** (`ml-client.service.ts`, `forecasts.service.ts`) | Calls `/v1/predict/batch`, `/v1/evaluation`, `/v1/explain` via `X-Internal-Key` | **Yes** (passes `modelVersion` dynamically, saves `ForecastRun`/`ForecastResult`) | **No** |
| **Next.js Forecast Page** (`forecasts/page.tsx`) | Displays `WAPE`, `MAE`, `RMSE`, `modelVersion`, table, **Why?** TreeSHAP modal | **Yes** (reads all metrics & labels dynamically from API) | **No** |

---

## 5. Required Changes Before Deployment

1. **Update `ml-service/src/features/pipeline.py`:** Port the unified 37-feature `compute_past_only_features_v1_2` + categorical `product_idx` / `holiday_type` logic (with `tail(60)` fallback for post-2025 dates).
2. **Update `ml-service/src/model_loader.py`:**
   - Apply `np.expm1()` when `metadata.get("targetTransform") == "log1p"` (with `max(0.0, ...)`).
   - Map `TreeSHAP` `log1p` attributions proportionally to `kg` space (or document log-space attribution) so `baseValueKg + sum(contributions) ≈ forecastedQtyKg`, and add the 13 new entries to `FEATURE_LABELS`.
   - Compute 95% confidence bounds cleanly (`residualStd` in `kg` space from `metadata.json`).
3. **Update Training Script (`train.py`) & `metadata.json`:** Ensure `train.py` outputs all keys required by `EvaluationMetricsResponse` (`trainDates`, `testDates`, `testMetrics`, `baselineComparison`, `residualStd`, `targetTransform: "log1p"`).
4. **Add Integration Tests:** Expand `ml-service/tests/test_features.py` and `test_api.py` to assert 37-feature parity, categorical dtypes, `expm1` range (`5–80 kg` rather than `1–5`), and `/v1/evaluation` + `/v1/explain` schema validity.

---

## 6. Rollback Strategy

- Keep a backup copy of `v1.0.0-lgb` (`model_v1_0_0_lgb.joblib` + `metadata_v1_0_0_lgb.json`) before promoting `v1.2.0-lgb`.
- Because FastAPI, NestJS, and Next.js schemas remain 100% unchanged, rolling back only requires restoring the `v1.0.0-lgb` artifact + `pipeline.py`/`model_loader.py` commit and restarting `ml-service` (`:8000`).

---

## 7. Executed Test Results

- `ml-service\.venv\Scripts\python.exe "C:\Users\mahin\.gemini\antigravity\brain\a3b41c40-7d71-4df5-8826-aee50a6bdfc4\scratch\readiness_audit_v1_2.py"` → **Passed** (exit code 0; verified 24-feature failure, categorical requirement, `expm1` transform, `log1p` TreeSHAP space, and missing metadata keys).
- `Push-Location ml-service; .\.venv\Scripts\python.exe -m pytest tests; Pop-Location` → **Passed** (`12/12` existing `ml-service` tests passed).
- `npm --prefix backend test -- src/modules/forecasts/forecasts.service.spec.ts` → **Passed** (`3/3` backend `ForecastsService` unit tests passed).
