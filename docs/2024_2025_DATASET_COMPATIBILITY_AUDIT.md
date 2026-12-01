# AI FreshStock — 2024 & 2025 Dataset Compatibility Audit

**2024 Dataset Path:** `ml-service/2024_dataset/SYNTHETIC_DATASET_2024/SYNTHETIC_DATASET_2024/01_RAW_DATA/`  
**2025 Dataset Path:** `ml-service/data/source/`  
**Combined Research Dataset:** `ml-service/data/experiments/2024_2025_combined/` (built via [build_combined_dataset.py](file:///D:/Projects/AI%20FreshStock/ml-service/scripts/build_combined_dataset.py), manifest at [manifest.json](file:///D:/Projects/AI%20FreshStock/ml-service/data/experiments/2024_2025_combined/manifest.json)).  
**Source Preservation:** Both original 2024 and 2025 source directories were preserved untouched.

---

## 1. Schema & Row-Count Verification Across All 10 Tables

| CSV Table | 2024 Rows | 2025 Rows | Combined Rows | Exact Column Match | Nulls / Duplicates | Date Coverage |
|---|---:|---:|---:|---|---|---|
| `daily_demand.csv` | **5,490** | **5,475** | **10,965** | Yes (8 cols) | 0 nulls / 0 dups | `2024-01-01`–`2025-12-31` (731 days) |
| `products.csv` | 15 | 15 | 15 | Yes (10 cols) | 0 nulls / 0 dups | Master catalog (`P001`–`P015`) |
| `weather.csv` | 366 | 365 | 731 | Yes (5 cols) | 0 nulls / 0 dups | `2024-01-01`–`2025-12-31` |
| `market_prices.csv` | 5,490 | 5,475 | 10,965 | Yes (4 cols) | 0 nulls / 0 dups | `2024-01-01`–`2025-12-31` |
| `holidays.csv` | 31 | 33 | 64 | Yes (4 cols) | 0 nulls / 0 dups | `2024-01-15`–`2025-12-31` |
| `promotions.csv` | 103 | 100 | 203 | Yes (6 cols) | 0 nulls / 0 dups | 2024 & 2025 promo windows |
| `inventory_daily.csv` | 5,490 | 5,475 | 10,965 | Yes (8 cols) | 0 nulls / 0 dups | `2024-01-01`–`2025-12-31` |
| `inventory_batches.csv` | 1,616 | 1,597 | 3,213 | Yes (11 cols) | 0 nulls / 0 dups | 2024 & 2025 batches |
| `purchases.csv` | 1,612 | 1,588 | 3,200 | Yes (10 cols) | 0 nulls / 0 dups | 2024 & 2025 POs |
| `wastage.csv` | 922 | 912 | 1,834 | Yes (7 cols) | 0 nulls / 0 dups | `2024-01-08`–`2025-12-31` |

---

## 2. Product, Calendar & Statistical Consistency

- **Leap Year & Calendar Coverage:** 2024 has **366** unique dates (`5,490` = `366 × 15`); 2025 has **365** unique dates (`5,475` = `365 × 15`); combined = **731** unique dates (`10,965` = `731 × 15`) with **0 duplicate `(product_id, date)`** pairs.
- **Product Alignment:** All 15 `product_id`s (`P001`–`P015`), `product_name`s, and `shelf_life_days` match **15/15** identically across 2024 and 2025.
- **Demand Distribution Consistency:**
  - 2024 `true_demand_kg`: mean = `18.961 kg`, std = `14.532 kg`, min = `2.1 kg`
  - 2025 `true_demand_kg`: mean = `18.958 kg`, std = `14.663 kg`, min = `1.7 kg`

---

## 3. Inventory Continuity Check (`2024-12-31` → `2025-01-01`)

- **Result:** **NOT a continuous inventory simulation** (`0 / 15` products match between `2024-12-31 closing_stock_kg` and `2025-01-01 opening_stock_kg`; max absolute difference = `256.9 kg`, e.g., `P004 Potato` closing `316.9 kg` vs. opening `60.0 kg`; `P001 Tomato` `37.8 kg` vs. `45.6 kg`).
- **Implication:** Both 2024 and 2025 were generated as independent annual synthetic simulations. Therefore:
  - **Compatible** for multi-year **demand forecasting** (`daily_demand.csv`, `weather.csv`, `market_prices.csv`, `holidays.csv`, `promotions.csv`), with `source_year` (`2024`/`2025`) preserved in the combined CSVs.
  - **Not continuous** for cross-year `inventory_daily.csv` stock balance simulation across `2024-12-31` → `2025-01-01`.

---

## 4. Compatibility Verdict

**COMPATIBLE FOR COMBINED DEMAND FORECASTING.** All 10 tables share identical schemas, zero missing/duplicate values, and identical product catalogs, enabling clean chronological integration in `ml-service/data/experiments/2024_2025_combined/`.
