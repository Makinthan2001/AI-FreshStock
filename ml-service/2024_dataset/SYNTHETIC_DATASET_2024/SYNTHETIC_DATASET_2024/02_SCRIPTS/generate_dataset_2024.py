#!/usr/bin/env python3
"""
AI FreshStock - synthetic dataset generator for simulated year 2024 (leap year, 366 days).
This is the 2025 generator (seed 42) re-run for 2024 with seed 2024. Business logic, schema, product
parameters and owner-behaviour assumptions are IDENTICAL to 2025; only the calendar (holiday dates), the
random seed, the day count and the ID prefixes differ.  Sri Lankan retail context, LKR, kg.
ALL DATA IS SYNTHETIC. It does not describe any real shop or observed weather.

Usage:  python generate_dataset_2024.py [output_dir] [reference_2025_products.csv]
        defaults: ../01_RAW_DATA   and no product-master comparison.
If the reference products.csv is given, the script asserts the product master is identical to 2025.

Design: one common simulation.
  Stage 1 (environment): weather, holidays, promotions, wholesale prices, selling prices, TRUE demand.
  Stage 2 (shop):        a batch-level inventory simulation with FEFO, supplier lead times/delays,
                         expiry, damage and deterioration. Sales, wastage, purchases, batches and
                         daily inventory are all produced by the same loop, so they reconcile.
Internally, quantities are integers in units of 0.1 kg (so inventory equations are exact).
"""
import math, os, sys
from datetime import date, timedelta
import numpy as np
import pandas as pd

SEED, YEAR = 2024, 2024      # 2025 used SEED=42
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "01_RAW_DATA")
REF_PRODUCTS = sys.argv[2] if len(sys.argv) > 2 else None
rng = np.random.default_rng(SEED)
START = date(YEAR, 1, 1)
N_DAYS = 366   # 2024 is a leap year
DATES = [START + timedelta(days=i) for i in range(N_DAYS)]
END = DATES[-1]
OPENING_DATE = START - timedelta(days=1)   # opening-stock batches are treated as received on this day
K = 10                                     # 1 kg = 10 internal units

# --------------------------------------------------------------------------------------------
# Product assumptions (all synthetic).  Columns:
# id, name, category, shelf_life_days, min_stock_kg, typ_buy, typ_sell, supplier, lead_days,
# base_demand_kg_per_day, demand_season_amp, demand_season_peak_doy, yearly_trend, price_elasticity,
# demand_noise_sigma, price_ar_vol, price_season_amp, price_season_peak_doy, rain_price_sens,
# daily_deterioration_rate, temp_sensitivity
# --------------------------------------------------------------------------------------------
PRODUCTS = [
 ("P001","Tomato","Fruiting",5,15,260,340,"S003",1,38,.06,330,.03,1.0,.14,.022,.14,150,.004,.06,0.0),
 ("P002","Carrot","Root_Tuber",12,10,300,390,"S002",2,22,.10,355,.06,.9,.12,.016,.10,340,.002,.04,-.01),
 ("P003","Red onion","Root_Tuber",25,20,330,420,"S003",2,45,.04,100,-.02,.6,.10,.028,.15,60,.001,.02,0.0),
 ("P004","Potato","Root_Tuber",20,20,280,360,"S003",2,50,.03,350,-.04,.7,.09,.015,.08,200,.001,.02,0.0),
 ("P005","Cabbage","Leafy_Cruciferous",10,8,200,270,"S002",2,20,.07,355,.02,1.0,.13,.025,.12,300,.003,.05,-.01),
 ("P006","Beans","Legume",5,8,380,480,"S002",2,16,.08,350,.05,1.1,.15,.024,.12,140,.004,.08,0.0),
 ("P007","Brinjal","Fruiting",6,7,260,340,"S001",1,14,.05,90,.00,1.0,.14,.020,.10,150,.003,.07,0.0),
 ("P008","Green chilli","Fruiting",5,4,520,680,"S001",1,8,.06,110,.02,.7,.16,.030,.18,200,.005,.08,0.0),
 ("P009","Cucumber","Fruiting",6,6,170,230,"S001",1,15,.15,95,.04,1.2,.14,.020,.10,300,.002,.07,.035),
 ("P010","Pumpkin","Fruiting",25,10,150,210,"S001",1,18,.05,20,-.03,.9,.11,.014,.08,250,.001,.02,0.0),
 ("P011","Beetroot","Root_Tuber",12,6,260,340,"S002",2,9,.05,355,.08,1.0,.15,.020,.10,330,.002,.04,-.005),
 ("P012","Ladies' fingers","Fruiting",4,6,280,370,"S001",1,11,.06,120,.02,1.1,.15,.030,.14,160,.005,.10,0.0),
 ("P013","Leeks","Leafy_Cruciferous",7,5,330,430,"S002",2,10,.08,355,.03,1.0,.14,.020,.10,320,.003,.06,-.01),
 ("P014","Capsicum","Fruiting",7,4,600,780,"S002",2,6,.06,360,.12,1.3,.17,.020,.08,100,.002,.06,0.0),
 ("P015","Cauliflower","Leafy_Cruciferous",6,3,480,620,"S002",2,5,.07,355,.06,1.2,.17,.025,.12,150,.003,.07,-.005),
]
PNAME = {p[0]: p[1] for p in PRODUCTS}
SUPPLIER_FEE = {"S001": (350, 1.5), "S002": (600, 2.5), "S003": (500, 2.0)}  # transport = base + per_kg*qty
SUPPLIER_DESC = {"S001": "Local lowland farmers (synthetic)", "S002": "Up-country wholesaler (synthetic)",
                 "S003": "Central wholesale market trader (synthetic)"}

