# Weigher Stock-Aware Validation Implementation Report

## 1. Files Changed

- **Backend**
  - `backend/src/modules/weighing/weighing.controller.ts` — Added `GET /v1/weighing/products` (`@Roles(Role.ADMIN, Role.WEIGHER)`).
  - `backend/src/modules/weighing/weighing.service.ts` — Added `getWeighableProducts()` and updated `generateLabel()` with authoritative transactional stock validation and row-level locking.
  - `backend/src/modules/pos/pos.service.ts` — Added unexpired batch stock revalidation in `addItemToCart()` inside the transaction before reserving a QR label, and enforced `expiresAt: { gt: now }` in the atomic label claim.
  - `backend/src/modules/weighing/weighing.service.spec.ts` — Added unit tests for zero/negative weight, zero/expired-only stock, active-label concurrency reservation blocking, and `getWeighableProducts()` calculations.
  - `backend/src/modules/pos/pos.service.spec.ts` — Added unit test verifying `addItemToCart()` blocks scanning a label when unexpired batch stock is insufficient, and updated atomic claim assertion.
- **Frontend**
  - `frontend/src/lib/api/weighing.ts` — Added `WeighableProduct` interface and `getWeighableProducts()`.
  - `frontend/src/app/(weigher)/weighing/page.tsx` — Added `In Stock` / `Low Stock` / `Out of Stock` badges, disabled selection/weighing for `Out of Stock` products, added the 5-metric stock breakdown (`Total`, `Expired`, `Avail`, `Entered`, `Left`), added inline weight validation, and refreshed stock after label generation.
  - `frontend/src/app/(weigher)/weighing/__tests__/weighing.test.tsx` — Added component test covering stock breakdown, disabled Out of Stock products, overweight blocking, and post-generation stock refresh.

## 2. Validation & Concurrency Logic

1. **Sellable Stock Calculation (`GET /v1/weighing/products`)**:
   - Aggregates `InventoryBatch.remainingQtyKg > 0` into `totalStockKg`, `expiredStockKg` (`expiryDate <= now`), and `unexpiredStockKg` (`expiryDate > now`).
   - Subtracts active, unexpired `WeighingLabel` weights (`status = ACTIVE`, `expiresAt > now`) to compute `availableStockKg = max(0, unexpiredStockKg - reservedLabelStockKg)`.
   - Assigns `stockStatus`: `OUT_OF_STOCK` (`<= 0`), `LOW_STOCK` (`<= minStockKg`), or `IN_STOCK`.
2. **Authoritative Label Generation (`POST /v1/weighing/labels`)**:
   - Rejects `weightKg <= 0`.
   - Wraps validation and label creation in `prisma.$transaction`, locking the `Product` row with `SELECT "id" FROM "Product" WHERE "id" = $1::uuid FOR UPDATE` so simultaneous weighing requests for the same product serialize cleanly.
   - Recomputes `unexpiredStock - reservedLabelStock` inside the transaction and throws `BadRequestException` if `availableStock < weightKg`, preventing QR label creation or stock over-allocation.
3. **Cashier Scan & Checkout Revalidation (`POS`)**:
   - `PosService.addItemToCart()` locks the `Product` row `FOR UPDATE`, verifies `unexpiredBatchStock >= existingCartWeightForProduct + label.weightKg`, and claims the label atomically only if `status = ACTIVE`, `expiresAt > now`, and `reservedBySaleId IS NULL`.
   - `PosService.completeCheckoutPayment()` preserves `Sale` `FOR UPDATE` locking, idempotency protection, and `FefoService.allocateFefo()` (`InventoryBatch` `FOR UPDATE` locking, unexpired-only FEFO deduction).

## 3. Database Changes

- None. No Prisma schema migrations or database record modifications were made.

## 4. Test & Build Results

- `npm --prefix backend run build; npm --prefix backend test` — **Passed** (exit `0`; 15 test files, 119 tests passed, including 11 in `weighing.service.spec.ts` and 19 in `pos.service.spec.ts`).
- `npm --prefix frontend test; npm --prefix frontend run build` — **Passed** (exit `0`; 7 test files, 34 tests passed, including `weighing.test.tsx`; Next.js TypeScript check and 33/33 static pages build succeeded).

## 5. Remaining Limitations

- Live end-to-end browser verification against a running backend/PostgreSQL instance was not executed in this session; backend concurrency locking (`FOR UPDATE`) and frontend UI flows are verified through unit/integration tests and production builds.
