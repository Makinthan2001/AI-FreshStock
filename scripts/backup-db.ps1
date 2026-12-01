# AI FreshStock — PostgreSQL Backup Script (Windows PowerShell)
param(
  [string]$HostName = "localhost",
  [string]$Port = "5432",
  [string]$User = "aifreshstock_user",
  [string]$Database = "aifreshstock_db",
  [string]$BackupDir = "backend/backups"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupDir)) {
  New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $BackupDir "${Database}_${timestamp}.dump"

if (-not $env:PGPASSWORD) {
  Write-Host "PGPASSWORD not set; prompting or using pgpass..." -ForegroundColor Yellow
}

Write-Host "Creating PostgreSQL custom-format backup at $outFile..."
pg_dump -h $HostName -p $Port -U $User -Fc -d $Database -f $outFile
Write-Host "Backup completed successfully: $outFile" -ForegroundColor Green
