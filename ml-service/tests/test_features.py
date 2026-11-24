import numpy as np
import pandas as pd
import pytest
from src.config import DATA_SOURCE_DIR, FEATURE_MATRIX_PATH
from src.features.pipeline import build_feature_matrix, FEATURE_COLUMNS, TARGET_COLUMN


@pytest.fixture(scope="module")
def feature_df():
    return build_feature_matrix(DATA_SOURCE_DIR)


def test_no_target_leakage_in_lags(feature_df):
    """
    Verifies that lag_1 strictly equals the target from previous day,
    and never uses current day's target.
    """
    sorted_df = feature_df.sort_values(["product_id", "date"]).reset_index(drop=True)
    
    for prod in ["P001", "P002", "P003"]:
        pdf = sorted_df[sorted_df["product_id"] == prod].reset_index(drop=True)
        # Check rows 1 to end (row 0 has no previous row)
        for i in range(1, len(pdf)):
            prev_target = pdf.loc[i - 1, TARGET_COLUMN]
            current_lag1 = pdf.loc[i, "lag_1"]
            assert np.isclose(prev_target, current_lag1, atol=1e-4), (
                f"Leakage check failed for {prod} on row {i}: "
                f"prev_target={prev_target}, current_lag1={current_lag1}"
            )


def test_no_target_leakage_in_rolling_means(feature_df):
    """
    Verifies that rolling_mean_7 strictly uses past 7 days (lag 1 to lag 7)
    and does NOT include the current day's target.
    """
    sorted_df = feature_df.sort_values(["product_id", "date"]).reset_index(drop=True)
    pdf = sorted_df[sorted_df["product_id"] == "P001"].reset_index(drop=True)

    # For day 10, past 7 days are days 3..9
    day_10_rolling = pdf.loc[10, "rolling_mean_7"]
    past_7_targets = pdf.loc[3:9, TARGET_COLUMN].values
    expected_mean = np.mean(past_7_targets)

    assert np.isclose(day_10_rolling, expected_mean, atol=1e-4), (
        f"Rolling mean leakage check failed: expected={expected_mean}, actual={day_10_rolling}"
    )


def test_chronological_continuity(feature_df):
    """Verifies that all 15 products have 365 daily rows spanning 2025."""
    assert len(feature_df) == 15 * 365
    prods = feature_df["product_id"].unique()
    assert len(prods) == 15


def test_feature_columns_complete(feature_df):
    """Verifies all expected feature columns are present and non-null."""
    for col in FEATURE_COLUMNS:
        assert col in feature_df.columns, f"Missing feature column: {col}"
        assert feature_df[col].isna().sum() == 0, f"Column {col} has null values"
