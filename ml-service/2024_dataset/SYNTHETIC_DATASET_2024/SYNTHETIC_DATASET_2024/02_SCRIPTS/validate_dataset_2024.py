#!/usr/bin/env python3
"""
AI FreshStock - dataset validation (adapted from the 2025 validator for the 2024 leap-year dataset).
Usage: python validate_dataset_2024.py [data_dir] [year] [id_style] [report_file] [reference_products_csv]
  defaults: ../01_RAW_DATA  2024  2024  validation_report_2024.txt  (none)
  id_style "2024" = year-prefixed IDs (2024-PUR-000001 ...); "legacy" = 2025 IDs (PO00001, B00001, W00001, PR001, OPENING).
The same script can be run on the 2025 data:  python validate_dataset_2024.py <2025 data dir> 2025 legacy
Prints a PASS/FAIL report and writes it to report_file. Exit code 1 if any check fails.
Added versus the 2025 validator: leap-year/year parameters, ID-format checks, product-master comparison with the
2025 reference, and a batch-level FEFO replay check.
"""
import os, sys
from datetime import date, timedelta
import numpy as np, pandas as pd

import re, calendar
HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "01_RAW_DATA")
YEAR = int(sys.argv[2]) if len(sys.argv) > 2 else 2024
ID_STYLE = sys.argv[3] if len(sys.argv) > 3 else "2024"
REPORT = sys.argv[4] if len(sys.argv) > 4 else "validation_report_2024.txt"
REF_PRODUCTS = sys.argv[5] if len(sys.argv) > 5 else None
START = date(YEAR, 1, 1); END = date(YEAR, 12, 31); N = 366 if calendar.isleap(YEAR) else 365
OPEN_ID = "OPENING" if ID_STYLE == "legacy" else f"{YEAR}-OPENING"
ID_RE = ({"purchase_id": r"PO\d{5}", "batch_id": r"B\d{5}", "wastage_id": r"W\d{5}", "promotion_id": r"PR\d{3}"} if ID_STYLE == "legacy" else
         {"purchase_id": rf"{YEAR}-PUR-\d{{6}}", "batch_id": rf"{YEAR}-BAT-\d{{6}}", "wastage_id": rf"{YEAR}-WST-\d{{6}}", "promotion_id": rf"{YEAR}-PRM-\d{{3}}"})
REQ = {
 "products.csv": "product_id product_name category unit shelf_life_days minimum_stock_kg typical_purchase_price_per_kg typical_selling_price_per_kg supplier_id supplier_lead_time_days",
 "daily_demand.csv": "date product_id true_demand_kg actual_sold_kg selling_price_per_kg promotion_active stockout_occurred unmet_demand_kg",
 "purchases.csv": "purchase_id order_date delivery_date product_id supplier_id ordered_quantity_kg received_quantity_kg purchase_cost_per_kg transport_cost_lkr delivery_status",
 "inventory_daily.csv": "date product_id opening_stock_kg received_stock_kg sold_stock_kg wasted_stock_kg closing_stock_kg stockout_occurred",
 "wastage.csv": "wastage_id date product_id batch_id wasted_quantity_kg waste_reason estimated_waste_cost_lkr",
 "inventory_batches.csv": "batch_id product_id purchase_id received_date expiry_date initial_quantity_kg remaining_quantity_kg purchase_cost_per_kg batch_status",
 "weather.csv": "date temperature_c rainfall_mm humidity_percent weather_condition",
 "market_prices.csv": "date product_id wholesale_price_per_kg market_price_change_percent",
 "holidays.csv": "date event_name event_type demand_effect_assumption",
 "promotions.csv": "promotion_id product_id start_date end_date promotion_type discount_percent",
}
EPS = 1e-6
lines, fails = [], []
def check(name, ok, detail=""):
    lines.append(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f"  -> {detail}" if detail and not ok else ""))
    if not ok: fails.append(name)
def note(name, why): lines.append(f"[N/A ] {name}  ({why})")

