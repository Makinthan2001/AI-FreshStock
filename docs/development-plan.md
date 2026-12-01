# AI FreshStock — Step-by-Step Development Roadmap

AI FreshStock follows a strict phase-by-phase development discipline. Each phase must be built, tested, and verified before proceeding to subsequent phases.

---

## Roadmap Overview

| Phase | Title | Core Focus | Current Status |
|:---:|---|---|:---:|
| **0** | Requirements & Architecture | Formalize requirements, architecture, ER diagrams, STRIDE threat model | **COMPLETED** |
| **1** | Project Setup & Secure Foundation | Monorepo scaffolding, NestJS 12, Next.js 16, health checks, env validation | **COMPLETED** |
| **2** | Database Schema & Infrastructure | Full relational Prisma schema (23 models), migrations, CHECK constraints, seed | **COMPLETED** |
| **3** | Authentication & RBAC | Server-side HttpOnly cookie sessions, Argon2id, deny-by-default guards | **COMPLETED** |
| **4** | Frontend Foundation & Layouts | App shell, role-based navigation (Admin, Weigher, Cashier), shared UI | **COMPLETED** |
| **5** | Product, Category & Supplier Management | Master data CRUD, price change history with reasons, audit trails | **COMPLETED** |
| **6** | Purchasing, Batches & FEFO Stock | PO receiving, batch expiry tracking, FEFO consumption engine, reconciliation | **COMPLETED** |
| **7** | Weighing Station & QR Labels | Server-authoritative weighing, printable QR labels, reprint/void rules | **COMPLETED** |
| **8** | Cashier POS & Atomic Checkout | Scanning cart, idempotent payments, atomic FEFO deduction transaction | **COMPLETED** |
| **9** | Wastage, Expiry, Alerts & Reports | Spoilage tracking, automated expiry notifications, safe CSV exports | **COMPLETED** |
| **10** | Existing Dataset Integration & ML Service | Read-only dataset inspection, chronological splits, LightGBM/XGBoost, FastAPI | **COMPLETED** |
| **11** | Smart Replenishment & Profit Simulation | Shelf-life-aware formula, deterministic purchasing strategy simulations (A–D) | **COMPLETED** |
| **12** | Explainability & OpenAI Assistant | SHAP/fallback explanations, read-only AI assistant for backend metrics | **COMPLETED** |
| **13** | Integration Testing & Hardening | Full end-to-end abuse tests, concurrency race tests, dependency security audit | **COMPLETED** |
| **14** | Deployment & Documentation | Provider-neutral deployment scripts, user manual, demo runbook | **COMPLETED** |

---

## Critical Rules & Guidelines

1. **Synthetic Dataset Preservation**:
   - The synthetic dataset already exists and must **never** be overwritten, regenerated, or fabricated.
   - Phase 10 begins with a read-only inspection protocol (`load.py`, `validate.py`).
2. **Server-Side Authority**:
   - Weighing labels store prices on the server. QR codes carry only opaque UUIDs.
   - POS cart totals are always recomputed on the backend.
3. **Transactional Integrity**:
   - Checkout completion operates inside a single atomic database transaction: payment status -> label SOLD -> FEFO batch deduction -> inventory movements -> audit log.
4. **Deny-by-Default Security**:
   - All NestJS routes require explicit authentication and `@Roles(...)` decorators.
   - Missing decorators trigger immediate 403 Forbidden responses.
