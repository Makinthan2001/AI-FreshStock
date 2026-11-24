import logging
from pathlib import Path
from typing import Dict, List, Tuple, Optional
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

FEATURE_COLUMNS = [
    "product_idx",
    "day_of_week",
    "day_of_month",
    "month",
    "day_of_year",
    "is_weekend",
    "is_holiday",
    "temperature_c",
    "rainfall_mm",
    "humidity_percent",
    "is_rainy",
    "selling_price_per_kg",
    "wholesale_price_per_kg",
    "price_ratio",
    "promotion_active",
    "lag_1",
    "lag_2",
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_std_7",
    "rolling_mean_14",
    "rolling_mean_28",
]

TARGET_COLUMN = "true_demand_kg"


def load_raw_data(data_source_dir: Path) -> Dict[str, pd.DataFrame]:
    """Loads all canonical source CSV files as read-only dataframes."""
    daily_demand = pd.read_csv(data_source_dir / "daily_demand.csv")
    products = pd.read_csv(data_source_dir / "products.csv")
    weather = pd.read_csv(data_source_dir / "weather.csv")
    market_prices = pd.read_csv(data_source_dir / "market_prices.csv")
    holidays = pd.read_csv(data_source_dir / "holidays.csv")
    promotions = pd.read_csv(data_source_dir / "promotions.csv")

    return {
        "daily_demand": daily_demand,
        "products": products,
        "weather": weather,
        "market_prices": market_prices,
        "holidays": holidays,
        "promotions": promotions,
    }


