# AI FreshStock — Investigation: Tomatoes Formula Breakdown Showing `SINGLE_DAY` & `Anchor Date: N/A`

**Date:** 2026-12-02  
**Mode:** Strictly Read-Only (no source files, database records, recommendations, or services modified)

---

## 1. Final Verdict

- **Primary Cause — A. Old Persisted Recommendation:** The displayed Tomatoes recommendation (`ee9c48aa-f7f7-4137-a1e7-5a6d307a5d7e`) was generated and persisted at **`2026-12-02T07:41:00.341Z`** (`13:11:00 IST`), **74 minutes before** the multi-day replenishment implementation (`2026-12-02T08:55:05Z`–`08:55:32Z`).
- **Secondary Display Behavior — B. Frontend Fallback Labels:** When rendering a legacy `formulaInputsJson` object that lacks `forecastAnchorDate` and `forecastMethod`, [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L557-L578) defaults them to `'N/A'` and `'SINGLE_DAY'`.
- **Ruled Out:** Not a backend persistence bug (`C`) and not a `FALLBACK_SINGLE_DAY_SCALED` execution (`D`).

---

## 2. Exact Persisted Tomatoes Record (`PostgreSQL`)

- **Recommendation ID:** `ee9c48aa-f7f7-4137-a1e7-5a6d307a5d7e`
- **Created At:** `2026-12-02T07:41:00.341Z`
- **Product ID:** `96ee9ab9-a069-4129-b1b1-931c24d71d6d` (`Tomatoes`, `VEG-TOM-004`)
- **ForecastRun ID:** `01e4497a-b9a0-4599-8714-f7a87477cf8e` (`runDate = 2026-12-07`)
- **Stored `recommendedQtyKg`:** `56.501`
- **Stored `formulaInputsJson`:**
  - `F = 41.501`, `H = 2`, `SS = 15`, `U = 0`, `E = 0`, `I = 0`, `L = 1`, `SL = 5`
  - `R_raw = 56.501`, `S_max = 103.753`, `R_shelf = 56.501`, `R_final = 56.501`
  - `forecastMethod`: **absent** (`undefined`)
  - `forecastAnchorDate`: **absent** (`undefined`)
  - `dailyForecasts`: **absent** (`undefined`)

---

## 3. Timestamp Comparison

| Event / Artifact | Timestamp (UTC) |
|---|---|
| Tomatoes Recommendation `ee9c48aa-...` created | `2026-12-02T07:41:00.341Z` |
| Latest Completed ForecastRun `2b6669a7-...` (`2026-12-03`, `43.167 kg`) created | `2026-12-02T07:33:52.098Z` |
| `replenishment.calculator.ts` updated (multi-day + timeline fix) | `2026-12-02T08:55:05.587Z` |
| `replenishment.service.ts` updated (multi-day + timeline fix) | `2026-12-02T08:55:32.045Z` |

Because no **Generate Recommendations** action was executed after `08:55:32Z`, the table and Formula Breakdown modal continue to display the pre-implementation `07:41:00Z` record.

---

## 4. Frontend & Backend Trace

1. **Frontend ([replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L553-L580)):**
   - Reads `selectedForDetails.formulaInputsJson` directly from `GET /v1/replenishment/recommendations`.
   - Line 557: `selectedForDetails.formulaInputsJson?.forecastAnchorDate || 'N/A'` → displays **`N/A`**.
   - Line 578: `selectedForDetails.formulaInputsJson?.forecastMethod || 'SINGLE_DAY'` → displays **`SINGLE_DAY`**.
2. **Backend ([replenishment.calculator.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.calculator.ts#L24-L246), [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)):**
   - `ForecastIntegrationMethod` only allows `'MULTI_DAY' | 'FALLBACK_SINGLE_DAY_SCALED'`.
   - No backend code path ever persists `'SINGLE_DAY'`.
   - When `calculateReplenishment()` runs under the new code, it persists `forecastMethod` (`'MULTI_DAY'` or `'FALLBACK_SINGLE_DAY_SCALED'`), `forecastAnchorDate`, `forecastRunDate`, and `dailyForecasts`, and the explanation string uses the exact same `F` as the calculator.

---

## 5. Numerical Comparison

| Source | `F` (kg) | `H` | `S_max` (kg) | `R_final` (kg) |
|---|---:|---:|---:|---:|
| Displayed legacy row (`ee9c48aa-...`, linked to `01e4497a-...` `2026-12-07`) | `41.501` | 2 | `103.753` | `56.501` |
| Latest persisted `ForecastRun` (`2b6669a7-...`, `2026-12-03`, 1-day) | `43.167` | — | — | — |
| Live ML Multi-Day (`2026-12-03` + `2026-12-04`, `43.167 + 46.376`) | `89.543` | 2 | `230.885` | `104.543` |

---

## 6. Conclusion

No code or persistence bug exists. Clicking **Generate Recommendations** once on `/replenishment` will supersede the legacy `07:41:00Z` rows and persist new recommendations with `MULTI_DAY`, `forecastAnchorDate`, and `dailyForecasts`.
