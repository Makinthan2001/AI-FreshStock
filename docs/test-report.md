# AI FreshStock — Phase 13 Test Report

**Date**: 2026-12-01  
**Environment**: Windows 11, Node.js, PostgreSQL 16 (`aifreshstock_test_db`), Python 3.13 (`ml-service/.venv`)

---

## 1. Automated Test Suite Summary

| Suite | Command | Files / Cases | Status | Notes |
|---|---|---|---|---|
| **Backend Unit + DB Constraints** | `npm --prefix backend run test` | 11 files, 84 tests | **PASSED** | Includes `constraints.spec.ts` (14), `pos.service.spec.ts` (18), `replenishment.calculator.spec.ts` (9), `simulation.engine.spec.ts` (5), `assistant.service.spec.ts` (6), `wastage.service.spec.ts` (8), `weighing.service.spec.ts` (7), `fefo.service.spec.ts` (4), `csv-sanitizer.spec.ts` (4), `env.validation.spec.ts` (6), `forecasts.service.spec.ts` (3). |
| **Backend E2E Suite** | `npm --prefix backend run test:e2e` | 11 files, 132 tests | **PASSED** | Run sequentially (`fileParallelism: false`) against isolated `aifreshstock_test_db`. Includes `hardening.e2e-spec.ts` (5), `assistant.e2e-spec.ts` (7), `replenishment-simulation.e2e-spec.ts` (5), `auth.e2e-spec.ts` (22), `pos.e2e-spec.ts` (16), `purchases-inventory.e2e-spec.ts` (17), `products.e2e-spec.ts` (18), `wastage-reports.e2e-spec.ts` (15), `weighing.e2e-spec.ts` (14), `forecasts.e2e-spec.ts` (7), `app.e2e-spec.ts` (6). |
| **Frontend Component Tests** | `npm --prefix frontend run test -- --testTimeout=10000` | 4 files, 23 tests | **PASSED** | Covers `role-guard`, `data-table`, `login-form`, and role-based `navigation`. |
| **ML Service Tests** | `.\.venv\Scripts\python.exe -m pytest tests` | 2 files, 12 tests | **PASSED** | Covers `/health`, `/v1/predict`, `/v1/predict/batch`, `/v1/evaluation`, `/v1/explain`, `/v1/explain/global`, auth key enforcement, and feature engineering. |

---

## 2. Build, Type-Check & Lint Results

| Check | Command | Status | Details |
|---|---|---|---|
| Backend Build | `npm --prefix backend run build` | **PASSED** | `nest build` compiled with 0 errors. |
| Backend Lint | `npm --prefix backend run lint` | **PASSED** | `oxlint --type-aware src/ test/` reported 0 errors, 18 warnings. |
| Frontend Type-Check | `npm --prefix frontend run type-check` | **PASSED** | `tsc --noEmit` reported 0 errors. |
| Frontend Build | `npm --prefix frontend run build` | **PASSED** | Next.js 16 production build compiled all 34 routes. |
| Frontend Lint | `npm --prefix frontend run lint` | **FAILED (Pre-existing)** | `eslint` reported 194 problems (114 errors, 80 warnings), predominantly `@typescript-eslint/no-explicit-any` and `react-hooks/set-state-in-effect` in existing frontend pages. |

---

## 3. PostgreSQL Backup & Restore Drill

- **Source DB**: `aifreshstock_test_db` (`Product` row count: **70**).
- **Backup**: `pg_dump -Fc -d aifreshstock_test_db -f backend/backups/phase13_drill_test_db.dump` — succeeded.
- **Restore**: Created temporary database `aifreshstock_drill_restore_db`, restored via `pg_restore --no-owner`, verified `SELECT count(*) FROM "Product";` returned **70** (100% parity), then dropped temporary DB and drill dump.

---

## 4. Notable Fixes Discovered During Phase 13

1. **POS Parallel Label Scan Race Condition (`T-006`)**:
   - Running `hardening.e2e-spec.ts` with parallel `Promise.all` requests from two cashiers revealed that `PosService.addItemToCart` previously updated `weighingLabel.reservedBySaleId` without an atomic `reservedBySaleId: null` condition, causing a Prisma `P2002` `500 Internal Server Error` on `SaleItem_labelId_key`.
   - **Fix**: Replaced with atomic `tx.weighingLabel.updateMany({ where: { id: label.id, status: LabelStatus.ACTIVE, reservedBySaleId: null }, data: { reservedBySaleId: sale.id } })` checking `claimResult.count === 0` and catching `P2002` to return `409 Conflict` deterministically.
2. **E2E Cross-File Test Isolation**:
   - Updated `backend/vitest.config.e2e.ts` with `fileParallelism: false` so suites sharing `aifreshstock_test_db` do not interfere with deduplicated notification counts.
