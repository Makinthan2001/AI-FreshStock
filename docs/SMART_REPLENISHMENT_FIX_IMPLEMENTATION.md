# AI FreshStock — Smart Replenishment Fix Implementation Report

**Date:** 2026-12-02  
**Audit Reference:** [SMART_REPLENISHMENT_DATA_CONSISTENCY_AUDIT.md](file:///D:/Projects/AI%20FreshStock/docs/SMART_REPLENISHMENT_DATA_CONSISTENCY_AUDIT.md)

---

## 1. Root Causes Fixed

1. **Duplicate `PENDING` recommendation accumulation:** `ReplenishmentService.generateRecommendations()` previously inserted 18 new `PENDING` rows on every click without superseding prior `PENDING` rows.
2. **Concurrent generation race condition:** Simultaneous `POST /v1/replenishment/generate` requests were not serialized.
3. **Stale `ForecastRun` selection:** `generateRecommendations()` ordered `ForecastRun` by `{ runDate: 'desc' }` alone instead of `{ createdAt: 'desc' }`, risking picking an older forecast run with a further-out `runDate`.
4. **Summary cards vs. table inconsistency & filter persistence:** `handleGenerate()` did not reset `filterStatus`, summary cards aggregated all rows (including superseded/duplicate rows), `atRiskCount` counted recommendation rows instead of distinct `productId`s, and the empty state showed `"No replenishment recommendations found"` even when records existed under other statuses.

---

## 2. Files Changed

- [replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)
- [replenishment.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.spec.ts) *(new)*
- [replenishment.ts](file:///D:/Projects/AI%20FreshStock/frontend/src/lib/api/replenishment.ts)
- [replenishment/page.tsx](file:///D:/Projects/AI%20FreshStock/frontend/src/app/(admin)/replenishment/page.tsx)

---

## 3. Database Migration Changes

- **None.** No Prisma schema or database migration was required, and no existing PostgreSQL rows or Purchase Orders were deleted or modified.

---

## 4. Duplicate Prevention Strategy

Inside `ReplenishmentService.generateRecommendations()` ([replenishment.service.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.ts)):
1. Selects the latest `COMPLETED` `ForecastRun` via `orderBy: [{ createdAt: 'desc' }, { runDate: 'desc' }]`.
2. Pre-computes all deterministic shelf-life-aware calculations (`calculateReplenishment`).
3. Executes writes inside `prisma.$transaction`:
   - Acquires a PostgreSQL transaction-scoped advisory lock (`SELECT pg_advisory_xact_lock(7429101)`) to serialize concurrent generation requests.
   - Supersedes any existing `PENDING` recommendations for the targeted `productIds` by updating `status` to `RecommendationStatus.REJECTED` (preserving historical records without deletion).
   - Preserves all `ORDERED`, `APPROVED`, and `REJECTED` records untouched; skips creating a duplicate `PENDING` row if an `APPROVED` recommendation already exists for the same `(productId, forecastRunId)`.
   - Persists the new `PENDING` recommendations and logs `supersededCount` and `skippedApprovedCount` in the audit trail and API response.

---

## 5. Before / After Behavior

| Aspect | Before | After |
|---|---|---|
| Repeated `Generate Recommendations` | Appended 18 new `PENDING` rows each time (`18 → 36 → 54...`) | Atomically supersedes prior `PENDING` rows to `REJECTED` and creates 18 fresh `PENDING` rows |
| Concurrent generation | Could interleave and leave duplicate `PENDING` rows | Serialized via `pg_advisory_xact_lock(7429101)` inside `$transaction` |
| `ForecastRun` selection | `orderBy: { runDate: 'desc' }` | `orderBy: [{ createdAt: 'desc' }, { runDate: 'desc' }]` |
| Status filter on Generate | Kept previous `filterStatus` (could show empty table) | Resets `filterStatus` to `'ALL'` on success; empty state offers `"Show All Recommendations"` if records exist in other statuses |
| Summary cards | Summed all rows including duplicates (`818.83 kg`, `32 products`) | Aggregates active actionable set (`PENDING` + `APPROVED`) and counts distinct `productId`s (`unique products` vs `recommendations`) |

---

## 6. Tests & Exact Results

- `npm --prefix backend run build` → **Passed** (exit code `0`)
- `npm --prefix backend test` → **Passed** (`14` test files, `100/100` tests passed, including `6/6` new tests in [replenishment.service.spec.ts](file:///D:/Projects/AI%20FreshStock/backend/src/modules/replenishment/replenishment.service.spec.ts) and `14/14` DB constraint integration tests in `test/db/constraints.spec.ts`)
- `npm --prefix frontend run build` → **Passed** (`33/33` routes compiled, exit code `0`)

---

## 7. Remaining Limitations

- Existing `36` historical `PENDING` rows currently in PostgreSQL were intentionally left untouched per safety rules; clicking **Generate Recommendations** once in the UI will supersede those `36` prior `PENDING` rows to `REJECTED` and leave `18` active `PENDING` rows.
- Live browser UI interaction on `/replenishment` was not executed in this task.
