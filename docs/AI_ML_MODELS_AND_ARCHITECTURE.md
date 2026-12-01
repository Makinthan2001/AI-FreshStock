# AI FreshStock — AI/ML Models & Technical Architecture Analysis

**Document Purpose:** Complete, code-verified technical analysis of all AI, Machine Learning (ML), explainability, optimization, and LLM components implemented in **AI FreshStock** (`D:\Projects\AI FreshStock`), prepared for technical review, university project presentation, and viva examination.

---

## 1. Executive Summary

**AI FreshStock** is a fresh vegetable retail management system combining transactional POS/weighing operations with predictive demand intelligence. A full audit of the source code across the Python FastAPI ML microservice (`ml-service`), NestJS backend (`backend`), PostgreSQL/Prisma schema (`backend/prisma/schema.prisma`), and Next.js frontend (`frontend`) confirms the following verified AI/ML and algorithmic stack:

1. **Trained Machine Learning Model:** **LightGBM Regressor** (`lgb.LGBMRegressor`, version `v1.0.0-lgb`) trained on 15 vegetable SKUs across 365 days (5,475 rows) using 24 zero-leakage engineered features. It achieves **MAE = 2.521 kg**, **RMSE = 3.94 kg**, and **WAPE = 12.74%** on the chronological hold-out test set, outperforming both 7-day Seasonal Naive (**17.18% WAPE**) and 7-day Moving Average (**16.93% WAPE**) baselines.
2. **Explainable AI (XAI):** **LightGBM TreeSHAP** (`pred_contrib=True`) for per-prediction local feature attributions and **LightGBM Split Feature Importance** for global rankings, explicitly marked with a non-causal statistical notice.
3. **Deterministic Replenishment & Simulation Engines (Rule-Based, Not ML):**
   - **Shelf-Life-Aware Replenishment Calculator** (`calculateReplenishment`) converts ML demand forecasts (`F`) plus live PostgreSQL batch stock (`U`, `E`), incoming deliveries (`I`), supplier lead time (`L`), and produce shelf life (`SL`) into capped purchase quantities.
   - **Strategy Profit Simulation Engine** compares 4 deterministic purchasing policies (Strategies A–D), all strictly marked `isSimulated: true`.
4. **LLM Integration (Read-Only Explanation Assistant):** **OpenAI Chat Completions API** (defaulting to `gpt-4o-mini`) wrapped in prompt-injection delimiters, post-response **number-grounding validation**, and a **deterministic text fallback** (`deterministic-fallback`). It performs **explanation only**—never demand forecasting or database mutations.
5. **Important Verification Finding (XGBoost):** Although `xgboost==3.4.1` is listed in `ml-service/requirements.txt` and `XGBRegressor` is imported in `ml-service/src/models/train.py`, **XGBoost is never instantiated, trained, evaluated, or served**. LightGBM is the sole trained ML forecasting model.

---

## 2. All Identified AI/ML Models & Algorithms

### 2.1 LightGBM Demand Forecasting Model (`LGBMRegressor` — `v1.0.0-lgb`)

1. **Model Name and Type:** LightGBM Regressor (`lightgbm.LGBMRegressor`), a gradient-boosted decision tree (GBDT) supervised regression model.
2. **What the Model Does:** Predicts unconstrained **day-ahead vegetable demand (kg)** for a given product (`P001`–`P015`) and target date, along with a **95% prediction interval** (`lowerBoundKg`, `upperBoundKg`).
3. **Why This Model Was Selected:**
   - GBDT models handle mixed tabular features (calendar integers, weather floats, price ratios, lagged demand) without requiring feature scaling.
   - LightGBM uses histogram-based tree splitting and leaf-wise growth, providing fast training/inference on CPU and native **TreeSHAP** (`pred_contrib=True`) support.
