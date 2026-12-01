# AI FreshStock — Provider-Neutral Deployment Guide

## 1. Architecture Overview
AI FreshStock consists of four deployable services:
1. **PostgreSQL 16** (`:5432`) — Primary relational store (`aifreshstock_db`).
2. **ML Microservice** (`ml-service`, FastAPI `:8000`) — LightGBM demand forecasting & TreeSHAP explainability.
3. **Backend API** (`backend`, NestJS 12 `:4000`) — Authoritative business logic, Prisma ORM, OpenAI client, RBAC, and AuditLog.
4. **Frontend Web App** (`frontend`, Next.js 16 `:3000`) — Role-specific UIs for `ADMIN`, `WEIGHER`, and `CASHIER`.

---

## 2. Environment Variables (Production Checklist)
Never commit `.env` files. Inject secrets via your hosting platform's secret manager:

| Service | Variable | Requirement |
|---|---|---|
| `backend` | `DATABASE_URL` | PostgreSQL connection string (`?schema=public`). |
| `backend` | `SESSION_SECRET` | Cryptographically random string ($\ge 32$ chars). |
| `backend` | `FRONTEND_ORIGIN` | Exact HTTPS origin of the frontend (for strict CORS). |
| `backend` | `ML_SERVICE_URL` | Private internal URL to `ml-service` (e.g. `http://ml-service:8000`). |
| `backend` | `ML_SERVICE_KEY` | Shared internal key matching `ml-service` `INTERNAL_API_KEY`. |
| `backend` | `OPENAI_API_KEY` | Server-side OpenAI secret key (optional; deterministic fallback if omitted). |
| `ml-service` | `INTERNAL_API_KEY` | Must match backend `ML_SERVICE_KEY`. |
| `frontend` | `NEXT_PUBLIC_API_URL` | Public HTTPS backend base URL ending in `/v1`. Never place secrets in `NEXT_PUBLIC_*`. |

---

## 3. Containerized Deployment (Docker Compose)
```powershell
# 1. Create a production .env file with strong secrets (do not commit it)
# 2. Build and start all 4 services
docker compose -f docker-compose.prod.yml up -d --build

# 3. Apply Prisma database migrations (always back up first in production)
docker compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy

# 4. Run smoke tests
./scripts/smoke-test.ps1
```

---

## 4. Database Migrations, Backups & Rollback
- **Migrations**: Always run `npx prisma migrate deploy` (never `migrate dev` or `db push`) in production after taking a backup.
- **Backups**: Run `./scripts/backup-db.ps1` on a daily schedule. Periodically test restores into a clean database using `pg_restore` and verify row counts.
- **Dataset Preservation**: `ml-service/data/source/*.csv` is read-only and never seeded into transactional tables. Keep SHA-256 checksums to verify integrity.
- **HTTPS & Cookies**: Terminate TLS at your reverse proxy/load balancer so `HttpOnly; SameSite=Lax; Secure` session cookies are protected in transit.
- **Rollback**: Keep the previous container image tags available and use backward-compatible schema migrations (expand-then-contract).
