import json
import logging
import sys
from datetime import datetime
from pathlib import Path
import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from xgboost import XGBRegressor

# Ensure ml-service root directory is in sys.path for direct script execution and IDE resolution
ML_SERVICE_ROOT = Path(__file__).resolve().parent.parent.parent
if str(ML_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_ROOT))

from src.config import (
    DATA_SOURCE_DIR,
    FEATURE_MATRIX_PATH,
    MODEL_PATH,
    METADATA_PATH,
    REPORTS_DIR,
    SEED,
    MODEL_VERSION,
)
from src.features.pipeline import FEATURE_COLUMNS, TARGET_COLUMN, build_feature_matrix
from src.models.evaluator import compute_metrics

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def train_models():
    """
    Trains LightGBM demand forecaster using strict chronological split:
    - Train: 2025-01-01 to 2025-09-30
    - Validation: 2025-10-01 to 2025-11-15
    - Test: 2025-11-16 to 2025-12-31
    Evaluates against 7-day Seasonal Naive and 7-day Moving Average baselines.
    """
    logger.info("Building ML feature matrix from canonical source data...")
    df = build_feature_matrix(DATA_SOURCE_DIR, output_path=FEATURE_MATRIX_PATH)

    # Chronological Splits (zero lookahead, zero random shuffling)
    train_mask = df["date"] < "2025-10-01"
    val_mask = (df["date"] >= "2025-10-01") & (df["date"] < "2025-11-16")
    test_mask = df["date"] >= "2025-11-16"

    train_df = df[train_mask]
    val_df = df[val_mask]
    test_df = df[test_mask]

    logger.info(f"Dataset split sizes: Train={len(train_df)}, Val={len(val_df)}, Test={len(test_df)}")

    X_train = train_df[FEATURE_COLUMNS]
    y_train = train_df[TARGET_COLUMN].values

    X_val = val_df[FEATURE_COLUMNS]
    y_val = val_df[TARGET_COLUMN].values

    X_test = test_df[FEATURE_COLUMNS]
    y_test = test_df[TARGET_COLUMN].values

    # 1. Evaluate Baselines on Test Set
    # Baseline A: 7-day Seasonal Naive: y_hat(t) = y(t-7)
    naive_pred = test_df["lag_7"].values
    naive_metrics = compute_metrics(y_test, naive_pred)
    logger.info(f"Baseline: 7-Day Seasonal Naive: {naive_metrics}")

    # Baseline B: 7-day Moving Average: mean(y(t-1)..y(t-7))
    ma_pred = test_df["rolling_mean_7"].values
    ma_metrics = compute_metrics(y_test, ma_pred)
    logger.info(f"Baseline: 7-Day Moving Average: {ma_metrics}")

    # 2. Train LightGBM Regressor
    logger.info("Training LightGBM Regressor...")
    model = lgb.LGBMRegressor(
        n_estimators=400,
        learning_rate=0.04,
        max_depth=6,
        num_leaves=31,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=SEED,
        n_jobs=-1,
        verbose=-1,
    )

    model.fit(
        X_train,
        y_train,
        eval_set=[(X_val, y_val)],
        callbacks=[lgb.early_stopping(stopping_rounds=35, verbose=False)],
    )

    # Predict on test set
    lgb_test_pred = model.predict(X_test)
    lgb_metrics = compute_metrics(y_test, lgb_test_pred)
    logger.info(f"LightGBM Test Metrics: {lgb_metrics}")

    # Calculate residual std on test set for confidence bounds (95% confidence ~ 1.96 * std)
    residuals = y_test - lgb_test_pred
    residual_std = float(np.std(residuals))

    # Feature Importance
    importances = model.feature_importances_
    feat_imp = sorted(
        zip(FEATURE_COLUMNS, importances), key=lambda x: x[1], reverse=True
    )
    logger.info("Top 5 Most Important Features:")
    for f_name, imp in feat_imp[:5]:
        logger.info(f"  {f_name}: {imp}")

    # Ensure output directories exist
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    # 3. Save Model Artifact
    joblib.dump(model, MODEL_PATH)
    logger.info(f"Saved trained LightGBM model to {MODEL_PATH}")

    # 4. Save Model Metadata
    metadata = {
        "modelVersion": MODEL_VERSION,
        "algorithm": "LightGBM Regressor",
        "seed": SEED,
        "trainedAt": datetime.now().isoformat(),
        "trainDates": {"start": "2025-01-01", "end": "2025-09-30", "rows": len(train_df)},
        "valDates": {"start": "2025-10-01", "end": "2025-11-15", "rows": len(val_df)},
        "testDates": {"start": "2025-11-16", "end": "2025-12-31", "rows": len(test_df)},
        "testMetrics": lgb_metrics,
        "baselineComparison": {
            "seasonalNaive7": naive_metrics,
            "movingAverage7": ma_metrics,
        },
        "residualStd": round(residual_std, 3),
        "featureCount": len(FEATURE_COLUMNS),
        "features": FEATURE_COLUMNS,
        "topFeatures": [{"feature": f, "importance": int(imp)} for f, imp in feat_imp],
    }

    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    logger.info(f"Saved metadata to {METADATA_PATH}")

    # 5. Save Evaluation Report in Reports Directory
    report_path = REPORTS_DIR / "evaluation_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    logger.info(f"Saved evaluation report to {report_path}")

    return metadata


if __name__ == "__main__":
    train_models()
