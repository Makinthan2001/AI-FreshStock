# AI FreshStock — Product-Wise Forecast Error Investigation

**Audit Scope:** Read-only diagnostic investigation of product-level forecasting errors on the chronological Test Set (`2025-11-16` to `2025-12-31`, 46 days × 15 products = `690` rows), comparing Production **LightGBM `v1.0.0-lgb`** and Experimental **LightGBM `v1.1.0-lgb`**.  
**Constraints Observed:** Zero production source files, datasets, or `model.joblib` were modified or retrained.

---

## 1. Executive Summary & Systematic Error Patterns

Across all 15 products on the Test Set, prediction errors are **partly random daily noise** and **strongly systematic under three conditions**:

1. **Holidays (`is_holiday = 1`, n = 120):** `WAPE = 16.30%`, `MAE = 3.678 kg`, **`Bias = -2.264 kg/day`** vs. Non-holidays (`n = 570`): `WAPE = 11.86%`, `MAE = 2.277 kg`, **`Bias = +0.187 kg/day`**. Almost all products are systematically under-predicted on late-December holidays.
2. **Promotions (`promotion_active = 1`, n = 63):** `WAPE = 15.78%`, `MAE = 3.487 kg`, **`Bias = -1.715 kg/day`** vs. Non-promo (`n = 627`): `WAPE = 12.39%`, `Bias = -0.091 kg/day`.
3. **Low-Volume / High-CV Amplification:** Across the 15 products:
   - `Correlation(Test Mean Volume, v1.0.0 WAPE) = -0.717` (lower-volume vegetables have disproportionately higher WAPE).
   - `Correlation(Test Coefficient of Variation std/mean, v1.0.0 WAPE) = +0.809` (noisier relative demand directly drives higher WAPE).
4. **Stockouts (`stockout_occurred = True`, n = 74):** `WAPE = 13.94%`, `MAE = 2.816 kg`, **`Bias = -0.880 kg/day`** vs. Non-stockout (`12.59%`, `-0.162 kg/day`). Stockouts occur primarily on unpredicted demand spikes rather than model over-prediction.

---

## 2. Complete 15-Product Comparison (`v1.0.0-lgb` vs. `v1.1.0-lgb`)

| ID | Product | Train Mean (kg/d) | Test Mean (kg/d) | Test CV | `v1.0` WAPE | `v1.1` WAPE | `v1.0` MAE | `v1.1` MAE | `v1.0` RMSE | `v1.0` Bias | `v1.1` Bias | Stockout % |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `P001` | **Tomato** | 36.93 | 45.86 | 0.23 | 14.08% | 14.48% | 6.456 | 6.640 | 8.773 | **-2.290** | **-3.096** | 21.7% |
| `P002` | Carrot | 21.30 | 23.56 | 0.25 | 15.03% | 15.06% | 3.542 | 3.547 | 4.810 | -0.759 | +0.115 | 21.7% |
| `P003` | **Red onion** | 45.26 | 41.09 | 0.21 | 11.76% | **11.05%** | 4.832 | 4.541 | 6.963 | **+2.696** | **+2.063** | 0.0% |
| `P004` | Potato | 48.95 | 52.03 | 0.17 | 7.79% | 7.87% | 4.055 | 4.096 | 5.156 | -0.508 | -0.397 | 8.7% |
| `P005` | Cabbage | 20.90 | 19.75 | 0.22 | 13.37% | 13.41% | 2.641 | 2.648 | 3.278 | -0.325 | +0.292 | 0.0% |
| `P006` | **Beans** | 14.67 | 16.55 | 0.22 | 15.42% | 15.46% | 2.552 | 2.559 | 3.246 | -0.383 | +0.073 | 8.7% |
| `P007` | Brinjal | 13.46 | 14.81 | 0.23 | 13.45% | 13.66% | 1.992 | 2.023 | 2.378 | -0.859 | -0.694 | 8.7% |
| `P008` | Green chilli | 8.10 | 7.80 | 0.22 | 14.53% | 15.51% | 1.134 | 1.210 | 1.443 | +0.140 | +0.035 | 10.9% |
| `P009` | Cucumber | 16.20 | 13.76 | 0.24 | 13.91% | **13.40%** | 1.915 | 1.844 | 2.463 | -0.345 | -0.138 | 10.9% |
| `P010` | Pumpkin | 17.41 | 18.12 | 0.22 | 11.93% | **11.54%** | 2.163 | 2.091 | 2.771 | -0.232 | +0.141 | 0.0% |
| `P011` | Beetroot | 8.79 | 7.97 | 0.20 | 14.16% | **13.55%** | 1.128 | 1.079 | 1.330 | +0.397 | +0.297 | 2.2% |
| `P012` | Ladies' fingers | 10.78 | 12.12 | 0.22 | 13.50% | **13.16%** | 1.635 | 1.595 | 2.176 | -0.549 | -0.409 | 28.3% |
| `P013` | **Leeks** | 9.67 | 9.77 | 0.24 | 16.19% | 17.56% | 1.582 | 1.716 | 1.986 | -0.074 | -0.202 | 13.0% |
| `P014` | **Capsicum** | 5.69 | 7.13 | 0.27 | 15.53% | 16.78% | 1.107 | 1.196 | 1.657 | -0.397 | -0.207 | 6.5% |
| `P015` | **Cauliflower** | 4.53 | 6.52 | 0.27 | 16.61% | 16.98% | 1.083 | 1.108 | 1.338 | -0.101 | -0.374 | 19.6% |

