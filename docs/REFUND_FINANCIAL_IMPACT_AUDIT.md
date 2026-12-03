# AI FreshStock – Complete Refund Financial Impact Audit (READ-ONLY)

## 1. Executive Summary

This read-only audit traced every financial calculation across the AI FreshStock backend, database schema, and frontend to evaluate whether completed customer refunds (`RefundStatus.REFUNDED`) are accurately reflected.

**Key Finding:** While the **Refund Lifecycle** itself (`REQUESTED` → `APPROVED` / `REJECTED` → `REFUNDED`) is properly separated and enforced with transactional locking, **no financial reporting, dashboard, payment breakdown, or shift/cash-drawer module currently deducts completed (`REFUNDED`) refunds**. As a result, live database totals currently overstate Net Revenue and Simulated Card settlement by **LKR 40.00** (`LKR 1,650.00` reported vs. `LKR 1,610.00` net).

Additionally, the `Refund` model does not currently store a `refundMethod` (`CASH` vs `SIMULATED`), meaning cash-drawer reconciliation cannot definitively distinguish cash payouts from simulated card refunds without inferring from the original `Sale.payments` or adding an explicit `refundMethod` column.

---

## 2. Refund Lifecycle Findings

- **Model & Enum (`backend/prisma/schema.prisma`)**:
  - `enum RefundStatus`: `REQUESTED`, `APPROVED`, `REJECTED`, `REFUNDED`.
  - `model Refund`: `id`, `refundNumber`, `saleId`, `saleItemId`, `amount` (`Decimal(12,2)`), `reason`, `status`, `requestedById`, `approvedById`, `refundedById`, `refundedAt`, `createdAt`, `updatedAt`.
  - **Gap**: No `refundMethod` field (`PaymentMethod`) exists on `Refund`.
- **Service & Controller (`backend/src/modules/refunds/refunds.controller.ts`, `refunds.service.ts`)**:
  - `POST /v1/refunds` (`RefundsService.create`): Creates `REQUESTED` refund inside `$transaction` with `Sale` `FOR UPDATE` lock; prevents `amount <= 0`, non-`COMPLETED` sales, cross-cashier requests, and over-refunding (`sum(non-REJECTED) + amount <= sale.totalAmount`). Logs `REFUND_REQUESTED`.
  - `PATCH /v1/refunds/:id/approve` (`RefundsService.approve`, `@Roles(Role.ADMIN)`): Transitions `REQUESTED` → `APPROVED`. Does **not** mark as `REFUNDED`. Logs `REFUND_APPROVED`.
  - `PATCH /v1/refunds/:id/reject` (`RefundsService.reject`, `@Roles(Role.ADMIN)`): Transitions `REQUESTED` → `REJECTED`. Logs `REFUND_REJECTED`.
  - `PATCH /v1/refunds/:id/complete` (`RefundsService.complete`, `@Roles(Role.ADMIN, Role.CASHIER)`): Transitions `APPROVED` → `REFUNDED` inside `$transaction` with `Refund` `FOR UPDATE` lock; blocks duplicate completion (`ConflictException`) and invalid transitions; records `refundedById`, `refundedAt`, and `REFUND_COMPLETED` audit log.
- **When a Refund Becomes Financially Completed**: Strictly upon `status === RefundStatus.REFUNDED` (`refundedAt` populated). `REQUESTED`, `APPROVED`, and `REJECTED` are non-completed states.

---

## 3. Complete Financial Module Audit Matrix

