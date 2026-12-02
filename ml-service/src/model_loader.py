import json
import logging
from typing import Dict, List, Optional, Tuple
import joblib
import numpy as np
import pandas as pd

from .config import (
    DATA_COMBINED_DIR,
    DATA_SOURCE_DIR,
    MODEL_PATH,
    METADATA_PATH,
    MODEL_VERSION,
)
from .features.pipeline import (
    FEATURE_COLUMNS,
    extract_single_feature_vector_cached,
    load_raw_data,
    prepare_reference_cache,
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
    "holiday_type": "Holiday Event Type",
    "is_pre_holiday": "Day Before Holiday",
    "is_post_holiday": "Day After Holiday",
    "holiday_x_promo": "Holiday & Promotion Overlap",
    "dow_sin": "Day-of-Week Cycle (Sin)",
    "dow_cos": "Day-of-Week Cycle (Cos)",
    "month_sin": "Month Seasonality (Sin)",
    "month_cos": "Month Seasonality (Cos)",
    "doy_sin": "Annual Seasonality (Sin)",
    "doy_cos": "Annual Seasonality (Cos)",
    "temperature_c": "Temperature (°C)",
    "rainfall_mm": "Rainfall (mm)",
    "humidity_percent": "Humidity (%)",
    "is_rainy": "Rainy Weather Indicator",
    "selling_price_per_kg": "Selling Price (LKR/kg)",
    "wholesale_price_per_kg": "Wholesale Market Price (LKR/kg)",
    "price_ratio": "Retail-to-Wholesale Price Ratio",
    "price_change_7d": "7-Day Price Change (%)",
    "promotion_active": "Active Promotion",
    "lag_1": "Yesterday's Sales (Lag 1)",
    "lag_2": "Sales 2 Days Ago (Lag 2)",
    "lag_3": "Sales 3 Days Ago (Lag 3)",
    "lag_7": "Sales Same Day Last Week (Lag 7)",
    "lag_14": "Sales 2 Weeks Ago (Lag 14)",
    "lag_28": "Sales 4 Weeks Ago (Lag 28)",
    "rolling_mean_7": "7-Day Average Sales",
    "rolling_std_7": "7-Day Sales Volatility",
    "rolling_mean_14": "14-Day Average Sales",
    "rolling_mean_28": "28-Day Average Sales",
    "ewm_mean_7": "7-Day Exponential Weighted Sales",
}

NON_CAUSAL_NOTICE = (
    "Feature contributions are computed via LightGBM TreeSHAP in log1p space and "
    "proportionally mapped to kg differences from baseline. They reflect statistical "
    "model associations, not real-world causation."
)


