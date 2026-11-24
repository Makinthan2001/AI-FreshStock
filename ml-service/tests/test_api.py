import pytest
from fastapi.testclient import TestClient

from src.config import INTERNAL_API_KEY
from src.main import app

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-Key": INTERNAL_API_KEY}


def test_health_check_public():
    """Health check must be accessible without authentication."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["modelLoaded"] is True
    assert "modelVersion" in data
    assert data["featuresCount"] == 24


def test_predict_requires_internal_key():
    """Predict endpoint must return 401 if X-Internal-Key is missing or invalid."""
    payload = {"productId": "P001", "targetDate": "2025-12-01"}

    # Missing header
    res_no_auth = client.post("/v1/predict", json=payload)
    assert res_no_auth.status_code == 401

    # Invalid header
    res_bad_auth = client.post(
        "/v1/predict", json=payload, headers={"X-Internal-Key": "WRONG_KEY"}
    )
    assert res_bad_auth.status_code == 401


def test_predict_single_product_success():
    """Generates day-ahead forecast with valid prediction intervals."""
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
    assert data["forecastedQtyKg"] > 0
    assert data["lowerBoundKg"] <= data["forecastedQtyKg"]
    assert data["upperBoundKg"] >= data["forecastedQtyKg"]
    assert data["confidence"] == 0.95
    assert data["modelVersion"] == "v1.0.0-lgb"


def test_predict_batch_success():
    """Batch prediction handles multiple produce items in one round-trip."""
    payload = {
        "items": [
            {"productId": "P001", "targetDate": "2025-12-05"},
            {"productId": "P002", "targetDate": "2025-12-05"},
            {"productId": "P003", "targetDate": "2025-12-05"},
        ]
    }
    response = client.post("/v1/predict/batch", json=payload, headers=AUTH_HEADERS)
    assert response.status_code == 200
    data = response.json()

    assert data["count"] == 3
    assert len(data["items"]) == 3
    assert data["modelVersion"] == "v1.0.0-lgb"

    for item in data["items"]:
        assert item["forecastedQtyKg"] >= 0
        assert item["lowerBoundKg"] >= 0
        assert item["upperBoundKg"] >= item["forecastedQtyKg"]


def test_evaluation_metrics_endpoint():
    """Retrieves verified test metrics and baseline comparisons."""
    response = client.get("/v1/evaluation", headers=AUTH_HEADERS)
    assert response.status_code == 200
    data = response.json()

    assert "testMetrics" in data
    assert "mae" in data["testMetrics"]
    assert "rmse" in data["testMetrics"]
    assert "wape" in data["testMetrics"]

    assert "baselineComparison" in data
    assert "seasonalNaive7" in data["baselineComparison"]
    assert "movingAverage7" in data["baselineComparison"]

    # Verify LightGBM WAPE is superior to both naive baselines
    lgb_wape = data["testMetrics"]["wape"]
    naive_wape = data["baselineComparison"]["seasonalNaive7"]["wape"]
    ma_wape = data["baselineComparison"]["movingAverage7"]["wape"]
    assert lgb_wape < naive_wape, f"LightGBM ({lgb_wape}%) did not beat Seasonal Naive ({naive_wape}%)"
    assert lgb_wape < ma_wape, f"LightGBM ({lgb_wape}%) did not beat Moving Average ({ma_wape}%)"
