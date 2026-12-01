# 2024 Dataset Validation Report

_Produced by `02_SCRIPTS/validate_dataset_2024.py` on `01_RAW_DATA/` (seed 2024, 366 days). Only checks that were actually executed are listed. Data is synthetic._

## Summary
- 2024 dataset: **PASSED: 81   FAILED: 0   N/A: 2**; OVERALL: PASS
- Same script run read-only on the existing 2025 dataset (legacy ID style): PASSED: 79   FAILED: 0   N/A: 2; OVERALL: PASS
- Two checks are **N/A** because no ML feature matrix exists in either year's package (the 2025 package had none): lag/rolling past-only features and target-leakage. They must be run when a feature matrix is built; they were not executed.
- Checks added versus the 2025 validator: leap-year/year parameters (366 days), ID-format checks (`2024-PUR-000001` etc.), product-master identity vs 2025, column-name/order identity vs 2025, ISO date-format check, and a **batch-level FEFO replay**.

## Verification that the new FEFO check is meaningful
- Run on the unmodified 2025 data: PASS.
- Negative test on a temporary copy of the 2024 data (1.0 kg of sales moved from an earlier-expiring batch to a later-expiring batch of P003): the FEFO check FAILED as it should (the temporary copy was discarded).

## Fixes made during development
- Generation: no inconsistencies were found in the 2024 data; the first generator run passed all checks.
- Validator: a bug in the compatibility checker (not the data) treated the identical product master as a duplicate-key error; the check was corrected to assert reuse instead of concatenation (see compatibility report).

## Full 2024 report

```
AI FreshStock - dataset validation report, simulated year 2024 (synthetic data)
================================================================
[PASS] All 10 required CSV files exist
[PASS] All required columns exist in every file
[PASS] daily_demand: dates valid, 366 consecutive days 2024-01-01..2024-12-31
[PASS] inventory_daily: dates valid, 366 consecutive days 2024-01-01..2024-12-31
[PASS] market_prices: dates valid, 366 consecutive days 2024-01-01..2024-12-31
[PASS] weather: dates valid, 366 consecutive days 2024-01-01..2024-12-31
[PASS] daily_demand: every product has exactly 366 daily rows (15 products)
[PASS] inventory_daily: every product has exactly 366 daily rows (15 products)
[PASS] market_prices: every product has exactly 366 daily rows (15 products)
[PASS] holidays: dates inside the simulated year
[PASS] products: no duplicate keys ['product_id']
[PASS] daily_demand: no duplicate keys ['date', 'product_id']
[PASS] inventory_daily: no duplicate keys ['date', 'product_id']
[PASS] market_prices: no duplicate keys ['date', 'product_id']
[PASS] weather: no duplicate keys ['date']
[PASS] purchases: no duplicate keys ['purchase_id']
[PASS] wastage: no duplicate keys ['wastage_id']
[PASS] inventory_batches: no duplicate keys ['batch_id']
[PASS] promotions: no duplicate keys ['promotion_id']
[PASS] holidays: no duplicate keys ['date']
[PASS] daily_demand: product_id is a valid foreign key
[PASS] purchases: product_id is a valid foreign key
[PASS] inventory_daily: product_id is a valid foreign key
[PASS] wastage: product_id is a valid foreign key
[PASS] inventory_batches: product_id is a valid foreign key
[PASS] market_prices: product_id is a valid foreign key
[PASS] promotions: product_id is a valid foreign key
[PASS] purchases: supplier_id matches the product's supplier
[PASS] inventory_batches: purchase_id valid (purchases or 2024-OPENING)
[PASS] wastage: batch_id valid and product matches batch
[PASS] No missing values in required columns
[PASS] All quantities and costs are non-negative (no negative stock)
[PASS] All prices are strictly positive
[PASS] Wholesale price stays within 0.5x-2.0x of the typical purchase price
[PASS] Wholesale prices vary over time for every product (not fixed)
[PASS] Purchase cost = wholesale price on order date x [0.975, 1.03]
[PASS] Non-promotion selling price >= wholesale price on the same day
[PASS] Selling prices vary over time for every product
[PASS] actual_sold_kg <= true_demand_kg
[PASS] unmet_demand_kg = true_demand_kg - actual_sold_kg
[PASS] stockout_occurred is True exactly when unmet_demand_kg > 0
[PASS] stockout flag agrees between daily_demand and inventory_daily
[PASS] actual_sold_kg equals sold_stock_kg in inventory_daily
[PASS] Sales never exceed stock available for sale (opening + received - expiry write-off)
[PASS] When stock-out occurs, shelves are empty of sellable stock (sold == available)
[PASS] closing = opening + received - sold - wasted (every row)
[PASS] closing stock of day t = opening stock of day t+1
[PASS] Day-1 opening stock equals the opening-stock batches
[PASS] delivery_date >= order_date + supplier lead time
[PASS] Orders are not delivered the same day (order != stock)
[PASS] received_quantity_kg <= ordered_quantity_kg
[PASS] delivery_status is one of the documented values
[PASS] In_Transit orders: delivery after year end and nothing received
[PASS] 'Delivered' = on time and complete
[PASS] 'Delayed' = late and complete
[PASS] 'Partially_Delivered' = received < ordered
[PASS] received_stock_kg in inventory_daily = purchases delivered that day
[PASS] Every delivered purchase has exactly one batch with matching quantity/date/cost
[PASS] expiry_date = received_date + product shelf_life_days (no exceptions)
[PASS] Batch identity: initial = sold + wasted + remaining
[PASS] Batch wasted_quantity_kg = sum of its wastage events
[PASS] Daily wasted_stock_kg = sum of wastage events that day
[PASS] Wastage occurs on/after batch receipt
[PASS] Expiry wastage occurs exactly on the batch expiry date
[PASS] estimated_waste_cost_lkr = quantity x batch purchase cost
[PASS] Sum of batch sold quantities = sum of daily sales (per product)
[PASS] Final closing stock = sum of remaining batch quantities
[PASS] batch_status consistent with remaining/wasted quantities
[PASS] Promotions: start <= end, discount 1-50%
[PASS] Promotions: no overlapping promotions for the same product
[PASS] promotion_active in daily_demand matches promotions.csv exactly
[PASS] purchase_id: all values match the 2024-style ID format
[PASS] batch_id: all values match the 2024-style ID format
[PASS] wastage_id: all values match the 2024-style ID format
[PASS] promotion_id: all values match the 2024-style ID format
[PASS] Opening batches received the day before the simulated year, with expiry from shelf life
[PASS] All date columns use ISO format YYYY-MM-DD
[PASS] products.csv is identical to the 2025 product master (IDs, names, categories, shelf life, prices, suppliers, lead times)
[PASS] Column names and column ORDER match the 2025 files exactly (all 10 files)
[PASS] holidays.csv: every event is a date inside the year and has a documented effect text
[PASS] FEFO respected: replaying earliest-expiry-first sales reproduces every batch's sold & remaining quantity
[N/A ] Lag/rolling features use past observations only  (no ML feature matrix is generated in this package)
[N/A ] No target leakage in ML feature matrix  (no ML feature matrix is generated in this package)
================================================================
PASSED: 81   FAILED: 0   N/A: 2
OVERALL: PASS
```
