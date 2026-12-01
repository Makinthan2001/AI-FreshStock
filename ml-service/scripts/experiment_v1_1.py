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

from src.config import DATA_SOURCE_DIR, MODEL_PATH, SEED
from src.features.pipeline import load_raw_data
from src.models.evaluator import compute_metrics

EXP_DIR = ML_ROOT / "models" / "experiments"
EXP_MODEL_PATH = EXP_DIR / "model_v1_1_0_lgb.joblib"
EXP_META_PATH = EXP_DIR / "metadata_v1_1_0_lgb.json"

V1_1_FEATURE_COLUMNS = [
    "product_idx",
    "day_of_week",
    "day_of_month",
    "month",
    "day_of_year",
    "is_weekend",
    "is_holiday",
    "is_pre_holiday",
    "is_post_holiday",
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


def compute_past_only_features(prod_df: pd.DataFrame) -> pd.DataFrame:
    """Shared per-product past-only feature engineering (used by both batch training and single-row inference)."""
    g = prod_df.sort_values("date").copy()
    shifted_target = g["true_demand_kg"].shift(1)

    g["lag_1"] = shifted_target
    g["lag_2"] = g["true_demand_kg"].shift(2)
    g["lag_3"] = g["true_demand_kg"].shift(3)
    g["lag_7"] = g["true_demand_kg"].shift(7)
    g["lag_14"] = g["true_demand_kg"].shift(14)
    g["lag_28"] = g["true_demand_kg"].shift(28)

    g["rolling_mean_7"] = shifted_target.rolling(7, min_periods=1).mean()
    g["rolling_std_7"] = shifted_target.rolling(7, min_periods=1).std().fillna(0.0)
    g["rolling_mean_14"] = shifted_target.rolling(14, min_periods=1).mean()
    g["rolling_mean_28"] = shifted_target.rolling(28, min_periods=1).mean()
    g["ewm_mean_7"] = shifted_target.ewm(span=7, min_periods=1).mean()

    price_lag_7 = g["selling_price_per_kg"].shift(7)
    g["price_change_7d"] = ((g["selling_price_per_kg"] - price_lag_7) / (price_lag_7 + 1e-4)).fillna(0.0)
    return g


def build_v1_1_feature_matrix(data_source_dir: Path) -> pd.DataFrame:
    raw = load_raw_data(data_source_dir)
    dd = raw["daily_demand"].copy()
    products = raw["products"].copy()
    weather = raw["weather"].copy()
    market = raw["market_prices"].copy()
    holidays = raw["holidays"].copy()

    dd["date"] = pd.to_datetime(dd["date"])
    weather["date"] = pd.to_datetime(weather["date"])
    market["date"] = pd.to_datetime(market["date"])
    holidays["date"] = pd.to_datetime(holidays["date"])

    df = dd.merge(
        products[["product_id", "category", "shelf_life_days", "supplier_lead_time_days"]],
        on="product_id",
        how="left",
    )
    df = df.merge(weather, on="date", how="left")
    df = df.merge(market[["date", "product_id", "wholesale_price_per_kg"]], on=["date", "product_id"], how="left")

    df["day_of_week"] = df["date"].dt.day_of_week
    df["day_of_month"] = df["date"].dt.day
    df["month"] = df["date"].dt.month
    df["day_of_year"] = df["date"].dt.day_of_year
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

    holiday_dates = set(holidays["date"])
    df["is_holiday"] = df["date"].isin(holiday_dates).astype(int)
    df["is_pre_holiday"] = (df["date"] + pd.Timedelta(days=1)).isin(holiday_dates).astype(int)
    df["is_post_holiday"] = (df["date"] - pd.Timedelta(days=1)).isin(holiday_dates).astype(int)

    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12.0)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12.0)
    df["doy_sin"] = np.sin(2 * np.pi * df["day_of_year"] / 365.25)
    df["doy_cos"] = np.cos(2 * np.pi * df["day_of_year"] / 365.25)

    df["is_rainy"] = (df["rainfall_mm"] > 0).astype(int)
    df["wholesale_price_per_kg"] = df["wholesale_price_per_kg"].fillna(df["selling_price_per_kg"] * 0.75)
    df["price_ratio"] = df["selling_price_per_kg"] / (df["wholesale_price_per_kg"] + 1e-4)
    df["promotion_active"] = df["promotion_active"].astype(int)

    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    df["product_idx"] = pd.Categorical(df["product_id"].map(product_map), categories=list(range(1, 16)))

    df = df.sort_values(["product_id", "date"]).reset_index(drop=True)
    parts = [compute_past_only_features(grp) for _, grp in df.groupby("product_id", sort=False)]
    df = pd.concat(parts, ignore_index=True)

    # Drop day 0 where NO past observation exists (safe past-only handling; zero .bfill() leakage)
    df = df.dropna(subset=["lag_1"]).reset_index(drop=True)
    return df


