import os
from pathlib import Path

# Base ml-service directory
BASE_DIR = Path(__file__).resolve().parent.parent

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "CHANGE_ME_INTERNAL_ML_SECRET_KEY")
PORT = int(os.getenv("PORT", "8000"))
HOST = os.getenv("HOST", "0.0.0.0")

DATA_SOURCE_DIR = BASE_DIR / os.getenv("DATA_SOURCE_DIR", "data/source")
DATA_COMBINED_DIR = BASE_DIR / "data" / "experiments" / "2024_2025_combined"
DATA_PROCESSED_DIR = BASE_DIR / os.getenv("DATA_PROCESSED_DIR", "data/processed")
MODELS_DIR = BASE_DIR / os.getenv("MODELS_DIR", "models")
REPORTS_DIR = BASE_DIR / "reports"

MODEL_PATH = MODELS_DIR / "model.joblib"
METADATA_PATH = MODELS_DIR / "metadata.json"
FEATURE_MATRIX_PATH = DATA_PROCESSED_DIR / "feature_matrix.csv"

SEED = int(os.getenv("SEED", "42"))
MODEL_VERSION = "v1.2.0-lgb"