def doy(d): return d.timetuple().tm_yday
def round5(x): return int(round(x / 5.0)) * 5

# ---------------------------------------------------------------- weather (synthetic)
MONTH_RAIN = {1:(.12,.35,8),2:(.10,.30,7),3:(.15,.35,10),4:(.30,.50,16),5:(.42,.62,20),6:(.40,.55,14),
              7:(.30,.50,9),8:(.28,.48,9),9:(.30,.50,10),10:(.45,.62,16),11:(.45,.62,14),12:(.25,.50,10)}
def gen_weather():
    rows, wet = [], False
    for d in DATES:
        pdw, pww, mm = MONTH_RAIN[d.month]
        wet = rng.random() < (pww if wet else pdw)
        rain = round(min(200.0, max(0.2, rng.gamma(0.8, mm / 0.8))), 1) if wet else 0.0
        temp = 28.4 + 1.2 * math.cos(2 * math.pi * (doy(d) - 110) / 365) - 0.04 * min(rain, 40) + rng.normal(0, .6)
        hum = 74 + (4 if d.month in (5, 6, 10, 11) else 0) + (6 if wet else 0) + .12 * min(rain, 50) + rng.normal(0, 3)
        hum = float(np.clip(hum, 55, 98))
        if rain == 0: cond = "Sunny" if hum < 72 else "Partly_Cloudy"
        elif rain < 1: cond = "Cloudy"
        elif rain < 10: cond = "Light_Rain"
        elif rain < 40: cond = "Heavy_Rain"
        else: cond = "Thunderstorm"
        rows.append((d, round(temp, 1), rain, round(hum, 1), cond))
    return pd.DataFrame(rows, columns=["date","temperature_c","rainfall_mm","humidity_percent","weather_condition"])

