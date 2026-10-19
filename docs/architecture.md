# AI FreshStock — System Architecture

## 1. Logical Architecture

```mermaid
graph TD
    subgraph Clients["Client Layer (Browsers)"]
        UI_Admin["Admin Web Interface"]
        UI_Weigher["Weigher Station UI"]
        UI_Cashier["Cashier POS UI"]
    end

    subgraph Frontend["Frontend Layer (Next.js 16)"]
        NextServer["Next.js Server / App Router"]
        NextClient["Client Components & API Client"]
    end

    subgraph Backend["Backend API Layer (NestJS 12)"]
        GuardLayer["Auth & RBAC Guards (Deny-by-Default)"]
        Controllers["Feature Controllers (/v1/*)"]
        Services["Business Services (FEFO, Pricing, Settlement)"]
        PrismaLib["PrismaService (Single Client Instance)"]
        AuditService["AuditService (Append-Only Logging)"]
    end

    subgraph Data["Data Layer"]
        Postgres[(PostgreSQL 16+ Database)]
    end

    subgraph External["Supporting & ML Services"]
        FastAPIService["Python FastAPI ML Service (:8000)"]
        OpenAIService["OpenAI API (Server-Side Only)"]
    end

    UI_Admin --> NextServer
    UI_Weigher --> NextServer
    UI_Cashier --> NextServer
    NextClient -- "HTTP + HttpOnly Session Cookie + CSRF Header" --> GuardLayer
    GuardLayer --> Controllers
    Controllers --> Services
    Services --> PrismaLib
    Services --> AuditService
    PrismaLib --> Postgres
    AuditService --> Postgres
    Services -- "HTTP + X-Internal-Key" --> FastAPIService
    Services -- "HTTPS + Bearer Secret" --> OpenAIService
```

---

## 2. Request Flow A: Weighing & QR Label Creation

```mermaid
sequenceDiagram
    autonumber
    actor W as Weigher
    participant FE as Next.js Frontend
    participant API as NestJS API (/v1/labels)
    participant DB as PostgreSQL (Prisma)

    W->>FE: Select product (e.g. Tomatoes), enter weight (1.25 kg)
    FE->>FE: Client validation (weight > 0, <= 50 kg)
    FE->>API: POST /v1/labels { productId, weightKg } + Session Cookie
    Note over API: AuthGuard validates session<br/>RolesGuard allows WEIGHER or ADMIN<br/>ValidationPipe validates DTO
    API->>DB: Query active Product (sellingPrice)
    DB-->>API: Product record (e.g. LKR 400.00/kg)
    API->>API: Compute amount = ROUND(1.25 * 400.00, 2) = LKR 500.00
    API->>DB: INSERT WeighingLabel (status: ACTIVE, expiresAt, createdById) + AuditLog
    DB-->>API: Label saved (UUID: label_123, code: "LBL-4821")
    API-->>FE: Return { id: "label_123", code: "LBL-4821", weight: 1.25, price: 400.00, amount: 500.00 }
    FE->>FE: Generate QR containing ONLY opaque UUID ("label_123")
    FE->>W: Display preview & trigger window.print()
```

---

## 3. Request Flow B: Cashier Scanning to POS Settlement & FEFO

```mermaid
sequenceDiagram
    autonumber
    actor C as Cashier
    participant POS as Next.js POS UI
    participant API as NestJS API (/v1/checkouts)
    participant DB as PostgreSQL (Prisma Transaction)

    C->>POS: Open Checkout
    POS->>API: POST /v1/checkouts
    API->>DB: INSERT Sale (status: OPEN, cashierId)
    DB-->>API: Sale id (sale_888)
    API-->>POS: Checkout ready

    C->>POS: Scan QR code or enter label code
    POS->>API: POST /v1/checkouts/sale_888/items { labelId: "label_123" }
    Note over API: Atomic claim of label:<br/>UPDATE WeighingLabel SET reservedBySaleId = sale_888<br/>WHERE id = "label_123" AND status = 'ACTIVE' AND reservedBySaleId IS NULL
    API->>DB: Claim label & fetch stored weight & price snapshot
    DB-->>API: Label claimed successfully
    API->>DB: INSERT SaleItem with price and weight snapshot
    API-->>POS: Cart updated with verified total

    C->>POS: Customer tenders payment (CASH / SIMULATED)
    POS->>API: POST /v1/checkouts/sale_888/pay + Idempotency-Key
    Note over API: Begin single atomic DB transaction
    API->>DB: Check idempotency key; create Payment (PENDING -> PAID)
    API->>DB: Lock Sale row (FOR UPDATE); verify totalAmount
    API->>DB: UPDATE WeighingLabel SET status = 'SOLD', saleId = sale_888
    Note over API,DB: FEFO Batch Allocation:<br/>SELECT batches FOR UPDATE ordered by expiryDate ASC, receivedAt ASC
    API->>DB: Deduct remainingQtyKg from batches; INSERT InventoryMovement (SALE)
    API->>DB: UPDATE Sale SET status = 'COMPLETED', saleNumber = "SALE-1002"
    API->>DB: Record AuditLog
    Note over API: Commit transaction
    DB-->>API: Transaction committed
    API-->>POS: Payment confirmed & receipt data
    POS->>C: Display receipt & print
```