4. **How the Model Works:** Builds an ensemble of decision trees sequentially (`n_estimators=400`, `learning_rate=0.04`, `max_depth=6`, `num_leaves=31`, `subsample=0.85`, `colsample_bytree=0.85`), where each tree minimizes residual prediction errors from previous trees, stopping early if validation error does not improve for 35 rounds. At inference, predictions are clipped at `0.0 kg` (`max(0.0, pred_val)`), and 95% bounds are computed using the test-set residual standard deviation: $\hat{y} \pm 1.96 \times 3.933\text{ kg}$.
5. **Input Features and Data (24 Features):** Defined in `FEATURE_COLUMNS` (`ml-service/src/features/pipeline.py`):
   - **Product Identifier:** `product_idx` (integer `1..15` mapped from `P001..P015`)
   - **Calendar (6):** `day_of_week`, `day_of_month`, `month`, `day_of_year`, `is_weekend`, `is_holiday`
   - **Weather (4):** `temperature_c`, `rainfall_mm`, `humidity_percent`, `is_rainy`
   - **Pricing & Promotions (4):** `selling_price_per_kg`, `wholesale_price_per_kg`, `price_ratio`, `promotion_active`
   - **Historical Lagged Demand (5):** `lag_1`, `lag_2`, `lag_7`, `lag_14`, `lag_28`
   - **Rolling Statistics (4):** `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_28`
6. **Output and Predictions:** JSON `PredictResponse` containing `productId`, `targetDate`, `forecastedQtyKg`, `lowerBoundKg`, `upperBoundKg`, `confidence` (`0.95`), and `modelVersion` (`"v1.0.0-lgb"`).
7. **Training Methodology:**
   - Fixed random seed (`SEED = 42`).
   - Strict **chronological split** (zero random shuffling, zero future data leakage):
     - **Training set:** `2025-01-01` to `2025-09-30` (4,095 rows)
     - **Validation set (early stopping):** `2025-10-01` to `2025-11-15` (690 rows)
     - **Test set (hold-out evaluation):** `2025-11-16` to `2025-12-31` (690 rows)
   - All lag and rolling features use `.shift(1)` prior to computation so target day `t` is never included in its own features.
8. **Dataset Used for Training:** Synthetic canonical dataset located in `ml-service/data/source/`:
   - `daily_demand.csv`: 5,475 rows (`2025-01-01` to `2025-12-31`, 15 vegetable products) with target column `true_demand_kg`.
   - Auxiliary source tables merged during feature engineering: `products.csv` (15 rows), `weather.csv`, `market_prices.csv`, `holidays.csv`, `promotions.csv`.
   - Derived feature matrix stored at `ml-service/data/processed/feature_matrix.csv`.
9. **Trained vs. Pretrained Weights:** **Trained from scratch** on the project's synthetic dataset and serialized via `joblib` to `ml-service/models/model.joblib` (trained `2026-11-24T14:28:07`). No external pretrained weights are used.
10. **Evaluation Metrics:** `MAE` (kg), `RMSE` (kg), and `WAPE` (%) computed by `compute_metrics()` (`ml-service/src/models/evaluator.py`).
11. **Model Accuracy / Performance Results (Verified from `ml-service/models/metadata.json`):**
    - **LightGBM (`v1.0.0-lgb`):** `MAE = 2.521 kg`, `RMSE = 3.94 kg`, `WAPE = 12.74%`, `residualStd = 3.933 kg`.
    - **7-Day Seasonal Naive Baseline:** `MAE = 3.399 kg`, `RMSE = 5.034 kg`, `WAPE = 17.18%`.
    - **7-Day Moving Average Baseline:** `MAE = 3.35 kg`, `RMSE = 4.964 kg`, `WAPE = 16.93%`.
    - **Top 5 Features (Split Importance):** `day_of_week` (414), `lag_1` (271), `selling_price_per_kg` (260), `rolling_mean_14` (256), `price_ratio` (254).
12. **Where Implemented:**
    - Training: `ml-service/src/models/train.py` (`train_models`)
    - Feature Pipeline: `ml-service/src/features/pipeline.py` (`build_feature_matrix`, `extract_single_feature_vector`)
    - Inference & Serving: `ml-service/src/model_loader.py` (`ModelService.predict_one`, `predict_batch`) & `ml-service/src/api/routes.py` (`/v1/predict`, `/v1/predict/batch`)
    - Backend Integration: `backend/src/lib/ml-client/ml-client.service.ts` (`MLClientService`), `backend/src/modules/forecasts/forecasts.service.ts` (`ForecastsService`)