# ---------------------------------------------------------------- holidays / events (simulated assumptions)
def build_events():
    # Calendar dates for 2024. Sources: Sri Lanka Gazette Extraordinary No. 2341/46 (public & bank holidays 2024),
    # Central Bank of Sri Lanka bank-holiday list 2024. Eid ul-Fitr (Apr 10) is a tentative/non-gazetted date; the
    # Medin (Mar 24), Nikini (Aug 19) and Binara (Sep 17) Poya dates were not confirmed in retrieved sources -> approximate.
    # Demand multipliers below are SIMULATION ASSUMPTIONS and are identical to the 2025 dataset's assumptions.
    ev = {}
    for m, dd in [(1,25),(2,23),(3,24),(4,23),(6,21),(7,20),(8,19),(9,17),(10,17),(11,15),(12,14)]:
        ev[date(YEAR,m,dd)] = ("Poya Day (approximate full-moon date)", "poya_day", 1.05, {})
    def add(m, d, name, typ, mult, extra=None): ev[date(YEAR,m,d)] = (name, typ, mult, extra or {})
    add(1,15,"Thai Pongal","cultural_festival",1.08,{"Pumpkin":.20,"Brinjal":.10})
    add(2,4,"Independence Day","public_holiday",1.05)
    for d, m in [(8,1.10),(9,1.15),(11,1.25),(12,1.25)]:
        add(4,d,"Avurudu shopping period","special_demand_period",m,{"Pumpkin":.10,"Brinjal":.10})
    # Eid ul-Fitr (approx. 10 Apr 2024) coincides with Avurudu shopping: the higher all-product multiplier (+20%) is kept,
    # and the Eid product-specific extras are merged in.
    add(4,10,"Avurudu shopping period (also Eid ul-Fitr, approximate)","special_demand_period",1.20,
        {"Pumpkin":.10,"Brinjal":.10,"Red onion":.15,"Potato":.10,"Green chilli":.15})
    add(4,13,"Sinhala & Tamil New Year's Eve","public_holiday",.70)
    add(4,14,"Sinhala & Tamil New Year's Day","public_holiday",.60)
    add(5,22,"Vesak shopping period","special_demand_period",1.10,{"Potato":.10,"Red onion":.10,"Carrot":.10})
    add(5,23,"Vesak Poya (approximate)","religious_festival",1.15,{"Potato":.10,"Red onion":.10,"Carrot":.10})
    add(5,24,"Day after Vesak","public_holiday",1.05)
    add(10,31,"Deepavali (approximate)","cultural_festival",1.08,{"Green chilli":.10,"Pumpkin":.10})
    xm = {"Carrot":.15,"Cabbage":.15,"Leeks":.15,"Capsicum":.15,"Beans":.15,"Cauliflower":.15}
    for d, m in [(20,1.08),(21,1.10),(22,1.12),(23,1.15)]:
        add(12,d,"Christmas shopping period","special_demand_period",m,xm)
    add(12,24,"Christmas Eve","special_demand_period",1.25,xm)
    add(12,25,"Christmas Day","public_holiday",1.15,xm)
    add(12,31,"New Year's Eve","special_demand_period",1.10)
    return ev

def events_df(ev):
    rows = []
    for d in sorted(ev):
        name, typ, m, extra = ev[d]
        txt = f"Simulated assumption (not official data): {round((m-1)*100):+d}% demand for all vegetables"
        if extra: txt += "; extra " + ", ".join(f"{k} {round(v*100):+d}%" for k, v in extra.items())
        rows.append((d, name, typ, txt))
    return pd.DataFrame(rows, columns=["date","event_name","event_type","demand_effect_assumption"])

# ---------------------------------------------------------------- promotions
def gen_promotions():
    key = [date(YEAR,4,10), date(YEAR,5,20), date(YEAR,10,28), date(YEAR,12,20)]   # festival-offer anchors (2025: Apr10, May10, Oct18, Dec20)
    out = []
    for p in PRODUCTS:
        busy = np.zeros(N_DAYS + 10, bool); made, tries, n = 0, 0, int(rng.integers(5, 9))
        while made < n and tries < 300:
            tries += 1
            ptype = str(rng.choice(["Weekend_Special","Percentage_Discount","Festival_Offer"], p=[.4,.4,.2]))
            if ptype == "Festival_Offer":
                s = key[int(rng.integers(len(key)))] + timedelta(days=int(rng.integers(0, 3))); L = int(rng.integers(3, 6))
            elif ptype == "Weekend_Special":
                s = DATES[int(rng.integers(0, N_DAYS - 4))]; s += timedelta(days=(4 - s.weekday()) % 7); L = 3
            else:
                s = DATES[int(rng.integers(0, N_DAYS - 6))]; L = int(rng.integers(2, 6))
            e = s + timedelta(days=L - 1)
            if e > END: continue
            i0, i1 = (s - START).days, (e - START).days
            if busy[max(0, i0 - 4):i1 + 5].any(): continue
            busy[i0:i1 + 1] = True; made += 1
            out.append((s, p[0], e, ptype, int(rng.choice([10, 15, 20], p=[.45, .40, .15]))))
    out.sort(key=lambda r: (r[0], r[1]))
    return pd.DataFrame([(f"2024-PRM-{i+1:03d}", pid, s, e, t, dsc) for i, (s, pid, e, t, dsc) in enumerate(out)],
                        columns=["promotion_id","product_id","start_date","end_date","promotion_type","discount_percent"])