def extract_v1_1_single_feature_vector(product_id: str, target_date_str: str, raw: dict) -> pd.DataFrame:
    """Real-time single-row inference using the exact same past-only feature logic."""
    target_date = pd.to_datetime(target_date_str)
    dd = raw["daily_demand"].copy()
    dd["date"] = pd.to_datetime(dd["date"])

    prod_hist = dd[(dd["product_id"] == product_id) & (dd["date"] < target_date)].sort_values("date").copy()
    if len(prod_hist) == 0:
        raise ValueError(f"No past history available before {target_date_str} for {product_id}")

    # Append placeholder target row for target_date and compute exact same past-only transform
    weather = raw["weather"].copy()
    weather["date"] = pd.to_datetime(weather["date"])
    market = raw["market_prices"].copy()
    market["date"] = pd.to_datetime(market["date"])
    holidays = raw["holidays"].copy()
    holidays["date"] = pd.to_datetime(holidays["date"])

    target_dd_match = dd[(dd["product_id"] == product_id) & (dd["date"] == target_date)]
    sell_price = float(target_dd_match["selling_price_per_kg"].iloc[0]) if len(target_dd_match) else float(prod_hist["selling_price_per_kg"].iloc[-1])
    promo = int(target_dd_match["promotion_active"].iloc[0]) if len(target_dd_match) else 0

    placeholder = pd.DataFrame([{
        "date": target_date,
        "product_id": product_id,
        "true_demand_kg": np.nan,
        "selling_price_per_kg": sell_price,
        "promotion_active": promo,
    }])
    combined = pd.concat([prod_hist[["date", "product_id", "true_demand_kg", "selling_price_per_kg", "promotion_active"]], placeholder], ignore_index=True)
    featured = compute_past_only_features(combined).iloc[[-1]].copy()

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

    holiday_dates = set(holidays["date"])
    featured["is_holiday"] = int(target_date in holiday_dates)
    featured["is_pre_holiday"] = int((target_date + pd.Timedelta(days=1)) in holiday_dates)
    featured["is_post_holiday"] = int((target_date - pd.Timedelta(days=1)) in holiday_dates)

    featured["month_sin"] = np.sin(2 * np.pi * featured["month"] / 12.0)
    featured["month_cos"] = np.cos(2 * np.pi * featured["month"] / 12.0)
    featured["doy_sin"] = np.sin(2 * np.pi * featured["day_of_year"] / 365.25)
    featured["doy_cos"] = np.cos(2 * np.pi * featured["day_of_year"] / 365.25)

    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    featured["product_idx"] = pd.Categorical([product_map[product_id]], categories=list(range(1, 16)))

    return featured[V1_1_FEATURE_COLUMNS]


