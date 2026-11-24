import numpy as np
from typing import Dict


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    """
    Computes standard demand forecasting metrics:
    - MAE: Mean Absolute Error (kg)
    - RMSE: Root Mean Squared Error (kg)
    - WAPE: Weighted Absolute Percentage Error (%)
    """
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)

    # Ensure predictions are non-negative for physical demand
    y_pred = np.clip(y_pred, a_min=0, a_max=None)

    mae = float(np.mean(np.abs(y_true - y_pred)))
    rmse = float(np.sqrt(np.mean((y_true - y_pred) ** 2)))
    sum_true = float(np.sum(y_true))
    wape = float((np.sum(np.abs(y_true - y_pred)) / sum_true * 100.0)) if sum_true > 0 else 0.0

    return {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "wape": round(wape, 2),
    }