# ---------------------------------------------------------------- Stage 1: environment
def build_environment():
    weather = gen_weather(); ev = build_events(); promos = gen_promotions()
    rain = weather.rainfall_mm.values; temp = weather.temperature_c.values
    G = np.array([.92,.88,.90,.95,1.05,1.25,1.15]); G = G / G.mean()      # Mon..Sun
    env = {"weather": weather, "events": ev, "promos": promos, "G": G, "prod": {}}
    mp_rows = []
    for p in PRODUCTS:
        (pid,name,cat,shelf,minkg,buy,sell,sup,lead,base,samp,speak,trend,el,sig,pvol,pamp,ppeak,rs,det,ts) = p
        # wholesale price: seasonal + AR(1) + occasional shocks + rain effect
        w = np.zeros(N_DAYS); x = 0.0; shock = 0.0
        for i, d in enumerate(DATES):
            x = .93 * x + rng.normal(0, pvol); shock *= .85
            if rng.random() < .008: shock += rng.uniform(.08, .20)
            seas = pamp * math.cos(2 * math.pi * (doy(d) - ppeak) / 365)
            reff = min(.15, rs * rain[max(0, i - 6):i + 1].mean())
            w[i] = round(buy * math.exp(seas + x + shock) * (1 + reff), 2)
        chg = np.r_[0.0, (w[1:] / w[:-1] - 1) * 100]
        mp_rows += [(DATES[i], pid, w[i], round(chg[i], 2)) for i in range(N_DAYS)]
        # regular selling price (weekly repricing, or sooner on a >12% wholesale move); priced off max(7-day avg, today)
        markup = sell / buy; reg = np.zeros(N_DAYS); anchor = None; cur = None
        for i, d in enumerate(DATES):
            if i == 0 or d.weekday() == 0 or abs(w[i] / anchor - 1) > .12:
                cur = round5(max(w[max(0, i - 6):i + 1].mean(), w[i]) * markup); anchor = w[i]
            reg[i] = cur
        # promotions -> indicator, discount, final selling price
        disc = np.zeros(N_DAYS, int)
        for _, r in promos[promos.product_id == pid].iterrows():
            disc[(r.start_date - START).days:(r.end_date - START).days + 1] = r.discount_percent
        sp = np.array([round5(reg[i] * (1 - disc[i] / 100)) if disc[i] else reg[i] for i in range(N_DAYS)], float)
        # true demand
        dowf = G * (1 + rng.normal(0, .03, 7)); dem = np.zeros(N_DAYS); hm = np.ones(N_DAYS)
        for i, d in enumerate(DATES):
            if d in ev:
                m, extra = ev[d][2], ev[d][3]; hm[i] = m * (1 + extra.get(name, 0))
            trendf = 1 + trend * (i / (N_DAYS - 1) - .5)
            seasf = 1 + samp * math.cos(2 * math.pi * (doy(d) - speak) / 365)
            pf = float(np.clip((sp[i] / sell) ** (-el), .6, 1.5))
            wf = (1 - .0025 * min(rain[i], 50)) * (1 + ts * (temp[i] - 28.5))
            noise = math.exp(rng.normal(-sig ** 2 / 2, sig))
            spike = rng.uniform(1.2, 1.5) if rng.random() < .02 else 1.0
            promo_vis = 1.08 if disc[i] else 1.0
            dem[i] = max(0.0, base * trendf * seasf * dowf[d.weekday()] * hm[i] * promo_vis * pf * wf * noise * spike)
        env["prod"][pid] = dict(w=w, reg=reg, sp=sp, disc=disc, hm=hm, demand=np.round(dem * K).astype(int))
    env["market"] = pd.DataFrame(mp_rows, columns=["date","product_id","wholesale_price_per_kg","market_price_change_percent"])
    return env

# ---------------------------------------------------------------- Stage 2: shop simulation
# Owner-behaviour assumptions (the "historical" ordering habits that create stockouts and waste)
ORDER_NOISE = 0.30     # lognormal sigma on order size (imperfect judgement)
REVIEW_PROB = 0.65     # chance the owner reviews/orders a given product on a given evening
SAFETY_FACTOR = 0.5    # fraction of minimum_stock_kg kept as safety buffer in the order rule
COVER = lambda shelf: 2 if shelf <= 5 else 3 if shelf <= 7 else 4 if shelf <= 12 else 6