# 1. files & columns
missing = [f for f in REQ if not os.path.exists(os.path.join(D, f))]
check("All 10 required CSV files exist", not missing, f"missing: {missing}")
if missing:
    print("\n".join(lines)); sys.exit(1)
T = {f[:-4]: pd.read_csv(os.path.join(D, f)) for f in REQ}
bad = {f: [c for c in cols.split() if c not in T[f[:-4]].columns] for f, cols in REQ.items()}
bad = {k: v for k, v in bad.items() if v}
check("All required columns exist in every file", not bad, str(bad))
pr, dd, pu, inv, wa, ba, we, mp, ho, pm = (T[k] for k in ["products","daily_demand","purchases","inventory_daily","wastage","inventory_batches","weather","market_prices","holidays","promotions"])
for df, cols in [(dd,["date"]),(pu,["order_date","delivery_date"]),(inv,["date"]),(wa,["date"]),(ba,["received_date","expiry_date"]),(we,["date"]),(mp,["date"]),(ho,["date"]),(pm,["start_date","end_date"])]:
    for c in cols: df[c] = pd.to_datetime(df[c], errors="coerce")
pids = set(pr.product_id); NP = len(pr)

# 2. dates & coverage
exp_dates = pd.date_range(START, END)
for name, df in [("daily_demand",dd),("inventory_daily",inv),("market_prices",mp),("weather",we)]:
    ok = df.date.notna().all() and set(df.date.unique()) == set(exp_dates) and df.date.nunique() == N
    check(f"{name}: dates valid, {N} consecutive days {START}..{END}", ok)
for name, df in [("daily_demand",dd),("inventory_daily",inv),("market_prices",mp)]:
    c = df.groupby("product_id").size()
    check(f"{name}: every product has exactly {N} daily rows ({NP} products)", len(c) == NP and (c == N).all() and set(c.index) == pids)
check("holidays: dates inside the simulated year", ho.date.between(pd.Timestamp(START), pd.Timestamp(END)).all())

# 3. keys / FKs / duplicates
for name, df, key in [("products",pr,["product_id"]),("daily_demand",dd,["date","product_id"]),("inventory_daily",inv,["date","product_id"]),
        ("market_prices",mp,["date","product_id"]),("weather",we,["date"]),("purchases",pu,["purchase_id"]),("wastage",wa,["wastage_id"]),
        ("inventory_batches",ba,["batch_id"]),("promotions",pm,["promotion_id"]),("holidays",ho,["date"])]:
    check(f"{name}: no duplicate keys {key}", not df.duplicated(key).any())
for name, df in [("daily_demand",dd),("purchases",pu),("inventory_daily",inv),("wastage",wa),("inventory_batches",ba),("market_prices",mp),("promotions",pm)]:
    check(f"{name}: product_id is a valid foreign key", df.product_id.isin(pids).all())
check("purchases: supplier_id matches the product's supplier", (pu.merge(pr[["product_id","supplier_id"]], on="product_id", suffixes=("","_p")).eval("supplier_id == supplier_id_p")).all())
check(f"inventory_batches: purchase_id valid (purchases or {OPEN_ID})", ba.purchase_id.isin(set(pu.purchase_id) | {OPEN_ID}).all())
check("wastage: batch_id valid and product matches batch", wa.merge(ba[["batch_id","product_id"]], on="batch_id", how="left", suffixes=("","_b")).eval("product_id == product_id_b").all())

# 4. missing values
req_cols = {k[:-4]: v.split() for k, v in REQ.items()}
miss = {k: int(T[k][c].isna().sum().sum()) for k, c in req_cols.items() if T[k][c].isna().sum().sum() > 0}
check("No missing values in required columns", not miss, str(miss))

# 5. non-negative / positive
qcols = {"daily_demand":["true_demand_kg","actual_sold_kg","unmet_demand_kg"],"inventory_daily":["opening_stock_kg","received_stock_kg","sold_stock_kg","wasted_stock_kg","closing_stock_kg"],
         "purchases":["ordered_quantity_kg","received_quantity_kg","transport_cost_lkr"],"wastage":["wasted_quantity_kg","estimated_waste_cost_lkr"],
         "inventory_batches":["initial_quantity_kg","remaining_quantity_kg","sold_quantity_kg","wasted_quantity_kg"],"weather":["rainfall_mm"]}
