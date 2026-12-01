import json
import logging
from pathlib import Path
from typing import Dict, List, Optional
import joblib
import numpy as np
import pandas as pd

from .config import (
    DATA_SOURCE_DIR,
    FEATURE_MATRIX_PATH,
    MODEL_PATH,
    METADATA_PATH,
    MODEL_VERSION,
)
from .features.pipeline import (
    FEATURE_COLUMNS,
    extract_single_feature_vector,
    load_raw_data,
)
from .schemas import (
    ExplainResponse,
    FeatureContribution,
    GlobalExplainResponse,
    GlobalFeatureImportanceItem,
    PredictRequest,
    PredictResponse,
)

logger = logging.getLogger(__name__)

FEATURE_LABELS: Dict[str, str] = {
    "product_idx": "Vegetable Product Category",
    "day_of_week": "Day of the Week",
    "day_of_month": "Day of the Month",
    "month": "Month of the Year",
    "day_of_year": "Seasonal Day of Year",
    "is_weekend": "Weekend Indicator",
    "is_holiday": "Public Holiday Indicator",
    "temperature_c": "Temperature (°C)",
    "rainfall_mm": "Rainfall (mm)",
    "humidity_percent": "Humidity (%)",
    "is_rainy": "Rainy Weather Indicator",
    "selling_price_per_kg": "Selling Price (LKR/kg)",
    "wholesale_price_per_kg": "Wholesale Market Price (LKR/kg)",
    "price_ratio": "Retail-to-Wholesale Price Ratio",
    "promotion_active": "Active Promotion",
    "lag_1": "Yesterday's Sales (Lag 1)",
    "lag_2": "Sales 2 Days Ago (Lag 2)",
    "lag_7": "Sales Same Day Last Week (Lag 7)",
    "lag_14": "Sales 2 Weeks Ago (Lag 14)",
    "lag_28": "Sales 4 Weeks Ago (Lag 28)",
    "rolling_mean_7": "7-Day Average Sales",
    "rolling_std_7": "7-Day Sales Volatility",
    "rolling_mean_14": "14-Day Average Sales",
    "rolling_mean_28": "28-Day Average Sales",
}

NON_CAUSAL_NOTICE = (
    "Feature contributions explain how the LightGBM model weighted historical inputs for this prediction. "
    "They are statistical associations, not proof of real-world causation."
)


