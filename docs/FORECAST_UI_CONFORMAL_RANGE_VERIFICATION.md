# AI FreshStock — Conformal Sales Range UI Verification Report

**Date:** 2026-12-02  
**Mode:** Strictly Read-Only (no code, metadata, database records, or configuration modified)

---

## 1. Root Cause Summary

The Forecast UI displays the old wide/zero-clipped ranges (e.g., `12.79 – 26.61 kg`, `8.98 – 22.79 kg`, `0.58 – 14.40 kg`, `0.00 – 13.24 kg`) **solely because of old persisted forecast data** in PostgreSQL—**not** a frontend cache, backend mapping bug, or ML calculation bug:

1. **Latest `COMPLETED` `ForecastRun` Predates Conformal Deployment:**
   - Latest DB `ForecastRun`: `6d923832-9d07-401f-bab7-61ea8526b9f3` (`runDate = 2026-12-04T00:00:00.000Z`, `modelVersion = v1.2.0-lgb`, `status = COMPLETED`).
   - Run `createdAt`: **`2026-12-02T06:38:42.128Z`** (`12:08:42 IST`).
   - Conformal calibration (`calibration_created_at` in `metadata.json`): **`2026-12-02T07:22:03.208Z`** (`12:52:03 IST`) — **43 minutes later**.
2. **Backend & Frontend Simply Display Persisted Run `6d923832-...`:**
   - `GET /v1/forecasts/latest` returns `6d923832-...` verbatim from PostgreSQL, and `/forecasts` formats `lowerBoundKg.toFixed(2) – upperBoundKg.toFixed(2)` verbatim.
3. **Live ML Service Already Returns New Conformal Bounds:**
   - `GET http://localhost:8000/health` confirms `calibrationVersion: "split-conformal-log-v1"`, `calibrationQuantile: 0.297`.
   - Calling `POST http://localhost:8000/v1/predict/batch` with the exact same 15 products, `targetDate = 2026-12-04`, and DB `sellingPrice` returns identical `forecastedQtyKg` values and the new conformal bounds (e.g., Cauliflower `4.445–8.863 kg`, Capsicum `5.308–10.426 kg`).
4. **Zero Lower Bound on Cauliflower (`0.00 kg – 13.24 kg`):**
   - Caused by the **old** additive formula `max(0, 6.329 - 6.907) = 0.000 kg` persisted at `06:38:42Z`. Under `split-conformal-log-v1`, Cauliflower's raw `log1p` prediction is `log1p(6.329) = 1.9918`, so `expm1(1.9918 - 0.297) = 4.445 kg` (no zero clipping).

---

## 2. Product-by-Product Comparison (`targetDate = 2026-12-04`, Run `6d923832-9d07-401f-bab7-61ea8526b9f3`)

| Product | Prediction (kg) | ML API Lower | ML API Upper | DB Lower | DB Upper | UI Range (2 dec.) | Calibration Version |
|---|---:|---:|---:|---:|---:|---|---|
| Beans (`P006`) | 19.700 | 14.381 | 26.858 | 12.793 | 26.607 | `12.79 kg – 26.61 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Beetroot (`P011`) | 9.659 | 6.920 | 13.345 | 2.752 | 16.566 | `2.75 kg – 16.57 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Brinjal (`P007`) | 15.886 | 11.547 | 21.725 | 8.979 | 22.793 | `8.98 kg – 22.79 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Cabbage (`P005`) | 23.542 | 17.236 | 32.029 | 16.635 | 30.449 | `16.64 kg – 30.45 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Capsicum (`P014`) | 7.490 | 5.308 | 10.426 | 0.583 | 14.397 | `0.58 kg – 14.40 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Carrots (`P002`) | 25.358 | 18.585 | 34.473 | 18.451 | 32.265 | `18.45 kg – 32.27 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Cauliflower (`P015`) | 6.329 | 4.445 | 8.863 | 0.000 | 13.236 | `0.00 kg – 13.24 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Cucumber (`P009`) | 15.625 | 11.353 | 21.375 | 8.718 | 22.532 | `8.72 kg – 22.53 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Green chilli (`P008`) | 7.647 | 5.425 | 10.637 | 0.740 | 14.554 | `0.74 kg – 14.55 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Ladies' fingers (`P012`) | 12.897 | 9.326 | 17.702 | 5.990 | 19.804 | `5.99 kg – 19.80 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Leeks (`P013`) | 11.572 | 8.342 | 15.920 | 4.665 | 18.479 | `4.67 kg – 18.48 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Potato (`P004`) | 50.666 | 37.390 | 68.533 | 43.759 | 57.573 | `43.76 kg – 57.57 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Pumpkin (`P010`) | 20.175 | 14.734 | 27.497 | 13.268 | 27.082 | `13.27 kg – 27.08 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Red onion (`P003`) | 46.669 | 34.420 | 63.154 | 39.762 | 53.576 | `39.76 kg – 53.58 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |
| Tomatoes (`P001`) | 46.376 | 34.202 | 62.759 | 39.469 | 53.283 | `39.47 kg – 53.28 kg` | `split-conformal-log-v1` (live ML) / pre-conformal (DB) |

---

## 3. Conclusion

To see the new `split-conformal-log-v1` ranges in the UI, simply click **Run Day-Ahead Forecast** on `/forecasts` to create and persist a new `ForecastRun` using the currently running ML service.