| Module / Metric | Frontend Component | Backend Endpoint & Method | Formula Observed | Status |
| --- | --- | --- | --- | --- |
| **Admin Dashboard – Total Revenue** | `frontend/src/app/(admin)/dashboard/page.tsx` | `GET /v1/reports/sales` → `ReportsService.getSalesReport` | `SUM(Sale.totalAmount)` where `Sale.status = COMPLETED` | **INCORRECT** (ignores `REFUNDED` refunds) |
| **Admin Dashboard – Today's Sales** | `frontend/src/app/(admin)/dashboard/page.tsx` | `GET /v1/reports/sales?dateFrom=today&dateTo=today` → `ReportsService.getSalesReport` | `SUM(Sale.totalAmount)` for today (`COMPLETED`) | **INCORRECT** (ignores `REFUNDED` refunds) |
| **Admin Dashboard – Inventory Overview** | `frontend/src/app/(admin)/dashboard/page.tsx` | `GET /v1/reports/inventory` → `ReportsService.getInventoryReport` | `SUM(InventoryBatch.remainingQtyKg)` where `expiryDate > now` | **CORRECT** (refunds do not auto-restock) |
| **Sales Report & CSV Export** | `frontend/src/app/(admin)/reports/page.tsx` | `GET /v1/reports/sales` → `ReportsService.getSalesReport` | `totalRevenue = SUM(Sale.totalAmount)`, `totalCash = SUM(Payment.amount WHERE CASH & PAID)`, `totalSimulatedCard = SUM(Payment.amount WHERE SIMULATED & PAID)` | **INCORRECT** (ignores `REFUNDED` refunds; CSV exports gross only) |
| **Wastage / Inventory / Purchases Reports** | `frontend/src/app/(admin)/reports/page.tsx` | `ReportsService.getWastageReport`, `getInventoryReport`, `getPurchasesReport` | Separate operational tables (`WastageRecord`, `InventoryBatch`, `PurchaseOrder`) | **CORRECT** (unaffected by refund status; no auto-restock) |
| **Cashier My Sales & Receipts** | `frontend/src/app/(cashier)/sales/page.tsx`, `receipts/page.tsx` | `GET /v1/pos/sales` → `PosService.getSales`, `getSaleById` | Displays original `Sale.totalAmount` (receipt total) and includes `refunds` summary | **CORRECT** (receipt preserves original sale total) |
| **Cashier Shift Summary & Cash Drawer** | `frontend/src/app/(cashier)/shift/page.tsx` | `GET /v1/pos/shift/summary` → `PosService.getShiftSummary` | `expectedCashInDrawer = openingFloat + SUM(CASH PAID Payment.amount)` | **INCORRECT** (ignores completed cash refunds) |
| **Live POS Profit / COGS / Margins** | N/A | N/A | No live POS COGS/Net Profit endpoint exists | **NOT IMPLEMENTED** |
| **AI Assistant** | `frontend/src/app/(admin)/ai-assistant/page.tsx` | `POST /v1/assistant/ask` → `AssistantRetrievalService.retrieveVerifiedFacts` | Queries `inventoryBatch`, `forecastRun`, `replenishmentRecommendation`, `strategySimulation` only | **NOT IMPLEMENTED** (does not query `Sale` or `Refund`) |
| **Profit Optimisation Simulator** | `frontend/src/app/(admin)/profit-optimisation/page.tsx` | `POST /v1/simulation/run` → `SimulationService` | Deterministic simulation on `ml-service/data/source/daily_demand.csv` | **CORRECT** (clearly isolated & labelled `SIMULATED`) |

---

## 4. Metrics Correctly Accounting for Refunds

- **My Sales & Receipt Modal (`PosService.getSales`, `PosService.getSaleById`, `ReceiptModal`)**: Preserves original `Sale.totalAmount` (Gross Sale) as required for historical receipts, while attaching `refunds` summary data.
- **Inventory & Wastage (`ReportsService.getInventoryReport`, `getWastageReport`)**: Correctly does not automatically restock returned produce upon refund approval or completion.
- **Profit Optimisation (`SimulationService`)**: Operates strictly on canonical historical demand CSV (`daily_demand.csv`) and is labelled `SIMULATED`, avoiding contamination of/by live refund state.

## 5. Metrics Ignoring Refunds

1. **`ReportsService.getSalesReport` (`backend/src/modules/reports/reports.service.ts:18-130`)**:
   - `totalRevenue`, `totalCash`, `totalSimulatedCard`, and CSV export rows sum `Sale.totalAmount` and `Payment.amount` without subtracting `Refund` rows where `status = RefundStatus.REFUNDED`.
   - **Impact on Dashboard (`dashboard/page.tsx:125-128`)**: Both **Total Revenue** and **Today's Sales** display Gross Sales (`LKR 1,650.00`) instead of Net Sales (`LKR 1,610.00`).
2. **`PosService.getShiftSummary` (`backend/src/modules/pos/pos.service.ts:895-983`) & `shift/page.tsx:52-55`**:
   - `totalSalesAmount`, `totalCashAmount`, `totalSimulatedCardAmount`, and `expectedCashInDrawer = openingFloat + cashSales` do not subtract `REFUNDED` payouts completed during that shift.

## 6. Metrics Incorrectly Subtracting Pending/Approved Refunds

- **None found.** Because no financial report or shift calculation queries the `Refund` table yet, `REQUESTED`, `APPROVED`, and `REJECTED` refunds are not prematurely subtracted anywhere.

## 7. Cash vs Card Refund Reconciliation Findings

- **Read-Only Live Database Verification** (queried `2026-12-03`):
  - `Sale` (`status = COMPLETED`): `2` sales, total **`LKR 1,650.00`**.
  - `Payment` (`status = PAID`): `1` `CASH` (`LKR 1,410.00`) + `1` `SIMULATED` (`LKR 240.00`).
  - `Refund` (`status = REFUNDED`): `1` refund (`LKR 40.00`), linked to the `SIMULATED` sale.
