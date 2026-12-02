# AI FreshStock — Smart Replenishment UI & Data Consistency Audit

**Date:** 2026-12-02  
**Audit Mode:** Strictly Read-Only (no source files, database records, statuses, or purchase orders modified)

---

## 1. Root Cause of the Empty Recommendations Table

**Verified Root Cause:** Client-side status filtering mismatch + `handleGenerate()` not resetting `filterStatus` ([replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L155-L173), [#L348-L355](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L348-L355)):

1. All **36** `ReplenishmentRecommendation` records in PostgreSQL have `status = 'PENDING'` (`0` `APPROVED`, `0` `ORDERED`, `0` `REJECTED`).
2. `GET /v1/replenishment/recommendations?limit=100` returns all **36** rows in `res.data` (`meta.total = 36`), which `fetchData()` stores in `recommendations`.
3. The **4 summary cards** compute `totalRecommendedKg` (`818.83`), `totalEstimatedCost` (`247,878.02`), `atRiskCount` (`32`), and `readyCount` (`36`) from the **unfiltered `recommendations` array**.
4. The **Active Replenishment Recommendations** table renders **`filteredRecommendations`**, which filters `recommendations` by `filterStatus`. Whenever `filterStatus` is `APPROVED`, `ORDERED`, or `REJECTED`, `filteredRecommendations.length === 0`, triggering `"No replenishment recommendations found"` **even while the summary cards still display all 36 `PENDING` rows**.
5. Clicking **Generate Recommendations** (`handleGenerate()`) creates 18 new `PENDING` rows and calls `fetchData()`, **without resetting `filterStatus` to `'ALL'` or `'PENDING'`**, so the table remains empty if a non-`PENDING` filter is active.

*(Note: There is NO API error, NO response-field mismatch, and NO pagination cutoff—`limit=100` is valid in [query-recommendations.dto.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/dto/query-recommendations.dto.ts#L22-L27) and returns all 36 rows.)*

---

## 2. Actual Database Counts Grouped by Status

Queried directly from PostgreSQL `ReplenishmentRecommendation`:

| Status | Count | Sum `recommendedQtyKg` |
|---|---:|---:|
| `PENDING` | **36** | `818.828 kg` |
| `APPROVED` | 0 | `0.000 kg` |
| `ORDERED` | 0 | `0.000 kg` |
| `REJECTED` | 0 | `0.000 kg` |
| **Total** | **36** | **`818.828 kg`** |

- **Two identical 18-product generation runs exist (`4` seconds apart):**
  - **Run 1 (`2026-12-02T07:40:55–56Z`):** `18` `PENDING` rows, `409.41 kg`, `LKR 123,939.01`, `16` at-risk products.
  - **Run 2 (`2026-12-02T07:40:59–41:00Z`):** `18` `PENDING` rows, `409.41 kg`, `LKR 123,939.01`, `16` at-risk products.
  - Both runs point to `forecastRunId = 01e4497a-b9a0-4599-8714-f7a87477cf8e` (`2026-12-07`), because [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts#L62-L68) still orders `forecastRun` by `runDate: 'desc'` instead of `createdAt: 'desc'`.

---

## 3. Summary-Card Calculation Sources

All four cards in [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx#L161-L173) are calculated client-side from `recommendations` (all 36 rows from `GET /v1/replenishment/recommendations?limit=100`):

- **Recommended Order Total (`818.83 kg`):** `recommendations.reduce((acc, r) => acc + Number(r.recommendedQtyKg), 0)`
- **Estimated Procurement Cost (`LKR 247,878.02`):** `recommendations.reduce((acc, r) => acc + Number(r.estimatedCostLkr), 0)`
- **Items with Expiry Risks (`32 products`):** Counts **recommendation rows** where `riskFlags.length > 0 || formulaInputsJson.E > 0`. In reality, this represents **`16` unique products × `2` duplicate runs = `32` recommendation rows** (not 32 distinct products!).
- **Ready for PO Conversion (`36 pending / approved`):** Counts rows with `status === 'PENDING' || status === 'APPROVED'`.

---

## 4. API Endpoint & Response-Field Analysis

- **Summary cards & Table:** `GET /v1/replenishment/recommendations?limit=100` → [replenishment.controller.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.controller.ts#L46-L50) → `ReplenishmentService.findAll()` → returns `{ data: [...36 items], meta: { page: 1, limit: 100, total: 36, totalPages: 1 } }`.
- **Generate action:** `POST /v1/replenishment/generate` → `ReplenishmentService.generateRecommendations()` → returns `{ success: true, count: 18, forecastRunId, recommendations: [...] }`.
- **Status filter:** Client-side only in `replenishment/page.tsx` (`ALL`, `PENDING`, `APPROVED`, `ORDERED`, `REJECTED`); `GET /v1/replenishment/recommendations` is NOT re-queried with `?status=...`.
- **Response fields:** All expected fields (`recommendedQtyKg`, `estimatedCostLkr`, `riskFlags`, `formulaInputsJson`, `status`, `product`) match cleanly between backend and frontend.

---

## 5. Explanation of the 18 vs. 36 Count Discrepancy

`ReplenishmentService.generateRecommendations()` ([replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts#L175-L192)) **inserts** 18 new `PENDING` rows (one per active product) on every click without deleting, superseding, or deduplicating previous `PENDING` rows, and `findAll()` returns all historical + new rows (`limit=100`). Clicking **Generate Recommendations** twice created `18 + 18 = 36` `PENDING` rows.

---

## 6. Accuracy of `818.83 kg` and `LKR 247,878.02` Totals

- **Mathematically consistent with the 36 DB rows:** Both `818.83 kg` (`818.828 kg`) and `LKR 247,878.02` are computed from the exact same 36 `ReplenishmentRecommendation` records (`recommendedQtyKg` and `recommendedQtyKg * unitCost`).
- **Operationally double-counted (2×):** For a single 18-product cycle, the true totals are **`409.41 kg`** and **`LKR 123,939.01`** (`16` at-risk products). Because two identical `PENDING` batches exist in the table, the cards display **double** the actual single-cycle procurement requirement.

---

## 7. Exact Files & Functions Responsible

1. [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx) — `handleGenerate()` (does not reset `filterStatus`), `filteredRecommendations` (filtered view vs unfiltered summary cards), `atRiskCount` (counts rows instead of unique `productId`s).
2. [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts) — `generateRecommendations()` (appends duplicate `PENDING` rows per click, and queries `forecastRun` by `runDate: 'desc'` instead of `createdAt: 'desc'`), `findAll()` (returns all un-superseded rows across runs).

---

## 8. Recommended Fixes (Prioritized)

1. **P0 — Prevent duplicate active `PENDING` recommendations:** In `generateRecommendations()`, either supersede/reject/delete prior `PENDING` recommendations for the same `productId` (or scope `findAll` / UI to the latest generation batch) so totals (`409.41 kg`, `LKR 123,939.01`) are never double-counted.
2. **P0 — Reset `filterStatus` on Generate & sync cards/table:** In `handleGenerate()`, reset `setFilterStatus('ALL')` after generating, and add a clear filter-reset link inside the empty state when `recommendations.length > 0 && filteredRecommendations.length === 0`.
3. **P1 — Fix expiry-risk unique product count:** Compute `atRiskCount` using `new Set(...).size` over `r.productId` so the `"products"` label matches distinct products (`16`).
4. **P1 — Fix `latestForecastRun` ordering in `generateRecommendations()`:** Order by `{ createdAt: 'desc' }` (matching `ForecastsService.getLatestForecastRun()`) so replenishment uses the most recently generated `COMPLETED` forecast run.