13. **How Frontend and Backend Interact With It:**
    - Admin clicks **Run Day-Ahead Forecast** on `/forecasts` (`frontend/src/app/(admin)/forecasts/page.tsx`).
    - Next.js calls NestJS `POST /v1/forecasts/run`.
    - NestJS maps active PostgreSQL products to canonical codes (`P001`–`P015`) via `PRODUCT_NAME_MAP` and calls FastAPI `POST /v1/predict/batch` authenticated with header `X-Internal-Key`.
    - FastAPI returns point forecasts + 95% bounds; NestJS persists `ForecastRun` and `ForecastResult` rows in PostgreSQL and returns them to Next.js.
14. **Real-World Use Case in AI FreshStock:** Helps shop owners anticipate next-day demand per vegetable (accounting for weekends, holidays, weather, price changes, and recent sales trends) to prevent both stockouts and over-ordering perishable produce.

---

### 2.2 LightGBM TreeSHAP Explainability (`pred_contrib=True`)

1. **Model Name and Type:** Exact TreeSHAP (SHapley Additive exPlanations for tree ensembles) via LightGBM's native `model.predict(features_df, pred_contrib=True)` plus global split importance.
2. **What It Does:** Explains **why** the LightGBM model predicted a specific kg quantity for a product on a target date by attributing positive (`+kg`) or negative (`-kg`) contributions to each input feature relative to the baseline expected value.
3. **Why Selected:** Retail managers need transparent reasoning rather than black-box numbers before committing cash to perishable stock purchases.
4. **How It Works:** Decomposes a single prediction $f(x)$ into $\text{baseValueKg} + \sum \phi_i$, sorts features by $|\phi_i|$, and returns the top 8 drivers with human-readable labels (`FEATURE_LABELS`). If `pred_contrib` raises an exception, it falls back to normalized global `feature_importances_`.
5. **Input / Output:** Input is the same `PredictRequest` (`productId`, `targetDate`, optional overrides); output is `ExplainResponse` containing `baseValueKg`, `forecastedQtyKg`, `method` (`"LightGBM TreeSHAP (pred_contrib)"`), `nonCausalNotice`, and `topFeatures` (`feature`, `label`, `value`, `contributionKg`, `direction`).
6. **Training / Dataset / Weights:** Uses the already-trained LightGBM model (`model.joblib`); requires no separate training.
7. **Evaluation Metrics:** Not applicable (explainability decomposition; verified by unit/API tests in `ml-service/tests/test_api.py`).
8. **Where Implemented & Frontend/Backend Flow:** `ml-service/src/model_loader.py` (`explain_one`, `get_global_importance`) → `POST /v1/explain` & `GET /v1/explain/global` → NestJS `ForecastsController` → **Why?** button modal on `/forecasts`.
9. **Real-World Use Case:** Allows the Admin to inspect whether a high tomato forecast is driven by weekend demand (`day_of_week`), recent sales momentum (`lag_1`), or a price ratio change (`price_ratio`), while reminding users that associations are non-causal.

---

### 2.3 Baseline Forecasting Models & NestJS Heuristic Fallback

1. **Models:**
   - **7-Day Seasonal Naive:** $\hat{y}(t) = y(t - 7)$ (`lag_7`), implemented in `ml-service/src/models/train.py` for benchmark comparison (`WAPE = 17.18%`).
   - **7-Day Moving Average:** $\hat{y}(t) = \frac{1}{7}\sum_{k=1}^{7} y(t - k)$ (`rolling_mean_7`), implemented in `ml-service/src/models/train.py` (`WAPE = 16.93%`).
   - **NestJS Heuristic Fallback (`fallback-heuristic`):** Deterministic fallback inside `MLClientService.heuristicFallbackSingle()` (`backend/src/lib/ml-client/ml-client.service.ts`) triggered only if the FastAPI ML service is unreachable or times out (`4000 ms`).

---

### 2.4 XGBoost (`XGBRegressor`) — Imported Only, Not Used

- `xgboost==3.4.1` is declared in `ml-service/requirements.txt`, and `from xgboost import XGBRegressor` appears on line 10 of `ml-service/src/models/train.py`.
- However, **no `XGBRegressor` instance is created, trained, evaluated, or saved anywhere in the codebase**. Only `lgb.LGBMRegressor` is trained and deployed.

---

