# AI FreshStock — AI Forecast Accuracy Improvement Audit

**Audit Scope:** Read-only diagnostic audit and reproducible benchmark of the existing demand forecasting pipeline (`v1.0.0-lgb`), dataset, feature engineering, chronological splits, hyperparameters, and fair model comparison (**LightGBM vs. XGBoost vs. Random Forest**).  
**Production Safety Rule Observed:** Zero production source files, datasets, or `ml-service/models/model.joblib` were modified or overwritten during this audit.

---

## 1. Executive Summary

- **Current Production Model:** `LightGBM Regressor` (`v1.0.0-lgb`), 24 features, trained on `5,475` rows (`15` vegetable products × `365` days in `2025`), achieving **WAPE = 12.74%**, **MAE = 2.521 kg**, **RMSE = 3.940 kg** on the chronological hold-out test set (`2025-11-16` to `2025-12-31`).
- **Fair Model Comparison (Same 24 Features, Same Splits, Seed 42):**
  - On the **Validation set** (the proper model-selection split), **LightGBM (`12.88% WAPE`, `2.423 kg MAE`, `3.763 kg RMSE`)** outperformed both **XGBoost (`13.34% WAPE`)** and **Random Forest (`13.39% WAPE`)**.
  - On the **Test set**, **LightGBM (`12.74% WAPE`, `3.940 RMSE`)** and **XGBoost (`12.65% WAPE`, `3.978 RMSE`)** are virtually tied, while **Random Forest (`13.05% WAPE`, `4.037 RMSE`)** trails both.
- **Recommendation:** **Keep LightGBM as the primary production model** (best Validation score, lowest Test RMSE, compact ~405 KB artifact, and native TreeSHAP `pred_contrib=True` explainability), and target future accuracy gains via **feature engineering** (categorical `product_idx`, pre/post-holiday flags, price momentum, live DB lag sync) and **removing day-0 `.bfill()` leakage**.

---

## 2. Dataset Quality Audit (`ml-service/data/source/*.csv`)

| Table | Shape | Nulls | Duplicate Rows | Notes |
|---|---:|---:|---:|---|
| `daily_demand.csv` | `(5475, 8)` | 0 | 0 | Continuous `2025-01-01` to `2025-12-31` across 15 products |
| `products.csv` | `(15, 10)` | 0 | 0 | Canonical products `P001`–`P015` |
| `weather.csv` | `(365, 5)` | 0 | 0 | Daily temperature, rainfall, humidity |
| `market_prices.csv` | `(5475, 4)` | 0 | 0 | Daily wholesale market prices per product |
| `holidays.csv` | `(33, 4)` | 0 | 0 | Public/cultural holidays |
| `promotions.csv` | `(100, 6)` | 0 | 0 | Promotional events |

**Key Data Quality Findings:**
1. **No missing, duplicate, negative, or zero demand values:** `negative true_demand_kg = 0`, `zero true_demand_kg = 0`, mean demand = `18.958 kg/day` (std = `14.663 kg`).
2. **Stockout Censoring (`10.59%` of days):** `stockout_occurred` is `True` on `10.59%` of records. Training on `true_demand_kg` avoids censored-demand under-prediction, whereas live store POS (`SaleItem`) only observes `actual_sold_kg` unless unmet demand is logged.
3. **Static CSV Limitation at Inference:** `ModelService.load()` (`ml-service/src/model_loader.py`) loads `daily_demand.csv` (ending `2025-12-31`) into memory. For future store dates, `extract_single_feature_vector()` (`ml-service/src/features/pipeline.py`) falls back to the last 30 days of historical CSV observations rather than querying live PostgreSQL `SaleItem` history. Moreover, `ForecastsService` only maps products matching `P001`–`P015`.

---

## 3. Chronological Split & Data Leakage Audit

**Splits (`ml-service/src/models/train.py`):**
- **Train:** `2025-01-01` to `2025-09-30` — `4,095` rows (`330` holiday rows = `8.06%`, `217` promo rows = `5.30%`)
- **Validation:** `2025-10-01` to `2025-11-15` — `690` rows (`45` holiday rows = `6.52%`, `51` promo rows = `7.39%`)
- **Test:** `2025-11-16` to `2025-12-31` — `690` rows (`120` holiday rows = `17.39%`, `63` promo rows = `9.13%`)