check("All quantities and costs are non-negative (no negative stock)", all((T[k][c] >= -EPS).all().all() for k, c in qcols.items()))
pcols = {"daily_demand":["selling_price_per_kg"],"purchases":["purchase_cost_per_kg"],"market_prices":["wholesale_price_per_kg"],"inventory_batches":["purchase_cost_per_kg"]}
check("All prices are strictly positive", all((T[k][c] > 0).all().all() for k, c in pcols.items()))

# 6. price assumptions
m = mp.merge(pr[["product_id","typical_purchase_price_per_kg","typical_selling_price_per_kg"]], on="product_id")
r = m.wholesale_price_per_kg / m.typical_purchase_price_per_kg
check("Wholesale price stays within 0.5x-2.0x of the typical purchase price", r.between(.5, 2).all(), f"range {r.min():.2f}-{r.max():.2f}")
check("Wholesale prices vary over time for every product (not fixed)", (mp.groupby("product_id").wholesale_price_per_kg.std() > 1).all())
x = pu.merge(mp, left_on=["order_date","product_id"], right_on=["date","product_id"])
ratio = x.purchase_cost_per_kg / x.wholesale_price_per_kg
check("Purchase cost = wholesale price on order date x [0.975, 1.03]", ratio.between(.974, 1.031).all(), f"range {ratio.min():.3f}-{ratio.max():.3f}")
z = dd.merge(mp, on=["date","product_id"]); z = z[~z.promotion_active.astype(bool)]
check("Non-promotion selling price >= wholesale price on the same day", (z.selling_price_per_kg >= z.wholesale_price_per_kg).all(), f"{(z.selling_price_per_kg < z.wholesale_price_per_kg).sum()} rows")
check("Selling prices vary over time for every product", (dd.groupby("product_id").selling_price_per_kg.nunique() > 3).all())

# 7. demand / sales / stockout
chk = dd.merge(inv, on=["date","product_id"])
check("actual_sold_kg <= true_demand_kg", (dd.actual_sold_kg <= dd.true_demand_kg + EPS).all())
check("unmet_demand_kg = true_demand_kg - actual_sold_kg", np.allclose(dd.unmet_demand_kg, dd.true_demand_kg - dd.actual_sold_kg, atol=EPS))
check("stockout_occurred is True exactly when unmet_demand_kg > 0", ((dd.unmet_demand_kg > EPS) == dd.stockout_occurred.astype(bool)).all())
check("stockout flag agrees between daily_demand and inventory_daily", (chk.stockout_occurred_x.astype(bool) == chk.stockout_occurred_y.astype(bool)).all())
check("actual_sold_kg equals sold_stock_kg in inventory_daily", np.allclose(chk.actual_sold_kg, chk.sold_stock_kg, atol=EPS))
expw = wa[wa.waste_reason == "Expiry"].groupby(["date","product_id"]).wasted_quantity_kg.sum().rename("exp_w").reset_index()
s = inv.merge(expw, on=["date","product_id"], how="left").fillna({"exp_w": 0})
check("Sales never exceed stock available for sale (opening + received - expiry write-off)", (s.sold_stock_kg <= s.opening_stock_kg + s.received_stock_kg - s.exp_w + EPS).all())
check("When stock-out occurs, shelves are empty of sellable stock (sold == available)", np.allclose((s.sold_stock_kg + (s.stockout_occurred.astype(bool) * 0))[s.stockout_occurred.astype(bool)], (s.opening_stock_kg + s.received_stock_kg - s.exp_w)[s.stockout_occurred.astype(bool)], atol=EPS))

