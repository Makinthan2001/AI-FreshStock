import numpy as np
from fastapi.testclient import TestClient

from src.config import INTERNAL_API_KEY
from src.main import app

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-Key": INTERNAL_API_KEY}


def test_health_check_public():
    """Health check must be accessible without authentication and report v1.2.0-lgb with 37 features."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["modelLoaded"] is True
    assert data["modelVersion"] == "v1.2.0-lgb"
    assert data["featuresCount"] == 37


def test_predict_requires_internal_key():
    """Predict endpoint must return 401 if X-Internal-Key is missing or invalid."""
    payload = {"productId": "P001", "targetDate": "2025-12-01"}
    assert client.post("/v1/predict", json=payload).status_code == 401
    assert client.post("/v1/predict", json=payload, headers={"X-Internal-Key": "WRONG_KEY"}).status_code == 401


def test_predict_single_product_expm1_success():
    """Generates day-ahead forecast in kg (inverse-transformed via expm1) with valid 95% intervals."""
    payload = {
        "productId": "P001",
        "targetDate": "2025-12-01",
        "sellingPrice": 340.0,
        "isPromotion": False,
        "temperature": 27.5,
        "rainfall": 0.0,
        "humidity": 74.0,
    }
    response = client.post("/v1/predict", json=payload, headers=AUTH_HEADERS)
    assert response.status_code == 200
    data = response.json()

    assert data["productId"] == "P001"
    assert data["targetDate"] == "2025-12-01"
    assert np.isfinite(data["forecastedQtyKg"])
    # Verify expm1 produced real kg scale (> 10 kg for Tomato, not log1p ~3.5)
    assert 10.0 <= data["forecastedQtyKg"] <= 150.0
    assert 0.0 <= data["lowerBoundKg"] <= data["forecastedQtyKg"]
    assert data["upperBoundKg"] >= data["forecastedQtyKg"]
    assert data["confidence"] == 0.95
    assert data["modelVersion"] == "v1.2.0-lgb"


def test_predict_batch_success():
    """Batch prediction handles multiple produce items including future post-2025 dates safely."""
    payload = {
        "items": [
            {"productId": "P001", "targetDate": "2025-12-05"},
            {"productId": "P002", "targetDate": "2025-12-05"},
            {"productId": "P003", "targetDate": "2026-12-02"},
        ]
    }
    response = client.post("/v1/predict/batch", json=payload, headers=AUTH_HEADERS)
    assert response.status_code == 200
    data = response.json()

    assert data["count"] == 3
    assert len(data["items"]) == 3
    assert data["modelVersion"] == "v1.2.0-lgb"

    for item in data["items"]:
        assert np.isfinite(item["forecastedQtyKg"])
        assert item["forecastedQtyKg"] >= 0
        assert item["lowerBoundKg"] >= 0
        assert item["upperBoundKg"] >= item["forecastedQtyKg"]


def test_evaluation_metrics_endpoint():
    """Retrieves verified v1.2.0-lgb test metrics and baseline comparisons."""
    response = client.get("/v1/evaluation", headers=AUTH_HEADERS)
    assert response.status_code == 200
    data = response.json()

    assert data["modelVersion"] == "v1.2.0-lgb"
    assert data["featureCount"] == 37
    assert "testMetrics" in data
    assert "baselineComparison" in data
    assert "seasonalNaive7" in data["baselineComparison"]
    assert "movingAverage7" in data["baselineComparison"]

    lgb_wape = data["testMetrics"]["wape"]
    assert lgb_wape < data["baselineComparison"]["seasonalNaive7"]["wape"]
    assert lgb_wape < data["baselineComparison"]["movingAverage7"]["wape"]


def test_explain_requires_internal_key():
    """Explain endpoint must return 401 without valid X-Internal-Key."""
    assert client.post("/v1/explain", json={"productId": "P001", "targetDate": "2025-12-01"}).status_code == 401


def test_explain_single_prediction_treeshap_kg_mapping():
    """Returns TreeSHAP contributions mapped cleanly from log1p space to kg with non-causal notice."""
    payload = {"productId": "P001", "targetDate": "2025-12-01", "sellingPrice": 340.0}
    res = client.post("/v1/explain", json=payload, headers=AUTH_HEADERS)
    assert res.status_code == 200
    data = res.json()

    assert data["productId"] == "P001"
    assert data["modelVersion"] == "v1.2.0-lgb"
    assert "log1p" in data["method"].lower()
    assert "log1p" in data["nonCausalNotice"].lower()
    assert "non-causal" in data["nonCausalNotice"].lower() or "causation" in data["nonCausalNotice"].lower()
    assert len(data["topFeatures"]) > 0
    first = data["topFeatures"][0]
    assert "feature" in first and "label" in first and "contributionKg" in first
    assert first["direction"] in ("positive", "negative", "neutral")


def test_explain_global_importance_success():
    """Returns normalized global feature importances across all 37 features."""
    res = client.get("/v1/explain/global", headers=AUTH_HEADERS)
    assert res.status_code == 200
    data = res.json()

    assert data["modelVersion"] == "v1.2.0-lgb"
    assert len(data["features"]) == 37
    total_share = sum(f["sharePct"] for f in data["features"])
    assert 99.0 <= total_share <= 101.0


def test_health_reports_conformal_calibration():
    """Health endpoint exposes loaded log-space split conformal metadata."""
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["calibrationVersion"] == "split-conformal-log-v1"
    assert data["calibrationQuantile"] == 0.297


def test_conformal_bounds_expm1_asymmetric_low_and_high_demand():
    """Low- and high-demand products use proportional log-space expm1 conformal bounds."""
    low_req = {"productId": "P015", "targetDate": "2026-12-04", "sellingPrice": 320.0}
    high_req = {"productId": "P001", "targetDate": "2026-12-04", "sellingPrice": 340.0}

    low = client.post("/v1/predict", json=low_req, headers=AUTH_HEADERS).json()
    high = client.post("/v1/predict", json=high_req, headers=AUTH_HEADERS).json()

    assert low["calibrationVersion"] == "split-conformal-log-v1"
    assert high["calibrationVersion"] == "split-conformal-log-v1"
    assert 0.0 <= low["lowerBoundKg"] <= low["forecastedQtyKg"] <= low["upperBoundKg"]
    assert 0.0 <= high["lowerBoundKg"] <= high["forecastedQtyKg"] <= high["upperBoundKg"]

    low_width = low["upperBoundKg"] - low["lowerBoundKg"]
    high_width = high["upperBoundKg"] - high["lowerBoundKg"]
    # Low-demand width is much narrower than old 13.814 kg global margin, and scales with demand
    assert low_width < 8.0
    assert high_width > low_width
    # Log-space expm1 interval is right-skewed (upper margin > lower margin)
    assert (high["upperBoundKg"] - high["forecastedQtyKg"]) > (high["forecastedQtyKg"] - high["lowerBoundKg"])


def test_batch_and_single_prediction_and_bounds_identical_and_deterministic():
    """Single and batch predictions return identical deterministic point values and bounds."""
    req1 = {"productId": "P006", "targetDate": "2026-12-04", "sellingPrice": 420.0}
    req2 = {"productId": "P015", "targetDate": "2026-12-04", "sellingPrice": 320.0}

    s1_a = client.post("/v1/predict", json=req1, headers=AUTH_HEADERS).json()
    s1_b = client.post("/v1/predict", json=req1, headers=AUTH_HEADERS).json()
    s2 = client.post("/v1/predict", json=req2, headers=AUTH_HEADERS).json()
    batch = client.post("/v1/predict/batch", json={"items": [req1, req2]}, headers=AUTH_HEADERS).json()

    assert s1_a == s1_b
    b1, b2 = batch["items"]
    for k in ("forecastedQtyKg", "lowerBoundKg", "upperBoundKg", "modelVersion", "calibrationVersion"):
        assert b1[k] == s1_a[k]
        assert b2[k] == s2[k]


def test_missing_or_invalid_calibration_metadata_falls_back_safely():
    """Invalid or missing calibration_quantile falls back to 1.96 * residual_std without crashing."""
    from src.model_loader import ModelService

    ms = ModelService.get_instance()
    orig_q = ms.calibration_quantile
    try:
        ms._load_calibration_metadata({"calibration_quantile": -1.0, "calibration_method": "split_conformal"})
        assert ms.calibration_quantile is None
        lo, hi = ms._compute_bounds(raw_pred=np.log1p(10.0), forecasted_qty=10.0)
        assert lo == round(max(0.0, 10.0 - 1.96 * ms.residual_std), 3)
        assert hi == round(10.0 + 1.96 * ms.residual_std, 3)

        ms._load_calibration_metadata({"calibration_quantile": "bad-value"})
        assert ms.calibration_quantile is None
    finally:
        ms._load_calibration_metadata(ms.metadata)
        assert ms.calibration_quantile == orig_q
