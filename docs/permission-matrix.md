# AI FreshStock — Roles & Permission Matrix

## 1. System Roles
The system strictly supports **exactly three roles**:
- **ADMIN**: Complete business control. Manages products, categories, pricing, suppliers, purchase orders, receiving, inventory adjustments, wastage, users, audit logs, ML forecasts, replenishment recommendations, and profit simulations.
- **WEIGHER**: Weighing station terminal operator. Searches active products, views current selling prices, enters weights, calculates amounts via server, prints and reprints labels, views own label history. *Must not alter prices, modify stock, create users, or mark labels as sold.*
- **CASHIER**: POS checkout operator. Scans labels, views server-verified prices/weights, manages checkout cart, processes payments (cash or simulated), prints receipts, reviews own sales and shift summaries, requests refunds. *Must not alter prices, create labels, modify inventory directly, or access unrestricted financial reports.*

> **Crucial Rule**: There is **NO Manager role**. All administrative workflows are handled exclusively by the Admin role.

---

## 2. Permission Matrix
Legend:
- **A**: Allowed
- **O**: Allowed for own records only (resource-level IDOR check in service)
- **R**: Request only (requires Admin review/approval)
- **–**: Denied

| Capability | Admin | Weigher | Cashier |
|---|:---:|:---:|:---:|
| Login / Logout / Change Own Password | A | A | A |
| Dashboard (Full Financial Overview) | A | – | – |
| Dashboard (Own Activity Metrics Only) | A | O | O |
| User Management (Create/Update/Deactivate/Assign Roles) | A | – | – |
| Product & Category Management | A | – | – |
| View Active Products & Selling Prices | A | A | A (via label scan only) |
| Change Selling Price / Purchase Cost | A | – | – |
| Supplier CRUD | A | – | – |
| Purchase Orders (Create/Approve/Cancel) | A | – | – |
| Receive Deliveries (Creates Inventory Batches) | A | – | – |
| View Inventory & Batch Expiries | A | – | – |
| Stock Adjustments | A | – | – |
| Wastage Records | A | – | – |
| Generate Weighing Label | A | A | – |
| Reprint Same Label | A | O | – |
| Void Label | A | R | – |
| View Labels History | A (all) | O | – |
| Open POS Checkout / Scan Label / Add to Cart | A | – | A |
| Complete Payment & Finalise Sale | A | – | A |
| View Sales History | A (all) | – | O |
| Cancel Unpaid Checkout | A | – | O |
| Refund Approval / Rejection | A | – | R |
| Run ML Forecasts / Replenishment / Simulations | A | – | – |
| Query AI Assistant | A | – | – |
| Reports & CSV Data Export | A | – | – |
| Manage System Notifications | A | – | – |
| View Audit Logs | A | – | – |

---

## 3. Enforcement Strategy in NestJS

1. **Authentication Guard (`AuthGuard`)**:
   - Registered globally.
   - Inspects HttpOnly session cookie, verifies token hash against `Session` table.
   - Skips only routes marked with `@Public()`.
2. **Roles Guard (`RolesGuard`)**:
   - Registered globally after `AuthGuard`.
   - Denies all routes by default unless `@Public()` or `@Roles(...)` metadata matches user role.
3. **Resource Ownership Checks**:
   - Enforced inside service layer.
   - Example: Weighers can only view labels where `createdById === currentUser.id`.
   - Example: Cashiers can only view checkouts where `cashierId === currentUser.id`.