---

## 3. Priority Product Deep-Dives

### 3.1 `P001` Tomato — High Under-Prediction Bias (`v1.0` Bias: `-2.290 kg/d`, `v1.1` Bias: `-3.096 kg/d`)
- **Regime Shift:** Train mean demand (`36.93 kg/d`, avg price `353.8 LKR/kg`) rose **+24.2%** to Test mean (`45.86 kg/d`, avg price `322.1 LKR/kg`, `0.0%` promo days, `21.7%` stockouts).
- **Holiday Split:**
  - Non-holidays (`n = 38`): Actual `43.59` vs `v1.0` Pred `43.18` (**Bias = `-0.41 kg`**, `WAPE = 12.51%`).
  - Holidays (`n = 8`): Actual `56.67` vs `v1.0` Pred `45.46` (**Bias = `-11.22 kg`**, `WAPE = 19.79%`).
- **Worst 5 Test Dates (`v1.0.0-lgb`):**

| Date | DoW | Actual (kg) | `v1.0` Pred | `v1.1` Pred | `v1.0` Error | Holiday | Promo | Rain | Stockout | `lag_1` | `lag_7` |
|---|---|---:|---:|---:|---:|---|---|---|---|---:|---:|
| `2025-12-31` | Wed | 72.9 | 41.26 | 39.95 | **-31.64** | 1 | 0 | 0 | True | 40.3 | 61.1 |
| `2025-12-24` | Wed | 61.1 | 40.22 | 38.32 | **-20.88** | 1 | 0 | 0 | False | 45.4 | 35.9 |
| `2025-12-21` | Sun | 65.8 | 47.39 | 45.04 | **-18.41** | 1 | 0 | 0 | False | 58.1 | 49.5 |
| `2025-12-27` | Sat | 78.0 | 60.15 | 60.30 | **-17.85** | 0 | 0 | 0 | False | 53.2 | 58.1 |
| `2025-11-22` | Sat | 43.6 | 57.23 | 55.95 | **+13.63** | 0 | 0 | 0 | False | 48.9 | 52.7 |

- **Evidence-Backed Cause:** Tomato's bias is **almost entirely concentrated on December holidays and year-end spikes** (`2025-12-21`, `24`, `27`, `31`). Global tree splits dilute product-specific holiday multipliers (a `+30%` holiday spike on Tomato is `+13 kg`, whereas on Capsicum it is `+2 kg`).

---

### 3.2 `P003` Red Onion — High Over-Prediction Bias (`v1.0` Bias: `+2.696 kg/d`, `v1.1` Bias: `+2.063 kg/d`)
- **Regime Shift:** Opposite direction to Tomato — Train mean (`45.26 kg/d`, avg price `434.9 LKR/kg`) fell **-9.2%** to Test mean (`41.09 kg/d`, avg price `461.1 LKR/kg`), with `0.0%` stockouts.
- **Holiday Split:** Non-holidays (`n = 38`) Bias = **`+2.45 kg`** (`11.53%` WAPE); Holidays (`n = 8`) Bias = **`+3.87 kg`** (`12.89%` WAPE).
- **Worst 5 Test Dates (`v1.0.0-lgb`):**

