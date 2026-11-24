import sys
from pathlib import Path

# Add ml-service to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.model_loader import ModelService
from src.schemas import PredictRequest

def main():
    print("Testing ML inference for all 15 products P001..P015 with LightGBM model...")
    ms = ModelService.get_instance()
    print(f"Model loaded: {ms.is_loaded}, Model Version: {ms.model_version}")

    products = [
        ("P001", "Tomato", 340.0),
        ("P002", "Carrot", 390.0),
        ("P003", "Red onion", 420.0),
        ("P004", "Potato", 360.0),
        ("P005", "Cabbage", 270.0),
        ("P006", "Beans", 480.0),
        ("P007", "Brinjal", 340.0),
        ("P008", "Green chilli", 680.0),
        ("P009", "Cucumber", 230.0),
        ("P010", "Pumpkin", 210.0),
        ("P011", "Beetroot", 340.0),
        ("P012", "Ladies' fingers", 370.0),
        ("P013", "Leeks", 430.0),
        ("P014", "Capsicum", 780.0),
        ("P015", "Cauliflower", 620.0),
    ]

    print("\n---------------------------------------------------------------------------------")
    print(f"{'Code':<6} | {'Vegetable':<16} | {'Target Date':<12} | {'Selling Price':<14} | {'Predicted (kg)':<14} | {'95% CI (kg)':<16}")
    print("---------------------------------------------------------------------------------")

    for pid, name, price in products:
        req = PredictRequest(
            productId=pid,
            targetDate="2026-01-01",
            sellingPrice=price,
            isPromotion=False,
        )
        res = ms.predict_one(req)
        ci_str = f"[{res.lowerBoundKg}, {res.upperBoundKg}]"
        print(f"{res.productId:<6} | {name:<16} | {res.targetDate:<12} | Rs. {price:<10.2f} | {res.forecastedQtyKg:<14.3f} | {ci_str:<16}")

    print("---------------------------------------------------------------------------------")
    print("All 15 products successfully predicted with 0 errors!")

if __name__ == "__main__":
    main()
