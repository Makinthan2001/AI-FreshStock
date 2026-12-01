# AI FreshStock — Forecast UI `v1.2.0-lgb` Model Version Fix Report

**Date:** 2026-12-01  
**Scope:** Root-cause investigation and fix for why `/forecasts` still displayed `v1.0.0-lgb` (`WAPE 12.7%`, `MAE 2.52 kg`, `RMSE 3.94 kg`) after promoting `v1.2.0-lgb`.

---

## 1. Root Cause Analysis

1. **Stale In-Memory ML Service Process (Primary Cause):**
   - `GET http://localhost:8000/health` confirmed the running Uvicorn process (PID `4260`) had **not** been restarted after promoting `v1.2.0-lgb` and was still serving the old in-memory `ModelService` singleton (`"modelVersion": "v1.0.0-lgb"`, `"featuresCount": 24`).
2. **Stored PostgreSQL `ForecastRun` for `AI Model Status`:**
   - The **AI Model Status** indicator on `/forecasts` reads `latestRun.modelVersion` from `GET /v1/forecasts/latest` (the latest `ForecastRun` row in PostgreSQL). Until a new **Run Day-Ahead Forecast** is executed after restarting `ml-service`, `latestRun` continues showing the previously stored `v1.0.0-lgb` run.
3. **Decimal Precision Rounding in Frontend (`forecasts/page.tsx`):**
   - `forecasts/page.tsx` formatted `wape.toFixed(1)`, `mae.toFixed(2)`, and `rmse.toFixed(2)`, which would display `11.4%`, `2.25 kg`, `3.53 kg` instead of `11.38%`, `2.252 kg`, `3.530 kg`.
4. **No Hardcoded `v1.0.0-lgb` in Production Path:**
   - Verified via workspace search that neither `forecasts.service.ts` nor `forecasts/page.tsx` hardcodes `v1.0.0-lgb`; both read dynamically from FastAPI `/v1/evaluation` and `/v1/predict/batch` (with `MLClientService` only falling back when `ml-service` is unreachable).

---

## 2. Actions & Files Changed

1. **Restarted ML Service (`127.0.0.1:8000`):**
   - Stopped stale PID `4260` and launched `ml-service\.venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000` (PID `9612`), loading `v1.2.0-lgb` (`log1p`, `residual_std = 3.524 kg`, `2024_2025_combined` reference data).
2. **Updated Metric Precision in [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L288-L335):**
   - Updated `WAPE` display to `.toFixed(2)` (`11.38%`) and `MAE`/`RMSE` displays to `.toFixed(3)` (`2.252 kg`, `3.530 kg`) while keeping the historical synthetic test data disclaimer intact.

---

## 3. API Response Before vs. After

| Endpoint | Before Restart (PID `4260`) | After Restart (PID `9612`) |
|---|---|---|
| `GET /health` | `{"status":"healthy","modelVersion":"v1.0.0-lgb","modelLoaded":true,"featuresCount":24}` | `{"status":"healthy","modelVersion":"v1.2.0-lgb","modelLoaded":true,"featuresCount":37}` |
| `GET /v1/evaluation` | `v1.0.0-lgb`, 24 features, `WAPE 12.74%`, `MAE 2.521`, `RMSE 3.94` | `v1.2.0-lgb`, 37 features, `WAPE 11.38%`, `MAE 2.252`, `RMSE 3.53` |
| `POST /v1/predict` (`P001`, `2026-12-02`) | N/A (old model) | `forecastedQtyKg: 46.276`, `lowerBoundKg: 39.369`, `upperBoundKg: 53.183`, `modelVersion: "v1.2.0-lgb"` |
| `POST /v1/explain` (`P001`, `2026-12-02`) | N/A (old model) | `LightGBM TreeSHAP (log1p-to-kg proportional attribution)`, `baseValueKg: 14.727`, `forecastedQtyKg: 46.276` |

---

## 4. Test & Verification Results

- **Live ML Service Checks (`check_live_ml.py`):** **Passed** (exit code 0; verified `/health`, `/v1/evaluation`, `/v1/predict`, `/v1/explain` all return `v1.2.0-lgb`).
- **ML Service Pytest (`tests/test_api.py`, `tests/test_features.py`):** **Passed** (`13/13` tests passed).
- **NestJS Backend Tests (`npm --prefix backend test`):** **Passed** (`11` test files, `84/84` tests passed).
- **Next.js Frontend Build (`npm --prefix frontend run build`):** **Passed** (exit code 0; TypeScript and all `33/33` routes compiled).
- **Live Browser Automation Check:** **Blocked** — `browser` subagent could not attach to Chrome (`ENOENT: DevToolsActivePort not found`). Manual refresh + **Run Day-Ahead Forecast** in Chrome is required to confirm UI rendering and update `latestRun` in PostgreSQL to `v1.2.0-lgb`.