| Date | DoW | Actual (kg) | `v1.0` Pred | `v1.1` Pred | `v1.0` Error | Holiday | Promo | Rain | Stockout | `lag_1` | `lag_7` |
|---|---|---:|---:|---:|---:|---|---|---|---|---:|---:|
| `2025-11-30` | Sun | 73.9 | 43.23 | 43.29 | **-30.67** | 0 | 0 | 1 | False | 41.3 | 48.6 |
| `2025-11-16` | Sun | 39.1 | 52.10 | 52.60 | **+13.00** | 0 | 0 | 0 | False | 54.5 | 53.1 |
| `2025-11-26` | Wed | 23.8 | 35.80 | 36.86 | **+12.00** | 0 | 0 | 1 | False | 39.7 | 29.4 |
| `2025-11-29` | Sat | 41.3 | 52.95 | 49.37 | **+11.65** | 0 | 0 | 1 | False | 43.0 | 53.9 |
| `2025-12-20` | Sat | 47.1 | 56.18 | 57.37 | **+9.08** | 1 | 0 | 0 | False | 38.9 | 44.9 |

- **Evidence-Backed Cause:** Systematic upward bias caused by price-elasticity lag + elevated `rolling_mean_28` / `lag_7` from earlier higher-demand weeks (`v1.1.0-lgb` reduced Red onion's WAPE from `11.76%` to `11.05%` and bias from `+2.696` to `+2.063` via `ewm_mean_7` and `price_change_7d`), combined with one uncaptured `73.9 kg` spike on `2025-11-30`.

---

### 3.3 `P015` Cauliflower — Highest WAPE (`16.61%` in `v1.0`, `16.98%` in `v1.1`)
- **Profile:** Lowest volume (`6.52 kg/d` in Test; `4.53 kg/d` in Train, a **+43.9%** shift as price dropped `671.2 → 574.5 LKR/kg`), tied for highest CV (`0.27`), and `19.6%` stockout rate.
- **Holiday Split:** Non-holidays (`WAPE = 15.75%`, Bias `+0.13 kg`); Holidays (`WAPE = 19.77%`, Bias `-1.21 kg`).
- **Worst 5 Dates:** `2025-11-30` (`12.1` vs `8.29`, `-3.81`), `2025-12-23` (`10.5` vs `7.56`, `-2.94`, holiday+promo+rain), `2025-11-21` (`8.7` vs `5.98`, `-2.72`), `2025-12-31` (`7.9` vs `5.58`, `-2.32`), `2025-12-25` (`8.1` vs `5.88`, `-2.22`).
- **Cause:** Small denominator (`6.52 kg/d`) + high relative variance (`CV = 0.27`) amplifies even `1.08 kg` MAE into `16.61%` WAPE.

---

### 3.4 `P013` Leeks — High WAPE (`16.19%` in `v1.0`, `17.56%` in `v1.1`)
- **Profile:** Stable mean (`9.67 → 9.77 kg/d`), higher Test price (`450.2 → 503.6 LKR/kg`), higher Test promo rate (`5.9% → 10.9%`), `13.0%` stockouts.
- **Holiday Split:** Non-holidays (`WAPE = 15.20%`, Bias `+0.41 kg`); Holidays (`WAPE = 19.87%`, Bias `-2.37 kg`).
- **Worst 5 Dates:** `2025-12-25` (`14.4` vs `9.72`, `-4.68`, holiday), `2025-12-06` (`9.9` vs `14.39`, `+4.49`, promo), `2025-12-11` (`13.2` vs `8.90`, `-4.30`), `2025-12-24` (`12.7` vs `8.55`, `-4.15`, holiday+stockout), `2025-12-20` (`14.4` vs `10.79`, `-3.61`, holiday).
- **Cause:** Holiday spikes are under-predicted while isolated promo days (`2025-12-06`) can over-predict.

---

### 3.5 `P014` Capsicum — High Holiday+Promo Error (`15.53%` WAPE in `v1.0`, `16.78%` in `v1.1`)
- **Profile:** Low volume (`5.69 → 7.13 kg/d`), tied for highest CV (`0.27`).
- **Holiday Split (Sharpest Contrast Across All Products):**
  - Non-holidays (`n = 38`): `WAPE = 12.20%`, Bias = **`-0.05 kg`** (very accurate!).
  - Holidays (`n = 8`): **`WAPE = 27.47%`**, Bias = **`-2.02 kg`**.
- **Worst 5 Dates:** `2025-12-22` (`12.2` vs `7.18`, `-5.02`, holiday+promo+rain+stockout), `2025-12-23` (`11.0` vs `6.83`, `-4.17`, holiday+promo+rain), `2025-12-24` (`10.9` vs `6.83`, `-4.07`, holiday+promo), `2025-12-06` (`11.4` vs `7.43`, `-3.97`), `2025-12-20` (`11.2` vs `7.66`, `-3.54`, holiday).
- **Cause:** Capsicum performs well on normal days (`12.2%` WAPE), but **holiday × promotion** compounding (`is_holiday=1` + `promotion_active=1` on `Dec 22–24`) is severely under-estimated by the global tree model.

---

### 3.6 `P006` Beans — High WAPE (`15.42%` in `v1.0`, `15.46%` in `v1.1`)
- **Profile:** `14.67 → 16.55 kg/d`, `CV = 0.22`, `8.7%` stockouts.
- **Holiday Split:** Non-holidays (`WAPE = 14.00%`, Bias `+0.31 kg`); Holidays (`WAPE = 20.85%`, Bias `-3.69 kg`).
- **Worst 5 Dates:** `2025-11-17` (`11.5` vs `20.00`, `+8.50`, promo+rain Monday), `2025-12-24` (`21.0` vs `13.75`, `-7.25`, holiday), `2025-12-21` (`26.3` vs `19.21`, `-7.09`, holiday), `2025-12-25` (`21.3` vs `14.50`, `-6.80`, holiday), `2025-11-21` (`11.1` vs `16.22`, `+5.12`, rain Friday).
- **Cause:** Systematic holiday under-prediction (`-3.69 kg`) paired with over-prediction on rainy non-holiday days (`2025-11-17`, `2025-11-21`).

---

## 4. Recommended Improvements (Ranked by Priority)

1. **[Priority 1 — High Impact] Model Relative/Normalized Demand or Separate High- vs. Low-Volume Scaling:**
   - Because a single global MSE tree splits on raw `kg` (`6.5 kg` Cauliflower vs `52 kg` Potato), global `holiday` and `promotion` leaf adjustments are dominated by high-volume staples (`Tomato`, `Potato`, `Red onion`). Training on `log1p(true_demand_kg)` or normalized demand (`y / rolling_mean_28`) lets holiday/promo multipliers scale proportionally per product.
2. **[Priority 2 — High Impact] Explicit `holiday_x_promo` & Holiday-Type Features:**
   - Replace binary `is_holiday` alone with `holiday_x_promo` and holiday category/weight from `holidays.csv` (addressing `Capsicum` `27.47%` holiday WAPE and `Tomato` `-11.22 kg` holiday bias).
3. **[Priority 3 — Medium Impact] Live PostgreSQL Sales Integration:**
   - Sync daily store `SaleItem` totals (and track stockout flags) into inference rather than relying on the static 2025 CSV.
4. **[Priority 4 — Operational Buffer] Product-Specific Safety Stock on High-CV / Short-Shelf-Life Items:**
   - Keep `Cauliflower` (`19.6%` stockouts) and `Tomato` (`21.7%` stockouts) covered via `ReplenishmentCalculator` safety stock (`SS`) rather than forcing the ML model to over-predict normal days.

---

## 5. Is Further Model Experimentation Justified?

- **Not for simple hyperparameter tweaking or adding generic calendar features** (already tested in `v1.1.0-lgb`, which did not beat `v1.0.0-lgb` on Test WAPE: `12.77%` vs `12.74%`).
- **Yes — ONLY for targeted structural changes** tested on Validation:
  1. **Target transformation (`log1p(y)` or `y / rolling_mean_28`)** so holiday/promo effects scale proportionally across both `6.5 kg` and `50 kg` vegetables.
  2. **`holiday_x_promo` interaction & holiday type** from `holidays.csv`.
- Until such a targeted experiment beats `v1.0.0-lgb` on **both Validation and Test**, **`v1.0.0-lgb` should remain the production model**.
