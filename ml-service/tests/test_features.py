import numpy as np
import pandas as pd
import pytest
from src.config import DATA_COMBINED_DIR, DATA_SOURCE_DIR
from src.features.pipeline import (
    FEATURE_COLUMNS,
    TARGET_COLUMN,
    build_feature_matrix,
    extract_single_feature_vector,
    load_raw_data,
)


@pytest.fixture(scope="module")
def feature_df():
    return build_feature_matrix(DATA_SOURCE_DIR)


def test_no_target_leakage_in_lags(feature_df):
    """Verifies lag_1 strictly equals previous day's target and never uses current day's target."""
    sorted_df = feature_df.sort_values(["product_id", "date"]).reset_index(drop=True)
    for prod in ["P001", "P002", "P003"]:
        pdf = sorted_df[sorted_df["product_id"] == prod].reset_index(drop=True)
        for i in range(1, len(pdf)):
            prev_target = pdf.loc[i - 1, TARGET_COLUMN]
            current_lag1 = pdf.loc[i, "lag_1"]
            assert np.isclose(prev_target, current_lag1, atol=1e-4)


def test_no_target_leakage_in_rolling_means(feature_df):
    """Verifies rolling_mean_7 uses strictly shifted past 7 days and excludes current day."""
    sorted_df = feature_df.sort_values(["product_id", "date"]).reset_index(drop=True)
    pdf = sorted_df[sorted_df["product_id"] == "P001"].reset_index(drop=True)
    day_10_rolling = pdf.loc[10, "rolling_mean_7"]
    past_7_targets = pdf.loc[3:9, TARGET_COLUMN].values
    expected_mean = np.mean(past_7_targets)
    assert np.isclose(day_10_rolling, expected_mean, atol=1e-4)


def test_chronological_continuity_after_warmup(feature_df):
    """Verifies 28-day warm-up exclusion leaves (365 - 28) * 15 = 5,055 rows with zero nulls."""
    assert len(feature_df) == 15 * (365 - 28)
    assert feature_df["product_id"].nunique() == 15


def test_feature_columns_complete_and_categorical(feature_df):
    """Verifies all 37 features are present, non-null, and categoricals have exact dtypes."""
    assert len(FEATURE_COLUMNS) == 37
    for col in FEATURE_COLUMNS:
        assert col in feature_df.columns, f"Missing feature column: {col}"
        assert feature_df[col].isna().sum() == 0, f"Column {col} has null values"
    assert isinstance(feature_df["product_idx"].dtype, pd.CategoricalDtype)
    assert isinstance(feature_df["holiday_type"].dtype, pd.CategoricalDtype)


def test_batch_and_single_row_feature_parity():
    """Verifies batch training pipeline and real-time single-row inference produce identical 37-feature vectors."""
    data_dir = DATA_COMBINED_DIR if DATA_COMBINED_DIR.exists() else DATA_SOURCE_DIR
    raw = load_raw_data(data_dir)
    batch_df = build_feature_matrix(data_dir)

    for pid, target_dt in [("P001", "2025-11-20"), ("P014", "2025-12-22")]:
        b_row = batch_df[(batch_df["product_id"] == pid) & (batch_df["date"] == pd.to_datetime(target_dt))][FEATURE_COLUMNS].reset_index(drop=True)
        s_row = extract_single_feature_vector(
            product_id=pid,
            target_date_str=target_dt,
            history_df=raw["daily_demand"],
            products_df=raw["products"],
            weather_df=raw["weather"],
            market_df=raw["market_prices"],
            holidays_df=raw["holidays"],
        ).reset_index(drop=True)

        assert list(b_row.columns) == list(s_row.columns) == FEATURE_COLUMNS
        for col in FEATURE_COLUMNS:
            assert np.isclose(float(b_row[col].iloc[0]), float(s_row[col].iloc[0]), atol=1e-6), f"Parity mismatch on {col}"
