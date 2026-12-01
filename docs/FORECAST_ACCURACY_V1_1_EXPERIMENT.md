# AI FreshStock — Experimental LightGBM `v1.1.0-lgb` Feature & Tuning Report

**Experiment Script:** [experiment_v1_1.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/experiment_v1_1.py)  
**Experimental Model Artifact:** [model_v1_1_0_lgb.joblib](file:///D:/Projects/AI%20FreshStock/ml-service/models/experiments/model_v1_1_0_lgb.joblib)  
**Experimental Metadata:** [metadata_v1_1_0_lgb.json](file:///D:/Projects/AI%20FreshStock/ml-service/models/experiments/metadata_v1_1_0_lgb.json)  
**Production Safety Verified:** Existing `ml-service/models/model.joblib` (`v1.0.0-lgb`), `ml-service/models/metadata.json`, FastAPI routes, NestJS backend, and Next.js frontend were **not** modified.

---

## 1. Experiment Objectives & Feature Changes (`24` → `33` Features)

1. **Removed Day-0 `.bfill()` Leakage:** Replaced `.bfill()` with strictly past-only per-product lag/rolling computation (`compute_past_only_features()`), dropping Day 0 (`2025-01-01`, 15 rows) where no prior observation exists (`Train = 4,080`, `Val = 690`, `Test = 690`).
2. **Added 9 New Past-Only / Calendar Features:**
   - `product_idx` encoded as `pd.Categorical` (`categorical_feature=['product_idx']`).
   - `is_pre_holiday` and `is_post_holiday` (derived from `holidays.csv`).
   - Cyclical seasonality: `month_sin`, `month_cos`, `doy_sin`, `doy_cos`.
   - Short-term demand & price momentum: `lag_3`, `ewm_mean_7`, and `price_change_7d` (`(price_t - price_{t-7}) / price_{t-7}`).
3. **Training/Inference Parity Verified:** `build_v1_1_feature_matrix()` and `extract_v1_1_single_feature_vector()` share `compute_past_only_features()` and passed exact parity assertions (`atol=1e-6`) on sample rows (`P001`, `P015`).

---

## 2. Validation-Only Hyperparameter Tuning

All tuning was performed strictly on the **Validation set (`2025-10-01`–`2025-11-15`, 690 rows)**; the Test set remained untouched until final evaluation.

| Candidate | Hyperparameters | Val WAPE | Val MAE (kg) | Val RMSE (kg) | Best Iter |
|---|---|---:|---:|---:|---:|
| `v1.1-base` | `lr=0.04, leaves=31, depth=6, min_child=20` | 12.79% | 2.407 | 3.756 | 181 |
| `v1.1-tuned-A` | `lr=0.03, leaves=24, depth=6, min_child=15, l2=0.5` | 12.90% | 2.426 | **3.730** | 256 |
| **`v1.1-tuned-B` (Selected)** | **`lr=0.03, leaves=20, depth=5, min_child=25, l2=1.0, colsample=0.80`** | **12.74%** | **2.397** | 3.731 | 284 |
| `v1.1-tuned-C` | `lr=0.025, leaves=31, depth=7, min_child=10, l2=0.2` | 12.88% | 2.423 | 3.756 | 315 |

---

## 3. Fair Comparison: `v1.0.0-lgb` vs. `v1.1.0-lgb`

| Model | Val WAPE | Val MAE | Val RMSE | Test WAPE | Test MAE | Test RMSE | Test Mean Bias |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Existing `v1.0.0-lgb` (24 features)** | 12.88% | 2.423 kg | 3.763 kg | **12.74%** | **2.521 kg** | **3.940 kg** | -0.239 kg/day |
| **Experimental `v1.1.0-lgb` (33 features)** | **12.74%** | **2.397 kg** | **3.731 kg** | 12.77% | 2.526 kg | 3.959 kg | **-0.167 kg/day** |

---

## 4. Product-Wise Test Set Comparison (WAPE, MAE & Bias)

| ID | Product | `v1.0.0` WAPE | `v1.1.0` WAPE | Δ WAPE | `v1.0.0` MAE | `v1.1.0` MAE | `v1.0.0` Bias | `v1.1.0` Bias |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `P003` | Red onion | 11.76% | **11.05%** | **-0.71%** | 4.832 | 4.541 | +2.696 | +2.063 |
| `P011` | Beetroot | 14.16% | **13.55%** | **-0.61%** | 1.128 | 1.079 | +0.397 | +0.297 |
| `P009` | Cucumber | 13.91% | **13.40%** | **-0.51%** | 1.915 | 1.844 | -0.345 | -0.138 |
| `P010` | Pumpkin | 11.93% | **11.54%** | **-0.39%** | 2.163 | 2.091 | -0.232 | +0.141 |
| `P012` | Ladies' fingers | 13.50% | **13.16%** | **-0.34%** | 1.635 | 1.595 | -0.549 | -0.409 |
| `P002` | Carrot | 15.03% | 15.06% | +0.03% | 3.542 | 3.547 | -0.759 | +0.115 |
| `P006` | Beans | 15.42% | 15.46% | +0.04% | 2.552 | 2.559 | -0.383 | +0.073 |
| `P005` | Cabbage | 13.37% | 13.41% | +0.04% | 2.641 | 2.648 | -0.325 | +0.292 |
| `P004` | Potato | 7.79% | 7.87% | +0.08% | 4.055 | 4.096 | -0.508 | -0.397 |
| `P007` | Brinjal | 13.45% | 13.66% | +0.21% | 1.992 | 2.023 | -0.859 | -0.694 |
| `P015` | Cauliflower | 16.61% | 16.98% | +0.37% | 1.083 | 1.108 | -0.101 | -0.374 |
| `P001` | Tomato | 14.08% | 14.48% | +0.40% | 6.456 | 6.640 | -2.290 | -3.096 |
| `P008` | Green chilli | 14.53% | 15.51% | +0.98% | 1.134 | 1.210 | +0.140 | +0.035 |
| `P014` | Capsicum | 15.53% | 16.78% | +1.25% | 1.107 | 1.196 | -0.397 | -0.207 |
| `P013` | Leeks | 16.19% | 17.56% | +1.37% | 1.582 | 1.716 | -0.074 | -0.202 |

---

## 5. Honest Conclusion & Production Recommendation

- **Did `v1.1.0-lgb` improve Validation?** **Yes** — Validation WAPE improved from `12.88%` to `12.74%`, Validation MAE from `2.423` to `2.397 kg`, and Validation RMSE from `3.763` to `3.731 kg`.
- **Did `v1.1.0-lgb` improve Test?** **Mixed / Slightly Worse Overall** — Overall Test Prediction Bias improved by ~30% (`-0.167` vs `-0.239 kg/day`) and 5 products (`Red onion`, `Beetroot`, `Cucumber`, `Pumpkin`, `Ladies' fingers`) improved, **but** overall Test WAPE (`12.77%` vs `12.74%`), Test MAE (`2.526` vs `2.521 kg`), and Test RMSE (`3.959` vs `3.940 kg`) did not beat `v1.0.0-lgb`, due to slight degradation on `Leeks`, `Capsicum`, `Green chilli`, and `Tomato` (cyclical `doy_sin`/`doy_cos` has only 1 year of data, so December values were unseen in Jan–Nov).
- **Recommendation:** **Do NOT replace `v1.0.0-lgb` in production yet.** Keep `v1.0.0-lgb` as the active production model (`ml-service/models/model.joblib`), while keeping the clean Day-0 `.bfill()` fix and `v1.1.0-lgb` artifacts in `ml-service/models/experiments/` for reference.
