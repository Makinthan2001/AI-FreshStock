# Data Dictionary – AI FreshStock 2024 (identical schema to 2025)

Column names, order, dtypes and formats are identical to the 2025 files (verified by `compat_check_2024_2025.py`). Dates are ISO `YYYY-MM-DD`; booleans are `True`/`False`; quantities are kg (1 decimal); money is LKR. **All data is synthetic.**

## products.csv — one row per product (byte-identical to 2025)
| column | type | description |
|---|---|---|
| product_id | string | `P001`..`P015` primary key |
| product_name | string | vegetable name |
| category | string | Fruiting, Root_Tuber, Leafy_Cruciferous, Legume |
| unit | string | always `kg` |
| shelf_life_days | int | days from received_date to expiry_date |
| minimum_stock_kg | int | safety stock used in the owner's ordering rule (half of it is used) |
| typical_purchase_price_per_kg | int | LKR/kg reference for wholesale simulation |
| typical_selling_price_per_kg | int | LKR/kg reference for markup and price elasticity |
| supplier_id | string | `S001` local lowland farmers, `S002` up-country wholesaler, `S003` central market trader (all synthetic) |
| supplier_lead_time_days | int | planned days from order to delivery |

## daily_demand.csv — one row per product per day (5,490 rows)
| column | type | description |
|---|---|---|
| date | string | day |
| product_id | string | FK → products |
| true_demand_kg | float | simulated quantity customers wanted (**ML target**, includes unmet demand) |
| actual_sold_kg | float | `min(true_demand_kg, sellable stock)` |
| selling_price_per_kg | float | LKR/kg actually charged that day (after any promotion discount) |
| promotion_active | bool | day lies in a promotions.csv period for the product |
| stockout_occurred | bool | `unmet_demand_kg > 0` |
| unmet_demand_kg | float | `true_demand_kg − actual_sold_kg` |

## purchases.csv — one row per purchase order
| column | type | description |
|---|---|---|
| purchase_id | string | `2024-PUR-000001`.. primary key (2025: `PO00001`..) |
| order_date | string | evening the order is placed |
| delivery_date | string | actual delivery date (expected date if `In_Transit`) |
| product_id, supplier_id | string | FKs |
| ordered_quantity_kg | float | multiples of 5 kg |
| received_quantity_kg | float | ≤ ordered; 0 if `In_Transit` |
| purchase_cost_per_kg | float | wholesale price on order date × U(0.975, 1.03) |
| transport_cost_lkr | int | supplier base fee + per-kg rate × ordered kg, rounded to 10 |
| delivery_status | string | `Delivered` (on time, full), `Delayed` (late, full), `Partially_Delivered` (short), `In_Transit` (arrives after 2024-12-31) |

## inventory_daily.csv — one row per product per day (5,490 rows)
| column | description |
|---|---|
| date, product_id | keys |
| opening_stock_kg | closing stock of previous day (day 1: opening batches) |
| received_stock_kg | sum of purchases delivered that day |
| sold_stock_kg | = `actual_sold_kg` |
| wasted_stock_kg | sum of wastage events that day |
| closing_stock_kg | `opening + received − sold − wasted` (never negative) |
| stockout_occurred | same flag as daily_demand |

## wastage.csv — one row per wastage event
| column | description |
|---|---|
| wastage_id | `2024-WST-000001`.. (2025: `W00001`..) |
| date, product_id, batch_id | when / what / which batch (FK → inventory_batches) |
| wasted_quantity_kg | quantity written off |
| waste_reason | `Expiry` (on expiry date), `Unsold_Deterioration` (old stock), `Physical_Damage` (handling) |
| estimated_waste_cost_lkr | kg × batch purchase_cost_per_kg (transport excluded) |

## inventory_batches.csv — one row per received batch
| column | description |
|---|---|
| batch_id | `2024-BAT-000001`.. (2025: `B00001`..) |
| product_id, purchase_id | FKs; `purchase_id = 2024-OPENING` for opening-stock batches (2025: `OPENING`) |
| received_date | delivery date (opening batches: 2023-12-31) |
| expiry_date | `received_date + shelf_life_days`, no exceptions |
| initial_quantity_kg | quantity received |
| remaining_quantity_kg | still on hand at 2024-12-31 |
| purchase_cost_per_kg | cost of the batch |
| batch_status | `Active` (stock remains), `Sold_Out`, `Closed_With_Waste` |
| sold_quantity_kg, wasted_quantity_kg | batch totals; `initial = sold + wasted + remaining` (extra columns that already exist in 2025) |

## weather.csv — synthetic, not observed (366 rows)
date, temperature_c, rainfall_mm, humidity_percent, weather_condition (`Sunny`, `Partly_Cloudy`, `Cloudy`, `Light_Rain`, `Heavy_Rain`, `Thunderstorm`).

## market_prices.csv — one row per product per day
date, product_id, wholesale_price_per_kg (LKR/kg, 2 decimals), market_price_change_percent (vs previous day; 0 on day 1).

## holidays.csv — one row per relevant date (31 rows)
date, event_name, event_type (`poya_day`, `public_holiday`, `cultural_festival`, `religious_festival`, `special_demand_period`), demand_effect_assumption (text: "Simulated assumption (not official data): …%"). Calendar dates are from public sources (see README); effects are simulated.

## promotions.csv — one row per promotion (103 rows)
promotion_id (`2024-PRM-001`..; 2025: `PR001`..), product_id, start_date, end_date, promotion_type (`Weekend_Special`, `Percentage_Discount`, `Festival_Offer`), discount_percent (10, 15 or 20).

## Identities
- `actual_sold = min(true_demand, sellable stock)`; `unmet = true_demand − actual_sold`; `stockout = unmet > 0`
- `closing = opening + received − sold − wasted`; closing(t) = opening(t+1)
- Batches are consumed FEFO (earliest expiry first); batch-level sales/waste reconcile with the daily aggregates.