# 8. inventory equations
i2 = inv.sort_values(["product_id","date"]).copy()
check("closing = opening + received - sold - wasted (every row)", np.allclose(i2.closing_stock_kg, i2.opening_stock_kg + i2.received_stock_kg - i2.sold_stock_kg - i2.wasted_stock_kg, atol=EPS))
i2["next_open"] = i2.groupby("product_id").opening_stock_kg.shift(-1)
k = i2.dropna(subset=["next_open"])
check("closing stock of day t = opening stock of day t+1", np.allclose(k.closing_stock_kg, k.next_open, atol=EPS))
first = i2.groupby("product_id").first().opening_stock_kg
opening_b = ba[ba.purchase_id == OPEN_ID].set_index("product_id").initial_quantity_kg
check("Day-1 opening stock equals the opening-stock batches", np.allclose(first.sort_index(), opening_b.sort_index(), atol=EPS))

# 9. purchases / deliveries
lead = pr.set_index("product_id").supplier_lead_time_days
pu["lead"] = pu.product_id.map(lead); pu["lead_actual"] = (pu.delivery_date - pu.order_date).dt.days
check("delivery_date >= order_date + supplier lead time", (pu.lead_actual >= pu.lead).all())
check("Orders are not delivered the same day (order != stock)", (pu.lead_actual >= 1).all())
check("received_quantity_kg <= ordered_quantity_kg", (pu.received_quantity_kg <= pu.ordered_quantity_kg + EPS).all())
check("delivery_status is one of the documented values", pu.delivery_status.isin(["Delivered","Delayed","Partially_Delivered","In_Transit"]).all())
ok = ((pu.delivery_status == "In_Transit") == (pu.delivery_date > pd.Timestamp(END))).all() and (pu[pu.delivery_status == "In_Transit"].received_quantity_kg == 0).all()
check("In_Transit orders: delivery after year end and nothing received", ok)
dl = pu[pu.delivery_status == "Delivered"]; check("'Delivered' = on time and complete", ((dl.lead_actual == dl.lead) & np.isclose(dl.received_quantity_kg, dl.ordered_quantity_kg)).all())
dy = pu[pu.delivery_status == "Delayed"]; check("'Delayed' = late and complete", ((dy.lead_actual > dy.lead) & np.isclose(dy.received_quantity_kg, dy.ordered_quantity_kg)).all())
pt = pu[pu.delivery_status == "Partially_Delivered"]; check("'Partially_Delivered' = received < ordered", (pt.received_quantity_kg < pt.ordered_quantity_kg).all())
rec = pu[pu.received_quantity_kg > 0].groupby(["delivery_date","product_id"]).received_quantity_kg.sum().rename("p_recv").reset_index().rename(columns={"delivery_date":"date"})
rc = inv.merge(rec, on=["date","product_id"], how="left").fillna({"p_recv": 0})
check("received_stock_kg in inventory_daily = purchases delivered that day", np.allclose(rc.received_stock_kg, rc.p_recv, atol=EPS))
bb = ba[ba.purchase_id != OPEN_ID].merge(pu, on="purchase_id")
check("Every delivered purchase has exactly one batch with matching quantity/date/cost", len(bb) == (pu.received_quantity_kg > 0).sum() and np.allclose(bb.initial_quantity_kg, bb.received_quantity_kg, atol=EPS) and (bb.received_date == bb.delivery_date).all() and np.allclose(bb.purchase_cost_per_kg_x, bb.purchase_cost_per_kg_y))

