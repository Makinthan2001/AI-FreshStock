import json
import sys
from datetime import datetime
from pathlib import Path
import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd

ML_ROOT = Path(__file__).resolve().parent.parent
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.config import MODEL_PATH, SEED
from src.features.pipeline import FEATURE_COLUMNS as V10_COLS, build_feature_matrix as build_v10, load_raw_data
from src.models.evaluator import compute_metrics

COMBINED_DIR = ML_ROOT / "data" / "experiments" / "2024_2025_combined"
SOURCE_2025_DIR = ML_ROOT / "data" / "source"
EXP_DIR = ML_ROOT / "models" / "experiments"
EXP_MODEL_PATH = EXP_DIR / "model_v1_2_0_lgb.joblib"
EXP_META_PATH = EXP_DIR / "metadata_v1_2_0_lgb.json"

HOLIDAY_TYPE_MAP = {
    "none": 0,
    "poya_day": 1,
    "public_holiday": 2,
    "cultural_festival": 3,
}

V1_2_FEATURE_COLUMNS = [
    "product_idx",
    "day_of_week",
    "day_of_month",
    "month",
    "day_of_year",
    "is_weekend",
    "is_holiday",
    "holiday_type",
    "is_pre_holiday",
    "is_post_holiday",
    "holiday_x_promo",
    "dow_sin",
    "dow_cos",
    "month_sin",
    "month_cos",
    "doy_sin",
    "doy_cos",
    "temperature_c",
    "rainfall_mm",
    "humidity_percent",
    "is_rainy",
    "selling_price_per_kg",
    "wholesale_price_per_kg",
    "price_ratio",
    "price_change_7d",
    "promotion_active",
    "lag_1",
    "lag_2",
    "lag_3",
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_std_7",
    "rolling_mean_14",
    "rolling_mean_28",
    "ewm_mean_7",
]


def load_combined_raw(data_dir: Path) -> dict:
    return {
        "daily_demand": pd.read_csv(data_dir / "daily_demand.csv"),
        "products": pd.read_csv(data_dir / "products.csv"),
        "weather": pd.read_csv(data_dir / "weather.csv"),
        "market_prices": pd.read_csv(data_dir / "market_prices.csv"),
        "holidays": pd.read_csv(data_dir / "holidays.csv"),
        "promotions": pd.read_csv(data_dir / "promotions.csv"),
    }


def compute_past_only_features_v1_2(prod_df: pd.DataFrame) -> pd.DataFrame:
    """Shared strictly past-only feature calculation for both batch training and single-row inference."""
    g = prod_df.sort_values("date").copy()
    shifted = g["true_demand_kg"].shift(1)

    g["lag_1"] = shifted
    g["lag_2"] = g["true_demand_kg"].shift(2)
    g["lag_3"] = g["true_demand_kg"].shift(3)
    g["lag_7"] = g["true_demand_kg"].shift(7)
    g["lag_14"] = g["true_demand_kg"].shift(14)
    g["lag_28"] = g["true_demand_kg"].shift(28)

    g["rolling_mean_7"] = shifted.rolling(7, min_periods=1).mean()
    g["rolling_std_7"] = shifted.rolling(7, min_periods=1).std().fillna(0.0)
    g["rolling_mean_14"] = shifted.rolling(14, min_periods=1).mean()
    g["rolling_mean_28"] = shifted.rolling(28, min_periods=1).mean()
    g["ewm_mean_7"] = shifted.ewm(span=7, min_periods=1).mean()

    price_lag_7 = g["selling_price_per_kg"].shift(7)
    g["price_change_7d"] = ((g["selling_price_per_kg"] - price_lag_7) / (price_lag_7 + 1e-4)).fillna(0.0)
    return g