def simulate(env):
    G, ev = env["G"], env["events"]; weather = env["weather"]
    hum = weather.humidity_percent.values; temp = weather.temperature_c.values
    batches, waste, purchases, daily, dd = [], [], [], [], []
    bid = [0]; pid_n = [0]; wid = [0]
    def new_batch(p, pur_id, rec, qty, cost):
        bid[0] += 1
        b = dict(id=f"2024-BAT-{bid[0]:06d}", pid=p[0], pur=pur_id, rec=rec, exp=rec + timedelta(days=p[3]),
                 init=qty, rem=qty, cost=cost, sold=0, wasted=0)
        batches.append(b); return b
    def add_waste(d, b, q, reason):
        if q <= 0: return 0
        wid[0] += 1; b["rem"] -= q; b["wasted"] += q
        waste.append((f"2024-WST-{wid[0]:06d}", d, b["pid"], b["id"], q / K, reason, round(q / K * b["cost"], 2)))
        return q
    state = {}
    for p in PRODUCTS:
        b0 = new_batch(p, "2024-OPENING", OPENING_DATE, int(round(p[9] * 1.2 * K)), float(p[5]))
        state[p[0]] = dict(live=[b0], pending=[], hist=[p[9] * .95] * 28)
    for i, d in enumerate(DATES):
        for p in PRODUCTS:
            (pid,name,cat,shelf,minkg,buy,sell,sup,lead,base) = p[:10]; det = p[19]
            S = state[pid]; E = env["prod"][pid]
            opening = sum(b["rem"] for b in S["live"]); received = 0; wasted = 0
            # 1) deliveries arrive
            for po in [q for q in S["pending"] if q["deliver"] == d]:
                S["pending"].remove(po)
                if po["recv"] > 0:
                    S["live"].append(new_batch(p, po["id"], d, po["recv"], po["cost"])); received += po["recv"]
            # 2) expiry write-off (batch expiring today is no longer sellable)
            exp_waste = 0
            for b in list(S["live"]):
                if b["exp"] <= d and b["rem"] > 0: exp_waste += add_waste(d, b, b["rem"], "Expiry")
            wasted += exp_waste
            # 3) sales, FEFO
            demand = int(E["demand"][i]); avail = sum(b["rem"] for b in S["live"]); sold = min(demand, avail); left = sold
            for b in sorted(S["live"], key=lambda b: (b["exp"], b["rec"])):
                t = min(b["rem"], left); b["rem"] -= t; b["sold"] += t; left -= t
                if left == 0: break
            unmet = demand - sold
            # 4) end-of-day deterioration of old stock, and random handling damage
            hot = 1.5 if (hum[i] > 85 or temp[i] > 31) else 1.0
            for b in S["live"]:
                if b["rem"] > 0 and (d - b["rec"]).days >= .5 * shelf and b["exp"] > d:
                    q = int(b["rem"] * det * 2.0 * hot * rng.uniform(.5, 1.5) + .5)
                    wasted += add_waste(d, b, q, "Unsold_Deterioration")
            cand = [b for b in S["live"] if b["rem"] >= 10]
            if cand and rng.random() < .07:
                b = cand[int(rng.integers(len(cand)))]
                wasted += add_waste(d, b, max(1, int(b["rem"] * rng.uniform(.04, .15))), "Physical_Damage")
            S["live"] = [b for b in S["live"] if b["rem"] > 0]
            closing = sum(b["rem"] for b in S["live"])
            assert closing == opening + received - sold - wasted and closing >= 0
            daily.append((d, pid, opening/K, received/K, sold/K, wasted/K, closing/K, unmet > 0))
            dd.append((d, pid, demand/K, sold/K, E["sp"][i], bool(E["disc"][i]), unmet > 0, unmet/K))
            S["hist"].append(sold / K)
            # 5) evening order decision (information up to today only: past sales, known calendar, own stock)
            rate = .6 * np.mean(S["hist"][-7:]) + .4 * np.mean(S["hist"][-28:])
            def exp_dem(n):
                tot = 0.0
                for k in range(1, n + 1):
                    fd = d + timedelta(days=k); m = ev[fd][2] if fd in ev else 1.0
                    tot += rate * G[fd.weekday()] * m ** .7
                return tot
            position = closing / K + sum(q["qty"] for q in S["pending"]) / K
            target = exp_dem(lead + COVER(shelf)) + SAFETY_FACTOR * minkg; rop = exp_dem(lead + 1) + SAFETY_FACTOR * minkg
            if position < rop and rng.random() < REVIEW_PROB:
                qty = (target - position) * math.exp(rng.normal(0, ORDER_NOISE))
                qty_kg = int(math.ceil(qty / 5.0)) * 5
                if qty_kg >= 5:
                    pid_n[0] += 1; pur_id = f"2024-PUR-{pid_n[0]:06d}"
                    delay = int(rng.choice([0, 1, 2], p=[.85, .12, .03])); dl = d + timedelta(days=lead + delay)
                    cost = round(float(E["w"][i]) * rng.uniform(.975, 1.03), 2)
                    short = rng.random() < .06
                    recv_kg = round(qty_kg * rng.uniform(.70, .95), 1) if short else float(qty_kg)
                    base_fee, per_kg = SUPPLIER_FEE[sup]; transport = int(round((base_fee + per_kg * qty_kg) / 10.0)) * 10
                    if dl > END: status, rk = "In_Transit", 0.0
                    else: status = "Partially_Delivered" if short else ("Delayed" if delay else "Delivered"); rk = recv_kg
                    purchases.append((pur_id, d, dl, pid, sup, float(qty_kg), rk, cost, transport, status))
                    S["pending"].append(dict(id=pur_id, deliver=dl, qty=qty_kg * K, recv=int(round(rk * K)), cost=cost))
    bt = []
    for b in batches:
        status = "Active" if b["rem"] > 0 else ("Closed_With_Waste" if b["wasted"] > 0 else "Sold_Out")
        bt.append((b["id"], b["pid"], b["pur"], b["rec"], b["exp"], b["init"]/K, b["rem"]/K, b["cost"], status, b["sold"]/K, b["wasted"]/K))
    return daily, dd, purchases, waste, bt

