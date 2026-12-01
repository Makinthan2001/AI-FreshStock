# AI FreshStock — AI Model Status `v1.2.0-lgb` Fix Report

**Date:** 2026-12-01  
**Target Issue:** After restarting `ml-service` with `v1.2.0-lgb`, **Forecast Accuracy** displayed `v1.2.0-lgb` (`11.38%`, `2.252 kg`, `3.530 kg`), while **AI Model Status** still displayed `Active v1.0.0-lgb`.

---

## 1. Root Cause & Code Inspection

1. **Stored Historical `ForecastRun` in PostgreSQL:**
   - **AI Model Status** in [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L406-L418) renders `latestRun.modelVersion` returned by `GET /v1/forecasts/latest` ([forecasts.controller.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.controller.ts#L42-L46)).
   - Before this fix, the most recent `ForecastRun` row in PostgreSQL was `f946a812-def3-4c75-b936-b7e93fd68926` (`runDate = 2026-11-26T00:00:00.000Z`, `modelVersion = v1.0.0-lgb`, `createdAt = 2026-11-24T10:18:17.683Z`).
2. **Tie-Breaking Improvement in `ForecastsService.getLatestForecastRun()`:**
   - [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L183-L186) previously used `orderBy: { runDate: 'desc' }` without `createdAt: 'desc'`, which could return an older `ForecastRun` if two runs shared the same `runDate`.
   - Updated to `orderBy: [{ runDate: 'desc' }, { createdAt: 'desc' }]`.
3. **No Manual DB Edits / No Historical Deletions / No Hardcoding:**
   - All historical `ForecastRun` records (`v1.0.0-lgb` and `fallback-heuristic`) were preserved untouched.

---

## 2. Live Forecast Execution Evidence (Frontend → NestJS → FastAPI → PostgreSQL)

Executed a real forecast run for `targetDate = "2026-12-02"` via `POST http://localhost:4000/v1/forecasts/run` against the running `v1.2.0-lgb` FastAPI service (`http://localhost:8000`):

- **New `ForecastRun` ID:** `28d4e400-95b7-4191-b6f7-8f5df85974ad`
- **`modelVersion`:** `v1.2.0-lgb`
- **`runDate`:** `2026-12-02T00:00:00.000Z`
- **`startedAt`:** `2026-12-01T13:16:24.016Z`
- **Products Forecasted:** `15` active vegetables (`totalForecastKg = 279.393 kg`)
- **Live `GET /v1/forecasts/latest` Verification:**
  - Status `200 OK`
  - Returned `id: "28d4e400-95b7-4191-b6f7-8f5df85974ad"`, `modelVersion: "v1.2.0-lgb"`, `runDate: "2026-12-02T00:00:00.000Z"`
- **Live `GET /v1/forecasts/evaluation` Verification:**
  - Status `200 OK`
  - Returned `modelVersion: "v1.2.0-lgb"`, `testMetrics: { mae: 2.252, rmse: 3.53, wape: 11.38 }`

---

## 3. Files Changed & Test Results

- **Modified:** [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L183-L186) (`orderBy: [{ runDate: 'desc' }, { createdAt: 'desc' }]`)
- **Commands Run:**
  - `npm --prefix backend run build` → **Passed** (exit code 0)
  - `npm --prefix backend test` → **Passed** (`11` test files, `84/84` tests passed)
  - `run_live_forecast_e2e.py` (authenticated `POST /v1/forecasts/run` + `GET /v1/forecasts/latest` + `GET /v1/forecasts/evaluation`) → **Passed** (exit code 0)
  - `check_forecast_db.cjs` (PostgreSQL `ForecastRun` table check) → **Passed** (confirmed new `v1.2.0-lgb` row at top, historical rows intact)
- **Manual Browser Step:** Refresh `http://localhost:3000/forecasts` in Chrome — **AI Model Status** will now display **`Active v1.2.0-lgb`** alongside **Forecast Accuracy** (`v1.2.0-lgb`, `11.38%`, `2.252 kg`, `3.530 kg`).
