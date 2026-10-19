# AI FreshStock — Database Design

## 1. Schema Conventions
- **Primary Keys**: UUID v4 for all entities.
- **Business Numbers**: Human-readable unique codes (e.g., `saleNumber`, `poNumber`, `labelCode`).
- **Currency**: `NUMERIC(12,2)` in LKR (never floating-point). Line amount = `ROUND(weightKg * unitPrice, 2)`. Sale total = sum of line amounts.
- **Quantities**: `NUMERIC(12,3)` for weights in kilograms.
- **Timestamps**: `TIMESTAMPTZ` in UTC. Timezone conversions performed at application presentation layer (default: `Asia/Colombo`).
- **Soft Deletion**: `isActive: Boolean` for User, Product, Category, and Supplier.

---

## 2. Enums
- `Role`: `ADMIN`, `WEIGHER`, `CASHIER`
- `LabelStatus`: `ACTIVE`, `SOLD`, `VOID`, `EXPIRED`
- `SaleStatus`: `OPEN`, `COMPLETED`, `CANCELLED`
- `PaymentStatus`: `PENDING`, `PAID`, `FAILED`, `CANCELLED`
- `PaymentMethod`: `CASH`, `SIMULATED`
- `MovementType`: `RECEIPT`, `SALE`, `WASTAGE`, `ADJUSTMENT`, `REFUND_RETURN`
- `PurchaseOrderStatus`: `DRAFT`, `ORDERED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`
- `WastageReason`: `SPOILED`, `DAMAGED`, `EXPIRED`

---

## 3. Entity Definitions (21 Entities)

1. **User**: Staff credentials, roles, lockouts.
2. **Session**: Server-side session store with token hash, idle/absolute expiry.
3. **Category**: Vegetable category groupings.
4. **Product**: Vegetables with shelf life, safety stock, price, and cost.
5. **PriceHistory**: Immutable log of selling/cost price changes with reason.
6. **Supplier**: Vendor contact details and delivery lead time.
7. **PurchaseOrder**: Purchase orders sent to suppliers.
8. **PurchaseOrderItem**: Quantities and unit costs per product.
9. **InventoryBatch**: Received lots with expiry dates and remaining stock.
10. **InventoryMovement**: Append-only ledger of stock inflows and outflows.
11. **WeighingLabel**: Authoritative QR weighing records.
12. **Sale**: POS checkout session and completed sales.
13. **SaleItem**: Individual lines within a sale containing price/weight snapshots.
14. **Payment**: Payment attempts with idempotency keys.
15. **Refund**: Approved refund items and amounts.
16. **WastageRecord**: Logged produce spoilage and disposal.
17. **ForecastRun**: Execution metadata for ML forecasting runs.
18. **ForecastResult**: Next-day predicted quantities per product.
19. **ReplenishmentRecommendation**: Calculated order recommendations with formula inputs.
20. **StrategySimulation**: Simulation configurations (Strategies A–D).
21. **StrategySimulationResult**: Simulated revenues, wastage, and profits.
22. **Notification**: Deduplicated alerts for low stock and upcoming expiries.
23. **AuditLog**: Append-only security and mutation tracking ledger.

---

## 4. Integrity Controls & SQL Constraints
- `CHECK ("remainingQtyKg" >= 0)` on `InventoryBatch`.
- `CHECK ("remainingQtyKg" <= "receivedQtyKg")` on `InventoryBatch`.
- `CHECK ("sellingPrice" > 0)` and `CHECK ("purchaseCost" > 0)` on `Product`.
- `CHECK ("shelfLifeDays" >= 1)` on `Product`.
- `CHECK ("weightKg" > 0)` on `WeighingLabel`.
- Partial unique index: `CREATE UNIQUE INDEX unique_paid_payment_per_sale ON "Payment" ("saleId") WHERE status = 'PAID'`.
- Partial unique index: `CREATE UNIQUE INDEX unique_sold_label_per_sale ON "SaleItem" ("labelId")`.
