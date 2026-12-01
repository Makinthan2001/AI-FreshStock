# AI FreshStock — `v1.2.0-lgb` (2024 + 2025 Combined Dataset) Forecasting Experiment

**Experiment Scripts:**
- Dataset Builder: [build_combined_dataset.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/build_combined_dataset.py)
- Experiment Runner: [experiment_v1_2_combined.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/experiment_v1_2_combined.py)
- Experimental Artifacts: [model_v1_2_0_lgb.joblib](file:///D:/Projects/AI%20FreshStock/ml-service/models/experiments/model_v1_2_0_lgb.joblib), [metadata_v1_2_0_lgb.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/experiments/metadata_v1_2_0_lgb.json)

**Production Safety Verified:** Existing `model.joblib` (`v1.0.0-lgb`), `v1.1.0-lgb` artifacts, FastAPI, NestJS, and Next.js production code were **not** modified. All metrics below are from synthetic 2024–2025 datasets, not live store POS data.

---

## 1. Chronological Split & Zero-Leakage Design

- **Warm-Up Exclusion:** Computed past-only lags (`lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28`), rolling stats, `ewm_mean_7`, and `price_change_7d` using `.shift(1)` per product, then excluded the first 28 warm-up days (`2024-01-01`–`2024-01-28`, 420 rows) with **zero `.bfill()` or fabricated history**.
- **Train (`2024-01-29`–`2025-09-30`):** `9,165` rows (vs `4,095` in `v1.0.0-lgb`).
- **Validation (`2025-10-01`–`2025-11-15`):** `690` rows (used exclusively for model selection/tuning).
- **Untouched Test (`2025-11-16`–`2025-12-31`):** `690` rows (identical window to `v1.0.0-lgb` and `v1.1.0-lgb`).
- **Training/Inference Parity:** Verified `atol=1e-6` exact match across all 37 features between `build_combined_feature_matrix()` and `extract_single_feature_vector_v1_2()`.

---

## 2. Validation Model Selection (Approaches A–D)

| Approach | Description | Val WAPE | Val MAE (kg) | Val RMSE (kg) |
|---|---|---:|---:|---:|
| **A** (`v1.0.0-lgb` Baseline) | 2025 only, 24 features, raw target | 12.88% | 2.423 | 3.763 |
| **B** (Combined 24-feat) | 2024+2025, 24 features, raw target | 12.69% | 2.388 | 3.659 |
| **C1** (Combined + 37-feat, Raw) | + categorical `product_idx` & `holiday_type`, `holiday_x_promo`, pre/post holiday, cyclical, `lag_3`, `ewm_mean_7`, `price_change_7d` | 12.22% | 2.300 | 3.511 |
| **D1 (`D1_Log1p_Base`) — SELECTED** | **Same 37 features + `log1p(y)` target (`expm1` inverse)** | **12.05%** | **2.268** | **3.495** |
| **D2** (`D2_NormRM28_Base`) | Same 37 features + `y / rolling_mean_28` target | 12.43% | 2.338 | 3.553 |

**2024→2025 Cross-Year Generalization:** Training on **2024 only** (`5,070` rows) and evaluating on 2025 achieved **`12.15%` WAPE** across full 2025 (`MAE = 2.303 kg`) and **`11.97%` WAPE** on the 2025 Test window (`MAE = 2.368 kg`).

---

## 3. Final Untouched Test Set Comparison (`2025-11-16`–`2025-12-31`)

| Approach | Overall WAPE | Overall MAE | Overall RMSE | Mean Bias | Holiday WAPE | Promo WAPE | Stockout WAPE |
|---|---:|---:|---:|---:|---:|---:|---:|
| **A: `v1.0.0-lgb` Baseline** | 12.74% | 2.521 kg | 3.940 kg | -0.239 kg | 16.30% | 15.78% | 13.94% |
| **B: Combined 24-feat** | 11.93% | 2.360 kg | 3.610 kg | +0.080 kg | 14.17% | 13.67% | 13.16% |
| **C: Combined 37-feat (Raw)** | 11.61% | 2.298 kg | 3.527 kg | +0.024 kg | 13.50% | 12.60% | 12.94% |
| **D1: `v1.2.0-lgb` (`log1p`, Selected)** | **11.38%** | **2.252 kg** | 3.530 kg | -0.207 kg | 13.42% | 12.80% | **12.26%** |
| **D2: `NormRM28` (`y / RM28`)** | 11.54% | 2.283 kg | **3.379 kg** | **-0.030 kg** | **12.40%** | **11.91%** | 13.19% |

---

## 4. Product-Wise Test Comparison (`v1.0.0-lgb` vs. `v1.2.0-lgb` `D1_Log1p_Base`)

**Every single one of the 15 products improved in both WAPE and MAE:**

| ID | Product | `v1.0` WAPE | `v1.2` WAPE | Δ WAPE | `v1.0` MAE | `v1.2` MAE | `v1.0` Bias | `v1.2` Bias |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `P002` | Carrot | 15.03% | **12.66%** | **-2.37%** | 3.542 | 2.983 | -0.759 | -0.550 |
| `P006` | **Beans** | 15.42% | **13.10%** | **-2.32%** | 2.552 | 2.167 | -0.383 | -0.048 |
| `P011` | Beetroot | 14.16% | **11.87%** | **-2.29%** | 1.128 | 0.945 | +0.397 | +0.107 |
| `P015` | **Cauliflower** | 16.61% | **14.46%** | **-2.15%** | 1.083 | 0.943 | -0.101 | -0.308 |
| `P009` | Cucumber | 13.91% | **12.37%** | **-1.54%** | 1.915 | 1.702 | -0.345 | -0.136 |
| `P001` | **Tomato** | 14.08% | **12.55%** | **-1.53%** | 6.456 | 5.757 | -2.290 | -2.311 |
| `P010` | Pumpkin | 11.93% | **10.53%** | **-1.40%** | 2.163 | 1.908 | -0.232 | +0.038 |
| `P005` | Cabbage | 13.37% | **11.99%** | **-1.38%** | 2.641 | 2.368 | -0.325 | -0.230 |
| `P003` | **Red onion** | 11.76% | **10.43%** | **-1.33%** | 4.832 | 4.287 | +2.696 | **+0.948** |
| `P012` | Ladies' fingers | 13.50% | **12.48%** | **-1.02%** | 1.635 | 1.512 | -0.549 | -0.036 |
| `P013` | **Leeks** | 16.19% | **15.22%** | **-0.97%** | 1.582 | 1.487 | -0.074 | -0.188 |
| `P004` | Potato | 7.79% | **7.05%** | **-0.74%** | 4.055 | 3.670 | -0.508 | -0.071 |
| `P007` | Brinjal | 13.45% | **12.75%** | **-0.70%** | 1.992 | 1.887 | -0.859 | -0.312 |
| `P008` | Green chilli | 14.53% | **14.04%** | **-0.49%** | 1.134 | 1.095 | +0.140 | +0.057 |
| `P014` | **Capsicum** | 15.53% | **15.06%** | **-0.47%** | 1.107 | 1.073 | -0.397 | -0.058 |

---

## 5. Final Decision & Production Recommendation

1. **Were 2024 and 2025 datasets successfully integrated?** **Yes** — `10,965` daily demand records (`731` days × `15` products) with zero schema mismatches or duplicates (while noting `inventory_daily.csv` resets on Jan 1).
2. **Did two years improve forecasting performance?** **Yes, substantially** — even with the original 24 features (Approach B), Test WAPE dropped from `12.74%` to `11.93%`; adding 37 structural features + `log1p(y)` (`v1.2.0-lgb`) dropped Test WAPE further to **`11.38%`** (`MAE = 2.252 kg`, `RMSE = 3.530 kg`).
3. **Did product-wise, holiday, and promo forecasting improve?** **Yes** — **15/15 products** improved WAPE and MAE, Holiday WAPE dropped `16.30% → 13.42%` (and `12.40%` under `NormRM28`), and Promotion WAPE dropped `15.78% → 12.80%` (and `11.91%` under `NormRM28`).
4. **Should `v1.0.0-lgb` remain in production for now?** **Keep `v1.0.0-lgb` active until you approve promoting `v1.2.0-lgb` into `ml-service/src/`** (since promoting `v1.2.0-lgb` requires updating `pipeline.py` and `model_loader.py` to compute the 37 features and apply `np.expm1()` inverse transformation). Based on the clear, consistent gains across Validation, Test, all 15 products, holidays, and promotions, **promoting `v1.2.0-lgb` is justified** whenever you are ready.