- **Gap Identified**:
  - `model Refund` lacks a `refundMethod` (`CASH` | `SIMULATED`) field. If a card sale is refunded in cash from the physical drawer (or vice versa), joining `Sale.payments` alone is ambiguous unless `refundMethod` is recorded at completion time.
  - Under current data (`LKR 40.00` `REFUNDED` on a `SIMULATED` sale), physical cash in drawer should remain `LKR 1,410.00`, while Simulated Card net settlement should be `LKR 200.00` (`240.00 - 40.00`). Currently the system reports `LKR 240.00` for Simulated Card and `LKR 1,650.00` for Total Revenue.

## 8. Profit and COGS Accounting Findings

- Live POS sales record `InventoryMovement` (`SALE`) via `FefoService.allocateFefo`, consuming batch `unitCost`. However, there is currently no live store-wide COGS / Gross Profit / Net Profit report endpoint (`NOT IMPLEMENTED`).
- `RefundsService.complete` does not reverse `InventoryMovement` or restock batches, which correctly prevents uninspected returned produce from re-entering sellable inventory.

## 9. AI Assistant Financial Accuracy Findings

- `AssistantRetrievalService.retrieveVerifiedFacts` (`backend/src/modules/assistant/assistant-retrieval.service.ts:70-214`) queries only `product.count`, `inventoryBatch`, `forecastRun`, `replenishmentRecommendation`, and `strategySimulation`.
- It does **not** query `Sale`, `Payment`, or `Refund`. Therefore, it cannot misreport Gross vs. Net live POS revenue, nor can it answer questions about completed refunds or net cash collections.

## 10. Duplicate Calculation or Double-Subtraction Risks

- **Current Risk**: None active (since `Refund` is not subtracted in reports/shift yet), and `RefundsService.complete` prevents duplicate completion via `FOR UPDATE` locking + `ConflictException`.
- **Implementation Caution**: When implementing Net Revenue = `Gross Sales - Completed Refunds`, keep `Sale.totalAmount` and `Payment.amount` immutable (never overwrite them on refund) and compute `completedRefunds` strictly from `Refund` rows where `status = 'REFUNDED'`. Filtering `Refund.refundedAt` (rather than `Sale.completedAt`) for period cash/shift reconciliation prevents missing refunds completed on a later day than the original sale.

## 11. Exact Affected Files & Methods

- `backend/prisma/schema.prisma` (`model Refund`) — missing `refundMethod` field.
- `backend/src/modules/reports/reports.service.ts` (`getSalesReport`) — omits `RefundStatus.REFUNDED` deductions.
- `backend/src/modules/pos/pos.service.ts` (`getShiftSummary`) — omits completed refunds from shift sales and cash drawer totals.
- `frontend/src/app/(admin)/dashboard/page.tsx` (`loadDashboard`) — displays Gross Revenue as `Total Revenue` / `Today's Sales` without Net Revenue or Completed Refunds breakdown.
- `frontend/src/app/(admin)/reports/page.tsx` (`ReportsPage`) — displays Gross Revenue / Cash / Simulated Card without Completed Refunds or Net Revenue.
- `frontend/src/app/(cashier)/shift/page.tsx` (`CashierShiftPage`) — computes `expectedCashInDrawer = openingFloat + cashSales` without subtracting completed cash refunds.

## 12. Recommended Fixes (Prioritized by Severity)

1. **HIGH — Update `ReportsService.getSalesReport` to Separate Gross Sales, Completed Refunds (`REFUNDED`), and Net Revenue**:
   - Query `Refund` (`where: { status: RefundStatus.REFUNDED, refundedAt: ... }`) alongside `Sale`.
   - Return `grossRevenue`, `completedRefunds`, `netRevenue` (`grossRevenue - completedRefunds`), and refund-adjusted `netCash` / `netSimulatedCard`.
   - Expose these clearly in `/dashboard`, `/reports`, and CSV exports without mutating `Sale.totalAmount`.
2. **HIGH — Add `refundMethod` (`PaymentMethod`) to `Refund` & Update `PosService.getShiftSummary`**:
   - Record `refundMethod` when completing a refund (`CASH` vs `SIMULATED`, defaulting from original `Sale.payments[0].paymentMethod` when not overridden).
   - In `getShiftSummary`, query `Refund` where `status = REFUNDED`, `refundedAt` is within the shift window, and `refundedById` matches the cashier (when scoped), subtracting only `CASH` refunds from `expectedCashInDrawer` and `SIMULATED` refunds from `netSimulatedCardAmount`.
3. **MEDIUM — Surface Gross vs. Net Revenue & Refund Totals in Dashboard / Reports / Shift UI**:
   - Show Gross Sales, Completed Refunds, and Net Revenue cards/rows so store owners see transparent accounting.
4. **LOW — Expose Verified Live Sales & Refund Summary to AI Assistant (Optional)**:
   - If the AI Assistant is expected to answer live revenue/refund questions, add a read-only `salesAndRefundsSummary` block to `AssistantRetrievalService` using Net Revenue (`Gross - REFUNDED`).