class ModelService:
    _instance: Optional["ModelService"] = None

    def __init__(self):
        self.model = None
        self.metadata: Dict = {}
        self.raw_data: Dict[str, pd.DataFrame] = {}
        self.reference_cache: Optional[Dict] = None
        self.residual_std: float = 3.53
        self.model_version: str = MODEL_VERSION
        self.target_transformation: str = "raw"
        self.calibration_method: Optional[str] = None
        self.calibration_version: Optional[str] = None
        self.calibration_quantile: Optional[float] = None
        self.calibration_target_space: Optional[str] = None
        self.nominal_coverage: float = 0.95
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
                    self.residual_std = float(self.metadata.get("residualStd", 3.53))
                    self.model_version = self.metadata.get("modelVersion", MODEL_VERSION)
                    self.target_transformation = self.metadata.get("targetTransformation", "raw")
                    self._load_calibration_metadata(self.metadata)
                logger.info(
                    f"Metadata loaded: version={self.model_version}, "
                    f"targetTransform={self.target_transformation}, residual_std={self.residual_std}, "
                    f"calibration={self.calibration_version}, q={self.calibration_quantile}"
                )

            history_dir = DATA_COMBINED_DIR if DATA_COMBINED_DIR.exists() else DATA_SOURCE_DIR
            logger.info(f"Loading reference datasets from {history_dir}...")
            self.raw_data = load_raw_data(history_dir)
            self.reference_cache = prepare_reference_cache(self.raw_data)
            self.is_loaded = self.model is not None

        except Exception as e:
            logger.error(f"Error loading model artifacts: {e}", exc_info=True)
            self.is_loaded = False

    def _load_calibration_metadata(self, meta: Dict) -> None:
        """Validates and loads conformal interval calibration metadata with safe fallback."""
        self.calibration_method = meta.get("calibration_method")
        self.calibration_version = meta.get("calibration_version")
        self.calibration_target_space = meta.get("calibration_target_space")
        raw_cov = meta.get("nominal_coverage", 0.95)
        try:
            cov_val = float(raw_cov)
            self.nominal_coverage = cov_val if 0.0 < cov_val < 1.0 else 0.95
        except (TypeError, ValueError):
            self.nominal_coverage = 0.95

        raw_q = meta.get("calibration_quantile")
        if raw_q is None:
            self.calibration_quantile = None
            return
        try:
            q_val = float(raw_q)
            if np.isfinite(q_val) and 0.0 < q_val < 5.0:
                self.calibration_quantile = q_val
            else:
                logger.warning(f"Invalid calibration_quantile={raw_q}; falling back to residualStd.")
                self.calibration_quantile = None
        except (TypeError, ValueError):
            logger.warning(f"Non-numeric calibration_quantile={raw_q}; falling back to residualStd.")
            self.calibration_quantile = None

    def _inverse_transform(self, raw_pred: float) -> float:
        """Applies inverse target transformation safely with finiteness and non-negativity guards."""
        if not np.isfinite(raw_pred):
            raise ValueError("Model produced a non-finite prediction")
        if self.target_transformation == "log1p":
            safe_log = min(raw_pred, 15.0)
            return float(max(0.0, np.expm1(safe_log)))
        return float(max(0.0, raw_pred))

    def _compute_bounds(self, raw_pred: float, forecasted_qty: float) -> Tuple[float, float]:
        """
        Computes lower and upper prediction interval bounds using validation-calibrated
        log-space split conformal prediction when available, with safe fallback to residual_std.
        """
        if (
            self.calibration_method == "split_conformal"
            and self.calibration_target_space == "log1p"
            and self.target_transformation == "log1p"
            and self.calibration_quantile is not None
            and np.isfinite(self.calibration_quantile)
            and self.calibration_quantile > 0.0
        ):
            q = float(self.calibration_quantile)
            lower_bound = round(self._inverse_transform(raw_pred - q), 3)
            upper_bound = round(self._inverse_transform(raw_pred + q), 3)
            lower_bound = min(lower_bound, forecasted_qty)
            upper_bound = max(upper_bound, forecasted_qty)
            return lower_bound, upper_bound

        margin = 1.96 * self.residual_std
        lower_bound = round(max(0.0, forecasted_qty - margin), 3)
        upper_bound = round(forecasted_qty + margin, 3)
        return lower_bound, upper_bound

    def predict_one(self, req: PredictRequest) -> PredictResponse:
        """Generates a day-ahead point forecast and 95% confidence bounds."""
        if not self.is_loaded or self.model is None or self.reference_cache is None:
            raise RuntimeError("Model is not loaded")

        features_df = extract_single_feature_vector_cached(
            cache=self.reference_cache,
            product_id=req.productId,
            target_date_str=req.targetDate,
            selling_price=req.sellingPrice,
            is_promotion=req.isPromotion,
            temperature=req.temperature,
            rainfall=req.rainfall,
            humidity=req.humidity,
        )

        raw_pred = float(self.model.predict(features_df)[0])
        forecasted_qty = round(self._inverse_transform(raw_pred), 3)
        lower_bound, upper_bound = self._compute_bounds(raw_pred, forecasted_qty)

        return PredictResponse(
            productId=req.productId,
            targetDate=req.targetDate,
            forecastedQtyKg=forecasted_qty,
            lowerBoundKg=lower_bound,
            upperBoundKg=upper_bound,
            confidence=self.nominal_coverage,
            modelVersion=self.model_version,
            calibrationVersion=self.calibration_version if self.calibration_quantile is not None else None,
        )

    def predict_batch(self, items: List[PredictRequest]) -> List[PredictResponse]:
        """
        Processes multiple prediction requests in a single vectorized LightGBM batch call,
        reusing the pre-parsed reference cache across all items.
        """
        if not self.is_loaded or self.model is None or self.reference_cache is None:
            raise RuntimeError("Model is not loaded")
        if not items:
            return []

        frames = [
            extract_single_feature_vector_cached(
                cache=self.reference_cache,
                product_id=req.productId,
                target_date_str=req.targetDate,
                selling_price=req.sellingPrice,
                is_promotion=req.isPromotion,
                temperature=req.temperature,
                rainfall=req.rainfall,
                humidity=req.humidity,
            )
            for req in items
        ]
        batch_df = pd.concat(frames, ignore_index=True)
        raw_preds = self.model.predict(batch_df)

        responses: List[PredictResponse] = []
        for req, raw_val in zip(items, raw_preds):
            raw_float = float(raw_val)
            forecasted_qty = round(self._inverse_transform(raw_float), 3)
            lower_bound, upper_bound = self._compute_bounds(raw_float, forecasted_qty)
            responses.append(
                PredictResponse(
                    productId=req.productId,
                    targetDate=req.targetDate,
                    forecastedQtyKg=forecasted_qty,
                    lowerBoundKg=lower_bound,
                    upperBoundKg=upper_bound,
                    confidence=self.nominal_coverage,
                    modelVersion=self.model_version,
                    calibrationVersion=self.calibration_version if self.calibration_quantile is not None else None,
                )
            )
        return responses

    def explain_one(self, req: PredictRequest, top_n: int = 8) -> ExplainResponse:
        """
        Computes per-feature TreeSHAP contributions via LightGBM pred_contrib=True.
        For log1p-trained models, log-space SHAP attributions are proportionally mapped
        to exact kg differences from the baseline (preserving additivity and direction).
        """
        if not self.is_loaded or self.model is None or self.reference_cache is None:
            raise RuntimeError("Model is not loaded")

        features_df = extract_single_feature_vector_cached(
            cache=self.reference_cache,
            product_id=req.productId,
            target_date_str=req.targetDate,
            selling_price=req.sellingPrice,
            is_promotion=req.isPromotion,
            temperature=req.temperature,
            rainfall=req.rainfall,
            humidity=req.humidity,
        )

        raw_pred = float(self.model.predict(features_df)[0])
        forecasted_qty = round(self._inverse_transform(raw_pred), 3)

        contributions_list: List[FeatureContribution] = []
        base_value_kg = forecasted_qty
        is_log1p = self.target_transformation == "log1p"
        method = (
            "LightGBM TreeSHAP (log1p-to-kg proportional attribution)"
            if is_log1p
            else "LightGBM TreeSHAP (pred_contrib)"
        )

        try:
            contrib_matrix = self.model.predict(features_df, pred_contrib=True)
            row_contribs = contrib_matrix[0]
            raw_base = float(row_contribs[-1])
            feature_contribs = row_contribs[:-1]

            if is_log1p:
                base_value_kg = round(self._inverse_transform(raw_base), 3)
                delta_log = float(np.sum(feature_contribs))
                delta_kg = forecasted_qty - base_value_kg
                scale = (delta_kg / delta_log) if abs(delta_log) > 1e-9 else 0.0
            else:
                base_value_kg = round(max(0.0, raw_base), 3)
                scale = 1.0

            for idx, col in enumerate(FEATURE_COLUMNS):
                c_raw = float(feature_contribs[idx])
                c_kg = c_raw * scale if abs(scale) > 0 else 0.0
                f_val = float(features_df.iloc[0, idx])
                direction = "positive" if c_kg > 0.01 else ("negative" if c_kg < -0.01 else "neutral")
                contributions_list.append(
                    FeatureContribution(
                        feature=col,
                        label=FEATURE_LABELS.get(col, col),
                        value=round(f_val, 3),
                        contributionKg=round(c_kg, 3),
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
            baseValueKg=base_value_kg,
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