def run_experiment():
    raw = load_raw_data(DATA_SOURCE_DIR)
    df = build_v1_1_feature_matrix(DATA_SOURCE_DIR)

    # Verify Training vs Single-Row Inference Parity on sample rows
    for pid, dt in [("P001", "2025-11-20"), ("P015", "2025-12-25")]:
        batch_row = df[(df["product_id"] == pid) & (df["date"] == pd.to_datetime(dt))][V1_1_FEATURE_COLUMNS].reset_index(drop=True)
        single_row = extract_v1_1_single_feature_vector(pid, dt, raw).reset_index(drop=True)
        for col in V1_1_FEATURE_COLUMNS:
            b_val = batch_row[col].iloc[0]
            s_val = single_row[col].iloc[0]
            if pd.isna(b_val) and pd.isna(s_val):
                continue
            assert np.isclose(float(b_val), float(s_val), atol=1e-6), f"Parity mismatch {pid} {dt} {col}: {b_val} vs {s_val}"
    print("Parity check PASSED: batch training and single-row inference produce identical features.")

    train_df = df[df["date"] < "2025-10-01"].copy()
    val_df = df[(df["date"] >= "2025-10-01") & (df["date"] < "2025-11-16")].copy()
    test_df = df[df["date"] >= "2025-11-16"].copy()
    print(f"Split sizes: Train={len(train_df)}, Val={len(val_df)}, Test={len(test_df)}")

    X_train, y_train = train_df[V1_1_FEATURE_COLUMNS], train_df["true_demand_kg"].values
    X_val, y_val = val_df[V1_1_FEATURE_COLUMNS], val_df["true_demand_kg"].values
    X_test, y_test = test_df[V1_1_FEATURE_COLUMNS], test_df["true_demand_kg"].values

    # Validation-Only Hyperparameter Tuning Grid
    candidates = [
        ("v1.1-base (lr=0.04, leaves=31, depth=6, min_child=20)", dict(n_estimators=600, learning_rate=0.04, max_depth=6, num_leaves=31, min_child_samples=20, subsample=0.85, colsample_bytree=0.85)),
        ("v1.1-tuned-A (lr=0.03, leaves=24, depth=6, min_child=15, l2=0.5)", dict(n_estimators=800, learning_rate=0.03, max_depth=6, num_leaves=24, min_child_samples=15, reg_lambda=0.5, subsample=0.85, colsample_bytree=0.85)),
        ("v1.1-tuned-B (lr=0.03, leaves=20, depth=5, min_child=25, l2=1.0)", dict(n_estimators=800, learning_rate=0.03, max_depth=5, num_leaves=20, min_child_samples=25, reg_lambda=1.0, subsample=0.85, colsample_bytree=0.80)),
        ("v1.1-tuned-C (lr=0.025, leaves=31, depth=7, min_child=10, l2=0.2)", dict(n_estimators=800, learning_rate=0.025, max_depth=7, num_leaves=31, min_child_samples=10, reg_lambda=0.2, subsample=0.85, colsample_bytree=0.85)),
    ]

    best_name, best_params, best_model, best_val_metrics = None, None, None, None
    print("\n--- VALIDATION-ONLY TUNING ---")
    for label, params in candidates:
        m = lgb.LGBMRegressor(**params, random_state=SEED, n_jobs=-1, verbose=-1)
        m.fit(
            X_train, y_train,
            eval_set=[(X_val, y_val)],
            categorical_feature=["product_idx"],
            callbacks=[lgb.early_stopping(35, verbose=False)],
        )
        vp = np.clip(m.predict(X_val), 0, None)
        vm = compute_metrics(y_val, vp)
        print(f"{label:62s} | VAL: {vm} | iter={m.best_iteration_}")
        if best_val_metrics is None or vm["wape"] < best_val_metrics["wape"]:
            best_name, best_params, best_model, best_val_metrics = label, params, m, vm

    print(f"\nSelected on Validation: {best_name} -> VAL: {best_val_metrics}")

    # Now evaluate ONCE on untouched Test set against existing v1.0.0-lgb
    from src.features.pipeline import FEATURE_COLUMNS as V1_0_COLS, build_feature_matrix as build_v1_0
    df_v10 = build_v1_0(DATA_SOURCE_DIR, output_path=None)
    test_v10 = df_v10[df_v10["date"] >= "2025-11-16"].copy()
    val_v10 = df_v10[(df_v10["date"] >= "2025-10-01") & (df_v10["date"] < "2025-11-16")].copy()

    prod_model = joblib.load(MODEL_PATH)
    v10_val_pred = np.clip(prod_model.predict(val_v10[V1_0_COLS]), 0, None)
    v10_test_pred = np.clip(prod_model.predict(test_v10[V1_0_COLS]), 0, None)
    v11_test_pred = np.clip(best_model.predict(X_test), 0, None)

    v10_val_m = compute_metrics(val_v10["true_demand_kg"].values, v10_val_pred)
    v10_test_m = compute_metrics(test_v10["true_demand_kg"].values, v10_test_pred)
    v11_test_m = compute_metrics(y_test, v11_test_pred)

    v10_bias = round(float(np.mean(v10_test_pred - test_v10["true_demand_kg"].values)), 3)
    v11_bias = round(float(np.mean(v11_test_pred - y_test)), 3)

    print("\n=== FINAL COMPARISON (v1.0.0-lgb vs v1.1.0-lgb) ===")
    print(f"v1.0.0-lgb | VAL: {v10_val_m} | TEST: {v10_test_m} | Test Mean Bias: {v10_bias:+.3f} kg/day")
    print(f"v1.1.0-lgb | VAL: {best_val_metrics} | TEST: {v11_test_m} | Test Mean Bias: {v11_bias:+.3f} kg/day")

    # Product-wise comparison on Test
    products_meta = raw["products"].set_index("product_id")
    comp = test_df[["product_id", "date", "true_demand_kg"]].copy()
    comp["pred_v10"] = v10_test_pred
    comp["pred_v11"] = v11_test_pred

    pw_rows = []
    for pid, grp in comp.groupby("product_id"):
        yt = grp["true_demand_kg"].values
        m10 = compute_metrics(yt, grp["pred_v10"].values)
        m11 = compute_metrics(yt, grp["pred_v11"].values)
        b10 = round(float(np.mean(grp["pred_v10"].values - yt)), 3)
        b11 = round(float(np.mean(grp["pred_v11"].values - yt)), 3)
        pw_rows.append({
            "product_id": pid,
            "name": products_meta.loc[pid, "product_name"],
            "v10_wape": m10["wape"],
            "v11_wape": m11["wape"],
            "delta_wape": round(m11["wape"] - m10["wape"], 2),
            "v10_mae": m10["mae"],
            "v11_mae": m11["mae"],
            "v10_bias": b10,
            "v11_bias": b11,
        })
    pw_df = pd.DataFrame(pw_rows).sort_values("delta_wape")
    print("\n=== PRODUCT-WISE COMPARISON (TEST SET) ===")
    print(pw_df.to_string(index=False))

    # Save experimental artifact separately (NEVER touching production model.joblib)
    EXP_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, EXP_MODEL_PATH)

    residuals = y_test - v11_test_pred
    exp_meta = {
        "modelVersion": "v1.1.0-lgb",
        "algorithm": "LightGBM Regressor (Experimental)",
        "seed": SEED,
        "trainedAt": datetime.now().isoformat(),
        "selectedConfig": best_name,
        "hyperparameters": best_params,
        "bestIteration": int(best_model.best_iteration_),
        "splitSizes": {"train": len(train_df), "val": len(val_df), "test": len(test_df)},
        "valMetrics": best_val_metrics,
        "testMetrics": v11_test_m,
        "testMeanBiasKg": v11_bias,
        "baselineV1_0_0": {
            "valMetrics": v10_val_m,
            "testMetrics": v10_test_m,
            "testMeanBiasKg": v10_bias,
        },
        "residualStd": round(float(np.std(residuals)), 3),
        "featureCount": len(V1_1_FEATURE_COLUMNS),
        "features": V1_1_FEATURE_COLUMNS,
        "productWiseTest": pw_rows,
    }
    with open(EXP_META_PATH, "w", encoding="utf-8") as f:
        json.dump(exp_meta, f, indent=2)

    print(f"\nSaved experimental model to: {EXP_MODEL_PATH}")
    print(f"Saved experimental metadata to: {EXP_META_PATH}")


if __name__ == "__main__":
    run_experiment()