def main():
    os.makedirs(OUT, exist_ok=True)
    assert len(DATES) == 366 and DATES[0] == date(2024,1,1) and DATES[-1] == date(2024,12,31)
    env = build_environment()
    daily, dd, purchases, waste, bt = simulate(env)
    products = pd.DataFrame([(p[0],p[1],p[2],"kg",p[3],p[4],p[5],p[6],p[7],p[8]) for p in PRODUCTS],
        columns=["product_id","product_name","category","unit","shelf_life_days","minimum_stock_kg",
                 "typical_purchase_price_per_kg","typical_selling_price_per_kg","supplier_id","supplier_lead_time_days"])
    files = {
     "products.csv": products,
     "daily_demand.csv": pd.DataFrame(dd, columns=["date","product_id","true_demand_kg","actual_sold_kg","selling_price_per_kg","promotion_active","stockout_occurred","unmet_demand_kg"]),
     "purchases.csv": pd.DataFrame(purchases, columns=["purchase_id","order_date","delivery_date","product_id","supplier_id","ordered_quantity_kg","received_quantity_kg","purchase_cost_per_kg","transport_cost_lkr","delivery_status"]),
     "inventory_daily.csv": pd.DataFrame(daily, columns=["date","product_id","opening_stock_kg","received_stock_kg","sold_stock_kg","wasted_stock_kg","closing_stock_kg","stockout_occurred"]),
     "wastage.csv": pd.DataFrame(waste, columns=["wastage_id","date","product_id","batch_id","wasted_quantity_kg","waste_reason","estimated_waste_cost_lkr"]),
     "inventory_batches.csv": pd.DataFrame(bt, columns=["batch_id","product_id","purchase_id","received_date","expiry_date","initial_quantity_kg","remaining_quantity_kg","purchase_cost_per_kg","batch_status","sold_quantity_kg","wasted_quantity_kg"]),
     "weather.csv": env["weather"],
     "market_prices.csv": env["market"],
     "holidays.csv": events_df(env["events"]),
     "promotions.csv": env["promos"],
    }
    if REF_PRODUCTS:   # compatibility guard: product master must equal the 2025 master exactly
        ref = pd.read_csv(REF_PRODUCTS)
        assert ref.equals(products), "products.csv differs from the 2025 product master!"
        print("product master identical to 2025 reference")
    for name, df in files.items():
        df.to_csv(os.path.join(OUT, name), index=False, encoding="utf-8")
        print(f"wrote {name:24s} {len(df):6d} rows")

if __name__ == "__main__":
    main()