**Leakage Findings:**
1. **Zero Leakage in Validation & Test:** All lag (`lag_1`, `lag_2`, `lag_7`, `lag_14`, `lag_28`) and rolling features (`rolling_mean_7/14/28`, `rolling_std_7`) apply `.shift(1)` prior to computation, ensuring target day `t` is excluded.
2. **Minor Day-0 `.bfill()` Leakage in Training Set (`pipeline.py` lines 124–132):**
   - `df["rolling_mean_7"] = df["rolling_mean_7"].bfill()` backfills `2025-01-01` using `2025-01-02`'s shifted value (which equals `2025-01-01`'s own `true_demand_kg`).
   - Verified on `2025-01-01`: for `P001`, `true_demand_kg = 39.0` and `lag_1 = rolling_mean_7 = rolling_mean_28 = 39.0`. This affects only 15 rows (`0.37%` of Train) and **0 rows** of Validation/Test, but should be cleaned up by dropping the initial warmup window or using a prior.
3. **Holiday Regime Shift:** The Test period (`Nov 16–Dec 31`) has **2.16× higher holiday density (`17.39%`)** than Train (`8.06%`), making holiday and pre-holiday features especially impactful.

---

## 4. Fair Model Comparison (LightGBM vs. XGBoost vs. Random Forest)

All three models were evaluated using the **exact same 24 `FEATURE_COLUMNS`**, **exact same chronological splits**, **fixed `SEED = 42`**, and **`compute_metrics()`**. Test data was **not** used for tuning.

| Model | Val WAPE | Val MAE (kg) | Val RMSE (kg) | Test WAPE | Test MAE (kg) | Test RMSE (kg) |
|---|---:|---:|---:|---:|---:|---:|
| **Existing LightGBM (`v1.0.0-lgb`)** | **12.88%** | **2.423** | **3.763** | 12.74% | 2.521 | **3.940** |
| **XGBoost Regressor** | 13.34% | 2.510 | 3.951 | **12.65%** | **2.503** | 3.978 |
| **Random Forest Regressor** | 13.39% | 2.519 | 4.043 | 13.05% | 2.582 | 4.037 |

**Comparison Takeaways:**
- **LightGBM** wins on **all 3 Validation metrics** (`12.88%` WAPE, `2.423` MAE, `3.763` RMSE) and has the lowest **Test RMSE (`3.940 kg`)**.
- **XGBoost** slightly edges Test WAPE (`12.65%` vs `12.74%`) and Test MAE (`2.503` vs `2.521`), but performs worse on Validation (`13.34%` vs `12.88%`) and Test RMSE (`3.978` vs `3.940`).
- **Random Forest** is weakest on both Validation (`13.39%`) and Test (`13.05%`).

---

## 5. Product-Wise Test Error Analysis (All 15 Products)

Sorted by `LightGBM Test WAPE` (highest percentage error first):

| ID | Product | Shelf Life | Actual Sum (kg) | LGB Pred Sum (kg) | LGB WAPE | LGB MAE (kg) | LGB RMSE (kg) | XGB WAPE | RF WAPE |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `P015` | Cauliflower | 6d | 300.0 | 295.3 | **16.61%** | 1.083 | 1.338 | 18.45% | 18.65% |
| `P013` | Leeks | 7d | 449.5 | 446.1 | **16.19%** | 1.582 | 1.986 | 16.15% | 16.37% |
| `P014` | Capsicum | 7d | 327.9 | 309.6 | **15.53%** | 1.107 | 1.657 | 16.01% | 16.39% |
| `P006` | Beans | 5d | 761.3 | 743.7 | **15.42%** | 2.552 | 3.246 | 14.44% | 15.80% |
| `P002` | Carrot | 12d | 1,083.8 | 1,048.9 | **15.03%** | 3.542 | 4.810 | 16.30% | 15.68% |
| `P008` | Green chilli | 5d | 358.9 | 365.4 | 14.53% | 1.134 | 1.443 | 15.27% | 15.21% |
| `P011` | Beetroot | 12d | 366.4 | 384.7 | 14.16% | 1.128 | 1.330 | 15.14% | 14.61% |
| `P001` | Tomato | 5d | 2,109.7 | 2,004.4 | 14.08% | **6.456** | **8.773** | 13.66% | 14.05% |
| `P009` | Cucumber | 6d | 633.1 | 617.2 | 13.91% | 1.915 | 2.463 | 14.53% | 15.33% |
| `P012` | Ladies' fingers | 4d | 557.3 | 532.1 | 13.50% | 1.635 | 2.176 | 12.85% | 13.45% |
| `P007` | Brinjal | 6d | 681.1 | 641.6 | 13.45% | 1.992 | 2.378 | 12.67% | 14.35% |
| `P005` | Cabbage | 10d | 908.3 | 893.4 | 13.37% | 2.641 | 3.278 | 13.17% | 14.31% |
| `P010` | Pumpkin | 25d | 833.7 | 823.0 | 11.93% | 2.163 | 2.771 | 11.35% | 13.01% |
| `P003` | Red onion | 25d | 1,890.2 | 2,014.2 | 11.76% | **4.832** | **6.963** | 11.06% | 10.73% |
| `P004` | Potato | 20d | 2,393.3 | 2,369.9 | **7.79%** | 4.055 | 5.156 | 7.88% | 8.04% |

