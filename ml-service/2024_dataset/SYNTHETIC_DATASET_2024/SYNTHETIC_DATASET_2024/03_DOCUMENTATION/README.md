# AI FreshStock – Synthetic Dataset 2024 (leap year, 366 days)

> **SYNTHETIC DATA DISCLAIMER.** Every value (demand, sales, prices, weather, promotions, suppliers, wastage) is produced by a Python simulation. Nothing comes from a real shop, market or observed Sri Lankan weather. Holiday *calendar dates* come from public sources listed below; holiday *demand effects* are simulation assumptions, not facts. Any result obtained from this data must be described as a synthetic-data simulation result.

This dataset is the **2024 companion of the existing 2025 dataset**. It uses the same 15 products, schema, business rules and simulation method, a different random seed (2024; 2025 used 42) and the 2024 calendar, so that the two years can later be combined for ML.

## Folder layout
```
SYNTHETIC_DATASET_2024/
  01_RAW_DATA/        10 CSVs (products, daily_demand, purchases, inventory_daily, wastage, inventory_batches, weather, market_prices, holidays, promotions)
  02_SCRIPTS/         generate_dataset_2024.py, validate_dataset_2024.py, compat_check_2024_2025.py, analyse_2025_reference.py
  03_DOCUMENTATION/   this README, DATA_DICTIONARY.md, 2025_REFERENCE_DATASET_ANALYSIS.md, 2024_DATASET_VALIDATION_REPORT.md, 2024_2025_COMPATIBILITY_REPORT.md
```
No `04_ML_PREPARATION/`: the 2025 package contains no feature matrix or feature-generation script, so there is nothing to mirror. The 2025 files were not modified (MD5-verified).

## Run
```bash
pip install pandas numpy
cd 02_SCRIPTS
python generate_dataset_2024.py ../01_RAW_DATA <path-to-2025>/data/products.csv     # 2nd argument = product-master guard (asserts identical to 2025)
python validate_dataset_2024.py ../01_RAW_DATA 2024 2024 report.txt <path-to-2025>/data/products.csv
python compat_check_2024_2025.py ../01_RAW_DATA <path-to-2025>/data report.md        # optional: 2024 vs 2025 comparison
```
Output is byte-identical for a given seed.

## How the 2024 simulation matches 2025 (plan that was followed)
| Aspect | 2025 | 2024 |
|---|---|---|
| Product table, parameters, supplier/lead times | 15 products | **identical** (`products.csv` byte-identical; generator asserts it) |
| Simulation | environment stage (weather → prices → promotions → true demand) then one batch-level FEFO shop loop | **same code path**; the 2024 generator is the 2025 generator with a small set of asserted edits: year, seed, day count, holiday dates, festival anchors, ID prefixes, product-master guard |
| Owner ordering behaviour (noise 0.30, review prob 0.65, safety 0.5, cover days) | as listed | **unchanged** |
| Random seed | 42 | **2024** (different random stream) |
| Days | 365 | **366** (2024-01-01..2024-12-31) |
| Holiday dates | 2025 calendar | **2024 calendar** (sources below); same event types, names and multipliers |
| Promotion festival anchors | 10 Apr, 10 May, 18 Oct, 20 Dec | 10 Apr, 20 May, 28 Oct, 20 Dec (shifted to 2024 festivals) |
| IDs | `PO00001`, `B00001`, `W00001`, `PR001`, `OPENING` | `2024-PUR-000001`, `2024-BAT-000001`, `2024-WST-000001`, `2024-PRM-001`, `2024-OPENING` |
| Opening stock | 1.2 days base demand, batches dated 2024-12-31 | same rule, batches dated 2023-12-31 |

No outcome (demand level, waste, profit) was tuned or forced; 2024 results are whatever the same logic produced with a different seed.

## Holiday dates used (calendar vs simulated effect)
Sources: Government of Sri Lanka, Gazette Extraordinary No. 2341/46 (Public & Bank Holidays 2024), Central Bank of Sri Lanka bank-holiday list 2024; Eid al-Fitr and Medin Poya from a travel-holiday listing.
- **Gazette/CBSL-confirmed dates used:** Thai Pongal 15 Jan; Duruthu Poya 25 Jan; Independence Day 4 Feb; Navam Poya 23 Feb; Sinhala & Tamil New Year Day 13 Apr (the file keeps the 2025 convention: 13 Apr = New Year's Eve, 14 Apr = New Year's Day); Bak Poya 23 Apr; Vesak 23 May and 24 May; Poson 21 Jun; Esala 20 Jul; Deepavali 31 Oct; Il Poya 15 Nov; Unduvap Poya 14 Dec; Christmas 25 Dec. Vap Poya 17 Oct was found in a holiday listing.
- **Approximate / not confirmed in retrieved sources:** Medin Poya 24 Mar (listing only), Nikini Poya 19 Aug, Binara Poya 17 Sep, Eid ul-Fitr ~10 Apr (tentative). The event names keep the 2025 wording ("approximate") for compatibility.
- **Simulated special-demand periods** (not official): Avurudu shopping 8–12 Apr, Vesak shopping 22 May, Christmas shopping 20–23 Dec, Christmas Eve, New Year's Eve. Eid coincides with Avurudu shopping on 10 Apr, so the higher +20% multiplier is used with Eid's product extras merged in.
- Official holidays that the 2025 dataset does not model (Maha Sivarathri, May Day, Good Friday, Eid al-Adha, etc.) are **also not modelled** in 2024, to keep the demand logic identical.

## Dataset size (actual)
| file | rows |
|---|---:|
| products | 15 |
| daily_demand / inventory_daily / market_prices | 5,490 each (366 × 15) |
| purchases | 1,612 (1,282 Delivered, 224 Delayed, 95 Partially_Delivered, 11 In_Transit) |
| wastage | 922 (540 Unsold_Deterioration, 338 Physical_Damage, 44 Expiry) |
| inventory_batches | 1,616 (966 Sold_Out, 632 Closed_With_Waste, 18 Active) |
| weather | 366 |
| holidays | 31 |
| promotions | 103 (46 Percentage_Discount, 36 Weekend_Special, 21 Festival_Offer) |

## Known limitations (also true of 2025)
1. The two years are **independent inventory runs**; 2024's closing stock is not 2025's opening stock (see compatibility report). 
2. The demand trend term is centred inside each year, so demand levels step at 1 January when years are concatenated.
3. Cold start: the first week has many stockouts (37 of 105 product-days in 2024-01-01..07) because opening stock covers ~1.2 days. Exclude the first ~7 days from policy comparisons.
4. A model trained on this data learns the generator's rules, not real shop behaviour.
5. Seasonal formulas divide day-of-year by 365 (not leap-aware); immaterial.
