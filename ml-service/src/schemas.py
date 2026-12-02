from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    productId: str = Field(..., description="Vegetable product code, e.g. P001")
    targetDate: str = Field(..., description="Target forecast date (YYYY-MM-DD)")
    sellingPrice: Optional[float] = Field(None, ge=0, description="Optional projected selling price per kg")
    isPromotion: Optional[bool] = Field(None, description="Optional flag if promo active on target date")
    temperature: Optional[float] = Field(None, description="Optional temperature in Celsius")
    rainfall: Optional[float] = Field(None, ge=0, description="Optional rainfall in mm")
    humidity: Optional[float] = Field(None, ge=0, le=100, description="Optional humidity percentage")


class PredictResponse(BaseModel):
    productId: str
    targetDate: str
    forecastedQtyKg: float = Field(..., ge=0, description="Day-ahead predicted demand in kg")
    lowerBoundKg: float = Field(..., ge=0, description="Lower prediction interval bound in kg")
    upperBoundKg: float = Field(..., ge=0, description="Upper prediction interval bound in kg")
    confidence: float = Field(0.95, description="Prediction interval confidence level")
    modelVersion: str = Field(..., description="Model identifier version string")
    calibrationVersion: Optional[str] = Field(None, description="Prediction interval calibration version")


class BatchPredictRequest(BaseModel):
    items: List[PredictRequest] = Field(..., min_length=1, max_length=100)


class BatchPredictResponse(BaseModel):
    items: List[PredictResponse]
    modelVersion: str
    count: int


class HealthResponse(BaseModel):
    status: str = "healthy"
    modelVersion: str
    modelLoaded: bool
    featuresCount: int
    calibrationVersion: Optional[str] = None
    calibrationQuantile: Optional[float] = None


class MetricDetails(BaseModel):
    mae: float
    rmse: float
    wape: float


class EvaluationMetricsResponse(BaseModel):
    modelVersion: str
    trainDates: Dict[str, Any]
    testDates: Dict[str, Any]
    testMetrics: MetricDetails
    baselineComparison: Dict[str, MetricDetails]
    featureCount: int
    features: List[str]


class FeatureContribution(BaseModel):
    feature: str
    label: str
    value: float
    contributionKg: float
    direction: str


class ExplainResponse(BaseModel):
    productId: str
    targetDate: str
    forecastedQtyKg: float = Field(..., ge=0)
    baseValueKg: float
    modelVersion: str
    method: str
    nonCausalNotice: str
    topFeatures: List[FeatureContribution]


class GlobalFeatureImportanceItem(BaseModel):
    feature: str
    label: str
    importance: float
    sharePct: float


class GlobalExplainResponse(BaseModel):
    modelVersion: str
    method: str
    nonCausalNotice: str
    features: List[GlobalFeatureImportanceItem]