### 2.5 Shelf-Life-Aware Inventory Replenishment Engine (Rule-Based)

- **Type:** Deterministic mathematical & rule-based optimization (`calculateReplenishment` in `backend/src/modules/replenishment/replenishment.calculator.ts`). **Not an ML model** — it consumes ML forecast output (`F`) as one of its inputs.
- **Inputs:** `F` (ML forecast demand over horizon `H`), `U` (usable non-expiring stock from PostgreSQL batches), `E` (expiring stock), `I` (incoming open PO quantities), `SS` (safety stock), `L` (supplier lead time days), `SL` (product shelf life days), optional `MOQ` and `budgetCapLkr`.
- **Outputs:** `recommendedQtyKg` (`R_final`), `rawRequirementKg`, `shelfLifeCapKg`, `estimatedCostLkr`, `riskFlags`, human-readable `explanation`, and `formulaInputsJson`.

---

### 2.6 Strategy Profit Optimisation Simulator (Rule-Based, `SIMULATED`)

- **Type:** Deterministic backtesting/simulation engine (`backend/src/modules/simulation/simulation.engine.ts`). **Not an ML model.**
- **What It Does:** Simulates 4 purchasing policies over an identical historical daily demand series (`Strategy A: Static Min/Max`, `Strategy B: Forecast Only`, `Strategy C: AI FreshStock Shelf-Life-Aware`, `Strategy D: Budget-Constrained AI`) and outputs simulated gross profit, wastage cost, service level %, and daily timelines. All outputs carry `isSimulated: true`.

---

### 2.7 OpenAI Read-Only Explanation Assistant (`gpt-4o-mini` + Grounding Validator)

- **Model:** OpenAI Chat Completions API defaulting to `gpt-4o-mini` (`OPENAI_MODEL` in `backend/src/config/env.validation.ts` and `OpenAiService` in `backend/src/lib/openai/openai.service.ts`).
- **Role:** Natural-language **explanation only** of verified database/ML facts; zero predictions and zero write/tool capabilities.

---

## 3. Sales Forecasting Workflow (End-to-End)

1. **Historical Data Collection:** Canonical daily demand, product metadata, weather, wholesale market prices, holidays, and promotions are stored in `ml-service/data/source/*.csv` (5,475 daily records across 15 vegetables for `2025-01-01`–`2025-12-31`).
2. **Data Preprocessing:** `build_feature_matrix()` merges `daily_demand.csv` with `products.csv`, `weather.csv`, `market_prices.csv`, and `holidays.csv`, imputes missing wholesale prices (`0.75 * selling_price`), encodes `product_id` (`P001..P015` → `1..15`), and sorts deterministically by `(product_id, date)`.
3. **Feature Engineering:** Computes 24 leak-free features. Crucially, all lags (`lag_1`, `lag_2`, `lag_7`, `lag_14`, `lag_28`) and rolling statistics (`rolling_mean_7/14/28`, `rolling_std_7`) apply `.shift(1)` first so target-day demand is strictly excluded.
4. **Model Training:** `train.py` splits chronologically (Train/Val/Test), fits `lgb.LGBMRegressor` with early stopping (`stopping_rounds=35`), evaluates MAE/RMSE/WAPE against baselines, and saves `model.joblib` and `metadata.json`.
5. **Prediction Generation:** At runtime, `extract_single_feature_vector()` builds the 24-feature vector for `targetDate` (resolving DB products mapped via `PRODUCT_NAME_MAP` in `ForecastsService`) and predicts point demand + 95% confidence bounds.
6. **Forecast Horizon:** **Day-ahead (1-day target date)** point forecast per product (defaulting to tomorrow when `targetDate` is omitted on `POST /v1/forecasts/run`).
7. **How Predictions Are Used:**
   - Stored in PostgreSQL (`ForecastRun`, `ForecastResult`).
   - Consumed by **Smart Replenishment** (`/replenishment`) as `F` to compute order quantities.
   - Summarized by **AI Assistant** (`/ai-assistant`) when answering Admin questions.
8. **Dashboard Display:** Displayed on `/forecasts` (summary cards, accuracy metrics `WAPE`/`MAE`/`RMSE`, per-vegetable forecast table with 95% bounds, **Why?** TreeSHAP modal, and run history) and summarized on `/dashboard`.

