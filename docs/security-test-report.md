# AI FreshStock — Phase 13 Security Test & Hardening Report

**Date**: 2026-12-01  
**Scope**: Backend (`NestJS 12`), Frontend (`Next.js 16`), ML Service (`FastAPI`), PostgreSQL 16

---

## 1. Security Control Verification

| Control / Test ID | Verification Method | Result | Evidence |
|---|---|---|---|
| **Deny-by-Default Auth & RBAC** (`T-001`–`T-003`) | E2E (`auth`, `products`, `pos`, `assistant`, `replenishment-simulation`) | **PASSED** | Unauthenticated requests return `401`; unauthorized roles (`WEIGHER`, `CASHIER`) receive `403` with zero DB mutation. |
| **CSRF Protection** | E2E (`auth.e2e-spec.ts`, `replenishment-simulation.e2e-spec.ts`) | **PASSED** | State-changing requests without `X-Requested-With: XMLHttpRequest` are rejected with `403`. |
| **IDOR on Weighing Labels** (`T-016`) | E2E (`hardening.e2e-spec.ts`) | **PASSED** | Weigher B cannot read or reprint Weigher A's label (`403`/`404`). |
| **POS Concurrency Race** (`T-006`) | E2E (`hardening.e2e-spec.ts` via `Promise.all`) | **PASSED** | Parallel scans of same label yield `[201, 409]` and exactly 1 `SaleItem`. |
| **Payment Idempotency** (`T-007`) | E2E (`hardening.e2e-spec.ts` via `Promise.all`) | **PASSED** | Parallel payment submissions deduct batch stock once and create exactly 1 `Payment`. |
| **Historical Price Integrity** (`T-019`) | E2E (`hardening.e2e-spec.ts`) | **PASSED** | Updating product price after label creation preserves label `unitPrice` and `totalAmount`. |
| **Prompt Injection & Read-Only AI** (`FR-057`) | Unit (`assistant.service.spec.ts`) + E2E (`assistant.e2e-spec.ts`) | **PASSED** | Injection strings sanitized; invented numbers rejected; zero DB writes possible. |
| **Security Headers & Error Redaction** | E2E (`hardening.e2e-spec.ts`, `app.e2e-spec.ts`) | **PASSED** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`; errors return `{ statusCode, error, message, requestId }` without stack traces. |
| **Secret & Bundle Scan** | `Select-String` on source + `frontend/.next/static/**/*.js` | **PASSED** | 0 hardcoded API/private keys found; `OPENAI_API_KEY` absent from frontend bundle. |

---

## 2. Dependency Audit Findings

### Backend (`npm --prefix backend audit --audit-level=moderate`)
- **Summary**: **15 vulnerabilities** (2 low, 4 moderate, 8 high, 1 critical).
- **Assessment**:
  - `cross-spawn` (critical) & `tmp` / `inquirer` / `undici` (via `@nestjs/mau` and `@nestjs/cli` dev/CLI tooling): `npm audit fix --force` would downgrade `@nestjs/mau` or `prisma` (`6.12.0`, breaking Prisma 7 compatibility). Not blindly forced.
  - `body-parser` (high) & `multer` (high, via `@nestjs/platform-express`): Recommended to review `npm audit fix` (non-breaking minor updates) prior to production deployment.
  - `effect` (high, via `prisma` / `@prisma/config` CLI): Build/migration-time dependency only, not exposed to runtime HTTP traffic.

### Frontend (`npm --prefix frontend audit --audit-level=moderate`)
- Pending/recorded from `npm audit` run (see CI workflow `.github/workflows/ci.yml` for ongoing tracking).

---

## 3. Scope & Limitations (Honest Disclosure)

- **OWASP ZAP Baseline**: Not executed locally because OWASP ZAP CLI/Docker image was not run against a live full-stack instance in this session.
- **Playwright Browser E2E**: Not added; frontend verification relies on Vitest component tests (`23/23` passed) and Next.js production build (`34` routes compiled).
- **Frontend ESLint**: Existing `no-explicit-any` and `set-state-in-effect` lint errors remain in legacy frontend files and should be cleaned up before enabling strict lint-gating in CI.