def build_combined_feature_matrix(data_dir: Path) -> pd.DataFrame:
    raw = load_combined_raw(data_dir)
    dd = raw["daily_demand"].copy()
    products = raw["products"].copy()
    weather = raw["weather"].copy()
    market = raw["market_prices"].copy()
    holidays = raw["holidays"].copy()

    dd["date"] = pd.to_datetime(dd["date"])
    weather["date"] = pd.to_datetime(weather["date"])
    market["date"] = pd.to_datetime(market["date"])
    holidays["date"] = pd.to_datetime(holidays["date"])

    # Deduplicate holidays per date (keep first if multiple events fall on same date)
    holidays_dedup = holidays.drop_duplicates(subset=["date"]).copy()
    hol_type_lookup = dict(zip(holidays_dedup["date"], holidays_dedup["event_type"]))
    holiday_dates = set(holidays_dedup["date"])

    df = dd.merge(products[["product_id", "category", "shelf_life_days", "supplier_lead_time_days"]], on="product_id", how="left")
    df = df.merge(weather[["date", "temperature_c", "rainfall_mm", "humidity_percent"]], on="date", how="left")
    df = df.merge(market[["date", "product_id", "wholesale_price_per_kg"]], on=["date", "product_id"], how="left")

    df["day_of_week"] = df["date"].dt.day_of_week
    df["day_of_month"] = df["date"].dt.day
    df["month"] = df["date"].dt.month
    df["day_of_year"] = df["date"].dt.day_of_year
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

    df["is_holiday"] = df["date"].isin(holiday_dates).astype(int)
    htype_str = df["date"].map(hol_type_lookup).fillna("none")
    df["holiday_type"] = pd.Categorical(htype_str.map(lambda x: HOLIDAY_TYPE_MAP.get(x, 2)), categories=[0, 1, 2, 3])
    df["is_pre_holiday"] = (df["date"] + pd.Timedelta(days=1)).isin(holiday_dates).astype(int)
    df["is_post_holiday"] = (df["date"] - pd.Timedelta(days=1)).isin(holiday_dates).astype(int)

    df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0)
    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12.0)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12.0)
    df["doy_sin"] = np.sin(2 * np.pi * df["day_of_year"] / 365.25)
    df["doy_cos"] = np.cos(2 * np.pi * df["day_of_year"] / 365.25)

    df["is_rainy"] = (df["rainfall_mm"] > 0).astype(int)
    df["wholesale_price_per_kg"] = df["wholesale_price_per_kg"].fillna(df["selling_price_per_kg"] * 0.75)
    df["price_ratio"] = df["selling_price_per_kg"] / (df["wholesale_price_per_kg"] + 1e-4)
    df["promotion_active"] = df["promotion_active"].astype(int)
    df["holiday_x_promo"] = (df["is_holiday"] * df["promotion_active"]).astype(int)

    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    df["product_idx"] = pd.Categorical(df["product_id"].map(product_map), categories=list(range(1, 16)))

    df = df.sort_values(["product_id", "date"]).reset_index(drop=True)
    parts = [compute_past_only_features_v1_2(grp) for _, grp in df.groupby("product_id", sort=False)]
    df = pd.concat(parts, ignore_index=True)

    # Exclude initial 28-day warm-up window (2024-01-01..2024-01-28) so every row has full 28-day lag history
    df = df[df["date"] >= "2024-01-29"].reset_index(drop=True)
    return df


