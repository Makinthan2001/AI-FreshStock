import json
from datetime import datetime
from pathlib import Path
import pandas as pd

ML_ROOT = Path(__file__).resolve().parent.parent
D24 = ML_ROOT / "2024_dataset" / "SYNTHETIC_DATASET_2024" / "SYNTHETIC_DATASET_2024" / "01_RAW_DATA"
D25 = ML_ROOT / "data" / "source"
OUT_DIR = ML_ROOT / "data" / "experiments" / "2024_2025_combined"


def build_combined_dataset():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Products (identical 15 rows; verify and copy canonical table)
    pr24 = pd.read_csv(D24 / "products.csv").sort_values("product_id").reset_index(drop=True)
    pr25 = pd.read_csv(D25 / "products.csv").sort_values("product_id").reset_index(drop=True)
    assert list(pr24["product_id"]) == list(pr25["product_id"]), "Product IDs mismatch"
    assert list(pr24["product_name"]) == list(pr25["product_name"]), "Product names mismatch"
    pr25.to_csv(OUT_DIR / "products.csv", index=False)

    # 2. Time-series / event tables to concatenate chronologically
    concat_tables = {
        "daily_demand.csv": ["date", "product_id"],
        "weather.csv": ["date"],
        "market_prices.csv": ["date", "product_id"],
        "holidays.csv": ["date", "event_name"],
        "promotions.csv": ["start_date", "product_id", "promotion_id"],
        "inventory_daily.csv": ["date", "product_id"],
        "inventory_batches.csv": ["received_date", "batch_id"],
        "purchases.csv": ["order_date", "purchase_id"],
        "wastage.csv": ["date", "wastage_id"],
    }

    table_stats = {"products.csv": {"rows_2024": len(pr24), "rows_2025": len(pr25), "rows_combined": len(pr25)}}

    for fname, sort_cols in concat_tables.items():
        df24 = pd.read_csv(D24 / fname)
        df25 = pd.read_csv(D25 / fname)
        assert list(df24.columns) == list(df25.columns), f"Schema mismatch in {fname}"

        df24["source_year"] = 2024
        df25["source_year"] = 2025
        combined = pd.concat([df24, df25], ignore_index=True)

        # Prefix IDs if needed? Check if batch_id / purchase_id / wastage_id / promotion_id collide across years
        if fname == "daily_demand.csv":
            assert combined.duplicated(subset=["date", "product_id"]).sum() == 0, "Duplicate (date, product_id)"

        combined = combined.sort_values(sort_cols).reset_index(drop=True)
        combined.to_csv(OUT_DIR / fname, index=False)

        table_stats[fname] = {
            "rows_2024": len(df24),
            "rows_2025": len(df25),
            "rows_combined": len(combined),
            "columns": list(combined.columns),
        }

    # Check inventory continuity explicitly for manifest
    inv24 = pd.read_csv(D24 / "inventory_daily.csv")
    inv25 = pd.read_csv(D25 / "inventory_daily.csv")
    end24 = inv24[inv24["date"] == "2024-12-31"].sort_values("product_id")[["product_id", "closing_stock_kg"]].reset_index(drop=True)
    beg25 = inv25[inv25["date"] == "2025-01-01"].sort_values("product_id")[["product_id", "opening_stock_kg"]].reset_index(drop=True)
    inv_diff = (end24["closing_stock_kg"] - beg25["opening_stock_kg"]).abs()

    manifest = {
        "name": "AI FreshStock 2024+2025 Combined Research Dataset",
        "createdAt": datetime.now().isoformat(),
        "source2024": str(D24),
        "source2025": str(D25),
        "outputDir": str(OUT_DIR),
        "dateCoverage": {
            "2024": {"start": "2024-01-01", "end": "2024-12-31", "days": 366, "leapYear": True},
            "2025": {"start": "2025-01-01", "end": "2025-12-31", "days": 365, "leapYear": False},
            "combined": {"start": "2024-01-01", "end": "2025-12-31", "days": 731},
        },
        "inventoryContinuity": {
            "isContinuousSimulation": False,
            "exactClosingToOpeningMatches": int((inv_diff < 0.01).sum()),
            "maxAbsDiffKg": round(float(inv_diff.max()), 3),
            "note": "2024 and 2025 are independent synthetic year simulations with separate Jan 1 opening stock; demand, weather, prices, and holidays are compatible for multi-year demand modeling.",
        },
        "tables": table_stats,
    }

    with open(OUT_DIR / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("Combined dataset built at:", OUT_DIR)
    print("daily_demand combined rows:", table_stats["daily_demand.csv"]["rows_combined"])
    print("Manifest saved:", OUT_DIR / "manifest.json")


if __name__ == "__main__":
    build_combined_dataset()
