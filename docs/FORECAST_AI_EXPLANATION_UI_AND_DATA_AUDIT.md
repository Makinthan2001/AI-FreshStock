# AI FreshStock — Forecast AI Explanation UI & Data Audit

**Date:** 2026-12-02  
**Project:** `D:\Projects\AI FreshStock`

---

## 1. Existing Implementation Audit (Phase 1)

### 1.1 Pre-Change Flow
1. **Frontend ([forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx)):**
   - Each row in the forecast table called `handleExplain(r.productId)` → `GET /v1/forecasts/explain/:productId?targetDate=...`.
   - The modal displayed raw TreeSHAP labels (`14-Day Average Sales`, `Input value: 17.979`, `+2.132 kg`) without a plain-English summary, positive/negative separation, practical guidance, or expandable technical details.
   - Because `forecastRunId` was not passed, the explanation was not directly bound to the persisted `ForecastRun` / `ForecastResult` record in PostgreSQL.
2. **Backend ([forecasts.controller.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.controller.ts), [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts), [ml-client.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/ml-client/ml-client.service.ts)):**
   - `GET /v1/forecasts/explain/:productId` is `@Roles(Role.ADMIN)`.
   - Maps DB `Product` to canonical ML code (`P001`–`P015`) via `PRODUCT_NAME_MAP` and calls `MLClientService.explainPrediction()`.
   - When the ML service failed, `MLClientService.explainPrediction()` returned a static `fallback-heuristic` object (`15.0 kg`), which did not match persisted `ForecastResult` values.
3. **ML Service ([routes.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/api/routes.py), [model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py), [pipeline.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/features/pipeline.py)):**
   - `POST /v1/explain` requires `X-Internal-Key` and calls `ModelService.explain_one(req, top_n=8)`.
   - Uses all **37 features** (`FEATURE_COLUMNS`) and `FEATURE_LABELS` (37 entries matching `FEATURE_COLUMNS` 1:1).
   - Computes TreeSHAP contributions via `self.model.predict(features_df, pred_contrib=True)`.

---

## 2. OpenAI Configuration Verification (Phase 2)

