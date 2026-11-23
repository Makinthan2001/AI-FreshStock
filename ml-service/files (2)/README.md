# AI FreshStock – Synthetic Dataset (simulated year 2025)

> **SYNTHETIC DATA DISCLAIMER.** Every value here (sales, prices, weather, holidays, suppliers, wastage) is produced by a
> Python simulation. Nothing comes from a real shop, real market or observed Sri Lankan weather. Holiday dates/effects are
> simulation assumptions (Poya, Eid, Vesak, Deepavali dates are approximate), **not** official data. Any result obtained from
> this data must be described as a result from a synthetic-data simulation.

## Run
```bash
pip install pandas numpy
python generate_dataset.py data      # writes the 10 CSVs (fixed seed 42 -> identical output every run)
python validate_dataset.py data      # PASS/FAIL report, also saved to validation_report.txt
```

## How the data is made (one common simulation)
1. **Environment:** weather -> wholesale prices -> selling prices (+ promotions) -> **true demand** (does not depend on stock).
2. **Shop:** a batch-level inventory loop (FEFO) simulates each day for each product:
   deliveries arrive -> expired batches written off -> customers buy (sales = min(demand, stock)) -> deterioration/damage -> closing stock -> evening order.
   Sales, wastage, purchases, batches and daily inventory all come from this single loop, so they reconcile exactly.
   Internally quantities are integers of 0.1 kg, so equations hold exactly.

Units: kg, LKR per kg, dates ISO (YYYY-MM-DD), booleans `True/False`.

## Key assumptions
- **Demand** = base x trend x seasonality x day-of-week x holiday/event x promotion visibility x price effect x weather x lognormal noise (+ rare spikes).
  Weekend-heavy (Sat highest), product-specific seasonality/elasticity/noise, gradual yearly trends (e.g. capsicum up, potato down).
  Rain lowers footfall; hot weather lifts cucumber; festival effects are listed in `holidays.csv`.
- **Wholesale price** = typical price x seasonal term x AR(1) noise x occasional shocks x rain effect (`market_prices.csv`).
- **Selling price** reprices weekly (or on a >12% wholesale move) off max(7-day average, today) x product markup, rounded to 5 LKR. Promotions reduce it by 10/15/20%.
- **Purchase cost** = wholesale price on the *order* date x U(0.975, 1.03) (price locked at order time).
- **Ordering habit (the "historical shop owner"):** each evening, with probability 0.65 per product, the owner orders if (stock + on-order) is below a reorder point based on a
  blend of 7- and 28-day average *sales* (not true demand), known weekday/holiday effects, lead time, a cover period set by shelf life, and a noisy order size.
  Because the owner sees only sales, stockouts under-state demand – this is why `true_demand_kg` is the ML target.
- **Lead times** 1-2 days by product; 15% of orders arrive 1-2 days late, 6% arrive short (70-95% of the order). Orders placed so that delivery falls after 31 Dec are `In_Transit` (not stock).
- **Expiry** = received_date + shelf_life_days (no exceptions). A batch is written off on its expiry date and cannot be sold that day.
- **Opening stock:** 1.2 days of base demand per product, stored as `OPENING` batches received 2024-12-31 (documented exception for purchase_id).
- **Wastage reasons:** `Expiry`, `Unsold_Deterioration` (older stock, faster when hot/humid), `Physical_Damage` (random handling damage). Waste cost = kg x batch purchase cost (transport not included).
- **FEFO:** sales always draw from the batch with the earliest expiry.

## Files and columns
| File | Grain | Columns |
|---|---|---|
| products.csv | product | product_id, product_name, category, unit, shelf_life_days, minimum_stock_kg, typical_purchase_price_per_kg, typical_selling_price_per_kg, supplier_id, supplier_lead_time_days |
| daily_demand.csv | product x day | date, product_id, **true_demand_kg**, actual_sold_kg, selling_price_per_kg (after any promo discount), promotion_active, stockout_occurred, unmet_demand_kg |
| purchases.csv | order/delivery | purchase_id, order_date, delivery_date (actual, or expected if In_Transit), product_id, supplier_id, ordered_quantity_kg, received_quantity_kg, purchase_cost_per_kg, transport_cost_lkr, delivery_status (Delivered / Delayed / Partially_Delivered / In_Transit) |
| inventory_daily.csv | product x day | date, product_id, opening/received/sold/wasted/closing_stock_kg, stockout_occurred |
| wastage.csv | waste event | wastage_id, date, product_id, batch_id, wasted_quantity_kg, waste_reason, estimated_waste_cost_lkr |
| inventory_batches.csv | received batch | batch_id, product_id, purchase_id, received_date, expiry_date, initial_quantity_kg, remaining_quantity_kg (on hand at 31 Dec), purchase_cost_per_kg, batch_status (Active / Sold_Out / Closed_With_Waste); **extra:** sold_quantity_kg, wasted_quantity_kg |
| weather.csv | day | date, temperature_c, rainfall_mm, humidity_percent, weather_condition (synthetic) |
| market_prices.csv | product x day | date, product_id, wholesale_price_per_kg, market_price_change_percent (vs previous day; 0 on day 1) |
| holidays.csv | event date | date, event_name, event_type, demand_effect_assumption |
| promotions.csv | promotion | promotion_id, product_id, start_date, end_date, promotion_type, discount_percent |

Identities: `closing = opening + received - sold - wasted`; `initial = sold + wasted + remaining` (per batch);
`unmet = true_demand - actual_sold`; `stockout_occurred = unmet > 0`.

Suppliers (no separate file): S001 local lowland farmers, S002 up-country wholesaler, S003 central market trader (all synthetic).
Transport cost = supplier base fee + per-kg rate x ordered kg, rounded to 10 LKR.

## Using it for ML later (reminder)
Target: `true_demand_kg` on day t+1. Use only information known at day t (lags, rolling means, calendar, holidays and promotions known in advance, prices, weather as available).
Never use future demand/sales/inventory/wastage. Build lags per product, sort by date, split chronologically (e.g. 70/15/15), never randomly.
The model will learn the generator's rules, not real shop behaviour.
