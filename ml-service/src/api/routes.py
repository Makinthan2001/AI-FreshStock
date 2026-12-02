from fastapi import APIRouter, Depends, HTTPException, status
from ..features.pipeline import FEATURE_COLUMNS
from ..model_loader import ModelService
from ..schemas import (
    BatchPredictRequest,
    BatchPredictResponse,
    EvaluationMetricsResponse,
    ExplainResponse,
    GlobalExplainResponse,
    HealthResponse,
    MetricDetails,
    PredictRequest,
    PredictResponse,
)
from .deps import verify_internal_key

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """
    Public health check endpoint for monitoring and container readiness.
    Does not require internal authentication.
    """
    ms = ModelService.get_instance()
    return HealthResponse(
        status="healthy" if ms.is_loaded else "degraded",
        modelVersion=ms.model_version,
        modelLoaded=ms.is_loaded,
        featuresCount=len(FEATURE_COLUMNS),
        calibrationVersion=ms.calibration_version,
        calibrationQuantile=ms.calibration_quantile,
    )


@router.post(
    "/v1/predict",
    response_model=PredictResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def predict_demand(request: PredictRequest):
    """
    Day-ahead unconstrained demand forecast for a single vegetable SKU.
    Includes 95% confidence interval bounds and model version.
    """
    ms = ModelService.get_instance()
    try:
        return ms.predict_one(request)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference failure: {str(e)}",
        )


@router.post(
    "/v1/predict/batch",
    response_model=BatchPredictResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def predict_demand_batch(request: BatchPredictRequest):
    """
    Batch day-ahead demand predictions for multiple products.
    """
    ms = ModelService.get_instance()
    try:
        results = ms.predict_batch(request.items)
        return BatchPredictResponse(
            items=results,
            modelVersion=ms.model_version,
            count=len(results),
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Batch inference failure: {str(e)}",
        )


@router.get(
    "/v1/evaluation",
    response_model=EvaluationMetricsResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def get_evaluation_metrics():
    """
    Returns verified, un-fabricated test-set evaluation metrics (MAE, RMSE, WAPE)
    and comparisons against 7-day Seasonal Naive and Moving Average baselines.
    """
    ms = ModelService.get_instance()
    meta = ms.metadata

    if not meta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model evaluation metadata is not available",
        )

    return EvaluationMetricsResponse(
        modelVersion=meta.get("modelVersion", ms.model_version),
        trainDates=meta.get("trainDates", {}),
        testDates=meta.get("testDates", {}),
        testMetrics=MetricDetails(**meta.get("testMetrics", {})),
        baselineComparison={
            k: MetricDetails(**v)
            for k, v in meta.get("baselineComparison", {}).items()
        },
        featureCount=meta.get("featureCount", len(FEATURE_COLUMNS)),
        features=meta.get("features", FEATURE_COLUMNS),
    )


@router.post(
    "/v1/explain",
    response_model=ExplainResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def explain_prediction(request: PredictRequest):
    """
    Explains a single day-ahead demand prediction using LightGBM TreeSHAP feature contributions.
    Labelled strictly non-causal (FR-056).
    """
    ms = ModelService.get_instance()
    try:
        return ms.explain_one(request)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Explainability failure: {str(e)}",
        )


@router.get(
    "/v1/explain/global",
    response_model=GlobalExplainResponse,
    dependencies=[Depends(verify_internal_key)],
)
async def explain_global():
    """
    Returns global feature importance rankings for the trained demand model.
    """
    ms = ModelService.get_instance()
    try:
        return ms.get_global_importance()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Global explainability failure: {str(e)}",
        )
