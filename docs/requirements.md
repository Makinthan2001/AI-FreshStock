# AI FreshStock — Requirements Specification

## 1. Functional Requirements

### 1.1 Authentication & Authorisation
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-001 | Login | All | Active accounts only. Generic error on failure. Identical timing for unknown user / wrong password. | Argon2id, rate limiting, no enumeration | M |
| FR-002 | Logout | All | Server-side revocation. Reused cookie returns 401. | HttpOnly cookie cleared; session deleted | M |
| FR-003 | Password Hashing | System | Min length 12; never log or return hashes. DB contains no plaintext. | Argon2id with tuned parameters | M |
| FR-004 | User Management | Admin | No public registration. Weigher calling endpoint gets 403. | Admin-only guard, audit log | M |
| FR-005 | Role-Based Access Control | System | Deny by default. Route without `@Roles` returns 403 in tests. | Global guards, IDOR checks | M |
| FR-006 | Account Activation / Deactivation | Admin | Deactivation revokes all sessions immediately. Deactivated user cannot call API. | Session revocation, audit log | M |
| FR-007 | Password Reset | All | Token stored hashed, expires (30 min), single-use. Same response whether email exists. | Rate limit, hashed token | S |
| FR-008 | Session Management | System | Idle and absolute timeouts. Expired session returns 401. | HttpOnly, Secure, SameSite cookies | M |
| FR-009 | Access-Denied Handling | System | 403 with safe message; frontend redirects to allowed home. | No internal details leaked | M |
| FR-010 | Authentication Logging | System | Log login success/failure, logout, lockout, password changes. | No passwords/tokens logged | M |

### 1.2 Dashboard & Analytics
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-011 | Sales Totals | Admin | Sum of completed (PAID) sales minus refunds. | Admin-only | M |
| FR-012 | Revenue vs Gross Profit vs Inventory Value | Admin | Revenue = sales amount. Gross profit = revenue - COGS. Inventory value = remaining qty * batch cost. Simulated profit labelled SIMULATED. | Clear labelling | M |
| FR-013 | Low-Stock & Expiry Alerts | Admin | Low stock when usable stock below minimum. Expiry window configurable. | Server-side filtering | M |
| FR-014 | Wastage & Forecast Widgets | Admin | Data from stored runs with timestamp and model version. | Role-scoped endpoints | S |
| FR-015 | Role-Specific Dashboards | Weigher, Cashier | Weigher sees own labels; Cashier sees own shift totals only. | Resource-level checks | M |

### 1.3 Product Management
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-016 | Product CRUD | Admin | Name unique among active products; price, cost > 0; shelf life >= 1; soft delete only. Deactivated products cannot get new labels. | DTO validation, audit log | M |
| FR-017 | Search & Filter | Admin, Weigher | Case-insensitive, paginated, active only for Weigher. | Parameterised queries, page size cap | M |
| FR-018 | Price Change History | Admin | Old rows immutable. Existing labels & sales preserve snapshot price. Changing price never alters past receipts. | Audit log with old/new values | M |
| FR-019 | Category Management | Admin | Unique category name; cannot delete category with active products. | Admin-only | S |

### 1.4 Purchasing & Inventory Batches
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-020 | Supplier Records | Admin | Lead time >= 0. Contact data treated as personal data. | Admin-only | M |
| FR-021 | Purchase Orders | Admin | Statuses: DRAFT, ORDERED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED. | Audit log | M |
| FR-022 | Receive Delivery | Admin | Creates InventoryBatch and RECEIPT movement. Idempotent: same key never duplicates batch. | DB transaction, idempotency key | M |
| FR-023 | Delivery Discrepancies | Admin | Short, over, damaged recorded with reason. | Audit log | S |
| FR-024 | Purchase History | Admin | Filter by supplier/date. | Admin-only | S |
| FR-025 | Stock on Hand | Admin | Derived from batches; reconcilable with movement sum. | Read-only endpoint | M |
| FR-026 | Batch Tracking | Admin | Remaining qty >= 0 enforced by DB CHECK constraint. | Constraint + transaction | M |
| FR-027 | FEFO Consumption | System | Earliest expiry, then earliest received. Expired batches never sold. FIFO fallback on equal expiry. | Row locks (`FOR UPDATE`) | M |
| FR-028 | Stock Adjustment | Admin | Reason mandatory; cannot drive stock negative; creates ADJUSTMENT movement. | Audit log, Admin-only | M |
| FR-029 | Stock Reconciliation | Admin | Report mismatches; never auto-correct silently. | Audit log | S |
| FR-030 | Low-Stock Alerts | Admin | Notification created once per product condition. | Deduplicated | M |

### 1.5 Weighing Station & QR Labels
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-037 | Generate Weighing Label | Weigher, Admin | Weight > 0, <= 50kg, max 3 decimals. Price from DB only. Amount = ROUND(weight * price, 2). | DTO validation, server-authoritative price | M |
| FR-038 | Printable Label Preview | Weigher | Shows product, weight, price/kg, total, label code, QR. | No secrets in QR | M |
| FR-039 | Reprint Label | Weigher, Admin | Reprint shows same label ID; never creates a new saleable label. Print count logged. | Ownership check, audit | M |
| FR-040 | Label Status & History | Weigher, Admin | Statuses: ACTIVE, SOLD, VOID, EXPIRED. Weigher sees own only. | IDOR protection | M |
| FR-041 | Void Label | Admin (Weigher requests) | Only ACTIVE labels can be voided. SOLD labels cannot be voided. | Audit log | M |
| FR-042 | Label Expiry | System | Expired labels rejected at checkout; lazy check marks EXPIRED. | Server clock | M |