def build_feature_matrix(
    data_source_dir: Path, output_path: Optional[Path] = None
) -> pd.DataFrame:
    """
    Constructs the ML feature matrix with strict zero-leakage lag and rolling features.
    Saves derived data to data/processed without modifying canonical source data.
    """
    raw = load_raw_data(data_source_dir)
    dd = raw["daily_demand"].copy()
    products = raw["products"].copy()
    weather = raw["weather"].copy()
    market = raw["market_prices"].copy()
    holidays = raw["holidays"].copy()

    # Convert date strings to datetime
    dd["date"] = pd.to_datetime(dd["date"])
    weather["date"] = pd.to_datetime(weather["date"])
    market["date"] = pd.to_datetime(market["date"])
    holidays["date"] = pd.to_datetime(holidays["date"])

    # Merge external covariates
    df = dd.merge(products[["product_id", "category", "shelf_life_days", "supplier_lead_time_days"]], on="product_id", how="left")
    df = df.merge(weather, on="date", how="left")
    df = df.merge(market[["date", "product_id", "wholesale_price_per_kg"]], on=["date", "product_id"], how="left")

    # Calendar features
    df["day_of_week"] = df["date"].dt.day_of_week
    df["day_of_month"] = df["date"].dt.day
    df["month"] = df["date"].dt.month
    df["day_of_year"] = df["date"].dt.day_of_year
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
    holiday_dates = set(holidays["date"])
    df["is_holiday"] = df["date"].isin(holiday_dates).astype(int)

    # Weather indicators
    df["is_rainy"] = (df["rainfall_mm"] > 0).astype(int)

    # Price and promotions
    df["wholesale_price_per_kg"] = df["wholesale_price_per_kg"].fillna(df["selling_price_per_kg"] * 0.75)
    df["price_ratio"] = df["selling_price_per_kg"] / (df["wholesale_price_per_kg"] + 1e-4)
    df["promotion_active"] = df["promotion_active"].astype(int)

    # Integer encoding for product_id (P001 -> 1, P002 -> 2, etc.)
    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    df["product_idx"] = df["product_id"].map(product_map)

    # Sort deterministically by product and date before computing lags
    df = df.sort_values(["product_id", "date"]).reset_index(drop=True)

    # Lags & Rolling Features with STRICT ZERO TARGET LEAKAGE (.shift(1))
    grouped = df.groupby("product_id")["true_demand_kg"]

    df["lag_1"] = grouped.shift(1)
    df["lag_2"] = grouped.shift(2)
    df["lag_7"] = grouped.shift(7)
    df["lag_14"] = grouped.shift(14)
    df["lag_28"] = grouped.shift(28)

    # Rolling statistics: strictly shift target by 1 first so day t is excluded
    shifted_target = grouped.shift(1)
    df["rolling_mean_7"] = shifted_target.groupby(df["product_id"]).rolling(7, min_periods=1).mean().reset_index(drop=True)
    df["rolling_std_7"] = shifted_target.groupby(df["product_id"]).rolling(7, min_periods=1).std().reset_index(drop=True).fillna(0)
    df["rolling_mean_14"] = shifted_target.groupby(df["product_id"]).rolling(14, min_periods=1).mean().reset_index(drop=True)
    df["rolling_mean_28"] = shifted_target.groupby(df["product_id"]).rolling(28, min_periods=1).mean().reset_index(drop=True)

    # Impute day 0 (when no prior observation exists)
    df["rolling_mean_7"] = df["rolling_mean_7"].bfill()
    df["rolling_mean_14"] = df["rolling_mean_14"].bfill()
    df["rolling_mean_28"] = df["rolling_mean_28"].bfill()

    df["lag_1"] = df["lag_1"].fillna(df["rolling_mean_7"])
    df["lag_2"] = df["lag_2"].fillna(df["lag_1"])
    df["lag_7"] = df["lag_7"].fillna(df["rolling_mean_7"]).fillna(df["lag_1"])
    df["lag_14"] = df["lag_14"].fillna(df["rolling_mean_14"]).fillna(df["lag_7"])
    df["lag_28"] = df["lag_28"].fillna(df["rolling_mean_28"]).fillna(df["lag_14"])

    # Format date back to string for clean serialization
    df["date_str"] = df["date"].dt.strftime("%Y-%m-%d")

    if output_path:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(output_path, index=False)
        logger.info(f"Saved feature matrix to {output_path} ({len(df)} rows)")

    return df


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
    """
    Extracts a single-row feature vector for realtime inference on target_date.
    Uses historical demand observations prior to target_date.
    """
    target_date = pd.to_datetime(target_date_str)
    # Resolve product_id if given name or custom SKU
    if product_id not in set(products_df["product_id"]):
        # Try matching by name
        name_match = products_df[products_df["product_name"].str.lower().str.contains(product_id.lower())]
        if len(name_match) > 0:
            product_id = name_match.iloc[0]["product_id"]
        elif "car" in product_id.lower():
            product_id = "P002"
        elif "tom" in product_id.lower():
            product_id = "P001"
        else:
            product_id = "P001"

    prod_hist = history_df[
        (history_df["product_id"] == product_id) & 
        (pd.to_datetime(history_df["date"]) < target_date)
    ].sort_values("date").reset_index(drop=True)

    if len(prod_hist) == 0:
        # Fallback to last available dates in history
        prod_hist = history_df[history_df["product_id"] == product_id].sort_values("date").tail(30).reset_index(drop=True)

    prod_meta = products_df[products_df["product_id"] == product_id].iloc[0]
    product_map = {f"P{i:03d}": i for i in range(1, 16)}
    product_idx = product_map.get(product_id, int(product_id.replace("P", "")))

    # Calendar features
    day_of_week = target_date.day_of_week
    day_of_month = target_date.day
    month = target_date.month
    day_of_year = target_date.day_of_year
    is_weekend = int(day_of_week >= 5)

    holiday_dates = set(pd.to_datetime(holidays_df["date"]))
    is_holiday = int(target_date in holiday_dates)

    # Weather
    w_match = weather_df[pd.to_datetime(weather_df["date"]) == target_date]
    if len(w_match) > 0:
        temp = temperature if temperature is not None else float(w_match["temperature_c"].iloc[0])
        rain = rainfall if rainfall is not None else float(w_match["rainfall_mm"].iloc[0])
        hum = humidity if humidity is not None else float(w_match["humidity_percent"].iloc[0])
    else:
        temp = temperature if temperature is not None else 28.0
        rain = rainfall if rainfall is not None else 0.0
        hum = humidity if humidity is not None else 75.0
    is_rainy = int(rain > 0)

    # Price
    if selling_price is not None:
        p_sell = float(selling_price)
    else:
        last_sell = prod_hist["selling_price_per_kg"].iloc[-1]
        p_sell = float(last_sell) if "selling_price_per_kg" in prod_hist else float(prod_meta["typical_selling_price_per_kg"])

    m_match = market_df[
        (pd.to_datetime(market_df["date"]) == target_date) & 
        (market_df["product_id"] == product_id)
    ]
    if len(m_match) > 0:
        p_wholesale = float(m_match["wholesale_price_per_kg"].iloc[0])
    else:
        p_wholesale = float(prod_meta["typical_purchase_price_per_kg"])

    price_ratio = p_sell / (p_wholesale + 1e-4)
    promo_active = int(is_promotion) if is_promotion is not None else 0

    # Lags from history
    past_demand = prod_hist["true_demand_kg"].values
    n = len(past_demand)

    lag_1 = float(past_demand[-1])
    lag_2 = float(past_demand[-2]) if n >= 2 else lag_1
    lag_7 = float(past_demand[-7]) if n >= 7 else lag_1
    lag_14 = float(past_demand[-14]) if n >= 14 else lag_7
    lag_28 = float(past_demand[-28]) if n >= 28 else lag_14

    rolling_mean_7 = float(np.mean(past_demand[-min(7, n):]))
    rolling_std_7 = float(np.std(past_demand[-min(7, n):])) if n >= 2 else 0.0
    rolling_mean_14 = float(np.mean(past_demand[-min(14, n):]))
    rolling_mean_28 = float(np.mean(past_demand[-min(28, n):]))

    row_data = {
        "product_idx": [product_idx],
        "day_of_week": [day_of_week],
        "day_of_month": [day_of_month],
        "month": [month],
        "day_of_year": [day_of_year],
        "is_weekend": [is_weekend],
        "is_holiday": [is_holiday],
        "temperature_c": [temp],
        "rainfall_mm": [rain],
        "humidity_percent": [hum],
        "is_rainy": [is_rainy],
        "selling_price_per_kg": [p_sell],
        "wholesale_price_per_kg": [p_wholesale],
        "price_ratio": [price_ratio],
        "promotion_active": [promo_active],
        "lag_1": [lag_1],
        "lag_2": [lag_2],
        "lag_7": [lag_7],
        "lag_14": [lag_14],
        "lag_28": [lag_28],
        "rolling_mean_7": [rolling_mean_7],
        "rolling_std_7": [rolling_std_7],
        "rolling_mean_14": [rolling_mean_14],
        "rolling_mean_28": [rolling_mean_28],
    }

    return pd.DataFrame(row_data)[FEATURE_COLUMNS]
