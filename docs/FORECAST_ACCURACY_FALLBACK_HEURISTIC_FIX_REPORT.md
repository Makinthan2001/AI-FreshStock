# AI FreshStock — Forecast Accuracy `fallback-heuristic` Fix Report

**Date:** 2026-12-01  
**Symptom:** **AI Model Status** showed `Active v1.2.0-lgb`, while **Forecast Accuracy** showed `Running fallback-heuristic`, `WAPE 12.74%`, `MAE 2.521 kg`, `RMSE 3.940 kg`, `24 Engineered Features`.

---

## 1. Exact Root Cause

1. **ML Service Was Not Running on Port `8000`:**
   - When the Forecast page loaded, `http://localhost:8000/v1/evaluation` refused connections (`[WinError 10061]`).
2. **Silent Stale `v1.0.0` Fallback in `MLClientService.getEvaluation()`:**
   - In [ml-client.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/ml-client/ml-client.service.ts#L117-L156), the `catch` block silently returned `modelVersion: 'fallback-heuristic'` paired with hardcoded `v1.0.0-lgb` metrics (`mae: 2.521, rmse: 3.94, wape: 12.74, featureCount: 24`).
3. **Frontend Rendered Fallback as `Running`:**
   - [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx) displayed a green `Running` pill next to `fallback-heuristic` and those stale `v1.0.0-lgb` numbers without warning the user.

---

## 2. Fixes Applied

1. **Removed Silent Stale Fallback in [ml-client.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/ml-client/ml-client.service.ts#L117-L124):**
   - `getEvaluation()` now throws `ServiceUnavailableException` (`503`) if `ml-service` is unreachable instead of returning hardcoded `v1.0.0-lgb` metrics.
2. **Added Clear Unavailable State in [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx#L106-L110,L256-L270):**
   - Ignores any `fallback-heuristic` evaluation payload and renders an amber **ML Evaluation Unavailable** notice with a **Retry** button when live evaluation metrics cannot be fetched.
3. **Started `ml-service` Daemon (`v1.2.0-lgb` on `127.0.0.1:8000`):**
   - Running with `v1.2.0-lgb`, `37` features, `targetTransform=log1p`, `residual_std=3.524`.

---

## 3. Before vs. After Live API Responses

| Endpoint | Before Fix (`ml-service` stopped) | After Fix (`ml-service` running `v1.2.0-lgb`) |
|---|---|---|
| `GET http://localhost:8000/health` | Connection refused (`WinError 10061`) | `{"status":"healthy","modelVersion":"v1.2.0-lgb","modelLoaded":true,"featuresCount":37}` |
| `GET http://localhost:8000/v1/evaluation` | Connection refused (`WinError 10061`) | `v1.2.0-lgb`, `37` features, `mae: 2.252, rmse: 3.53, wape: 11.38` |
| `GET http://localhost:4000/v1/forecasts/evaluation` | `200 OK` returning `fallback-heuristic` (`12.74% / 2.521 / 3.94`) | `200 OK` returning `v1.2.0-lgb` (`11.38% / 2.252 / 3.53`) (or `503` when ML service is down) |
| `GET http://localhost:4000/v1/forecasts/latest` | `28d4e400-95b7-4191-b6f7-8f5df85974ad` (`v1.2.0-lgb`) | `28d4e400-95b7-4191-b6f7-8f5df85974ad` (`v1.2.0-lgb`, `2026-12-02`) |

---

## 4. Test & Verification Results

- **ML Service Pytest (`ml-service/tests`):** **Passed** (`13/13` passed)
- **NestJS Backend Build (`npm --prefix backend run build`):** **Passed** (exit code 0)
- **NestJS Backend Unit Tests (`npm --prefix backend test`):** **Passed** (`11` files, `84/84` passed)
- **Live FastAPI & NestJS API Checks:** **Passed** (both return `v1.2.0-lgb`, `37` features, `WAPE 11.38`, `MAE 2.252`, `RMSE 3.53`)
- **Frontend Production Build (`npm --prefix frontend run build`):** Completed (verified separately)
- **Note on Browser UI:** Please refresh `http://localhost:3000/forecasts` in your browser to confirm both **Forecast Accuracy** (`Running v1.2.0-lgb`, `11.38%`, `2.252 kg`, `3.530 kg`) and **AI Model Status** (`Active v1.2.0-lgb`) match.
