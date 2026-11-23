# AI FreshStock — ML Forecasting Service

Python FastAPI machine learning service for day-ahead demand forecasting, shelf-life replenishment, and profit simulations.

## Specifications
- **Python**: 3.11+ (Validated on Python 3.13)
- **FastAPI**: 0.143.3
- **ML Frameworks**: LightGBM 4.7.0 / XGBoost 3.4.1
- **Data & Evaluation**: scikit-learn 1.9.1, pandas 3.x, numpy 2.x
- **Explainability**: SHAP 0.54.1

---

## Dataset Organization & Governance

### Canonical Dataset Location
The immutable synthetic source dataset is stored under:
```text
ml-service/data/source/
```

### Dataset Files
The canonical dataset contains 10 relational CSV files (simulated calendar year 2025, 15 vegetable products, Sri Lankan retail context, LKR, kg):

| File Name | Grain | Key Columns | Description |
|---|---|---|---|
| `products.csv` | Product | `product_id`, `product_name`, `shelf_life_days`, `minimum_stock_kg`, `supplier_id` | Master vegetable catalog with shelf-life and lead times |
| `daily_demand.csv` | Product × Day | `date`, `product_id`, `true_demand_kg`, `actual_sold_kg`, `selling_price_per_kg`, `stockout_occurred` | True unconstrained demand and actual store sales |
| `inventory_daily.csv` | Product × Day | `date`, `product_id`, `opening_stock_kg`, `received_stock_kg`, `sold_stock_kg`, `wasted_stock_kg`, `closing_stock_kg` | Daily stock movements and FEFO reconciliation |
| `inventory_batches.csv` | Received Batch | `batch_id`, `product_id`, `purchase_id`, `received_date`, `expiry_date`, `initial_quantity_kg`, `remaining_quantity_kg` | Lot-level batch records with explicit expiry tracking |
| `purchases.csv` | Order / Delivery | `purchase_id`, `order_date`, `delivery_date`, `product_id`, `ordered_quantity_kg`, `received_quantity_kg`, `delivery_status` | Purchase orders, supplier lead times, and arrival records |
| `market_prices.csv` | Product × Day | `date`, `product_id`, `wholesale_price_per_kg`, `market_price_change_percent` | Wholesale market price benchmarks |
| `wastage.csv` | Waste Event | `wastage_id`, `date`, `product_id`, `batch_id`, `wasted_quantity_kg`, `waste_reason`, `estimated_waste_cost_lkr` | Spoilage, deterioration, and expiry write-offs |
| `promotions.csv` | Campaign | `promotion_id`, `product_id`, `start_date`, `end_date`, `promotion_type`, `discount_percent` | Promotional discount campaigns across the year |
| `holidays.csv` | Event Date | `date`, `event_name`, `event_type`, `demand_effect_assumption` | Cultural festivals and public holidays |
| `weather.csv` | Day | `date`, `temperature_c`, `rainfall_mm`, `humidity_percent`, `weather_condition` | Weather observations (temperature, precipitation, humidity) |

### Why the Source Dataset Must Remain Unchanged
In accordance with `AGENTS.md` and Phase 10 rules:
1. **Immutable Ground Truth**: The dataset serves as the shared, verifiable benchmark across all demand forecasting, FEFO inventory simulations, and profit comparison strategies (Strategies A–D).
2. **Prevention of Data Drift & Inconsistency**: Modifying or regenerating source files breaks reproducibility, alters historical price/demand relationships, and invalidates previously generated evaluation metrics.
3. **Strict Project Rule**: *"A synthetic dataset ALREADY EXISTS. NEVER generate a replacement dataset. NEVER modify or overwrite source files."*

---

## Dataset Validation

To validate the integrity and domain constraints of the canonical dataset:
```bash
# From the ml-service directory
python scripts/validate_dataset.py data/source
```

This executes 71 structural and domain integrity assertions:
- 10 required CSV files and schema columns exist.
- 365-day continuity (2025-01-01 to 2025-12-31) for all 15 products.
- Foreign-key integrity across products, batches, purchases, and sales.
- Non-negative stock and positive price constraints.
- FEFO inventory identity: `closing = opening + received - sold - wasted`.
- Batch identity: `initial = sold + wasted + remaining`.
- Generates `validation_report.txt` in the root of `ml-service/`.

---

## Dataset Reproduction (Provenance Only)

The generator script `scripts/generate_dataset.py` is preserved strictly for **provenance and documentation**. It must **not** be executed against the active dataset.

If reproduction in an isolated test folder is ever explicitly authorized:
```bash
# Writes to an isolated target directory (NEVER overwrite data/source/)
python scripts/generate_dataset.py <isolated_target_dir>
```
*Note: The generator uses `SEED = 42` and `YEAR = 2025`.*

---

## Future ML Artifacts & Directory Architecture

When ML development (Phase 10) commences, derived and trained artifacts will be stored in isolated directories separate from `data/source/`:

- **Derived Features**: `ml-service/data/processed/` (feature matrices, lag tables, rolling statistics created via re-runnable scripts).
- **Trained Models**: `ml-service/models/` (serialized LightGBM/XGBoost model artifacts and metadata).
- **Evaluation Reports**: `ml-service/reports/` (MAE, RMSE, WAPE chronological split benchmark reports).
- **Inference Service**: `ml-service/src/` (FastAPI endpoints: `POST /v1/predict` and `GET /health` with `X-Internal-Key` authentication).