# 10. batches / expiry / wastage
shelf = pr.set_index("product_id").shelf_life_days
exp_ok = ((ba.expiry_date - ba.received_date).dt.days == ba.product_id.map(shelf)).all()
check("expiry_date = received_date + product shelf_life_days (no exceptions)", exp_ok)
check("Batch identity: initial = sold + wasted + remaining", np.allclose(ba.initial_quantity_kg, ba.sold_quantity_kg + ba.wasted_quantity_kg + ba.remaining_quantity_kg, atol=EPS))
bw = wa.groupby("batch_id").wasted_quantity_kg.sum()
check("Batch wasted_quantity_kg = sum of its wastage events", np.allclose(ba.set_index("batch_id").wasted_quantity_kg.reindex(bw.index), bw, atol=EPS))
dw = wa.groupby(["date","product_id"]).wasted_quantity_kg.sum().rename("w").reset_index()
wc = inv.merge(dw, on=["date","product_id"], how="left").fillna({"w": 0})
check("Daily wasted_stock_kg = sum of wastage events that day", np.allclose(wc.wasted_stock_kg, wc.w, atol=EPS))
wb = wa.merge(ba[["batch_id","received_date","expiry_date","purchase_cost_per_kg"]], on="batch_id")
check("Wastage occurs on/after batch receipt", (wb.date >= wb.received_date).all())
check("Expiry wastage occurs exactly on the batch expiry date", (wb[wb.waste_reason == "Expiry"].date == wb[wb.waste_reason == "Expiry"].expiry_date).all())
check("estimated_waste_cost_lkr = quantity x batch purchase cost", np.allclose(wb.estimated_waste_cost_lkr, wb.wasted_quantity_kg * wb.purchase_cost_per_kg, atol=.01))
check("Sum of batch sold quantities = sum of daily sales (per product)", np.allclose(ba.groupby("product_id").sold_quantity_kg.sum(), inv.groupby("product_id").sold_stock_kg.sum(), atol=1e-4))
fin = inv[inv.date == pd.Timestamp(END)].set_index("product_id").closing_stock_kg
check("Final closing stock = sum of remaining batch quantities", np.allclose(fin.sort_index(), ba.groupby("product_id").remaining_quantity_kg.sum().sort_index(), atol=EPS))
check("batch_status consistent with remaining/wasted quantities", ((ba.batch_status == "Active") == (ba.remaining_quantity_kg > EPS)).all())

# 11. promotions
check("Promotions: start <= end, discount 1-50%", (pm.start_date <= pm.end_date).all() and pm.discount_percent.between(1, 50).all())
ov = False
for _, g in pm.sort_values("start_date").groupby("product_id"):
    ov |= (g.start_date.values[1:] <= g.end_date.values[:-1]).any()
check("Promotions: no overlapping promotions for the same product", not ov)
flag = set()
for _, r_ in pm.iterrows():
    for d_ in pd.date_range(r_.start_date, r_.end_date): flag.add((d_, r_.product_id))
actual = set(map(tuple, dd[dd.promotion_active.astype(bool)][["date","product_id"]].values))
check("promotion_active in daily_demand matches promotions.csv exactly", flag == actual, f"{len(flag ^ actual)} mismatches")

# 11b. ID formats, product master, schema vs reference
for col, df in [("purchase_id", pu), ("batch_id", ba), ("wastage_id", wa), ("promotion_id", pm)]:
    check(f"{col}: all values match the {ID_STYLE}-style ID format", df[col].astype(str).str.fullmatch(ID_RE[col]).all())
check("Opening batches received the day before the simulated year, with expiry from shelf life", (ba[ba.purchase_id == OPEN_ID].received_date == pd.Timestamp(START - timedelta(days=1))).all())
dates_ok = all(df[c].astype(str).str.fullmatch(r"\d{4}-\d{2}-\d{2}").all() for df, c in
               [(T["daily_demand"], "date"), (T["inventory_daily"], "date"), (T["weather"], "date"), (T["market_prices"], "date"), (T["holidays"], "date"),
                (T["purchases"], "order_date"), (T["purchases"], "delivery_date"), (T["wastage"], "date"), (T["inventory_batches"], "received_date"),
                (T["inventory_batches"], "expiry_date"), (T["promotions"], "start_date"), (T["promotions"], "end_date")])
check("All date columns use ISO format YYYY-MM-DD", dates_ok)
if REF_PRODUCTS:
    ref = pd.read_csv(REF_PRODUCTS); cur = pd.read_csv(os.path.join(D, "products.csv"))
    check("products.csv is identical to the 2025 product master (IDs, names, categories, shelf life, prices, suppliers, lead times)", ref.equals(cur))
    ref_cols = {k: list(pd.read_csv(os.path.join(os.path.dirname(REF_PRODUCTS), k)).columns) for k in REQ}
    cur_cols = {k: list(pd.read_csv(os.path.join(D, k)).columns) for k in REQ}
    check("Column names and column ORDER match the 2025 files exactly (all 10 files)", ref_cols == cur_cols, str({k: (ref_cols[k], cur_cols[k]) for k in REQ if ref_cols[k] != cur_cols[k]}))