class ModelService:
    _instance: Optional["ModelService"] = None

    def __init__(self):
        self.model = None
        self.metadata: Dict = {}
        self.raw_data: Dict[str, pd.DataFrame] = {}
        self.residual_std: float = 3.94
        self.model_version: str = MODEL_VERSION
        self.is_loaded: bool = False

    @classmethod
    def get_instance(cls) -> "ModelService":
        if cls._instance is None:
            cls._instance = cls()
            cls._instance.load()
        return cls._instance

    def load(self):
        """Loads model artifact, metadata, and historical reference datasets."""
        try:
            logger.info(f"Loading ML model from {MODEL_PATH}...")
            if MODEL_PATH.exists():
                self.model = joblib.load(MODEL_PATH)
                logger.info("ML model successfully loaded into memory.")
            else:
                logger.warning(f"Model file {MODEL_PATH} not found!")

            if METADATA_PATH.exists():
                with open(METADATA_PATH, "r", encoding="utf-8") as f:
                    self.metadata = json.load(f)
                    self.residual_std = float(self.metadata.get("residualStd", 3.94))
                    self.model_version = self.metadata.get("modelVersion", MODEL_VERSION)
                logger.info(f"Metadata loaded: version={self.model_version}, residual_std={self.residual_std}")

            logger.info("Loading reference raw datasets for feature extraction...")
            self.raw_data = load_raw_data(DATA_SOURCE_DIR)
            self.is_loaded = self.model is not None

        except Exception as e:
            logger.error(f"Error loading model artifacts: {e}", exc_info=True)
            self.is_loaded = False

    def predict_one(self, req: PredictRequest) -> PredictResponse:
        """Generates a day-ahead point forecast and 95% confidence bounds."""
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not loaded")

        features_df = extract_single_feature_vector(
            product_id=req.productId,
            target_date_str=req.targetDate,
            history_df=self.raw_data["daily_demand"],
            products_df=self.raw_data["products"],
            weather_df=self.raw_data["weather"],
            market_df=self.raw_data["market_prices"],
            holidays_df=self.raw_data["holidays"],
            selling_price=req.sellingPrice,
            is_promotion=req.isPromotion,
            temperature=req.temperature,
            rainfall=req.rainfall,
            humidity=req.humidity,
        )

        pred_val = float(self.model.predict(features_df)[0])
        forecasted_qty = round(max(0.0, pred_val), 3)

        # 95% Prediction interval: ~ 1.96 * residual_std
        margin = 1.96 * self.residual_std
        lower_bound = round(max(0.0, forecasted_qty - margin), 3)
        upper_bound = round(forecasted_qty + margin, 3)

        return PredictResponse(
            productId=req.productId,
            targetDate=req.targetDate,
            forecastedQtyKg=forecasted_qty,
            lowerBoundKg=lower_bound,
            upperBoundKg=upper_bound,
            confidence=0.95,
            modelVersion=self.model_version,
        )

    def predict_batch(self, items: List[PredictRequest]) -> List[PredictResponse]:
        """Processes multiple prediction requests."""
        return [self.predict_one(req) for req in items]

    def explain_one(self, req: PredictRequest, top_n: int = 8) -> ExplainResponse:
        """
        Computes per-feature TreeSHAP contributions via LightGBM native pred_contrib=True.
        Falls back gracefully to global feature importances if pred_contrib is unavailable.
        """
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not loaded")

        features_df = extract_single_feature_vector(
            product_id=req.productId,
            target_date_str=req.targetDate,
            history_df=self.raw_data["daily_demand"],
            products_df=self.raw_data["products"],
            weather_df=self.raw_data["weather"],
            market_df=self.raw_data["market_prices"],
            holidays_df=self.raw_data["holidays"],
            selling_price=req.sellingPrice,
            is_promotion=req.isPromotion,
            temperature=req.temperature,
            rainfall=req.rainfall,
            humidity=req.humidity,
        )

        pred_val = float(self.model.predict(features_df)[0])
        forecasted_qty = round(max(0.0, pred_val), 3)

        contributions_list: List[FeatureContribution] = []
        base_value = forecasted_qty
        method = "LightGBM TreeSHAP (pred_contrib)"

        try:
            contrib_matrix = self.model.predict(features_df, pred_contrib=True)
            row_contribs = contrib_matrix[0]
            # Last element in LightGBM pred_contrib output is the expected base value
            base_value = round(float(row_contribs[-1]), 3)
            feature_contribs = row_contribs[:-1]

            for idx, col in enumerate(FEATURE_COLUMNS):
                c_val = float(feature_contribs[idx])
                f_val = float(features_df.iloc[0, idx])
                direction = "positive" if c_val > 0.01 else ("negative" if c_val < -0.01 else "neutral")
                contributions_list.append(
                    FeatureContribution(
                        feature=col,
                        label=FEATURE_LABELS.get(col, col),
                        value=round(f_val, 3),
                        contributionKg=round(c_val, 3),
                        direction=direction,
                    )
                )
            contributions_list.sort(key=lambda x: abs(x.contributionKg), reverse=True)
        except Exception as exc:
            logger.warning(f"TreeSHAP pred_contrib failed ({exc}); using global importance fallback.")
            method = "Global Feature Importance Fallback"
            importances = getattr(self.model, "feature_importances_", np.ones(len(FEATURE_COLUMNS)))
            total_imp = float(np.sum(importances)) or 1.0
            for idx, col in enumerate(FEATURE_COLUMNS):
                f_val = float(features_df.iloc[0, idx])
                imp_share = float(importances[idx]) / total_imp
                contributions_list.append(
                    FeatureContribution(
                        feature=col,
                        label=FEATURE_LABELS.get(col, col),
                        value=round(f_val, 3),
                        contributionKg=round(imp_share, 3),
                        direction="neutral",
                    )
                )
            contributions_list.sort(key=lambda x: abs(x.contributionKg), reverse=True)

        return ExplainResponse(
            productId=req.productId,
            targetDate=req.targetDate,
            forecastedQtyKg=forecasted_qty,
            baseValueKg=base_value,
            modelVersion=self.model_version,
            method=method,
            nonCausalNotice=NON_CAUSAL_NOTICE,
            topFeatures=contributions_list[:top_n],
        )

    def get_global_importance(self) -> GlobalExplainResponse:
        """Returns normalized global feature importance across the trained LightGBM model."""
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not loaded")

        importances = getattr(self.model, "feature_importances_", np.zeros(len(FEATURE_COLUMNS)))
        total_imp = float(np.sum(importances)) or 1.0

        items: List[GlobalFeatureImportanceItem] = []
        for idx, col in enumerate(FEATURE_COLUMNS):
            imp = float(importances[idx])
            items.append(
                GlobalFeatureImportanceItem(
                    feature=col,
                    label=FEATURE_LABELS.get(col, col),
                    importance=round(imp, 3),
                    sharePct=round((imp / total_imp) * 100.0, 2),
                )
            )
        items.sort(key=lambda x: x.importance, reverse=True)

        return GlobalExplainResponse(
            modelVersion=self.model_version,
            method="LightGBM Split Feature Importance",
            nonCausalNotice=NON_CAUSAL_NOTICE,
            features=items,
        )
