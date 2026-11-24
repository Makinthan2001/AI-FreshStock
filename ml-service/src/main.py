import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router
from .model_loader import ModelService

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Load ML Model into memory
    logger.info("Initializing AI FreshStock ML Service...")
    ms = ModelService.get_instance()
    if ms.is_loaded:
        logger.info(f"Model {ms.model_version} loaded successfully on startup.")
    else:
        logger.warning("ML Service started, but model artifact is not loaded.")
    yield
    # Shutdown
    logger.info("Shutting down AI FreshStock ML Service.")


app = FastAPI(
    title="AI FreshStock ML Forecasting Service",
    description="FastAPI microservice for day-ahead fresh produce demand forecasting, shelf-life replenishment, and profit simulations.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(router)
