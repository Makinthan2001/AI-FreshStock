# AI FreshStock — AI Model Status Always Showing Fallback Heuristic: Root Cause & Fix

**Date:** 2026-12-02  
**Symptom:** `/forecasts` continuously displayed **AI Model Status: `Fallback Heuristic` / `fallback-heuristic`** regardless of which forecast date was selected or how many times **Run Day-Ahead Forecast** was clicked.

---

## 1. Exact Root Cause

Two interacting issues caused this behavior:

1. **Old `2026-12-07` `fallback-heuristic` Record Had a Future `runDate` (`2026-12-07`):**
   - Earlier, during intermittent `ml-service` unavailability/timeouts, a `fallback-heuristic` run (`21487c63-9bba-4f67-8e7b-a01e62425def`, `225.000 kg`) was saved for `runDate = 2026-12-07T00:00:00.000Z` with `status = COMPLETED`.
2. **`getLatestForecastRun()` Ordered by `runDate` First Instead of `createdAt` ([forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L208-L212)):**
   - `getLatestForecastRun()` previously sorted by `orderBy: [{ runDate: 'desc' }, { createdAt: 'desc' }]`.
   - Meanwhile, clicking **Run Day-Ahead Forecast** in [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L143-L146) calls `runForecast({ targetDate })` and then immediately calls `fetchData()` → `GET /v1/forecasts/latest`.
   - Therefore, whenever a user selected `2026-12-03`, `2026-12-04`, `2026-12-05`, or `2026-12-06` and ran a valid `v1.2.0-lgb` forecast, `fetchData()` immediately fetched `GET /v1/forecasts/latest`, which returned the **old `2026-12-07` `fallback-heuristic` row** because `2026-12-07 > 2026-12-06`!

**Were old processes responsible?**
- Live port inspection (`netstat`) showed PID `27360` (`:8000`), PID `31172` (`:4000`), and PID `10588` (`:3000`) were running `v1.2.0-lgb` (`37` features, `healthy`); the persistent `Fallback Heuristic` display on earlier dates was caused by `getLatestForecastRun()` returning `runDate = 2026-12-07` (`21487c63...`) over newer runs for `2026-12-03`–`2026-12-06`.

---

## 2. Fix Implemented

- **Modified [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L208-L212):**
  - Updated `getLatestForecastRun()` to `where: { status: ForecastRunStatus.COMPLETED }` and `orderBy: { createdAt: 'desc' }`, so `GET /v1/forecasts/latest` always returns the **most recently generated successful forecast run** rather than an older `fallback-heuristic` run that happened to have a further-out `runDate`.
- **Preserved all historical `ForecastRun` records** (`21487c63...` was NOT deleted or altered), `ML_SERVICE_TIMEOUT_MS = 15000`, strict payload validation, and `FAILED` run auditing (`modelVersion: 'ml-unavailable'`, 0 results).

---

## 3. Live Verification & Test Results

1. **ML Service Health (`GET http://localhost:8000/health`):**
   - `status: "healthy"`, `modelLoaded: true`, `modelVersion: "v1.2.0-lgb"`, `featuresCount: 37`.
2. **Forecast for `2026-12-07` (Repeated Twice for Determinism):**
   - Run 1 (`d8c784bb-6a8c-4124-b64a-ca686d12d8c1`): `v1.2.0-lgb`, `15` products, **`282.414 kg`**.
   - Run 2 (`01e4497a-b9a0-4599-8714-f7a87477cf8e`): `v1.2.0-lgb`, `15` products, **`282.414 kg`** (`deterministic = True`).
3. **Earlier Date Ordering Check (`2026-12-03` after `2026-12-07`):**
   - `POST /v1/forecasts/run` (`2026-12-03`) created `21e51a1f-21e7-4d2a-b320-ebd3b50c470c` (`v1.2.0-lgb`, `292.324 kg`).
   - `GET /v1/forecasts/latest` returned **`21e51a1f...` (`2026-12-03`, `v1.2.0-lgb`)** instead of reverting to an older `2026-12-07` record.
4. **ML Service Offline Test (Port `8000` Stopped):**
   - `POST /v1/forecasts/run` returned **`503 Service Unavailable`** (`ML service is currently unavailable for batch prediction...`).
   - PostgreSQL recorded `3291a3e8-d886-434b-b4e3-b6ee27c6da7a` with `status = FAILED`, `modelVersion = ml-unavailable`, `result_count = 0` (no `225 kg` heuristic prediction generated).
   - `GET /v1/forecasts/latest` continued returning `21e51a1f...` (`v1.2.0-lgb`, `COMPLETED`).
5. **ML Service Restarted & Re-verified:**
   - Restarted `ml-service` (`127.0.0.1:8000`) with optimized `pipeline.py` & `model_loader.py`, and verified new `v1.2.0-lgb` forecast succeeds.
6. **Backend Build & Unit Tests:**
   - `npm --prefix backend run build` → **Passed** (exit code 0)
   - `npm --prefix backend test` → **Passed** (`12` test files, `88/88` tests passed)

---

## 4. Exact Commands to Restart All Three Services (If Needed Manually)

```powershell
# 1. ML Service (FastAPI on port 8000)
cd "D:\Projects\AI FreshStock\ml-service"
.\.venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000

# 2. Backend (NestJS on port 4000)
cd "D:\Projects\AI FreshStock\backend"
npm run start:dev

# 3. Frontend (Next.js on port 3000)
cd "D:\Projects\AI FreshStock\frontend"
npm run dev
```
