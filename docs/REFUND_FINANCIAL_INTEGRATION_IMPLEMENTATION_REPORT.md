# AI FreshStock – Refund Financial Integration Implementation Report

## 1. Accounting Model Implemented

All financial reporting, dashboard cards, shift cash drawer reconciliation, and AI Assistant revenue context now follow a single consistent accounting model:

- **Gross Sales** = Sum of `Sale.totalAmount` for `Sale.status = COMPLETED`
- **Completed Refunds** = Sum of `Refund.amount` for `Refund.status = REFUNDED` (attributed to the reporting/shift window by `Refund.refundedAt`)
- **Net Revenue** = `Gross Sales - Completed Refunds`
- **Pending Refunds** = `Refund.status = REQUESTED` (excluded from completed refund deductions)
- **Approved Refunds** = `Refund.status = APPROVED` (awaiting payout; excluded from completed refund deductions)
- **Rejected Refunds** = `Refund.status = REJECTED` (excluded from completed refund deductions)

Original `Sale.totalAmount` and `Payment.amount` records are never mutated, no synthetic `Payment` rows are created for refunds, and inventory is not auto-restocked on refund completion.

---

## 2. Database Schema & Migration

- **Schema change** ([`backend/prisma/schema.prisma`](file:///d:/Projects/AI%20FreshStock/backend/prisma/schema.prisma)):
  - Added `refundMethod PaymentMethod?` to `model Refund`.
- **Migration**:
  - Created and applied `20261203083242_add_refund_payment_method` (`npx prisma migrate dev --name add_refund_payment_method` + `npx prisma generate`).
- **Historical `REFUNDED` record handling**:
  - `refundMethod` is nullable (`PaymentMethod?`) so historical `REFUNDED` records created before this migration (such as the existing `LKR 40.00` refund) remain `NULL` (`unknown`) rather than being fabricated from the original sale's payment method.
  - Historical `refundMethod = null` refunds still deduct from **Net Revenue**, are surfaced separately as `unknownMethodRefunds` / `unknownMethodRefundsAmount`, and are **never** subtracted from physical cash drawer balances (`netCash` / `netCashCollections`) or `netSimulatedCard`.

---

## 3. Formulas by Module

### A. Sales Report (`ReportsService.getSalesReport`)
- `grossRevenue` = sum of `COMPLETED` `Sale.totalAmount` in `[dateFrom, dateTo]` (`completedAt`)
- `completedRefunds` = sum of `REFUNDED` `Refund.amount` in `[dateFrom, dateTo]` (`refundedAt`)
- `netRevenue` = `grossRevenue - completedRefunds`
- `cashRefunds` = sum of `REFUNDED` refunds with `refundMethod = CASH`
- `netCash` = `grossCash - cashRefunds`
- `simulatedCardRefunds` = sum of `REFUNDED` refunds with `refundMethod = SIMULATED`
- `netSimulatedCard` = `grossSimulatedCard - simulatedCardRefunds`
- `unknownMethodRefunds` = sum of `REFUNDED` refunds with `refundMethod = null`
- Backwards-compatible fields (`totalRevenue`, `totalCash`, `totalSimulatedCard`) now align with Net values (`netRevenue`, `netCash`, `netSimulatedCard`).
- CSV export (`format=csv`) appends summary rows: `SUMMARY: Gross Sales`, `SUMMARY: Completed Refunds`, `SUMMARY: Net Revenue`, `SUMMARY: Net Cash`, `SUMMARY: Net Simulated Card`.

### B. Shift & Cash Drawer Reconciliation (`PosService.getShiftSummary` & `/shift`)
- Queries `Refund` with `status = REFUNDED`, `refundedAt` in `[startOfDay, endOfDay]`, and `refundedById = targetCashierId` (when scoped to a cashier).
- `cashRefundsAmount` = sum of `REFUNDED` refunds with `refundMethod = CASH`
- `netCashCollections` = `totalCashAmount - cashRefundsAmount`
- `Expected Cash in Drawer` = `Opening Cash Float + Cash Sales - Completed CASH Refunds`
- `SIMULATED` and `null`-method refunds do **not** reduce `Expected Cash in Drawer`.

### C. Admin Dashboard (`/dashboard`)
- Displays **Gross Sales**, **Completed Refunds**, **Net Revenue**, and **Today's Net Revenue** alongside the existing 4 inventory cards.

### D. AI Assistant (`AssistantRetrievalService` & `AssistantService`)
- `salesAndRefundsSummary` provides read-only verified counts and totals for `grossSalesLkr`, `completedRefundsLkr`, `netRevenueLkr`, `cashRefundsLkr`, `simulatedCardRefundsLkr`, `unknownMethodRefundsLkr`, `pendingRefundRequestsCount`/`Lkr`, and `approvedAwaitingRefundCount`/`Lkr`.
- System prompt and deterministic fallback explicitly distinguish Gross Sales, Completed Refunds (`REFUNDED`), Net Revenue, and Pending/Approved requests.

---

## 4. API & UI Changes

### Backend Files Changed
- [`backend/prisma/schema.prisma`](file:///d:/Projects/AI%20FreshStock/backend/prisma/schema.prisma) & migration `20261203083242_add_refund_payment_method`
- [`backend/src/modules/refunds/dto/refund.dto.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/refunds/dto/refund.dto.ts) (`CompleteRefundDto` requiring `refundMethod: CASH | SIMULATED`)
- [`backend/src/modules/refunds/refunds.controller.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/refunds/refunds.controller.ts) (`PATCH /v1/refunds/:id/complete` accepts `@Body() dto: CompleteRefundDto`)
- [`backend/src/modules/refunds/refunds.service.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/refunds/refunds.service.ts) (persists `refundMethod` and records it in `AuditLog`)
- [`backend/src/modules/reports/reports.service.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/reports/reports.service.ts)
- [`backend/src/modules/pos/pos.service.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/pos/pos.service.ts)
- [`backend/src/modules/assistant/assistant-retrieval.service.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/assistant/assistant-retrieval.service.ts)
- [`backend/src/modules/assistant/assistant.service.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/assistant/assistant.service.ts)
- Test files updated/created:
  - [`backend/src/modules/refunds/refunds.service.spec.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/refunds/refunds.service.spec.ts)
  - [`backend/src/modules/reports/reports.service.spec.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/reports/reports.service.spec.ts)
  - [`backend/src/modules/pos/pos.service.spec.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/pos/pos.service.spec.ts)
  - [`backend/src/modules/assistant/assistant.service.spec.ts`](file:///d:/Projects/AI%20FreshStock/backend/src/modules/assistant/assistant.service.spec.ts)

### Frontend Files Changed
- [`frontend/src/lib/api/types.ts`](file:///d:/Projects/AI%20FreshStock/frontend/src/lib/api/types.ts)
- [`frontend/src/lib/api/refunds.ts`](file:///d:/Projects/AI%20FreshStock/frontend/src/lib/api/refunds.ts)
- [`frontend/src/app/(cashier)/cashier/refunds/page.tsx`](file:///d:/Projects/AI%20FreshStock/frontend/src/app/(cashier)/cashier/refunds/page.tsx) (payout method selector modal `CASH (From Drawer)` vs `SIMULATED (Card)` required before completing a refund; displays `refundMethod` or `Method Unknown` on `REFUNDED` rows)
- [`frontend/src/app/(admin)/dashboard/page.tsx`](file:///d:/Projects/AI%20FreshStock/frontend/src/app/(admin)/dashboard/page.tsx)
- [`frontend/src/app/(admin)/reports/page.tsx`](file:///d:/Projects/AI%20FreshStock/frontend/src/app/(admin)/reports/page.tsx)
- [`frontend/src/app/(cashier)/shift/page.tsx`](file:///d:/Projects/AI%20FreshStock/frontend/src/app/(cashier)/shift/page.tsx)
- [`frontend/src/app/(cashier)/cashier/refunds/__tests__/refunds.test.tsx`](file:///d:/Projects/AI%20FreshStock/frontend/src/app/(cashier)/cashier/refunds/__tests__/refunds.test.tsx)

---

## 5. Before vs After Example (Observed Database State)

Given the existing 2 completed sales totaling `LKR 1,650.00` (`CASH LKR 1,410.00` + `SIMULATED LKR 240.00`) and 1 historical `REFUNDED` refund of `LKR 40.00` (`refundMethod = null`):

- **Before**: Dashboard, Reports, and Shift Summary ignored the `LKR 40.00` refund, reporting `LKR 1,650.00` everywhere.
- **After**:
  - `Gross Sales` = `LKR 1,650.00`
  - `Completed Refunds` = `LKR 40.00` (`unknownMethodRefunds = LKR 40.00`)
  - `Net Revenue` = `LKR 1,610.00`
  - `Net Cash` = `LKR 1,410.00` (`cashRefunds = LKR 0.00`, historical unknown refund does not reduce cash drawer)
  - `Net Simulated Card` = `LKR 240.00`

---

## 6. Verification Commands & Results

1. **Prisma Migration & Client Generation**:
   - `Set-Location backend; npx prisma migrate dev --name add_refund_payment_method; npx prisma generate` -> **Passed** (exit `0`).
2. **Backend Build & Unit Tests**:
   - `npm --prefix backend run build; npm --prefix backend test` -> **Passed** (exit `0`, **17 test files, 131 tests passed**).
3. **Frontend Unit Tests & Production Build**:
   - `npm --prefix frontend test; npm --prefix frontend run build` -> **Passed** (exit `0`, **9 test files, 36 tests passed**, Next.js TypeScript & 34/34 static pages built).

---

## 7. Remaining Limitations

- **Live Browser / E2E UI Walkthrough**: Automated unit tests and production builds passed; live interactive browser testing against the running NestJS + PostgreSQL stack was not re-run in this pass.
- **Historical `refundMethod = null` Refunds**: Pre-migration `REFUNDED` records without `refundMethod` are intentionally kept as `unknownMethodRefunds` so neither physical cash nor card totals are distorted without evidence.
