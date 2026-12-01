import json
import shutil
import sys
from datetime import datetime
from pathlib import Path
import joblib
import numpy as np

ML_ROOT = Path(__file__).resolve().parent.parent
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.config import DATA_COMBINED_DIR, METADATA_PATH, MODEL_PATH, REPORTS_DIR, SEED
from src.features.pipeline import FEATURE_COLUMNS, TARGET_COLUMN, build_feature_matrix
from src.models.evaluator import compute_metrics

EXP_MODEL_PATH = ML_ROOT / "models" / "experiments" / "model_v1_2_0_lgb.joblib"


def build_and_promote():
    assert EXP_MODEL_PATH.exists(), f"Missing experimental model: {EXP_MODEL_PATH}"
    model = joblib.load(EXP_MODEL_PATH)

    df = build_feature_matrix(DATA_COMBINED_DIR)
    train_df = df[df["date"] < "2025-10-01"].copy()
    val_df = df[(df["date"] >= "2025-10-01") & (df["date"] < "2025-11-16")].copy()
    test_df = df[df["date"] >= "2025-11-16"].copy()

    X_test = test_df[FEATURE_COLUMNS]
    y_test = test_df[TARGET_COLUMN].values

    naive_metrics = compute_metrics(y_test, test_df["lag_7"].values)
    ma_metrics = compute_metrics(y_test, test_df["rolling_mean_7"].values)

    raw_log_pred = model.predict(X_test)
    kg_pred = np.clip(np.expm1(raw_log_pred), 0.0, None)
    test_metrics = compute_metrics(y_test, kg_pred)
    residual_std = float(np.std(y_test - kg_pred))

    importances = model.feature_importances_
    feat_imp = sorted(zip(FEATURE_COLUMNS, importances), key=lambda x: x[1], reverse=True)

    metadata = {
        "modelVersion": "v1.2.0-lgb",
        "algorithm": "LightGBM Regressor (log1p target, 2024+2025 combined)",
        "targetTransformation": "log1p",
        "seed": SEED,
        "trainedAt": datetime.now().isoformat(),
        "trainDates": {
            "start": str(train_df["date"].min().date()),
            "end": str(train_df["date"].max().date()),
            "rows": int(len(train_df)),
        },
        "valDates": {
            "start": str(val_df["date"].min().date()),
            "end": str(val_df["date"].max().date()),
            "rows": int(len(val_df)),
        },
        "testDates": {
            "start": str(test_df["date"].min().date()),
            "end": str(test_df["date"].max().date()),
            "rows": int(len(test_df)),
        },
        "testMetrics": test_metrics,
        "baselineComparison": {
            "seasonalNaive7": naive_metrics,
            "movingAverage7": ma_metrics,
        },
        "residualStd": round(residual_std, 3),
        "featureCount": len(FEATURE_COLUMNS),
        "features": FEATURE_COLUMNS,
        "featureNames": FEATURE_COLUMNS,
        "topFeatures": [{"feature": f, "importance": int(imp)} for f, imp in feat_imp],
    }

    shutil.copy2(EXP_MODEL_PATH, MODEL_PATH)
    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(REPORTS_DIR / "evaluation_report.json", "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print("Promoted v1.2.0-lgb to:", MODEL_PATH)
    print("Test Metrics:", test_metrics, "Residual Std (kg):", round(residual_std, 3))


if __name__ == "__main__":
    build_and_promote()