def extract_single_feature_vector_v1_2(product_id: str, target_date_str: str, raw: dict) -> pd.DataFrame:
    target_date = pd.to_datetime(target_date_str)
    dd = raw["daily_demand"].copy()
    dd["date"] = pd.to_datetime(dd["date"])

    prod_hist = dd[(dd["product_id"] == product_id) & (dd["date"] < target_date)].sort_values("date").copy()
    if len(prod_hist) < 28:
        raise ValueError(f"Insufficient 28-day history before {target_date_str} for {product_id}")

    weather = raw["weather"].copy()
    weather["date"] = pd.to_datetime(weather["date"])
    market = raw["market_prices"].copy()
    market["date"] = pd.to_datetime(market["date"])
    holidays = raw["holidays"].copy()
    holidays["date"] = pd.to_datetime(holidays["date"])
    holidays_dedup = holidays.drop_duplicates(subset=["date"]).copy()
    hol_type_lookup = dict(zip(holidays_dedup["date"], holidays_dedup["event_type"]))
    holiday_dates = set(holidays_dedup["date"])

    target_dd = dd[(dd["product_id"] == product_id) & (dd["date"] == target_date)]
    sell_price = float(target_dd["selling_price_per_kg"].iloc[0]) if len(target_dd) else float(prod_hist["selling_price_per_kg"].iloc[-1])
    promo = int(target_dd["promotion_active"].iloc[0]) if len(target_dd) else 0

    placeholder = pd.DataFrame([{
        "date": target_date,
        "product_id": product_id,
        "true_demand_kg": np.nan,
        "selling_price_per_kg": sell_price,
        "promotion_active": promo,
    }])
    combined = pd.concat([prod_hist[["date", "product_id", "true_demand_kg", "selling_price_per_kg", "promotion_active"]], placeholder], ignore_index=True)
    featured = compute_past_only_features_v1_2(combined).iloc[[-1]].copy()

    w_match = weather[weather["date"] == target_date]
    featured["temperature_c"] = float(w_match["temperature_c"].iloc[0]) if len(w_match) else 28.0
    featured["rainfall_mm"] = float(w_match["rainfall_mm"].iloc[0]) if len(w_match) else 0.0
    featured["humidity_percent"] = float(w_match["humidity_percent"].iloc[0]) if len(w_match) else 75.0
    featured["is_rainy"] = (featured["rainfall_mm"] > 0).astype(int)

    m_match = market[(market["date"] == target_date) & (market["product_id"] == product_id)]
    featured["wholesale_price_per_kg"] = float(m_match["wholesale_price_per_kg"].iloc[0]) if len(m_match) else sell_price * 0.75
    featured["price_ratio"] = featured["selling_price_per_kg"] / (featured["wholesale_price_per_kg"] + 1e-4)

    featured["day_of_week"] = target_date.day_of_week
    featured["day_of_month"] = target_date.day
    featured["month"] = target_date.month
    featured["day_of_year"] = target_date.day_of_year
    featured["is_weekend"] = int(target_date.day_of_week >= 5)

    featured["is_holiday"] = int(target_date in holiday_dates)
    htype_str = hol_type_lookup.get(target_date, "none")
    featured["holiday_type"] = pd.Categorical([HOLIDAY_TYPE_MAP.get(htype_str, 2)], categories=[0, 1, 2, 3])
    featured["is_pre_holiday"] = int((target_date + pd.Timedelta(days=1)) in holiday_dates)
    featured["is_post_holiday"] = int((target_date - pd.Timedelta(days=1)) in holiday_dates)
    featured["holiday_x_promo"] = (featured["is_holiday"] * featured["promotion_active"]).astype(int)

    featured["dow_sin"] = np.sin(2 * np.pi * featured["day_of_week"] / 7.0)
    featured["dow_cos"] = np.cos(2 * np.pi * featured["day_of_week"] / 7.0)
    featured["month_sin"] = np.sin(2 * np.pi * featured["month"] / 12.0)
    featured["month_cos"] = np.cos(2 * np.pi * featured["month"] / 12.0)
    featured["doy_sin"] = np.sin(2 * np.pi * featured["day_of_year"] / 365.25)
    featured["doy_cos"] = np.cos(2 * np.pi * featured["day_of_year"] / 365.25)

    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    featured["product_idx"] = pd.Categorical([product_map[product_id]], categories=list(range(1, 16)))

    return featured[V1_2_FEATURE_COLUMNS]


def eval_slice(df_slice: pd.DataFrame, pred_col: str) -> dict:
    yt = df_slice["true_demand_kg"].values
    yp = df_slice[pred_col].values
    m = compute_metrics(yt, yp)
    m["bias"] = round(float(np.mean(yp - yt)), 3)
    return m


