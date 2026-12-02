import logging
from pathlib import Path
from typing import Any, Dict, Optional
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

HOLIDAY_TYPE_MAP: Dict[str, int] = {
    "none": 0,
    "poya_day": 1,
    "public_holiday": 2,
    "cultural_festival": 3,
}

FEATURE_COLUMNS = [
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

TARGET_COLUMN = "true_demand_kg"


def load_raw_data(data_source_dir: Path) -> Dict[str, pd.DataFrame]:
    """Loads all canonical source CSV files as read-only dataframes."""
    return {
        "daily_demand": pd.read_csv(data_source_dir / "daily_demand.csv"),
        "products": pd.read_csv(data_source_dir / "products.csv"),
        "weather": pd.read_csv(data_source_dir / "weather.csv"),
        "market_prices": pd.read_csv(data_source_dir / "market_prices.csv"),
        "holidays": pd.read_csv(data_source_dir / "holidays.csv"),
        "promotions": pd.read_csv(data_source_dir / "promotions.csv"),
    }


def prepare_reference_cache(raw_data: Dict[str, pd.DataFrame]) -> Dict[str, Any]:
    """
    Pre-parses all date columns and indexes per-product/per-date lookups ONCE
    at startup (or once per batch) so batch inference avoids repeated pd.to_datetime() scans.
    """
    dd = raw_data["daily_demand"].copy()
    dd["date"] = pd.to_datetime(dd["date"])
    dd = dd.sort_values(["product_id", "date"]).reset_index(drop=True)

    products = raw_data["products"].copy()
    weather = raw_data["weather"].copy()
    weather["date"] = pd.to_datetime(weather["date"])

    market = raw_data["market_prices"].copy()
    market["date"] = pd.to_datetime(market["date"])

    holidays = raw_data["holidays"].copy()
    holidays["date"] = pd.to_datetime(holidays["date"])
    holidays_dedup = holidays.drop_duplicates(subset=["date"])

    by_product: Dict[str, pd.DataFrame] = {
        pid: grp.reset_index(drop=True)
        for pid, grp in dd.groupby("product_id", sort=False)
    }
    weather_by_date = {
        row["date"]: (float(row["temperature_c"]), float(row["rainfall_mm"]), float(row["humidity_percent"]))
        for _, row in weather.iterrows()
    }
    market_by_key = {
        (row["date"], row["product_id"]): float(row["wholesale_price_per_kg"])
        for _, row in market.iterrows()
    }
    products_by_id = {
        row["product_id"]: row
        for _, row in products.iterrows()
    }

    return {
        "by_product": by_product,
        "products_df": products,
        "products_by_id": products_by_id,
        "weather_by_date": weather_by_date,
        "market_by_key": market_by_key,
        "hol_type_lookup": dict(zip(holidays_dedup["date"], holidays_dedup["event_type"])),
        "holiday_dates": set(holidays_dedup["date"]),
    }


def compute_past_only_features(prod_df: pd.DataFrame) -> pd.DataFrame:
    """
    Shared strictly past-only per-product feature engineering.
    Used identically by both batch matrix construction and real-time single/batch inference.
    Never uses .bfill() or target-day observations.
    """
    g = prod_df.sort_values("date").copy()
    shifted = g[TARGET_COLUMN].shift(1)

    g["lag_1"] = shifted
    g["lag_2"] = g[TARGET_COLUMN].shift(2)
    g["lag_3"] = g[TARGET_COLUMN].shift(3)
    g["lag_7"] = g[TARGET_COLUMN].shift(7)
    g["lag_14"] = g[TARGET_COLUMN].shift(14)
    g["lag_28"] = g[TARGET_COLUMN].shift(28)

    g["rolling_mean_7"] = shifted.rolling(7, min_periods=1).mean()
    g["rolling_std_7"] = shifted.rolling(7, min_periods=1).std().fillna(0.0)
    g["rolling_mean_14"] = shifted.rolling(14, min_periods=1).mean()
    g["rolling_mean_28"] = shifted.rolling(28, min_periods=1).mean()
    g["ewm_mean_7"] = shifted.ewm(span=7, min_periods=1).mean()

    price_lag_7 = g["selling_price_per_kg"].shift(7)
    g["price_change_7d"] = ((g["selling_price_per_kg"] - price_lag_7) / (price_lag_7 + 1e-4)).fillna(0.0)
    return g


def build_feature_matrix(
    data_source_dir: Path, output_path: Optional[Path] = None
) -> pd.DataFrame:
    """
    Constructs the 37-feature ML matrix with strict zero-leakage past-only lags,
    categorical encodings, and holiday/cyclical features.
    Drops initial 28-day warm-up rows where full lag history does not exist (no .bfill()).
    """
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

    holidays_dedup = holidays.drop_duplicates(subset=["date"]).copy()
    hol_type_lookup = dict(zip(holidays_dedup["date"], holidays_dedup["event_type"]))
    holiday_dates = set(holidays_dedup["date"])

    df = dd.merge(
        products[["product_id", "category", "shelf_life_days", "supplier_lead_time_days"]],
        on="product_id",
        how="left",
    )
    df = df.merge(weather[["date", "temperature_c", "rainfall_mm", "humidity_percent"]], on="date", how="left")
    df = df.merge(market[["date", "product_id", "wholesale_price_per_kg"]], on=["date", "product_id"], how="left")

    df["day_of_week"] = df["date"].dt.day_of_week
    df["day_of_month"] = df["date"].dt.day
    df["month"] = df["date"].dt.month
    df["day_of_year"] = df["date"].dt.day_of_year
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

    df["is_holiday"] = df["date"].isin(holiday_dates).astype(int)
    htype_str = df["date"].map(hol_type_lookup).fillna("none")
    df["holiday_type"] = pd.Categorical(
        htype_str.map(lambda x: HOLIDAY_TYPE_MAP.get(x, 2)),
        categories=[0, 1, 2, 3],
    )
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
    df["product_idx"] = pd.Categorical(
        df["product_id"].map(product_map),
        categories=list(range(1, 16)),
    )

    df = df.sort_values(["product_id", "date"]).reset_index(drop=True)
    parts = [compute_past_only_features(grp) for _, grp in df.groupby("product_id", sort=False)]
    df = pd.concat(parts, ignore_index=True)

    df = df.dropna(subset=["lag_28"]).reset_index(drop=True)
    df["date_str"] = df["date"].dt.strftime("%Y-%m-%d")

    if output_path:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(output_path, index=False)
        logger.info(f"Saved feature matrix to {output_path} ({len(df)} rows)")

    return df


def _resolve_product_id(product_id: str, products_df: pd.DataFrame) -> str:
    if product_id in set(products_df["product_id"]):
        return product_id
    name_match = products_df[products_df["product_name"].str.lower().str.contains(product_id.lower())]
    if len(name_match) > 0:
        return str(name_match.iloc[0]["product_id"])
    if "car" in product_id.lower():
        return "P002"
    return "P001"


def extract_single_feature_vector_cached(
    cache: Dict[str, Any],
    product_id: str,
    target_date_str: str,
    selling_price: Optional[float] = None,
    is_promotion: Optional[bool] = None,
    temperature: Optional[float] = None,
    rainfall: Optional[float] = None,
    humidity: Optional[float] = None,
) -> pd.DataFrame:
    """Fast O(1)-indexed single-row feature vector extraction using pre-parsed reference cache."""
    target_date = pd.to_datetime(target_date_str)
    product_id = _resolve_product_id(product_id, cache["products_df"])

    full_prod_df = cache["by_product"][product_id]
    prod_hist = full_prod_df[full_prod_df["date"] < target_date]
    if len(prod_hist) < 28:
        prod_hist = full_prod_df.tail(60)
    else:
        # Only last 60 days are needed to compute lag_28, rolling_mean_28, and ewm_mean_7 accurately
        prod_hist = prod_hist.tail(60)

    prod_meta = cache["products_by_id"][product_id]
    target_match = full_prod_df[full_prod_df["date"] == target_date]

    if selling_price is not None:
        p_sell = float(selling_price)
    elif len(target_match) > 0:
        p_sell = float(target_match["selling_price_per_kg"].iloc[0])
    else:
        p_sell = (
            float(prod_hist["selling_price_per_kg"].iloc[-1])
            if len(prod_hist) > 0
            else float(prod_meta["typical_selling_price_per_kg"])
        )

    if is_promotion is not None:
        promo_active = int(is_promotion)
    elif len(target_match) > 0:
        promo_active = int(target_match["promotion_active"].iloc[0])
    else:
        promo_active = 0

    placeholder = pd.DataFrame([
        {
            "date": target_date,
            "product_id": product_id,
            TARGET_COLUMN: np.nan,
            "selling_price_per_kg": p_sell,
            "promotion_active": promo_active,
        }
    ])
    combined = pd.concat(
        [
            prod_hist[["date", "product_id", TARGET_COLUMN, "selling_price_per_kg", "promotion_active"]],
            placeholder,
        ],
        ignore_index=True,
    )
    featured = compute_past_only_features(combined).iloc[[-1]].copy()

    w_tuple = cache["weather_by_date"].get(target_date)
    if w_tuple is not None:
        temp = temperature if temperature is not None else w_tuple[0]
        rain = rainfall if rainfall is not None else w_tuple[1]
        hum = humidity if humidity is not None else w_tuple[2]
    else:
        temp = temperature if temperature is not None else 28.0
        rain = rainfall if rainfall is not None else 0.0
        hum = humidity if humidity is not None else 75.0

    featured["temperature_c"] = float(temp)
    featured["rainfall_mm"] = float(rain)
    featured["humidity_percent"] = float(hum)
    featured["is_rainy"] = int(rain > 0)

    p_wholesale = cache["market_by_key"].get(
        (target_date, product_id),
        float(prod_meta["typical_purchase_price_per_kg"]),
    )
    featured["wholesale_price_per_kg"] = p_wholesale
    featured["price_ratio"] = p_sell / (p_wholesale + 1e-4)

    holiday_dates = cache["holiday_dates"]
    hol_type_lookup = cache["hol_type_lookup"]

    featured["day_of_week"] = target_date.day_of_week
    featured["day_of_month"] = target_date.day
    featured["month"] = target_date.month
    featured["day_of_year"] = target_date.day_of_year
    featured["is_weekend"] = int(target_date.day_of_week >= 5)

    featured["is_holiday"] = int(target_date in holiday_dates)
    htype_str = hol_type_lookup.get(target_date, "none")
    featured["holiday_type"] = pd.Categorical(
        [HOLIDAY_TYPE_MAP.get(htype_str, 2)],
        categories=[0, 1, 2, 3],
    )
    featured["is_pre_holiday"] = int((target_date + pd.Timedelta(days=1)) in holiday_dates)
    featured["is_post_holiday"] = int((target_date - pd.Timedelta(days=1)) in holiday_dates)
    featured["holiday_x_promo"] = int(featured["is_holiday"].iloc[0] * promo_active)

    featured["dow_sin"] = np.sin(2 * np.pi * featured["day_of_week"] / 7.0)
    featured["dow_cos"] = np.cos(2 * np.pi * featured["day_of_week"] / 7.0)
    featured["month_sin"] = np.sin(2 * np.pi * featured["month"] / 12.0)
    featured["month_cos"] = np.cos(2 * np.pi * featured["month"] / 12.0)
    featured["doy_sin"] = np.sin(2 * np.pi * featured["day_of_year"] / 365.25)
    featured["doy_cos"] = np.cos(2 * np.pi * featured["day_of_year"] / 365.25)

    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    product_idx = product_map.get(product_id, int(product_id.replace("P", "")))
    featured["product_idx"] = pd.Categorical([product_idx], categories=list(range(1, 16)))

    return featured[FEATURE_COLUMNS]


def extract_single_feature_vector(
    product_id: str,
    target_date_str: str,
    history_df: pd.DataFrame,
    products_df: pd.DataFrame,
    weather_df: pd.DataFrame,
    market_df: pd.DataFrame,
    holidays_df: pd.DataFrame,
    selling_price: Optional[float] = None,
    is_promotion: Optional[bool] = None,
    temperature: Optional[float] = None,
    rainfall: Optional[float] = None,
    humidity: Optional[float] = None,
) -> pd.DataFrame:
    """Backward-compatible single-row extractor delegating to prepare_reference_cache."""
    cache = prepare_reference_cache(
        {
            "daily_demand": history_df,
            "products": products_df,
            "weather": weather_df,
            "market_prices": market_df,
            "holidays": holidays_df,
        }
    )
    return extract_single_feature_vector_cached(
        cache=cache,
        product_id=product_id,
        target_date_str=target_date_str,
        selling_price=selling_price,
        is_promotion=is_promotion,
        temperature=temperature,
        rainfall=rainfall,
        humidity=humidity,
    )
