# AI FreshStock — Deployment Smoke Test Script (Windows PowerShell)
param(
  [string]$BackendUrl = "http://localhost:4000",
  [string]$FrontendUrl = "http://localhost:3000",
  [string]$MlUrl = "http://localhost:8000"
)

$ErrorActionPreference = "Stop"

Write-Host "1. Checking Backend Liveness ($BackendUrl/v1/health)..."
$beLive = Invoke-RestMethod -Uri "$BackendUrl/v1/health" -Method Get
if ($beLive.status -ne "ok") { throw "Backend liveness check failed" }
Write-Host "   OK: $($beLive.service)"

Write-Host "2. Checking Backend Readiness ($BackendUrl/v1/health/ready)..."
$beReady = Invoke-RestMethod -Uri "$BackendUrl/v1/health/ready" -Method Get
if ($beReady.status -ne "ok") { throw "Backend readiness check failed" }
Write-Host "   OK: Database & system ready"

Write-Host "3. Checking ML Service Health ($MlUrl/health)..."
$mlHealth = Invoke-RestMethod -Uri "$MlUrl/health" -Method Get
if (-not $mlHealth.modelLoaded) { throw "ML Service model is not loaded" }
Write-Host "   OK: Model $($mlHealth.modelVersion) loaded ($($mlHealth.featuresCount) features)"

Write-Host "4. Checking Frontend Reachability ($FrontendUrl)..."
$feRes = Invoke-WebRequest -Uri $FrontendUrl -UseBasicParsing
if ($feRes.StatusCode -ne 200) { throw "Frontend returned HTTP $($feRes.StatusCode)" }
Write-Host "   OK: Frontend HTTP 200"

Write-Host "`nAll AI FreshStock deployment smoke tests PASSED." -ForegroundColor Green
