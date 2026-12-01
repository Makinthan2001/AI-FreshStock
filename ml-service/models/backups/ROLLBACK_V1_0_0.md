# Rollback Procedure: Restoring `v1.0.0-lgb`

If `v1.2.0-lgb` exhibits unexpected behavior, latency, or forecast anomalies in production:

1. Restore the backed-up `v1.0.0-lgb` artifacts:
   ```powershell
   Copy-Item "ml-service\models\backups\v1.0.0-lgb\model.joblib" "ml-service\models\model.joblib" -Force
   Copy-Item "ml-service\models\backups\v1.0.0-lgb\metadata.json" "ml-service\models\metadata.json" -Force
   Copy-Item "ml-service\models\backups\v1.0.0-lgb\evaluation_report.json" "ml-service\reports\evaluation_report.json" -Force
   ```
2. Revert `ml-service/src/config.py`, `ml-service/src/features/pipeline.py`, and `ml-service/src/model_loader.py` to the `v1.0.0-lgb` revision (via `git checkout` on those 3 files).
3. Restart `ml-service` (port `8000`) and verify `GET http://localhost:8000/health` returns `"modelVersion": "v1.0.0-lgb"` and `"featuresCount": 24`.