def run_all_experiments():
    raw = load_combined_raw(COMBINED_DIR)
    df = build_combined_feature_matrix(COMBINED_DIR)

    # 1. Feature Parity Check
    for pid, dt in [("P001", "2025-10-15"), ("P014", "2025-12-22")]:
        b = df[(df["product_id"] == pid) & (df["date"] == pd.to_datetime(dt))][V1_2_FEATURE_COLUMNS].reset_index(drop=True)
        s = extract_single_feature_vector_v1_2(pid, dt, raw).reset_index(drop=True)
        for col in V1_2_FEATURE_COLUMNS:
            assert np.isclose(float(b[col].iloc[0]), float(s[col].iloc[0]), atol=1e-6), f"Parity mismatch {col}"
    print("PARITY CHECK PASSED: batch vs single-row inference identical across all 37 features.")

    # Chronological Splits
    train_df = df[df["date"] < "2025-10-01"].copy()
    val_df = df[(df["date"] >= "2025-10-01") & (df["date"] < "2025-11-16")].copy()
    test_df = df[df["date"] >= "2025-11-16"].copy()
    print(f"Combined Splits -> Train: {len(train_df)} (2024-01-29..2025-09-30), Val: {len(val_df)}, Test: {len(test_df)}")

    # Also prepare 24-feature matrix on combined dataset (for Approach B)
    # Use identical V10_COLS (product_idx as int)
    df_b = df.copy()
    df_b["product_idx"] = df_b["product_idx"].astype(int)
    tr_b = df_b[df_b["date"] < "2025-10-01"]
    va_b = df_b[(df_b["date"] >= "2025-10-01") & (df_b["date"] < "2025-11-16")]
    te_b = df_b[df_b["date"] >= "2025-11-16"]

    # Approach A: Existing v1.0.0-lgb (2025 Train only)
    df_v10 = build_v10(SOURCE_2025_DIR, output_path=None)
    va_v10 = df_v10[(df_v10["date"] >= "2025-10-01") & (df_v10["date"] < "2025-11-16")].copy()
    te_v10 = df_v10[df_v10["date"] >= "2025-11-16"].copy()
    model_a = joblib.load(MODEL_PATH)

    # Approach B: Combined 2024-2025 + Existing 24 features (same hyperparams as v1.0.0)
    model_b = lgb.LGBMRegressor(
        n_estimators=400, learning_rate=0.04, max_depth=6, num_leaves=31,
        subsample=0.85, colsample_bytree=0.85, random_state=SEED, n_jobs=-1, verbose=-1,
    )
    model_b.fit(tr_b[V10_COLS], tr_b["true_demand_kg"].values, eval_set=[(va_b[V10_COLS], va_b["true_demand_kg"].values)], callbacks=[lgb.early_stopping(35, verbose=False)])

    # Approach C & D: Validation-Only Tuning & Target Transformation Comparison
    X_tr, y_tr = train_df[V1_2_FEATURE_COLUMNS], train_df["true_demand_kg"].values
    X_va, y_va = val_df[V1_2_FEATURE_COLUMNS], val_df["true_demand_kg"].values
    X_te, y_te = test_df[V1_2_FEATURE_COLUMNS], test_df["true_demand_kg"].values

    val_candidates = []

    # C1 / C2: Raw target with combined + 37 features
    for cname, params in [
        ("C1_Raw_Base", dict(n_estimators=600, learning_rate=0.04, max_depth=6, num_leaves=31, min_child_samples=20, subsample=0.85, colsample_bytree=0.85)),
        ("C2_Raw_Reg", dict(n_estimators=800, learning_rate=0.03, max_depth=6, num_leaves=24, min_child_samples=25, reg_lambda=1.0, subsample=0.85, colsample_bytree=0.80)),
    ]:
        m = lgb.LGBMRegressor(**params, random_state=SEED, n_jobs=-1, verbose=-1)
        m.fit(X_tr, y_tr, eval_set=[(X_va, y_va)], categorical_feature=["product_idx", "holiday_type"], callbacks=[lgb.early_stopping(35, verbose=False)])
        vp = np.clip(m.predict(X_va), 0, None)
        vm = compute_metrics(y_va, vp)
        val_candidates.append((cname, "raw", m, params, vp, vm))

    # D1: log1p(y) target transformation
    for dname, params in [
        ("D1_Log1p_Base", dict(n_estimators=600, learning_rate=0.04, max_depth=6, num_leaves=31, min_child_samples=20, subsample=0.85, colsample_bytree=0.85)),
        ("D1_Log1p_Reg", dict(n_estimators=800, learning_rate=0.03, max_depth=6, num_leaves=24, min_child_samples=25, reg_lambda=1.0, subsample=0.85, colsample_bytree=0.80)),
    ]:
        m = lgb.LGBMRegressor(**params, random_state=SEED, n_jobs=-1, verbose=-1)
        m.fit(X_tr, np.log1p(y_tr), eval_set=[(X_va, np.log1p(y_va))], categorical_feature=["product_idx", "holiday_type"], callbacks=[lgb.early_stopping(35, verbose=False)])
        vp = np.clip(np.expm1(m.predict(X_va)), 0, None)
        vm = compute_metrics(y_va, vp)
        val_candidates.append((dname, "log1p", m, params, vp, vm))

    # D2: Normalized by past-only rolling_mean_28
    rm28_tr = np.maximum(train_df["rolling_mean_28"].values, 1.0)
    rm28_va = np.maximum(val_df["rolling_mean_28"].values, 1.0)
    rm28_te = np.maximum(test_df["rolling_mean_28"].values, 1.0)
    for dname, params in [
        ("D2_NormRM28_Base", dict(n_estimators=600, learning_rate=0.04, max_depth=6, num_leaves=31, min_child_samples=20, subsample=0.85, colsample_bytree=0.85)),
        ("D2_NormRM28_Reg", dict(n_estimators=800, learning_rate=0.03, max_depth=6, num_leaves=24, min_child_samples=25, reg_lambda=1.0, subsample=0.85, colsample_bytree=0.80)),
    ]:
        m = lgb.LGBMRegressor(**params, random_state=SEED, n_jobs=-1, verbose=-1)
        m.fit(X_tr, y_tr / rm28_tr, eval_set=[(X_va, y_va / rm28_va)], categorical_feature=["product_idx", "holiday_type"], callbacks=[lgb.early_stopping(35, verbose=False)])
        vp = np.clip(m.predict(X_va) * rm28_va, 0, None)
        vm = compute_metrics(y_va, vp)
        val_candidates.append((dname, "norm_rm28", m, params, vp, vm))

    print("\n=== VALIDATION RESULTS (MODEL SELECTION) ===")
    val_a = compute_metrics(va_v10["true_demand_kg"].values, np.clip(model_a.predict(va_v10[V10_COLS]), 0, None))
    val_b = compute_metrics(va_b["true_demand_kg"].values, np.clip(model_b.predict(va_b[V10_COLS]), 0, None))
    print(f"A_Prod_v1.0.0     (2025 only, 24 feat)   | VAL: {val_a}")
    print(f"B_Combined_24feat (2024+25, 24 feat)     | VAL: {val_b}")
    for cname, ttype, m, params, vp, vm in val_candidates:
        print(f"{cname:20s} ({ttype:9s}, 37f) | VAL: {vm} | iter={m.best_iteration_}")

    # Pick best Validation candidate among C & D
    best_cand = min(val_candidates, key=lambda x: x[5]["wape"])
    best_name, best_ttype, best_model, best_params, best_val_pred, best_val_metrics = best_cand
    print(f"\nSelected Best Experimental Model on Validation: {best_name} ({best_val_metrics})")

    # 2024-to-2025 Generalization Check (Train ONLY on 2024, eval on 2025)
    tr_2024 = df[df["date"] < "2025-01-01"]
    ev_2025 = df[df["date"] >= "2025-01-01"]
    m_24to25 = lgb.LGBMRegressor(**best_params, random_state=SEED, n_jobs=-1, verbose=-1)
    m_24to25.fit(tr_2024[V1_2_FEATURE_COLUMNS], tr_2024["true_demand_kg"].values, eval_set=[(X_va, y_va)], categorical_feature=["product_idx", "holiday_type"], callbacks=[lgb.early_stopping(35, verbose=False)])
    p_24to25_all = np.clip(m_24to25.predict(ev_2025[V1_2_FEATURE_COLUMNS]), 0, None)
    p_24to25_test = np.clip(m_24to25.predict(X_te), 0, None)
    print(f"\n2024->2025 Generalization (Train 2024 only): Full-2025={compute_metrics(ev_2025['true_demand_kg'].values, p_24to25_all)}, 2025-Test={compute_metrics(y_te, p_24to25_test)}")

    # Final Untouched Test Set Evaluation (A, B, Best C, Best D1, Best D2, Selected Best)
    test_df["pred_A"] = np.clip(model_a.predict(te_v10[V10_COLS]), 0, None)
    test_df["pred_B"] = np.clip(model_b.predict(te_b[V10_COLS]), 0, None)

    best_c = min([c for c in val_candidates if c[1] == "raw"], key=lambda x: x[5]["wape"])
    best_d1 = min([c for c in val_candidates if c[1] == "log1p"], key=lambda x: x[5]["wape"])
    best_d2 = min([c for c in val_candidates if c[1] == "norm_rm28"], key=lambda x: x[5]["wape"])

    test_df["pred_C"] = np.clip(best_c[2].predict(X_te), 0, None)
    test_df["pred_D1"] = np.clip(np.expm1(best_d1[2].predict(X_te)), 0, None)
    test_df["pred_D2"] = np.clip(best_d2[2].predict(X_te) * rm28_te, 0, None)

    if best_ttype == "raw":
        test_df["pred_BEST"] = test_df["pred_C"]
    elif best_ttype == "log1p":
        test_df["pred_BEST"] = test_df["pred_D1"]
    else:
        test_df["pred_BEST"] = test_df["pred_D2"]

    print("\n=== FINAL UNTOUCHED TEST SET EVALUATION (2025-11-16..2025-12-31) ===")
    summary_table = {}
    for label, col in [
        ("A_v1.0.0_Baseline", "pred_A"),
        ("B_Combined_24feat", "pred_B"),
        (f"C_{best_c[0]}", "pred_C"),
        (f"D1_{best_d1[0]}", "pred_D1"),
        (f"D2_{best_d2[0]}", "pred_D2"),
    ]:
        overall = eval_slice(test_df, col)
        hol = eval_slice(test_df[test_df["is_holiday"] == 1], col)
        promo = eval_slice(test_df[test_df["promotion_active"] == 1], col)
        stk = eval_slice(test_df[test_df["stockout_occurred"] == True], col)
        summary_table[label] = {"overall": overall, "holiday": hol, "promo": promo, "stockout": stk}
        print(f"{label:22s} | Overall={overall} | Holiday={hol} | Promo={promo} | Stockout={stk}")

    # Product-wise Test Comparison (A vs B vs BEST)
    products_meta = raw["products"].set_index("product_id")
    pw_rows = []
    for pid, grp in test_df.groupby("product_id"):
        mA = eval_slice(grp, "pred_A")
        mB = eval_slice(grp, "pred_B")
        mBest = eval_slice(grp, "pred_BEST")
        pw_rows.append({
            "pid": pid,
            "name": products_meta.loc[pid, "product_name"],
            "A_wape": mA["wape"],
            "B_wape": mB["wape"],
            "Best_wape": mBest["wape"],
            "delta_wape": round(mBest["wape"] - mA["wape"], 2),
            "A_mae": mA["mae"],
            "Best_mae": mBest["mae"],
            "A_bias": mA["bias"],
            "Best_bias": mBest["bias"],
        })
    pw_df = pd.DataFrame(pw_rows).sort_values("delta_wape")
    print("\n=== PRODUCT-WISE TEST COMPARISON (A vs B vs SELECTED BEST) ===")
    print(pw_df.to_string(index=False))

    # Save experimental artifact separately (NEVER touching production model.joblib)
    EXP_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, EXP_MODEL_PATH)
    exp_meta = {
        "modelVersion": "v1.2.0-lgb",
        "algorithm": "LightGBM Regressor (2024+2025 Combined Experimental)",
        "selectedCandidate": best_name,
        "targetTransform": best_ttype,
        "hyperparameters": best_params,
        "bestIteration": int(best_model.best_iteration_),
        "seed": SEED,
        "trainedAt": datetime.now().isoformat(),
        "splitSizes": {"train": len(train_df), "val": len(val_df), "test": len(test_df)},
        "validationMetrics": {
            "A_v1.0.0": val_a,
            "B_Combined_24feat": val_b,
            best_name: best_val_metrics,
        },
        "testMetricsSummary": summary_table,
        "generalization2024To2025": {
            "full2025": compute_metrics(ev_2025["true_demand_kg"].values, p_24to25_all),
            "test2025Window": compute_metrics(y_te, p_24to25_test),
        },
        "featureCount": len(V1_2_FEATURE_COLUMNS),
        "features": V1_2_FEATURE_COLUMNS,
        "productWiseTest": pw_rows,
    }
    with open(EXP_META_PATH, "w", encoding="utf-8") as f:
        json.dump(exp_meta, f, indent=2)
    print(f"\nSaved v1.2.0-lgb artifact: {EXP_MODEL_PATH}")
    print(f"Saved v1.2.0-lgb metadata: {EXP_META_PATH}")


if __name__ == "__main__":
    run_all_experiments()
