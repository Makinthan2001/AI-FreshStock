# AI FreshStock — ML Forecasting Service

Python FastAPI machine learning inference service for day-ahead demand forecasting.

## Specifications
- Python 3.11+
- FastAPI 0.143.3
- LightGBM 4.7.0 / XGBoost 3.4.1
- scikit-learn 1.9.1, pandas 3.0.6
- SHAP 0.54.1 (explainability)

## Notes
- Integrated during Phase 10 (Existing Dataset Integration & ML Service).
- Strictly read-only on the source dataset (`data/source/`). Never overwrites source files.
- Exposes `POST /v1/predict` and `GET /health` authenticated via internal `X-Internal-Key`.