check("holidays.csv: every event is a date inside the year and has a documented effect text", ho.demand_effect_assumption.str.startswith("Simulated assumption (not official data)").all())

# 11c. FEFO replay: rebuild each batch's sales from the daily files and compare with inventory_batches.csv.
# Day order used by the simulator: deliveries -> expiry write-off -> FEFO sales -> deterioration/damage.
def fefo_replay():
    K = 10; bad_products = []; worst = 0.0
    inv_i = inv.assign(sold=(inv.sold_stock_kg * K).round().astype(int))
    sold_lookup = {(r.date, r.product_id): r.sold for r in inv_i.itertuples()}
    wa_i = wa.assign(q=(wa.wasted_quantity_kg * K).round().astype(int))
    bat = ba.assign(init=(ba.initial_quantity_kg * K).round().astype(int))
    for pid, pb in bat.groupby("product_id"):
        state = {r.batch_id: dict(rec=r.received_date, exp=r.expiry_date, rem=r.init, sold=0) for r in pb.itertuples()}
        by_rec = {}
        for bid_, b in state.items(): by_rec.setdefault(b["rec"], []).append(bid_)
        pw = wa_i[wa_i.product_id == pid]
        exp_ev = {k: g for k, g in pw[pw.waste_reason == "Expiry"].groupby("date")}
        oth_ev = {k: g for k, g in pw[pw.waste_reason != "Expiry"].groupby("date")}
        live = [b for b in by_rec.get(pd.Timestamp(START - timedelta(days=1)), [])]
        ok_p = True
        for d in pd.date_range(START, END):
            live += by_rec.get(d, [])
            if d in exp_ev:
                for r in exp_ev[d].itertuples(): state[r.batch_id]["rem"] -= r.q
            left = sold_lookup[(d, pid)]
            for bid_ in sorted([x for x in live if state[x]["rem"] > 0 and state[x]["exp"] > d], key=lambda x: (state[x]["exp"], state[x]["rec"], x)):
                t = min(state[bid_]["rem"], left); state[bid_]["rem"] -= t; state[bid_]["sold"] += t; left -= t
                if left == 0: break
            if left != 0: ok_p = False                      # sold more than the sellable stock
            if d in oth_ev:
                for r in oth_ev[d].itertuples(): state[r.batch_id]["rem"] -= r.q
            if any(state[x]["rem"] < 0 for x in live): ok_p = False
        for r in pb.itertuples():
            if state[r.batch_id]["sold"] != int(round(r.sold_quantity_kg * K)) or state[r.batch_id]["rem"] != int(round(r.remaining_quantity_kg * K)): ok_p = False
        if not ok_p: bad_products.append(pid)
    return bad_products
bad_f = fefo_replay()
check("FEFO respected: replaying earliest-expiry-first sales reproduces every batch's sold & remaining quantity", not bad_f, f"products with mismatches: {bad_f}")

# 12. ML-stage checks (not applicable to this data-only package)
note("Lag/rolling features use past observations only", "no ML feature matrix is generated in this package")
note("No target leakage in ML feature matrix", "no ML feature matrix is generated in this package")

n_pass = sum(l.startswith("[PASS]") for l in lines); n_fail = len(fails)
rep = [f"AI FreshStock - dataset validation report, simulated year {YEAR} (synthetic data)", "="*64, *lines, "="*64,
       f"PASSED: {n_pass}   FAILED: {n_fail}   N/A: {sum(l.startswith('[N/A')for l in lines)}",
       "OVERALL: " + ("PASS" if n_fail == 0 else "FAIL: " + "; ".join(fails))]
print("\n".join(rep))
open(REPORT, "w", encoding="utf-8").write("\n".join(rep) + "\n")
sys.exit(1 if n_fail else 0)