**Product-Specific Weaknesses:**
1. **High Percentage Error on Low-Volume / Short-Shelf-Life Items:** `Cauliflower` (`16.61%`), `Leeks` (`16.19%`), `Capsicum` (`15.53%`), and `Beans` (`15.42%`) have small daily volumes (~6.5–16.5 kg/day), where small absolute fluctuations produce high WAPE.
2. **High Absolute Error & Bias on High-Volume Staples:** `Tomato` (`MAE = 6.456 kg`, under-predicted by `-105.3 kg` total) and `Red onion` (`MAE = 4.832 kg`, over-predicted by `+124.0 kg` total) dominate total kg error.

---

## 6. Hyperparameter Audit (Validation-Only Checks)

Current LightGBM settings (`n_estimators=400`, `learning_rate=0.04`, `max_depth=6`, `num_leaves=31`, `subsample=0.85`, `colsample_bytree=0.85`, `early_stopping=35`) were compared against two alternatives strictly on the **Validation set**:

| LightGBM Configuration | Val WAPE | Val MAE (kg) | Val RMSE (kg) | Best Iteration |
|---|---:|---:|---:|---:|
| **Current (`lr=0.04, leaves=31, depth=6`)** | **12.88%** | **2.423** | **3.763** | 158 |
| Regularized (`lr=0.03, leaves=20, min_child=20, l2=1.0`) | 13.20% | 2.484 | 3.815 | 309 |
| L1 Loss (`regression_l1, lr=0.03, leaves=24`) | 12.90% | 2.427 | 3.888 | 227 |

**Finding:** Current hyperparameters already outperform stronger regularization and L1 loss on Validation. Further tuning should focus on **categorical `product_idx`**, `min_child_samples` (testing 10–25), and **new features** before re-evaluating.

---

## 7. Feature Engineering & Data Pipeline Recommendations

1. **Treat `product_idx` as Categorical (`categorical_feature=['product_idx']`):** Prevents LightGBM from making arbitrary numeric range splits like `product_idx <= 7.5` across unrelated vegetables.
2. **Pre-Holiday, Post-Holiday & Cyclical Seasonality Features:**
   - `is_pre_holiday` (`t + 1` is a holiday — captures pre-festival/Poya shopping spikes) and `is_post_holiday`.
   - Cyclical encodings: `dow_sin`, `dow_cos`, `doy_sin`, `doy_cos`.
3. **Short-Term Momentum & Interaction Features (Strictly `.shift(1)`):**
   - `lag_3`, `ewm_mean_7` (exponentially weighted demand), `promo_x_weekend`, and `price_change_7d`.
4. **Fix Day-0 `.bfill()` in `pipeline.py`:** Replace `.bfill()` on day `2025-01-01` with category/product prior or drop the first 7 warmup days from training.
5. **Live PostgreSQL Sales Sync:** Feed recent live `SaleItem` daily totals into `/v1/predict/batch` once store history grows, rather than relying solely on the static 2025 CSV.

---

## 8. Final Recommendation

- **Best Model:** **LightGBM Regressor (`v1.0.0-lgb`)** remains the best overall choice based on **Validation accuracy (`12.88% WAPE`, `2.423 MAE`, `3.763 RMSE`)**, lowest **Test RMSE (`3.940 kg`)**, compact footprint, and native **TreeSHAP** support.
- **Next Step (Awaiting Approval):** With your approval, we can implement the clean Day-0 `.bfill()` fix, categorical `product_idx`, and pre-holiday/cyclical/momentum features in a `v1.1.0-lgb` experiment and validate whether Validation WAPE improves below `12.88%` before updating the production `model.joblib`.
