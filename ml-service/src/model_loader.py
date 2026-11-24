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
from .schemas import PredictRequest, PredictResponse

logger = logging.getLogger(__name__)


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
