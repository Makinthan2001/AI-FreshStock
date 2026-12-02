# AI FreshStock — Forecast Silent Fallback & ML Batch Timeout Fix Report

**Date:** 2026-12-02  
**Scope:** Permanently resolve `225.000 kg` silent `fallback-heuristic` forecasts and optimize ML batch prediction latency without altering `v1.2.0-lgb` model weights, 37-feature design, or historical DB records.

---

## 1. Confirmed Root Cause

1. **`MLClientService.predictBatch()` (`backend/src/lib/ml-client/ml-client.service.ts`):**
   - Previously used a tight `4,000 ms` `AbortController` timeout and caught any timeout/connection error by silently returning `heuristicFallbackSingle()` (`15.000 kg × 15 products = 225.000 kg`, `modelVersion: 'fallback-heuristic'`).
2. **`ForecastsService.runDayAheadForecast()` (`backend/src/modules/forecasts/forecasts.service.ts`):**
   - Persisted `fallback-heuristic` results with `status: COMPLETED`, making failed/timed-out ML calls appear as normal completed forecasts in the UI.
3. **ML Batch Feature Extraction (`ml-service/src/features/pipeline.py` & `model_loader.py`):**
   - `predict_batch()` previously looped `predict_one()` 15 times, repeatedly running `pd.to_datetime()` across the 10,965-row historical dataframe and invoking `model.predict()` 15 separate times.

---

## 2. Files Modified

| File | Summary of Changes |
|---|---|
| [pipeline.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/features/pipeline.py) | Added `prepare_reference_cache()` (pre-parses all `date` columns and indexes per-product/weather/market/holiday lookups once) and `extract_single_feature_vector_cached()` (`tail(60)` slice per product). |
| [model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py) | Built `self.reference_cache` once in `load()`; updated `predict_batch()` to build a 15-row `DataFrame` and run a single vectorized `self.model.predict(batch_df)` call. |
| [env.validation.ts](file:///D:/Projects/AI%20FreshStock/backend/src/config/env.validation.ts) | Added configurable `ML_SERVICE_TIMEOUT_MS` (default `15000` ms). |
| [ml-client.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/ml-client/ml-client.service.ts) | Replaced `4000 ms` timeout with configurable `ML_SERVICE_TIMEOUT_MS` (`15000 ms`), added timing + `modelVersion` logging, added strict response validation (`validatePredictItem`), and removed silent `15.0 kg` fallback (throws `GatewayTimeoutException`, `ServiceUnavailableException`, or `BadGatewayException`). |
| [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts) | Records `ForecastRunStatus.FAILED` (`modelVersion: 'ml-unavailable'`, 0 results) + `RUN_FORECAST_FAILED` audit log on ML failure and re-throws; `getLatestForecastRun()` filters `status: ForecastRunStatus.COMPLETED`. |
| [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx) | Displays amber **`Fallback Heuristic`** warning badge when viewing any historical `fallback-heuristic` run (never labeled `Active`), plus distinct `FAILED` / `fallback-heuristic` status pills in Previous Forecast Runs. |
| [ml-client.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/ml-client/ml-client.service.spec.ts) | Added unit tests verifying valid `v1.2.0-lgb` batch, `GatewayTimeoutException` on timeout, `ServiceUnavailableException` when offline, and `BadGatewayException` on invalid/`fallback-heuristic` payloads. |

---

## 3. Performance Before vs. After & Timeout Justification

| Metric | Before Optimization | After Optimization | Notes |
|---|---:|---:|---|
| Python `ModelService.predict_batch()` (15 products) | `455.7 ms` | **`153.9 ms`** | **~3.0× faster**; identical output (`331.518 kg` on `2026-12-06`) |
| End-to-End NestJS `POST /v1/forecasts/run` (15 products + DB tx) | >4,000 ms on load spikes | **`502–619 ms`** | Measured live across 3 consecutive runs |

- **Timeout Selection Justification (`ML_SERVICE_TIMEOUT_MS = 15000`):** Measured batch execution is ~154 ms in Python (~500–620 ms end-to-end through NestJS + PostgreSQL). Setting a configurable `15,000 ms` timeout provides ~25× headroom over typical end-to-end latency to absorb cold-start/GC spikes while still failing within 15 seconds if FastAPI hangs.

---

## 4. Fallback & Database Behavior (Before vs. After)

- **Before:** Timeout/offline `predictBatch()` silently returned `15.000 kg × 15 = 225.000 kg` (`fallback-heuristic`) and saved it as `COMPLETED`.
- **After:** Timeout/offline/invalid ML calls throw `504` / `503` / `502`, record a `ForecastRunStatus.FAILED` audit run (`0` `ForecastResult` rows), preserve all historical runs untouched, and surface a clear error banner in `/forecasts`.
- **Database Schema Changes:** None required (`ForecastRunStatus.FAILED` already existed in `backend/prisma/schema.prisma`).

---

## 5. Test & Verification Results

- **ML Service Pytest (`ml-service/tests`):** **Passed** (`13/13` passed, including batch/single-row 37-feature parity and TreeSHAP tests)
- **Backend Build (`npm --prefix backend run build`):** **Passed** (exit code 0)
- **Backend Unit & DB Constraint Tests (`npm --prefix backend test`):** **Passed** (`12` files, `88/88` passed, including `ml-client.service.spec.ts` timeout/offline/invalid-payload tests)
- **Frontend Production Build (`npm --prefix frontend run build`):** **Passed** (exit code 0; TypeScript and all `33/33` routes compiled)
- **Live E2E Reproducibility (`phase5_verify.py` via `POST /v1/forecasts/run`):**
  - `2026-12-03` Run 1: `292.324 kg` (`v1.2.0-lgb`, `618.8 ms`, 15 products)
  - `2026-12-03` Run 2: `292.324 kg` (`v1.2.0-lgb`, `525.3 ms`, 15 products)
  - `2026-12-03` Run 3: `292.324 kg` (`v1.2.0-lgb`, `502.1 ms`, 15 products)
  - `2026-12-04`: `319.591 kg` (`v1.2.0-lgb`, 15 products)
  - `2026-12-05`: `364.724 kg` (`v1.2.0-lgb`, 15 products)

---

## 6. Remaining Limitations

- **Restart Running Services to Load New Code:** If your `ml-service` (`:8000`) or `backend` (`:4000`) terminal process was started before these edits and is not running with `--reload` / `--watch`, restart it so the in-memory server picks up the optimized `pipeline.py` / `ml-client.service.ts`.
- **Historical `2026-12-07` `fallback-heuristic` Record:** Because historical DB records were preserved untouched, `GET /v1/forecasts/latest` returns the earlier `2026-12-07` `fallback-heuristic` run (`21487c63...`) until you run a new `v1.2.0-lgb` forecast for `2026-12-07`; the UI now clearly flags that historical record as **`Fallback Heuristic`** with a warning instead of `Active`.