Inspected [env.validation.ts](file:///D:/Projects/AI%20FreshStock/backend/src/config/env.validation.ts), [openai.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/openai/openai.service.ts), and `backend/.env` presence checks (no secret values exposed):

- `OPENAI_API_KEY` is configured in `backend/.env` (non-empty, non-placeholder).
- `OPENAI_MODEL` is unset in `backend/.env`, so `env.validation.ts` and `OpenAiService` default to `gpt-4o-mini` (live API returned `gpt-4o-mini-2024-07-18`).
- `OpenAiService` (`OpenAiModule`) calls `https://api.openai.com/v1/chat/completions` in strictly read-only mode, never logs headers or keys, and returns structured fallback metadata on missing key, timeout, or HTTP error.
- No `NEXT_PUBLIC_*` OpenAI environment variables exist.

---

## 3. Backend Architecture (Phase 3)

- Added `POST /v1/forecasts/:runId/explain` (`@Roles(Role.ADMIN)`) in [forecasts.controller.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.controller.ts) with DTO validation ([explain-forecast.dto.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/dto/explain-forecast.dto.ts)).
- Created [forecast-explain.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecast-explain.service.ts):
  1. Loads the verified `ForecastRun`, `ForecastResult`, `Product`, and current non-expired `InventoryBatch` stock sum from PostgreSQL.
  2. Calls `MLClientService.explainPrediction()` for TreeSHAP contributions; if ML returns `fallback-heuristic`, preserves the persisted `ForecastResult.forecastedQtyKg` and marks `shapAvailable: false`.
  3. Maps all 37 features to human-readable labels, units, and plain descriptions (`SIMPLE_FEATURE_META`), split into `positiveFactors` and `negativeFactors`.
  4. Calls `OpenAiService.createChatCompletion(..., { responseFormatJson: true })` with `<verified_data>` delimiters.
  5. Validates OpenAI JSON output for required fields, valid feature keys, and **number grounding** (`areNumbersGrounded()`), rejecting any ungrounded or fabricated numbers and falling back to a deterministic template (`source: 'deterministic-fallback'`).
  6. Never allows OpenAI to alter `forecastedQtyKg`, `baseValueKg`, `contributionKg`, or `value`.

---

## 4. UI Changes (Phase 4)

- Created [WhyThisForecastModal.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/components/forecasts/WhyThisForecastModal.tsx) and wired it into [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx) and [forecasts.ts](file:///D:/Projects/AI%20FreshStock/frontend/src/lib/api/forecasts.ts):
  - **Forecast Summary:** Product name, formatted forecast date, predicted kg + confidence range + verified stock (when available), and model version badge.
  - **Why do we expect this?:** Plain-English AI summary + historical pattern note + source label.
  - **What Increased / Reduced This Forecast:** Side-by-side (responsive `grid-cols-1 sm:grid-cols-2`) positive and negative factor cards with simple labels, kg impact badges, and plain descriptions.
  - **Practical Interpretation:** Cautious operational guidance + explicit limitations list.
  - **Non-Causal Notice:** Always visible.
  - **Expandable Technical Details:** Collapsible section showing run model version, TreeSHAP method, baseline kg, predicted kg, `log1p`-to-kg attribution note, and all top feature keys, input values, units, and kg contributions.
  - **Loading, Error & Retry States:** Non-blocking modal loading spinner, error banner with **Retry**, and fallback banner with **Retry AI** when deterministic fallback is active.

---

## 5. Example Actual AI Explanation & Original TreeSHAP Evidence

Verified live on `POST /v1/forecasts/6d923832-9d07-401f-bab7-61ea8526b9f3/explain` for **Beans** (`2026-12-04`, `v1.2.0-lgb`):

- **Persisted & Returned Forecast:** `19.7 kg` (Base value: `14.727 kg`)
- **AI Model:** `gpt-4o-mini-2024-07-18` (`source: "openai"`, `fallbackUsed: false`)
- **AI Summary:** *"We expect to sell about 19.7 kg of beans on December 4, 2026."*
- **Why We Expect This:** *"This forecast is based on recent sales trends, which have been around 18 kg per day. Additionally, a slight decrease in price recently may encourage more customers to buy beans."*
- **Original TreeSHAP Evidence (Preserved Unchanged):**
  - `rolling_mean_14` (`14-Day Average Sales`, input `17.979 kg/day`): **`+2.065 kg`**
  - `price_change_7d` (`7-Day Price Change (%)`, input `-0.086 %`): **`+0.852 kg`**
  - `lag_14` (`Sales 2 Weeks Ago (Lag 14)`, input `11.1 kg`): **`-0.407 kg`**

---

## 6. Numerical Correctness Audit (Phase 5)

Audited `ModelService.explain_one()` ([model_loader.py](file:///D:/Projects/AI%20FreshStock/ml-service/src/model_loader.py#L217-L307)) on Beans (`P006`, `2026-12-04`, `sellingPrice = 420.0`):

1. **Feature Completeness:** All **37** features in `FEATURE_COLUMNS` are evaluated (`pred_contrib=True` returns 37 feature contributions + 1 base value).
2. **Exact Additive Identity in `log1p` Space:**
   - `raw_base (log1p) = 2.755393`
   - `sum(feature_contribs_log1p) = 0.378271`
   - `raw_base + sum = 3.133664` vs `raw_pred = 3.133664` (difference `5.77e-15`).
3. **Proportional `log1p`-to-kg Mapping:**
   - `pred_kg = expm1(3.133664) = 21.957944 kg`, `base_kg = expm1(2.755393) = 14.727218 kg`, `delta_kg = 7.230726 kg`, `scale = delta_kg / sum_feat_log = 19.115191`.
   - Because `expm1` is nonlinear, **kg-space contributions are proportional allocations of `forecastedQtyKg - baseValueKg`, NOT exact additive Shapley values in original kg space**. This is explicitly disclosed in `attributionNote` in both the API response and Technical Details UI.
   - Because `expm1` is strictly monotonic, `scale > 0` whenever `delta_log != 0`, preserving feature direction (with `±0.01 kg` neutral threshold).
   - Summing all 37 rounded `contributionKg` values yields `7.230 kg` vs `delta_kg = 7.231 kg` (`0.001 kg` rounding difference). Returning `top_n = 8` features yields `6.135 kg` (`sum_top8`), with the remaining `1.096 kg` across the other 29 features.

---

## 7. Files Changed

- [openai.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/lib/openai/openai.service.ts) — Added optional `OpenAiCompletionOptions` (`responseFormatJson`, `maxTokens`, `temperature`).
- [explain-forecast.dto.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/dto/explain-forecast.dto.ts) — Added DTO for `POST /v1/forecasts/:runId/explain`.
- [forecast-explain.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecast-explain.service.ts) — Added verified forecast explanation service with OpenAI structured JSON + grounding validation + deterministic fallback.
- [forecast-explain.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecast-explain.service.spec.ts) — Added 6 unit tests covering OpenAI grounded output, missing key, OpenAI unavailable, invalid/ungrounded AI response rejection, ML TreeSHAP unavailable, and missing run/product 404s.
- [forecasts.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.service.ts) — Exported `PRODUCT_NAME_MAP`.
- [forecasts.controller.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.controller.ts) — Added `POST :runId/explain` (`@Roles(Role.ADMIN)`).
- [forecasts.module.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/forecasts/forecasts.module.ts) — Registered `OpenAiModule` and `ForecastExplainService`.
- [forecasts.ts](file:///D:/Projects/AI%20FreshStock/frontend/src/lib/api/forecasts.ts) — Added `RunProductExplainResponse` types and `explainRunProductForecast()`.
- [WhyThisForecastModal.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/components/forecasts/WhyThisForecastModal.tsx) — Created redesigned plain-English + expandable technical modal.
- [forecasts/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/forecasts/page.tsx) — Integrated `WhyThisForecastModal` and `explainRunProductForecast()`.

---

## 8. Test & Verification Results (Phase 7 & Phase 8)

1. **Backend Build (`npm --prefix backend run build`):** Passed (exit code `0`).
2. **Backend Unit Tests (`npm --prefix backend test`):** Passed (`13` test files, `94/94` tests passed, including all `6` tests in `forecast-explain.service.spec.ts`).
3. **ML Service Tests (`pytest tests` in `ml-service`):** Passed (`13/13` tests passed).
4. **Frontend Production Build (`npm --prefix frontend run build`):** Passed (`next build` compiled `33/33` routes cleanly, exit code `0`).
5. **Live API Tests (`POST /v1/forecasts/:runId/explain`):**
   - **Beans (`2026-12-04`, run `6d923832-...`):** Passed (`source: "openai"`, `model: "gpt-4o-mini-2024-07-18"`, `forecastedQtyKg: 19.7` matched persisted DB value, TreeSHAP contributions preserved).
   - **Tomatoes (`2026-12-04`, run `6d923832-...`):** Passed (`source: "openai"`, `forecastedQtyKg: 46.376` matched persisted DB value).
   - **Beans on alternate date (`2026-12-07`, run `cdf8f30b-...`):** Passed (`source: "openai"`, `forecastedQtyKg: 17.342`).
6. **Browser Verification (Phase 8):**
   - **Blocked:** Browser subagent could not connect to Chrome (`DevToolsActivePort` not found / remote debugging not enabled in Chrome). Manual browser verification on `http://localhost:3000/forecasts` is still required.

---

## 9. Known Limitations

- `log1p`-to-kg proportional attribution is not an exact additive Shapley decomposition in kg space due to `expm1` nonlinearity.
- Live browser UI rendering (desktop & mobile modal layout) was not verified via automated Chrome DevTools because Chrome remote debugging was unavailable.
- Live OpenAI key removal was tested in unit tests (mocked `isConfigured() === false`) rather than mutating `backend/.env`.
