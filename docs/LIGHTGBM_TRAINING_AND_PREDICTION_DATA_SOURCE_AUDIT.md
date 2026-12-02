# AI FreshStock — LightGBM v1.2.0 Training & Prediction Data Source Audit

**Date:** 2026-12-02  
**Audit Mode:** Read-Only (no source files, database records, datasets, or model artifacts modified)  
**Model Audited:** `v1.2.0-lgb` ([model.joblib](file:///D:/Projects/AI%20FreshStock/ml-service/models/model.joblib), SHA-256 prefix `df08cee483e4dd06`, identical to [model_v1_2_0_lgb.joblib](file:///D:/Projects/AI%20FreshStock/ml-service/models/experiments/model_v1_2_0_lgb.joblib))

---

## Executive Answers

1. **Was LightGBM trained using only the combined 2024 and 2025 historical dataset?**  
   **Yes.** `v1.2.0-lgb` was trained exclusively on the combined 2024 + 2025 synthetic CSV dataset in `ml-service/data/experiments/2024_2025_combined/`.
2. **Does prediction-time inference use current PostgreSQL application data?**  
   **Only partially (`Product` catalog + `Product.sellingPrice`).** NestJS reads active `Product` rows (name → `P001`..`P015`, `sellingPrice`) and sends `{ productId, targetDate, sellingPrice }` to FastAPI. All other features come from static 2024–2025 CSVs, date math, or fixed defaults.
3. **Are current testing/manual sales entries included in prediction features?**  
   **No.** Neither NestJS nor FastAPI queries PostgreSQL `Sale` or `SaleItem` records during forecasting.
4. **Does the model still use static CSV reference history for lag, rolling averages and other features?**  
   **Yes.** `ModelService.load()` loads `ml-service/data/experiments/2024_2025_combined/*.csv` once at startup into `self.reference_cache`. For any 2026 target date, `lag_1..lag_28`, `rolling_mean_*`, `rolling_std_7`, and `ewm_mean_7` are computed from the tail of the static 2024–2025 CSV history (ending `2025-12-31`).
5. **Does current inventory data influence the prediction?**  
   **No.** Neither `InventoryBatch` nor `InventoryMovement` is queried or used by the LightGBM forecast pipeline. (Inventory is only used downstream in Replenishment calculations, not demand forecasting.)

---

## 1. Training Data Audit

- **Training Script:** [experiment_v1_2_combined.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/experiment_v1_2_combined.py) (note: [train.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/models/train.py) is the older `v1.0.0` script; `v1.2.0-lgb` was trained by `experiment_v1_2_combined.py`).
- **Model Metadata:** [metadata.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/metadata.json)
- **Dataset Manifest:** [manifest.json](file:///D:/Projects/AI%20FreshStock/ml-service/data/experiments/2024_2025_combined/manifest.json)
- **Training Dataset Path:** `ml-service/data/experiments/2024_2025_combined/`
  - `daily_demand.csv` (`10,965` rows: `5,490` from 2024 + `5,475` from 2025)
  - `products.csv` (`15` products: `P001`–`P015`)
  - `weather.csv` (`731` rows: `2024-01-01` to `2025-12-31`)
  - `market_prices.csv` (`10,965` rows)
  - `holidays.csv` (`64` rows)
  - `promotions.csv` (`203` rows; `promotion_active` is already joined in `daily_demand.csv`)
- **Date Range & Chronological Splits** (first 28 days `2024-01-01`–`2024-01-28` excluded for lag warm-up):
  - **Train:** `2024-01-29` to `2025-09-30` (`9,165` rows)
  - **Validation:** `2025-10-01` to `2025-11-15` (`690` rows)
  - **Test:** `2025-11-16` to `2025-12-31` (`690` rows)
  - **Total Modeled Rows:** `10,545` across `15` vegetables
- **Target Variable:** `log1p(true_demand_kg)` (inverse-transformed with `expm1` at inference)
- **Feature Count:** `37` features

---

## 2. Prediction-Time Data Flow

```text
Frontend (/forecasts)
  │  POST /v1/forecasts/run { targetDate }
  ▼
NestJS ForecastsService.runDayAheadForecast()
  │  Queries ONLY: prisma.product.findMany({ where: { isActive: true } })
  │  Does NOT query: Sale, SaleItem, InventoryBatch, InventoryMovement
  │  Sends ONLY: { productId: "P001".."P015", targetDate, sellingPrice }
  ▼
FastAPI ML Service (/v1/predict/batch) -> ModelService.predict_batch()
  │  Calls extract_single_feature_vector_cached(self.reference_cache, ...)
  │  self.reference_cache loaded ONCE at startup from:
  │    ml-service/data/experiments/2024_2025_combined/*.csv
  ▼
LightGBM v1.2.0-lgb (37 features) -> log1p prediction -> expm1 -> kg
```

**Database Queries Executed During Forecasting ([forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts#L67-L165)):**
- `prisma.product.findMany({ where: { isActive: true } })` — reads `id`, `name` (mapped to `P001`–`P015`), `sku`, `sellingPrice`.
- Writes `ForecastRun` and `ForecastResult` rows.
- **Zero queries** to `Sale`, `SaleItem`, `InventoryBatch`, `InventoryMovement`, promotions, weather, or holidays.

---

## 3. Exact 37 Features & Prediction-Time Sources

Verified via [pipeline.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/features/pipeline.py#L238-L351) and controlled read-only execution for **Beans (`P006`)** on `targetDate = 2026-12-04` with PostgreSQL `sellingPrice = 420.0`:

| # | Feature | Sample Value (`P006`, `2026-12-04`) | Actual Source at Prediction Time (for 2026 dates) |
|---:|---|---:|---|
| 1 | `product_idx` | `6.0` | Static mapping (`P001`→1 .. `P015`→15) from DB product name |
| 2 | `day_of_week` | `4.0` | Computed from `targetDate` (`2026-12-04` = Friday) |
| 3 | `day_of_month` | `4.0` | Computed from `targetDate` |
| 4 | `month` | `12.0` | Computed from `targetDate` |
| 5 | `day_of_year` | `338.0` | Computed from `targetDate` |
| 6 | `is_weekend` | `0.0` | Computed from `targetDate` |
| 7 | `is_holiday` | `0.0` | Static `holidays.csv` (2024–2025 only; 2026 defaults to `0`) |
| 8 | `holiday_type` | `0.0` | Static `holidays.csv` (2026 defaults to `0 = none`) |
| 9 | `is_pre_holiday` | `0.0` | Static `holidays.csv` (2026 defaults to `0`) |
| 10 | `is_post_holiday` | `0.0` | Static `holidays.csv` (2026 defaults to `0`) |
| 11 | `holiday_x_promo` | `0.0` | `is_holiday * promotion_active` |
| 12 | `dow_sin` | `-0.4339` | Computed from `day_of_week` |
| 13 | `dow_cos` | `-0.9010` | Computed from `day_of_week` |
| 14 | `month_sin` | `-2.45e-16` | Computed from `month` |
| 15 | `month_cos` | `1.0` | Computed from `month` |
| 16 | `doy_sin` | `-0.4518` | Computed from `day_of_year` |
| 17 | `doy_cos` | `0.8921` | Computed from `day_of_year` |
| 18 | `temperature_c` | `28.0` | Static `weather.csv` (2024–2025); 2026 uses default `28.0` |
| 19 | `rainfall_mm` | `0.0` | Static `weather.csv` (2024–2025); 2026 uses default `0.0` |
| 20 | `humidity_percent` | `75.0` | Static `weather.csv` (2024–2025); 2026 uses default `75.0` |
| 21 | `is_rainy` | `0.0` | `int(rainfall_mm > 0)` |
| 22 | `selling_price_per_kg` | `420.0` | **PostgreSQL `Product.sellingPrice`** (passed by NestJS) |
| 23 | `wholesale_price_per_kg` | `380.0` | Static `products.csv` (`typical_purchase_price_per_kg`, since 2026 is absent from `market_prices.csv`) |
| 24 | `price_ratio` | `1.1053` | `PostgreSQL sellingPrice / static wholesale_price_per_kg` |
| 25 | `price_change_7d` | `-0.2000` | `(PostgreSQL sellingPrice - static 2025-12-25 CSV price) / static CSV price` |
| 26 | `promotion_active` | `0.0` | Defaults to `0` (`isPromotion` not sent by NestJS; 2026 absent from CSV) |
| 27 | `lag_1` | `18.5` | Static `daily_demand.csv` (`2025-12-31` `true_demand_kg`) |
| 28 | `lag_2` | `16.1` | Static `daily_demand.csv` (`2025-12-30` `true_demand_kg`) |
| 29 | `lag_3` | `17.9` | Static `daily_demand.csv` (`2025-12-29` `true_demand_kg`) |
| 30 | `lag_7` | `21.3` | Static `daily_demand.csv` (7th-to-last CSV row before `targetDate`) |
| 31 | `lag_14` | `11.1` | Static `daily_demand.csv` (14th-to-last CSV row) |
| 32 | `lag_28` | `19.2` | Static `daily_demand.csv` (28th-to-last CSV row) |
| 33 | `rolling_mean_7` | `18.0857` | Mean of last 7 static CSV `true_demand_kg` rows |
| 34 | `rolling_std_7` | `1.8828` | Std dev of last 7 static CSV `true_demand_kg` rows |
| 35 | `rolling_mean_14` | `17.9786` | Mean of last 14 static CSV `true_demand_kg` rows |
| 36 | `rolling_mean_28` | `17.2750` | Mean of last 28 static CSV `true_demand_kg` rows |
| 37 | `ewm_mean_7` | `17.8434` | EWM (`span=7`) of static CSV `true_demand_kg` history |

---

## 4. Controlled Read-Only Experiment

Executed `ModelService.predict_one` and `extract_single_feature_vector_cached` in read-only Python for `P006` (`Beans`, `targetDate = 2026-12-04`, `sellingPrice = 420.0`):
- **Output:** `forecastedQtyKg = 21.958`, `lowerBoundKg = 15.051`, `upperBoundKg = 28.865`, `modelVersion = v1.2.0-lgb`.
- **Cache Inspection:** `reference_cache['by_product']['P006']` contains `731` rows spanning `2024-01-01` to `2025-12-31` (`2025-12-29: 17.9 kg`, `2025-12-30: 16.1 kg`, `2025-12-31: 18.5 kg`).
- **Conclusion:** Inserting a test `Sale` or `SaleItem` in PostgreSQL, or changing `InventoryBatch` / `InventoryMovement`, **has zero effect on LightGBM predictions** in the current implementation. Only changing `Product.sellingPrice` (or `isActive` / `name`) in PostgreSQL changes the request sent to `ml-service`.

---

## 5. Limitations & Recommendations

1. **Static Lag History (`2025-12-31` Cutoff):** For any 2026 forecast date, `lag_1`..`lag_28` and `rolling_mean_*` still read December 2025 CSV values rather than recent PostgreSQL `Sale`/`SaleItem` daily totals.
   - *Recommendation:* Aggregate daily sold quantities per product from PostgreSQL `SaleItem` (excluding voided/refunded items) and pass recent daily demand history (or append it to the feature builder) once sufficient continuous POS history exists.
2. **Static 2024–2025 Holidays, Weather & Wholesale Prices:** Any 2026 date falls back to `is_holiday = 0`, `28.0°C / 0 mm / 75%`, and `typical_purchase_price_per_kg`.
   - *Recommendation:* Maintain a 2026+ Sri Lankan holiday calendar in DB/config and optionally pass latest `InventoryBatch.unitCost` (or market price) and weather inputs from NestJS.
3. **Price Change Anchor Mismatch:** `price_change_7d` currently compares live PostgreSQL `Product.sellingPrice` against the `2025-12-25` CSV price, which can produce artificial price-drop/spike signals if 2026 retail prices differ from 2025 CSV prices.