### 1.6 Cashier POS & Checkout
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-043 | Open Checkout | Cashier, Admin | One open checkout per cashier terminal. | Ownership | M |
| FR-044 | Scan QR / Enter Label | Cashier | Camera scanning via browser API; manual entry fallback. Safe error on invalid ID. | Rate limit on lookup | M |
| FR-045 | Add Item to Cart | Cashier | Atomic claim; duplicate in cart rejected; label reserved to sale. | Conditional update / row lock | M |
| FR-046 | Remove Item | Cashier | Releases reservation before payment. | Ownership check | M |
| FR-047 | Payment & Settlement | Cashier | Atomic DB transaction on PAID: mark COMPLETED, labels SOLD, FEFO batch consumption, movements, audit. Idempotent. | Idempotency key, transaction | M |
| FR-048 | Simulated Payment | Cashier | Clearly labelled SIMULATED everywhere. No card data stored. | No card data | M |
| FR-049 | Record Wastage | Admin | Cannot exceed remaining; creates WASTAGE movement; cost = qty * batch unit cost. | Audit log | M |
| FR-050 | Expiry Alerts | Admin | Alert when expiry is within configured days. | Deduplicated | M |

### 1.7 Machine Learning, Replenishment & AI
| ID | Requirement | Role | Acceptance Criteria | Security Controls | Pri |
|---|---|---|---|---|---|
| FR-051 | Day-Ahead Demand Forecast | Admin | Next-day point forecast per product. Chronological split. Compared against naive and moving average baselines. | Authenticated ML call | M |
| FR-052 | Evaluation Report | Admin | MAE, RMSE, WAPE measured and reported. Only actually measured numbers stored. | No fabricated metrics | M |
| FR-053 | Model Persistence | System | Model artifact saved with metadata (training window, features, versions, seed). | Artifact integrity | M |
| FR-054 | Replenishment Recommendation | Admin | Deterministic formula aware of forecast, usable stock, safety stock, lead time, shelf life. Stored inputs and explanation. | Pure function in service | M |
| FR-055 | Strategy Simulation | Admin | Compare baseline, forecast-based, shelf-life-aware, and budget-constrained policies. Labelled SIMULATED. | No claim of real profit | S |
| FR-056 | Explainability | Admin | Top contributing features explained; labelled non-causal. | Read-only | S |
| FR-057 | OpenAI Assistant | Admin | Explains verified backend facts. Cannot write data or execute actions. Prompt injection hardened. | Server-side key, rate limit | S |
| FR-058 | Reports & CSV Export | Admin | Sales, inventory, purchases, wastage, expiry. CSV formula injection protection (`= + - @` neutralised). | Audit, CSV sanitisation | M |
| FR-059 | Notifications | Admin | Deduplicated low-stock and expiry notifications. | Admin-only | S |
| FR-060 | Audit Log Viewer | Admin | Read-only, filterable by actor/date/action. No secrets logged. | Append-only DB table | M |

---

## 2. Non-Functional Requirements
| ID | Area | Target Requirement | Verification Method |
|---|---|---|---|
| NFR-001 | Security | OWASP ASVS-aligned, deny-by-default, no secrets in repo. | Automated test suite, secret scanning |
| NFR-002 | Performance | Reads < 500ms, label validation < 300ms locally. | Timed integration tests |
| NFR-003 | Reliability | Transactional consistency: failed checkout leaves stock and labels untouched. | Fault injection tests |
| NFR-004 | Data Integrity | Stock never negative; unique label sales; movement sums reconcile. | DB CHECK constraints, reconciliation queries |
| NFR-005 | Availability | Core POS usable even if ML or OpenAI services are down. | Service-down integration tests |
| NFR-006 | Maintainability | Strict TypeScript, feature modules, clean lint, test coverage on business logic. | CI lint & test pipelines |
| NFR-007 | Scalability | Stateless NestJS API; DB-enforced concurrency. | Parallel race condition tests |
| NFR-008 | Usability | Weigh-and-print in under 5 clicks; large touch targets on POS. | Walkthrough testing |
| NFR-009 | Accessibility | Keyboard accessible forms, high contrast, WCAG 2.2 AA guidelines. | Automated axe tests & keyboard navigation |
| NFR-010 | Observability | Structured JSON logs with request IDs; health check endpoints; audit trails. | Log tracing |
| NFR-011 | Backup & Recovery | Daily backups, documented and tested restore procedure. | Recovery drill test |
| NFR-012 | Privacy | Minimal personal data collected (staff/supplier only). Zero customer identifiers. | Data audit |
| NFR-013 | Compatibility | Modern Chrome, Edge, Firefox; HTTPS required for camera scanning. | Cross-browser testing |
| NFR-014 | Testability | Dependency injection throughout; no direct instantiations of services. | Unit tests with mocks |
| NFR-015 | ML Reproducibility | Fixed random seeds, chronological splits, pinned libraries, data checksums. | Re-run reproducibility check |
