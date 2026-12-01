# AI FreshStock — User Manual

AI FreshStock strictly supports **three roles**: **ADMIN**, **WEIGHER**, and **CASHIER**. There is no Manager role.

---

## 1. Admin Guide (`ADMIN`)
Admins have full operational visibility and configuration control:
- **Products, Categories & Suppliers** (`/products`, `/categories`, `/suppliers`): Manage active vegetables, shelf-life days, safety stock buffers, and supplier lead times. Every price update requires a reason and is recorded in `PriceHistory` and `AuditLog`.
- **Purchasing & Receiving** (`/purchases`, `/batches`, `/inventory`): Create Purchase Orders (POs) and receive deliveries. Receiving generates tracked `InventoryBatch` records with expiry dates and `RECEIPT` stock movements.
- **Wastage & Expiry Alerts** (`/wastage`, `/notifications`): Log spoiled/damaged produce against specific batches and review deduplicated low-stock and upcoming expiry alerts.
- **AI Sales Forecast & Explainability** (`/forecasts`):
  - Run day-ahead forecasts (`Run Day-Ahead Forecast`) for the 15 canonical dataset vegetables.
  - Click **Why?** on any product row to view LightGBM TreeSHAP feature contributions (strictly labeled non-causal).
- **Smart Replenishment** (`/replenishment`):
  - Click **Generate Recommendations** to calculate shelf-life-aware order quantities.
  - Click **Formula** to inspect inputs ($F, U, E, I, SS, L, SL$) and click **Create PO** for 1-click draft PO creation.
- **Profit Optimisation & Strategy Simulator** (`/profit-optimisation`):
  - Compare Policies A–D over a 7–60 day historical window. All outputs are clearly labeled **SIMULATED** and do not claim guaranteed real-world profit.
- **AI Store Assistant** (`/ai-assistant`):
  - Ask plain-English questions about verified forecasts, expiring batches, replenishment, and simulated strategies. Strictly read-only.
- **Reports & Audit Logs** (`/reports`, `/audit-logs`): Export sanitized CSV reports (formula-injection protected) and inspect immutable audit trails.

---

## 2. Weigher Guide (`WEIGHER`)
Weighers operate the weighing station terminal (`/weighing`, `/labels`, `/weigher/activity`):
1. Search or select an active vegetable product.
2. Enter the measured weight in kg ($0 < w \le 50\text{ kg}$).
3. Click **Generate Label**. The server authoritatively computes `totalAmount = weightKg * unitPrice` and generates an opaque UUID QR code.
4. Print or reprint a label (reprints require a reason and increment `printCount` without creating a duplicate saleable label).
5. Void damaged/dropped labels with a reason before checkout.

---

## 3. Cashier Guide (`CASHIER`)
Cashiers operate the POS terminal (`/pos`, `/sales`, `/refunds`, `/shift`):
1. Open or resume an active checkout cart.
2. Scan the QR code (or enter the label code) to add a weighed item. The server atomically reserves the label (`reservedBySaleId`) so no other cashier can bill the same package.
3. Choose **Cash** or **Simulated Card (`SIMULATED`)** payment and confirm. Checkout completes inside a single atomic transaction: Payment `PAID` $\to$ Sale `COMPLETED` $\to$ Labels `SOLD` $\to$ FEFO batch deduction $\to$ `AuditLog`.
4. Print the receipt, review shift totals (`/shift`), or request a refund (`/refunds`) for Admin approval.
