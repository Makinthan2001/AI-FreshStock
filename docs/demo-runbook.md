# AI FreshStock — Demonstration Runbook (Section 20.3)

Follow this end-to-end walkthrough to demonstrate all core capabilities and security controls.

---

## Prerequisites
- PostgreSQL 16 running (`aifreshstock_db` migrated and seeded).
- `ml-service` running on `:8000` (`uvicorn src.main:app --port 8000`).
- `backend` running on `:4000` (`npm --prefix backend run start:dev`).
- `frontend` running on `:3000` (`npm --prefix frontend run dev`).

---

## Step-by-Step Demo Script

1. **Admin — Catalog & Price Audit**:
   - Log in as `ADMIN` at `http://localhost:3000/login`.
   - Open **Products**, select **Tomatoes**, and update the selling price (e.g., LKR 450/kg) with a documented reason (e.g., *"Seasonal market rate update"*).
   - Point out that `PriceHistory` and `AuditLog` record the change automatically.
2. **Admin — Purchasing & FEFO Batch Receiving**:
   - Open **Purchases**, create a Purchase Order for Tomatoes, and receive the delivery with an expiry date (e.g., +4 days).
   - Verify the new `InventoryBatch` appears under **Inventory / Batches**.
3. **Weigher — Server-Authoritative QR Labeling**:
   - Log in as `WEIGHER` (or open Weighing Station).
   - Select **Tomatoes**, enter `1.25 kg`, and generate a label.
   - Note that the QR payload contains only an opaque UUID/code, while the server computes the exact price.
4. **Cashier — POS Scanning, Payment & Duplicate Prevention**:
   - Log in as `CASHIER` and open **POS** (`/pos`).
   - Scan/enter the generated label code and complete payment using **SIMULATED** payment (clearly labeled `SIMULATED`).
   - Attempt to scan the **same label code again**: confirm the system rejects it (`SOLD` / already billed) and prevents double billing.
5. **Admin — AI Sales Forecast & Explainability**:
   - Return to `ADMIN`, open **AI Sales Forecast** (`/forecasts`), and run a day-ahead forecast.
   - Click **Why?** on Tomatoes to display LightGBM TreeSHAP feature contributions and the non-causal disclaimer.
6. **Admin — Smart Replenishment & 1-Click PO**:
   - Open **Smart Replenishment** (`/replenishment`), click **Generate Recommendations**, inspect the **Formula** breakdown, and optionally click **Create PO**.
7. **Admin — Strategy Simulation (`SIMULATED`)**:
   - Open **Profit Optimisation** (`/profit-optimisation`), run a 14-day simulation, compare Strategies A–D, and highlight the `SIMULATED` banner.
8. **Admin — Read-Only AI Assistant, CSV Export & Audit Log**:
   - Open **AI Assistant** (`/ai-assistant`), ask *"Summarize tomorrow's forecast and expiring stock"*, and note the read-only limitation notice.
   - Export a CSV report from **Reports** (`/reports`) and verify the full trail in **Audit Logs** (`/audit-logs`).