---

## 4. Inventory Replenishment Analysis (ML vs. Deterministic Business Rules)

AI FreshStock intentionally separates **ML demand prediction** from **business ordering rules**:

| Concern | Mechanism | ML or Rule-Based? |
|---|---|---|
| Expected customer demand (`F`) | LightGBM `v1.0.0-lgb` day-ahead prediction scaled to planning horizon | **ML-Based** |
| When to reorder | Triggered when `F + SS > U + I` (so `R_raw > 0`) | **Deterministic Rule** |
| Base order quantity (`R_raw`) | `R_raw = max(0, F + SS - U - I)` | **Deterministic Rule** |
| Planning horizon (`H`) | `H = max(1, leadTimeDays + reviewPeriodDays)` | **Deterministic Rule** |
| Shelf-life spoilage cap (`S_max`) | `S_max = max(0, (F / H) * SL - max(0, U - F))`, then `R_shelf = min(R_raw, S_max)` | **Deterministic Rule** |
| MOQ & Budget constraints | Raises non-zero order to `MOQ`, or caps at `budgetCapLkr / unitCost` | **Deterministic Rule** |
| Risk alerts | Flags `HIGH_RISK_LEAD_TIME_EXCEEDS_SHELF_LIFE`, `STOCK_EXPIRY_RISK`, `STOCKOUT_RISK` | **Deterministic Rule** |

In short: **ML predicts demand; deterministic business rules enforce shelf-life safety, lead times, safety stock, and budgets.**

---

## 5. OpenAI Integration Analysis

- **Configured Model:** `OPENAI_MODEL` (defaults to `gpt-4o-mini` in `backend/src/config/env.validation.ts` and `OpenAiService`).
- **API Integration Method:** Direct HTTPS `POST https://api.openai.com/v1/chat/completions` using `fetch` with `Bearer` auth (`OPENAI_API_KEY` stored only in backend `.env`), `temperature: 0.2`, `max_tokens: 600`, and a `12,000 ms` `AbortController` timeout. No OpenAI SDK or tool/function-calling is enabled.
- **Information Sent to the Model:**
  1. Strict read-only `SYSTEM_PROMPT` forbidding mutations or invented numbers.
  2. `<verified_data>` JSON retrieved from PostgreSQL by `AssistantRetrievalService` (scoped to `ALL`, `FORECAST`, `REPLENISHMENT`, `EXPIRY`, or `SIMULATION`).
  3. `<user_question>` sanitized by `sanitizeUntrustedText()` (max 600 chars, control characters and delimiter tags stripped).
- **Responses Generated:** Plain-English explanations summarizing verified store forecasts, expiring batches, replenishment formulas, or simulated profit comparisons. **It does NOT make predictions or modify any database records.**
- **Error, Hallucination & Unavailable Handling:**
  - If `OPENAI_API_KEY` is missing/placeholder, times out, or returns an HTTP error, `AssistantService` switches to `deterministic-fallback` (`buildDeterministicSummary()`).
  - Even when OpenAI responds `200 OK`, `validateGroundedNumbers()` checks every numeric value in the reply against `collectAllowedNumbers(facts)`. If ungrounded/hallucinated numbers are detected, the LLM reply is rejected (`numberValidationPassed: false`, `usedFallback: true`) and replaced with the deterministic summary.
  - Per-user rate limiting enforces `15 requests / 60 seconds`, and every query writes a redacted `ASSISTANT_QUERY` entry to `AuditLog`.

---

## 6. Overall AI Architecture

