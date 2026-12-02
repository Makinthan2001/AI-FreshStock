"""
Computes validation-only Log-Space Split Conformal calibration quantile (q95)
for the already-trained v1.2.0-lgb model and updates metadata.json + evaluation_report.json
without modifying model weights, testMetrics, or training/test data.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
import joblib
import numpy as np

ML_ROOT = Path(__file__).resolve().parent.parent
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from src.config import DATA_COMBINED_DIR, METADATA_PATH, MODEL_PATH, REPORTS_DIR
from src.features.pipeline import FEATURE_COLUMNS, TARGET_COLUMN, build_feature_matrix


def calibrate():
    assert MODEL_PATH.exists(), f"Missing production model: {MODEL_PATH}"
    assert METADATA_PATH.exists(), f"Missing production metadata: {METADATA_PATH}"

    model = joblib.load(MODEL_PATH)
    df = build_feature_matrix(DATA_COMBINED_DIR)

    # Strictly chronological validation split ONLY (no train, no test)
    val_df = df[(df["date"] >= "2025-10-01") & (df["date"] < "2025-11-16")].copy()
    n_val = len(val_df)
    assert n_val == 690, f"Expected 690 validation rows, got {n_val}"

    raw_val_pred = model.predict(val_df[FEATURE_COLUMNS])
    y_val_log = np.log1p(val_df[TARGET_COLUMN].values)
    scores = np.abs(y_val_log - raw_val_pred)

    alpha = 0.05
    q_level = min(1.0, float(np.ceil((n_val + 1) * (1.0 - alpha)) / n_val))
    q95 = round(float(np.quantile(scores, q_level, method="higher")), 4)

    with open(METADATA_PATH, "r", encoding="utf-8") as f:
        metadata = json.load(f)

    metadata["calibration_method"] = "split_conformal"
    metadata["calibration_version"] = "split-conformal-log-v1"
    metadata["calibration_split"] = "2025-10-01..2025-11-15"
    metadata["calibration_sample_count"] = int(n_val)
    metadata["calibration_quantile"] = q95
    metadata["nominal_coverage"] = 0.95
    metadata["calibration_target_space"] = "log1p"
    metadata["calibration_created_at"] = datetime.now(timezone.utc).isoformat()

    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    eval_path = REPORTS_DIR / "evaluation_report.json"
    with open(eval_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(
        f"Updated calibration metadata: method={metadata['calibration_method']}, "
        f"version={metadata['calibration_version']}, n_val={n_val}, q95={q95}"
    )


if __name__ == "__main__":
    calibrate()