```
+-------------------------------------------------------------------------+
| 1. DATA SOURCES                                                         |
|  - Canonical CSVs (ml-service/data/source/*.csv: demand, weather,       |
|    market_prices, holidays, promotions, products)                       |
|  - Live Store DB (PostgreSQL via Prisma: Products, Batches, POs, Sales) |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| 2. DATA PREPROCESSING & FEATURE ENGINEERING (ml-service/src/features)   |
|  - Merge weather, wholesale prices, holidays                            |
|  - 24 leak-free features (.shift(1) lags 1/2/7/14/28, rolling stats)    |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| 3. ML TRAINING & SERVING (FastAPI :8000)                                |
|  - LightGBM Regressor (v1.0.0-lgb -> models/model.joblib)               |
|  - LightGBM TreeSHAP (pred_contrib=True) + Split Feature Importance     |
|  - Auth: X-Internal-Key | Endpoints: /v1/predict/batch, /v1/explain     |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| 4. NESTJS BACKEND (:4000) — FORECASTING, RULES & SIMULATION             |
|  - MLClientService (with heuristic fallback on timeout/error)           |
|  - ForecastsService -> saves ForecastRun & ForecastResult in PostgreSQL |
|  - ReplenishmentCalculator (Rule-based: F, U, E, I, SS, L, SL, MOQ)     |
|  - SimulationEngine (Rule-based Strategies A-D, isSimulated: true)      |
+------------------------------------+------------------------------------+
                                     |
          +--------------------------+--------------------------+
          |                                                     |
          v                                                     v
+-----------------------------------+   +---------------------------------+
| 5A. NEXT.JS DASHBOARD (:3000)     |   | 5B. OPENAI READ-ONLY ASSISTANT  |
|  - /forecasts (Predictions + Why) |   |  - AssistantRetrievalService    |
|  - /replenishment (Formula + PO)  |   |    reads verified PostgreSQL    |
|  - /profit-optimisation (SIM)     |   |    facts (<verified_data>)      |
|  - /dashboard                     |   |  - OpenAiService (gpt-4o-mini)  |
+-----------------------------------+   |  - validateGroundedNumbers() +  |
                                        |    deterministic-fallback       |
                                        |  - Next.js /ai-assistant        |
                                        +---------------------------------+
```

---

## 7. Model & Algorithm Comparison Table

| Model / Algorithm | Purpose | Input | Output | ML or Rule-Based | Implementation Status |
|---|---|---|---|---|---|
| **LightGBM Regressor (`v1.0.0-lgb`)** | Day-ahead vegetable demand forecasting | 24 engineered features (lags, rolling stats, calendar, weather, price, promo, product) | Point forecast (`kg`) + 95% confidence bounds | **ML-Based** | **Trained and Ready / Fully Implemented** |
| **LightGBM TreeSHAP (`pred_contrib`)** | Local & global forecast explainability | Single-row 24-feature vector + trained LightGBM model | Top-8 feature contributions (`+kg` / `-kg`) + base value | **XAI (Model Introspection)** | **Fully Implemented** |
| **7-Day Seasonal Naive** | Training benchmark baseline | `lag_7` demand (7 days prior) | Baseline demand (`kg`) for test evaluation | **Rule-Based Baseline** | **Fully Implemented (Eval Only)** |
| **7-Day Moving Average** | Training benchmark baseline | `rolling_mean_7` demand | Baseline demand (`kg`) for test evaluation | **Rule-Based Baseline** | **Fully Implemented (Eval Only)** |
| **Heuristic Batch Fallback** | Resilience when FastAPI ML service is down | Request `sellingPrice` / static fallback | Fallback `kg` estimate (`fallback-heuristic`) | **Rule-Based Fallback** | **Fully Implemented** |
| **XGBoost (`XGBRegressor`)** | Listed/imported in ML service | N/A | N/A | **ML-Based** | **Configured / Imported Only (Not Used)** |
| **Replenishment Calculator** | Shelf-life-aware purchase order sizing | Forecast `F`, usable stock `U`, expiring `E`, incoming `I`, `SS`, `L`, `SL`, `MOQ`, budget | Recommended order (`kg`), cost (LKR), risk flags, formula breakdown | **Rule-Based** | **Fully Implemented** |
| **Strategy Profit Simulator** | Compare 4 purchasing strategies (A–D) | Product configs, historical demand series, horizon, daily budget | Simulated revenue, wastage, COGS, gross profit (`isSimulated: true`) | **Rule-Based** | **Fully Implemented** |
| **OpenAI (`gpt-4o-mini`) + Validator** | Read-only natural-language Q&A | `<verified_data>` JSON + sanitized user question | Grounded plain-English explanation (or deterministic fallback) | **LLM (Read-Only)** | **Fully Implemented** |

---

## 8. Implementation Verification Matrix

| Component | Classification | Source File Evidence & Symbols |
|---|---|---|
| **LightGBM Demand Forecaster (`v1.0.0-lgb`)** | **Trained and Ready** & **Fully Implemented** | `ml-service/src/models/train.py` (`train_models`), `ml-service/models/model.joblib`, `ml-service/models/metadata.json`, `ml-service/src/model_loader.py` (`ModelService.predict_one`, `predict_batch`), `backend/src/modules/forecasts/forecasts.service.ts` (`ForecastsService.runDayAheadForecast`) |
| **24-Feature Zero-Leakage Pipeline** | **Fully Implemented** | `ml-service/src/features/pipeline.py` (`FEATURE_COLUMNS`, `build_feature_matrix`, `extract_single_feature_vector`), `ml-service/data/processed/feature_matrix.csv` |
| **LightGBM TreeSHAP Explainability** | **Fully Implemented** | `ml-service/src/model_loader.py` (`ModelService.explain_one`, `get_global_importance`), `ml-service/src/api/routes.py` (`/v1/explain`, `/v1/explain/global`), `frontend/src/app/(admin)/forecasts/page.tsx` |
| **7-Day Seasonal Naive & Moving Avg Baselines** | **Fully Implemented** | `ml-service/src/models/train.py` (lines 64–73), `ml-service/src/models/evaluator.py` (`compute_metrics`) |
| **ML Service Heuristic Fallback** | **Fully Implemented** | `backend/src/lib/ml-client/ml-client.service.ts` (`MLClientService.heuristicFallbackSingle`) |
| **Shelf-Life-Aware Replenishment Engine** | **Fully Implemented** | `backend/src/modules/replenishment/replenishment.calculator.ts` (`calculateReplenishment`), `backend/src/modules/replenishment/replenishment.service.ts`, `frontend/src/app/(admin)/replenishment/page.tsx` |
| **Strategy Profit Simulation Engine** | **Fully Implemented** | `backend/src/modules/simulation/simulation.engine.ts`, `backend/src/modules/simulation/simulation.service.ts`, `frontend/src/app/(admin)/profit-optimisation/page.tsx` |
| **OpenAI Read-Only Assistant + Number Validator** | **Fully Implemented** | `backend/src/lib/openai/openai.service.ts` (`OpenAiService.createChatCompletion`), `backend/src/modules/assistant/assistant.service.ts` (`AssistantService.ask`, `buildDeterministicSummary`), `backend/src/modules/assistant/assistant-validator.ts` (`validateGroundedNumbers`, `sanitizeUntrustedText`) |
| **XGBoost (`XGBRegressor`)** | **Configured but Not Integrated** | `ml-service/requirements.txt` (`xgboost==3.4.1`), `ml-service/src/models/train.py` (line 10 import only; never instantiated or trained) |

---

## 9. Limitations & Recommendations

1. **Product Mapping Constraint (`P001`–`P015`):** `ForecastsService` (`backend/src/modules/forecasts/forecasts.service.ts`) maps database products to canonical ML codes `P001`–`P015` via `PRODUCT_NAME_MAP`. Newly added vegetables whose names do not match those 15 canonical names are skipped during batch forecasting (and `extract_single_feature_vector` falls back to `P001` if called directly).
   - *Recommendation:* Retrain the model on live store sales (`SaleItem`) once sufficient store history accumulates, or add explicit `mlProductCode` mapping in product metadata.
2. **Static CSV History at Inference:** `ModelService.load()` loads `ml-service/data/source/daily_demand.csv` (covering `2025-01-01` to `2025-12-31`) into memory rather than querying recent PostgreSQL sales (`SaleItem`) for `lag_1..lag_28`.
   - *Recommendation:* Pass recent PostgreSQL daily sales lags into `PredictRequest` or sync recent sales into the feature extractor for live store operation.
3. **Synthetic Training Data:** Evaluation metrics (`MAE = 2.521 kg`, `WAPE = 12.74%`) reflect performance on the synthetic 2025 dataset (`5,475` rows) and should not be quoted as real-world production retail accuracy without live store validation.
4. **Unused `xgboost` Dependency:** `XGBRegressor` is imported in `train.py` but unused.
   - *Recommendation:* Either benchmark XGBoost alongside LightGBM in `train.py` with model selection on the validation set, or remove the unused import/dependency to slim down the Docker image.
