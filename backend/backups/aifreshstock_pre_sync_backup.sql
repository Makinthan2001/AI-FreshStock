--
-- PostgreSQL database dump
--

\restrict J3gti1eAFZC77bGoblEaVSN8ouCVRJc9PACGjj2ORKLTmC1cZdfv5Ld0uzeAR82

-- Dumped from database version 16.15 (Debian 16.15-1.pgdg12+2)
-- Dumped by pg_dump version 16.14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: vector; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;


--
-- Name: EXTENSION vector; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION vector IS 'vector data type and ivfflat and hnsw access methods';


--
-- Name: ForecastRunStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."ForecastRunStatus" AS ENUM (
    'PENDING',
    'COMPLETED',
    'FAILED'
);


ALTER TYPE public."ForecastRunStatus" OWNER TO aifreshstock_user;

--
-- Name: LabelStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."LabelStatus" AS ENUM (
    'ACTIVE',
    'SOLD',
    'VOID',
    'EXPIRED'
);


ALTER TYPE public."LabelStatus" OWNER TO aifreshstock_user;

--
-- Name: MovementType; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."MovementType" AS ENUM (
    'RECEIPT',
    'SALE',
    'WASTAGE',
    'ADJUSTMENT',
    'REFUND_RETURN'
);


ALTER TYPE public."MovementType" OWNER TO aifreshstock_user;

--
-- Name: NotificationType; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."NotificationType" AS ENUM (
    'LOW_STOCK',
    'EXPIRY_WARNING',
    'SYSTEM'
);


ALTER TYPE public."NotificationType" OWNER TO aifreshstock_user;

--
-- Name: PaymentMethod; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."PaymentMethod" AS ENUM (
    'CASH',
    'SIMULATED'
);


ALTER TYPE public."PaymentMethod" OWNER TO aifreshstock_user;

--
-- Name: PaymentStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."PaymentStatus" AS ENUM (
    'PENDING',
    'PAID',
    'FAILED',
    'CANCELLED'
);


ALTER TYPE public."PaymentStatus" OWNER TO aifreshstock_user;

--
-- Name: PurchaseOrderStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."PurchaseOrderStatus" AS ENUM (
    'DRAFT',
    'ORDERED',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'CANCELLED'
);


ALTER TYPE public."PurchaseOrderStatus" OWNER TO aifreshstock_user;

--
-- Name: RecommendationStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."RecommendationStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'ORDERED'
);


ALTER TYPE public."RecommendationStatus" OWNER TO aifreshstock_user;

--
-- Name: RefundStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."RefundStatus" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'REJECTED'
);


ALTER TYPE public."RefundStatus" OWNER TO aifreshstock_user;

--
-- Name: Role; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."Role" AS ENUM (
    'ADMIN',
    'WEIGHER',
    'CASHIER'
);


ALTER TYPE public."Role" OWNER TO aifreshstock_user;

--
-- Name: SaleStatus; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."SaleStatus" AS ENUM (
    'OPEN',
    'COMPLETED',
    'CANCELLED'
);


ALTER TYPE public."SaleStatus" OWNER TO aifreshstock_user;

--
-- Name: WastageReason; Type: TYPE; Schema: public; Owner: aifreshstock_user
--

CREATE TYPE public."WastageReason" AS ENUM (
    'SPOILED',
    'DAMAGED',
    'EXPIRED'
);


ALTER TYPE public."WastageReason" OWNER TO aifreshstock_user;

--
-- Name: prevent_modification_append_only(); Type: FUNCTION; Schema: public; Owner: aifreshstock_user
--

CREATE FUNCTION public.prevent_modification_append_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'Table % is append-only: updates and deletes are strictly prohibited.', TG_TABLE_NAME;
END;
$$;


ALTER FUNCTION public.prevent_modification_append_only() OWNER TO aifreshstock_user;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AuditLog; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."AuditLog" (
    id uuid NOT NULL,
    "actorId" uuid,
    action text NOT NULL,
    entity text NOT NULL,
    "entityId" text,
    "oldValuesJson" jsonb,
    "newValuesJson" jsonb,
    "ipAddress" text,
    "userAgent" text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AuditLog" OWNER TO aifreshstock_user;

--
-- Name: Category; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Category" (
    id uuid NOT NULL,
    name text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE public."Category" OWNER TO aifreshstock_user;

--
-- Name: ForecastResult; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."ForecastResult" (
    id uuid NOT NULL,
    "forecastRunId" uuid NOT NULL,
    "productId" uuid NOT NULL,
    "targetDate" timestamp with time zone NOT NULL,
    "forecastedQtyKg" numeric(12,3) NOT NULL,
    "lowerBoundKg" numeric(12,3),
    "upperBoundKg" numeric(12,3),
    "actualQtyKg" numeric(12,3),
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ForecastResult" OWNER TO aifreshstock_user;

--
-- Name: ForecastRun; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."ForecastRun" (
    id uuid NOT NULL,
    "runDate" timestamp with time zone NOT NULL,
    "modelVersion" text NOT NULL,
    status public."ForecastRunStatus" DEFAULT 'COMPLETED'::public."ForecastRunStatus" NOT NULL,
    "metricsJson" jsonb,
    "startedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "completedAt" timestamp with time zone,
    "triggeredById" uuid,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ForecastRun" OWNER TO aifreshstock_user;

--
-- Name: InventoryBatch; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."InventoryBatch" (
    id uuid NOT NULL,
    "batchNumber" text NOT NULL,
    "productId" uuid NOT NULL,
    "purchaseOrderItemId" uuid,
    "receivedQtyKg" numeric(12,3) NOT NULL,
    "remainingQtyKg" numeric(12,3) NOT NULL,
    "unitCost" numeric(12,2) NOT NULL,
    "receivedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiryDate" timestamp with time zone NOT NULL,
    "receiveKey" text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "InventoryBatch_receivedQtyKg_positive" CHECK (("receivedQtyKg" > (0)::numeric)),
    CONSTRAINT "InventoryBatch_remainingQtyKg_lte_received" CHECK (("remainingQtyKg" <= "receivedQtyKg")),
    CONSTRAINT "InventoryBatch_remainingQtyKg_non_negative" CHECK (("remainingQtyKg" >= (0)::numeric)),
    CONSTRAINT "InventoryBatch_unitCost_non_negative" CHECK (("unitCost" >= (0)::numeric))
);


ALTER TABLE public."InventoryBatch" OWNER TO aifreshstock_user;

--
-- Name: InventoryMovement; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."InventoryMovement" (
    id uuid NOT NULL,
    "productId" uuid NOT NULL,
    "batchId" uuid,
    "movementType" public."MovementType" NOT NULL,
    "quantityKg" numeric(12,3) NOT NULL,
    "unitCost" numeric(12,2),
    "totalCost" numeric(12,2),
    "referenceId" text,
    notes text,
    "createdById" uuid,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "InventoryMovement_quantityKg_positive" CHECK (("quantityKg" > (0)::numeric))
);


ALTER TABLE public."InventoryMovement" OWNER TO aifreshstock_user;

--
-- Name: Notification; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Notification" (
    id uuid NOT NULL,
    type public."NotificationType" DEFAULT 'SYSTEM'::public."NotificationType" NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    "isRead" boolean DEFAULT false NOT NULL,
    "deduplicationKey" text NOT NULL,
    "productId" uuid,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Notification" OWNER TO aifreshstock_user;

--
-- Name: Payment; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Payment" (
    id uuid NOT NULL,
    "saleId" uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    "paymentMethod" public."PaymentMethod" DEFAULT 'CASH'::public."PaymentMethod" NOT NULL,
    status public."PaymentStatus" DEFAULT 'PENDING'::public."PaymentStatus" NOT NULL,
    "idempotencyKey" text,
    "referenceNumber" text,
    notes text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "Payment_amount_positive" CHECK ((amount > (0)::numeric))
);


ALTER TABLE public."Payment" OWNER TO aifreshstock_user;

--
-- Name: PriceHistory; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."PriceHistory" (
    id uuid NOT NULL,
    "productId" uuid NOT NULL,
    "oldSellingPrice" numeric(12,2) NOT NULL,
    "newSellingPrice" numeric(12,2) NOT NULL,
    "oldPurchaseCost" numeric(12,2) NOT NULL,
    "newPurchaseCost" numeric(12,2) NOT NULL,
    reason text NOT NULL,
    "changedById" uuid NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."PriceHistory" OWNER TO aifreshstock_user;

--
-- Name: Product; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Product" (
    id uuid NOT NULL,
    name text NOT NULL,
    sku text NOT NULL,
    "categoryId" uuid NOT NULL,
    "sellingPrice" numeric(12,2) NOT NULL,
    "purchaseCost" numeric(12,2) NOT NULL,
    "shelfLifeDays" integer DEFAULT 7 NOT NULL,
    "safetyStockKg" numeric(12,3) DEFAULT 0 NOT NULL,
    "minStockKg" numeric(12,3) DEFAULT 0 NOT NULL,
    "imageUrl" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "Product_minStockKg_non_negative" CHECK (("minStockKg" >= (0)::numeric)),
    CONSTRAINT "Product_purchaseCost_positive" CHECK (("purchaseCost" > (0)::numeric)),
    CONSTRAINT "Product_safetyStockKg_non_negative" CHECK (("safetyStockKg" >= (0)::numeric)),
    CONSTRAINT "Product_sellingPrice_positive" CHECK (("sellingPrice" > (0)::numeric)),
    CONSTRAINT "Product_shelfLifeDays_positive" CHECK (("shelfLifeDays" >= 1))
);


ALTER TABLE public."Product" OWNER TO aifreshstock_user;

--
-- Name: PurchaseOrder; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."PurchaseOrder" (
    id uuid NOT NULL,
    "poNumber" text NOT NULL,
    "supplierId" uuid NOT NULL,
    status public."PurchaseOrderStatus" DEFAULT 'DRAFT'::public."PurchaseOrderStatus" NOT NULL,
    "totalCost" numeric(12,2) DEFAULT 0 NOT NULL,
    notes text,
    "createdById" uuid NOT NULL,
    "orderedAt" timestamp with time zone,
    "expectedAt" timestamp with time zone,
    "receivedAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE public."PurchaseOrder" OWNER TO aifreshstock_user;

--
-- Name: PurchaseOrderItem; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."PurchaseOrderItem" (
    id uuid NOT NULL,
    "purchaseOrderId" uuid NOT NULL,
    "productId" uuid NOT NULL,
    "orderedQtyKg" numeric(12,3) NOT NULL,
    "receivedQtyKg" numeric(12,3) DEFAULT 0 NOT NULL,
    "unitCost" numeric(12,2) NOT NULL,
    "lineTotal" numeric(12,2) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "PurchaseOrderItem_orderedQtyKg_positive" CHECK (("orderedQtyKg" > (0)::numeric)),
    CONSTRAINT "PurchaseOrderItem_receivedQtyKg_non_negative" CHECK (("receivedQtyKg" >= (0)::numeric)),
    CONSTRAINT "PurchaseOrderItem_unitCost_non_negative" CHECK (("unitCost" >= (0)::numeric))
);


ALTER TABLE public."PurchaseOrderItem" OWNER TO aifreshstock_user;

--
-- Name: Refund; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Refund" (
    id uuid NOT NULL,
    "refundNumber" text NOT NULL,
    "saleId" uuid NOT NULL,
    "saleItemId" uuid,
    amount numeric(12,2) NOT NULL,
    reason text NOT NULL,
    status public."RefundStatus" DEFAULT 'APPROVED'::public."RefundStatus" NOT NULL,
    "requestedById" uuid NOT NULL,
    "approvedById" uuid,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "Refund_amount_positive" CHECK ((amount > (0)::numeric))
);


ALTER TABLE public."Refund" OWNER TO aifreshstock_user;

--
-- Name: ReplenishmentRecommendation; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."ReplenishmentRecommendation" (
    id uuid NOT NULL,
    "productId" uuid NOT NULL,
    "forecastRunId" uuid,
    "recommendedQtyKg" numeric(12,3) NOT NULL,
    "currentStockKg" numeric(12,3) NOT NULL,
    "leadTimeDays" integer NOT NULL,
    "safetyStockKg" numeric(12,3) NOT NULL,
    "formulaInputsJson" jsonb NOT NULL,
    status public."RecommendationStatus" DEFAULT 'PENDING'::public."RecommendationStatus" NOT NULL,
    "approvedPoId" uuid,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE public."ReplenishmentRecommendation" OWNER TO aifreshstock_user;

--
-- Name: Sale; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Sale" (
    id uuid NOT NULL,
    "saleNumber" text,
    status public."SaleStatus" DEFAULT 'OPEN'::public."SaleStatus" NOT NULL,
    "subtotalAmount" numeric(12,2) DEFAULT 0 NOT NULL,
    "taxAmount" numeric(12,2) DEFAULT 0 NOT NULL,
    "discountAmount" numeric(12,2) DEFAULT 0 NOT NULL,
    "totalAmount" numeric(12,2) DEFAULT 0 NOT NULL,
    "cashierId" uuid NOT NULL,
    "openedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "completedAt" timestamp with time zone,
    "cancelledAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "Sale_subtotalAmount_non_negative" CHECK (("subtotalAmount" >= (0)::numeric)),
    CONSTRAINT "Sale_totalAmount_non_negative" CHECK (("totalAmount" >= (0)::numeric))
);


ALTER TABLE public."Sale" OWNER TO aifreshstock_user;

--
-- Name: SaleItem; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."SaleItem" (
    id uuid NOT NULL,
    "saleId" uuid NOT NULL,
    "labelId" uuid NOT NULL,
    "productId" uuid NOT NULL,
    "weightKg" numeric(12,3) NOT NULL,
    "unitPrice" numeric(12,2) NOT NULL,
    "lineAmount" numeric(12,2) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "SaleItem_lineAmount_non_negative" CHECK (("lineAmount" >= (0)::numeric)),
    CONSTRAINT "SaleItem_unitPrice_positive" CHECK (("unitPrice" > (0)::numeric)),
    CONSTRAINT "SaleItem_weightKg_positive" CHECK (("weightKg" > (0)::numeric))
);


ALTER TABLE public."SaleItem" OWNER TO aifreshstock_user;

--
-- Name: Session; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Session" (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "tokenHash" text NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "expiresAt" timestamp with time zone NOT NULL,
    "lastActivityAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE public."Session" OWNER TO aifreshstock_user;

--
-- Name: StrategySimulation; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."StrategySimulation" (
    id uuid NOT NULL,
    "simulationDate" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name text NOT NULL,
    "baselineStrategy" text NOT NULL,
    "parametersJson" jsonb NOT NULL,
    "createdById" uuid NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."StrategySimulation" OWNER TO aifreshstock_user;

--
-- Name: StrategySimulationResult; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."StrategySimulationResult" (
    id uuid NOT NULL,
    "strategySimulationId" uuid NOT NULL,
    "strategyName" text NOT NULL,
    "totalRevenue" numeric(12,2) NOT NULL,
    "totalCost" numeric(12,2) NOT NULL,
    "totalWastageCost" numeric(12,2) NOT NULL,
    "grossProfit" numeric(12,2) NOT NULL,
    "metricsJson" jsonb,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."StrategySimulationResult" OWNER TO aifreshstock_user;

--
-- Name: Supplier; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."Supplier" (
    id uuid NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    "contactPerson" text,
    email text,
    phone text,
    "leadTimeDays" integer DEFAULT 1 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "Supplier_leadTimeDays_non_negative" CHECK (("leadTimeDays" >= 0))
);


ALTER TABLE public."Supplier" OWNER TO aifreshstock_user;

--
-- Name: User; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."User" (
    id uuid NOT NULL,
    username text NOT NULL,
    "passwordHash" text NOT NULL,
    role public."Role" DEFAULT 'CASHIER'::public."Role" NOT NULL,
    "fullName" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "mustChangePassword" boolean DEFAULT false NOT NULL,
    "failedLoginAttempts" integer DEFAULT 0 NOT NULL,
    "lockedUntil" timestamp with time zone,
    "lastLoginAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE public."User" OWNER TO aifreshstock_user;

--
-- Name: WastageRecord; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."WastageRecord" (
    id uuid NOT NULL,
    "productId" uuid NOT NULL,
    "batchId" uuid,
    "quantityKg" numeric(12,3) NOT NULL,
    "unitCost" numeric(12,2) NOT NULL,
    "totalCost" numeric(12,2) NOT NULL,
    reason public."WastageReason" NOT NULL,
    notes text,
    "recordedById" uuid NOT NULL,
    "recordedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "WastageRecord_quantityKg_positive" CHECK (("quantityKg" > (0)::numeric)),
    CONSTRAINT "WastageRecord_totalCost_non_negative" CHECK (("totalCost" >= (0)::numeric))
);


ALTER TABLE public."WastageRecord" OWNER TO aifreshstock_user;

--
-- Name: WeighingLabel; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public."WeighingLabel" (
    id uuid NOT NULL,
    "labelCode" text NOT NULL,
    "productId" uuid NOT NULL,
    "weightKg" numeric(12,3) NOT NULL,
    "unitPrice" numeric(12,2) NOT NULL,
    "totalAmount" numeric(12,2) NOT NULL,
    status public."LabelStatus" DEFAULT 'ACTIVE'::public."LabelStatus" NOT NULL,
    "printCount" integer DEFAULT 1 NOT NULL,
    "printedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "reservedBySaleId" uuid,
    "saleId" uuid,
    "createdById" uuid NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "WeighingLabel_printCount_positive" CHECK (("printCount" >= 1)),
    CONSTRAINT "WeighingLabel_totalAmount_non_negative" CHECK (("totalAmount" >= (0)::numeric)),
    CONSTRAINT "WeighingLabel_unitPrice_positive" CHECK (("unitPrice" > (0)::numeric)),
    CONSTRAINT "WeighingLabel_weightKg_range" CHECK ((("weightKg" > (0)::numeric) AND ("weightKg" <= 50.000)))
);


ALTER TABLE public."WeighingLabel" OWNER TO aifreshstock_user;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: aifreshstock_user
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO aifreshstock_user;

--
-- Data for Name: AuditLog; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."AuditLog" (id, "actorId", action, entity, "entityId", "oldValuesJson", "newValuesJson", "ipAddress", "userAgent", "createdAt") FROM stdin;
3fa5525a-8b9b-49f6-b9dc-a21afdbe6b94	e05d1e06-cc2b-4439-bd79-e345de2ead45	SYSTEM_SEED	System	e05d1e06-cc2b-4439-bd79-e345de2ead45	\N	{"adminUser": "admin", "description": "Initial minimal database seed executed for Phase 2", "productsCount": 4, "categoriesCount": 4}	\N	\N	2026-10-19 04:25:05.075+00
b67d78ab-94c8-4d26-a7b8-c4915051b341	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 03:58:13.632+00
c4c73b6a-359b-4fa7-bd8d-4d6a5018f79f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:00:04.786+00
c9323f54-5b80-4606-9216-5eca9984aa69	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:05.627+00
748f85b3-70ed-474d-bce4-44e1899cd339	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:05.738+00
de7c0d9c-bb94-4f93-b4bb-099882a16bb2	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:05.836+00
a38f9c7d-f7b9-4723-b6e8-551a9ebf73a2	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:05.945+00
6ec13241-ce95-4fea-81a3-d04e71f66181	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.062+00
b4d2c68d-2a85-4b95-a44a-52aed8b926d9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.171+00
1cc38241-1e2e-42e0-8cee-c446a94c3af2	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.273+00
468e3ef3-c011-4e14-a4a7-0e955fc4ad0a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.375+00
0f497cd9-dc12-4ef3-ac35-40b67f1a277e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.476+00
0a183a30-6d50-4cdc-88a0-7fc9fe4a851e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:00:06.564+00
3017c103-2103-4007-818e-661cc4d9fbb4	\N	TEST_ACTION	TestEntity	3ba6cc37-9915-4640-a007-c68ff4857d90	\N	\N	\N	\N	2026-10-19 04:26:02.927+00
43d3c09c-acc3-49bf-a716-298d6fb90706	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:01:30.26+00
0f1e61ce-f682-47ab-b6db-80fce7ea3ed9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:30.962+00
d8e6fe37-18c3-40c4-88be-26bd75403ee9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.058+00
56907fa3-811f-4409-ae8d-c2cf4ab9a93e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.157+00
1833c0aa-f267-43dc-b59b-55bc6ad90f99	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.248+00
d2a7a9d6-4d6d-4247-a0c2-65e869a179dd	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.34+00
ebc99796-f11f-401c-b4ea-99fe38136415	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.431+00
9daff7da-ece8-4736-9f8e-8c58a3167ecf	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.523+00
daa954a7-218f-4195-b655-4a608ae93fcf	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.619+00
92ec74a7-abaa-4710-8ce5-0550f62c3a6b	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.721+00
91f3d3e2-2d6b-497c-afe1-09a78ae76d0a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:01:31.812+00
e37f2036-f5d7-4f46-bf2c-19f4f4791909	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:03:43.916+00
fd982cb5-890c-47ac-bb77-0c9459ed480a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:44.652+00
c788bedf-6abd-4180-9d56-040f40013376	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:44.736+00
8fad5315-9862-4e69-9fa2-e7fba3655e35	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:44.823+00
8bf8ea7d-eed7-4842-bdda-7b1c1fabe860	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:44.912+00
0bb51f28-be5e-471f-a7e5-ae0a7a7683b7	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.011+00
696a391d-f595-4fa7-a86b-3e06f5bd4230	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.106+00
3be87dd7-fdf7-402f-9b79-414b85cadd82	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.203+00
89b5d4a4-57c1-4e7c-ba8b-44575bca49ea	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.312+00
4a707a4e-0088-4b3a-ab51-519d83aaa9ce	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.418+00
058c2d01-31f8-490e-9541-dfed0274df79	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 04:03:45.512+00
ec92edd6-2516-415f-8521-a24d3890b96f	e05d1e06-cc2b-4439-bd79-e345de2ead45	SYSTEM_SEED	System	e05d1e06-cc2b-4439-bd79-e345de2ead45	\N	{"adminUser": "admin", "description": "Initial minimal database seed executed for Phase 2", "productsCount": 4, "categoriesCount": 4}	\N	\N	2026-10-20 05:17:54.828+00
efdd1dc1-18e4-44eb-87d4-6a1b9af93164	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:21:02.521+00
3b041dc4-d29f-4c65-840a-2660ca8e99f8	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:21:55.93+00
1d6e1a3b-cef0-45f1-9896-7b8f2e9112a3	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:22:03.693+00
eca4426f-ec04-4f79-a5a3-941e9c416437	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:22:26.509+00
673504b2-0c9e-48be-8807-6319e252d543	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:22:42.463+00
e1c9dff9-2f49-4f31-a589-d5b1a667cb9a	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:26:59.885+00
9763dd9e-fca1-4755-8f3b-4eb7527046f9	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:26:59.899+00
1ff76e42-0198-4648-b46d-b42a3200562a	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:27:37.595+00
f31f126f-7ae7-41ab-b558-33aa95ed13c8	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:28:46.696+00
50f7dfca-b10e-42e8-8ea8-cbf581b285c8	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGIN_SUCCESS	User	ba1810b8-54f1-409f-a6e1-2078f71fa5be	null	{"role": "CASHIER", "username": "cashier1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:28:49.361+00
2e940414-841d-48b1-ac73-287605143872	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:29:52.798+00
a51edf39-e5ea-487b-9171-bab916725b62	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:30:00.821+00
c4ceb23a-6c5c-48bb-9282-b7d19ebd3a0a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 05:36:10.514+00
43b969e8-7d28-4298-b83f-bc59e3886ee7	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.283+00
e94c29b8-8ebc-48d0-b890-dbd7f218ff3e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.371+00
e30285a1-391c-4d42-8290-1b524dab46aa	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.463+00
3e0834f0-0850-497f-bdfc-46f5c29527b3	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.555+00
c40d2e26-deb7-40e7-9365-864de2aeaa6c	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.655+00
59bb2df4-f2d3-449c-bd18-ee7bfa03e2dd	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.748+00
77ecd746-44ef-4099-80a4-6c44101b5252	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.839+00
eff59040-a3ce-408d-9c43-dd4af6d02769	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:11.929+00
7a3bae6c-887b-4680-95bb-9a42c04e6b0d	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:12.019+00
114db31d-758e-4fcd-8473-ac03d75d697f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-10-20 05:36:12.109+00
43ce06ce-1c3f-4cee-84e0-12a6f2dad2cd	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:48:39.738+00
5eef2d45-580d-484e-8a69-c49fd9d72471	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:48:42.525+00
8b5fddf2-2366-4108-b42c-f25f24b4b446	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:48:49.669+00
4a9eef4d-181f-469e-9f14-6293e60eb7c0	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGIN_SUCCESS	User	ba1810b8-54f1-409f-a6e1-2078f71fa5be	null	{"role": "CASHIER", "username": "cashier1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:48:52.115+00
91ebae92-ae12-42ba-9489-3690a79e7c6f	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:49:01.05+00
9b291121-eba8-4a8c-99d2-244a089cd442	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 05:55:32.181+00
d9a3987f-e0bf-4c72-bd13-83854d5890da	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 07:51:25.773+00
19bdb5b4-8a94-470d-a222-9699460de80b	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 07:51:36.76+00
7d7141cc-6ac6-468c-b3fe-8987a6daa10f	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 09:54:58.205+00
947a7b60-86b2-41a5-8aa7-3b16a27ea80e	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 09:55:03.174+00
92319824-c960-44e6-9a83-cdbec5e36c77	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 05:36:12.242+00
62475436-33e4-4aca-849d-254220737cd4	\N	PRODUCT_CREATE	Product	16344194-169a-4f14-95a5-63be91541230	null	{"sku": "SKU-TOM-6040", "name": "Organic Tomato 86040", "categoryId": "1a727af5-195b-47a3-8f16-56770a3a7b07", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:11:26.567+00
09514670-b6d2-446a-a070-bba5744afcb0	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 10:12:43.507+00
db24b37d-ed38-4f63-9781-a9990a42eb3b	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:44.775+00
04269b50-0df1-4834-baea-4b731e798e15	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:44.915+00
bb6985b4-25ef-4d0d-892e-4231a3557f16	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.084+00
c577c32f-3f70-4b8f-9a5b-233ece88039d	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.25+00
846df90e-d425-45c9-bb2f-e0ab74a1df42	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.383+00
ceadab21-488b-4b71-b332-098424803549	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.523+00
8ee1a0c6-5843-4e30-aec8-c746cdd38e22	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.682+00
4c929937-f3a6-4b8b-abbe-021958d9df0e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:45.839+00
47541c6a-8557-4fe4-8f21-dba6bda713f7	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:46.018+00
8a6a0610-f4e0-47a4-9882-d3f5632dc57e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 10:12:46.189+00
2475ffcb-3f18-4868-a202-9cbf23874fa7	\N	USER_DEACTIVATE	User	fed2fa6a-496a-4136-a5a3-6b672cfa95ed	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 10:12:46.767+00
cb34a2f4-79ea-4d58-9bb6-9bae119d7480	\N	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:46.985+00
53a6b36b-d4f7-4bfb-9655-e8a0b018ee2f	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:08:00.053+00
1e6776b0-a1af-4b60-86cb-41b1aae62480	e05d1e06-cc2b-4439-bd79-e345de2ead45	PRODUCT_UPDATE	Product	c4341c35-12ce-40b4-81a8-f3bc0803429d	{"sku": "VEG-CAR-003", "name": "Carrots", "categoryId": "b7728d48-91ba-4643-b7c7-b48bd820bb7a", "shelfLifeDays": 14}	{"minStockKg": "10", "safetyStockKg": "20", "shelfLifeDays": 13}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:08:58.233+00
8c971023-c561-4374-88e4-d2148cda22ba	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 11:48:01.439+00
8a1ad916-947d-47e1-a5a0-28362440f0ba	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.19+00
abe61a1c-629d-4d91-803a-d60d5fb9a447	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.266+00
39dd6263-3d00-419e-9c74-cc3113e705e4	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.347+00
7e018f8b-4f40-4f06-82b7-3ea0f5b7f105	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.426+00
74e16514-fbeb-4747-8315-3fc2c25609a0	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.505+00
cac8c1d5-a8bd-4988-8886-4ff53302edb3	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.584+00
a7a9ad83-ee0e-4b0f-9e96-5cbe495bac61	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.663+00
aa93376f-c632-45ab-9ce5-fbb1a6e578a9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.744+00
7717718e-4b94-4535-a7c5-513fa03cbc10	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.829+00
047b77f3-1e56-4d06-8c4e-01c9be3c596c	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 11:48:02.909+00
1c8a8c4c-6bee-4eb4-ae48-21aeabe004cc	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 11:48:03.061+00
3b81422e-b840-4855-99f0-f45f31f6ad4d	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:53:41.285+00
1a020754-9843-4a99-8101-fd492624ebdf	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 12:02:01.801+00
e431fc99-039a-495b-bd9b-69ac68f8c6da	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:02.841+00
e9fc6530-3254-47ce-9e0f-1157015706f6	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:02.969+00
8ef9d9f2-d0f1-4092-9317-f6b90597b8b6	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.088+00
f3d33941-2b1f-476d-9a0f-03533c4976c0	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.178+00
c10d4468-3e56-49fa-a8dd-6dadcb18c776	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.273+00
418ad15a-696b-4865-8359-f4f72d8b91f9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.37+00
0c4aba49-158a-4705-a396-10aa69f17fb5	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.478+00
1251d0a8-c54d-4d62-87f1-7beac894f97c	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.583+00
1a01c116-29a3-46cc-9249-7a11ab5d9c6f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.694+00
83f9a77d-e79d-45dd-9e22-60e7d3d72ae8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:02:03.822+00
a9809ff5-e86c-4b7d-a966-57acbcfe5f58	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 12:02:03.969+00
c615e2a6-e31e-40b3-87ef-b5e6a7de8e1c	\N	AUTH_LOGIN_SUCCESS	User	d37e261d-56e4-4d63-97e4-6bb48916e7db	null	{"role": "CASHIER", "username": "cashier_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.206+00
19b2f684-138e-4ec3-8424-073efc6ce289	\N	STOCK_ADJUSTMENT	Product	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "a0d0b6c1-85ba-4c01-810d-c8d3b47b01a7", "movementId": "94805483-eedf-47f4-adca-95ba13e3bc9b", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 12:32:29.288+00
43abc11d-a465-472d-a090-77aeb1db8b9a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 12:32:29.769+00
3048da6b-c918-4271-88a7-3eeee087dac6	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:30.991+00
0689fe9f-961a-44c1-97dd-c0616350c591	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.134+00
ec4f9627-8839-42ad-a3ea-eff6286b0291	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.293+00
d60339dd-cfc3-47d8-b7d2-15a95f44d092	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.418+00
2d899a11-a956-40ee-a255-10106bf0e240	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.536+00
7838e2e8-e001-4d64-a081-b3ccdef921bf	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.633+00
82437a11-80b7-4dc2-bf9a-196d9edb4704	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.733+00
703e7675-6180-4c1d-ad08-ace356678754	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.85+00
2327fb2e-2e2b-4bca-9ff6-398a7f521f6c	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:31.962+00
4764c3cb-46fc-4b94-af7f-02af263fff1a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 12:32:32.056+00
bbc5a9d4-8629-4fa0-bf0a-db8b15c640af	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:39:56.203+00
ef2e89ec-8d2f-4bbc-b76c-c7e46b95fd58	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	24c13763-517f-486a-9d53-227b40370d88	null	{"weightKg": "1", "labelCode": "LBL-20261123-207255", "productId": "c4341c35-12ce-40b4-81a8-f3bc0803429d", "unitPrice": "380", "productName": "Carrots", "totalAmount": "380"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:40:52.191+00
784a66b6-15cd-4540-a624-1da84fb6b144	d2000ccd-1611-4927-a464-bee8d623e8fc	REPRINT_LABEL	WeighingLabel	24c13763-517f-486a-9d53-227b40370d88	null	{"reason": "Immediate re-print from station terminal", "labelCode": "LBL-20261123-207255", "newPrintCount": 2}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:41:25.704+00
54b56553-80f0-4d89-bbd2-0439696eadf8	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	185fe489-045e-406a-9dd7-4731130af485	null	{"weightKg": "1", "labelCode": "LBL-20261123-134225", "productId": "c4341c35-12ce-40b4-81a8-f3bc0803429d", "unitPrice": "380", "productName": "Carrots", "totalAmount": "380"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:02:08.94+00
e3decc1a-928e-4542-bd7f-50cfb4a6fd4d	\N	TEST_ACTION	TestEntity	bb2c0141-e0d0-4605-b431-cf1d8767586a	\N	\N	\N	\N	2026-11-23 13:12:49.641+00
8bd58e87-30c5-46ab-81de-0083267f4cc3	\N	STOCK_ADJUSTMENT	Product	7a92c754-f5b1-4824-b2b0-3818d46f22de	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "cbebac01-3f52-431e-89d1-133f1300e37a", "movementId": "ed23250b-5c6a-4df6-a592-0346182848bd", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 13:13:00.859+00
6385e8aa-b373-492f-8eb9-42a8757dbad9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 13:13:01.193+00
d53b610f-fd84-4222-a2e2-9529a44c4547	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.279+00
8462d750-7e99-478e-a6d2-497c4454aec9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.423+00
c4edc8ba-5a50-4e20-a2d7-dab65bbe0f95	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.569+00
e07f8226-e886-4d3f-9ba8-336f2cdc1230	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.709+00
c8846062-7047-4470-b2d2-0f32b8e55924	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.848+00
6802979c-cfc0-4a84-889a-c16944061f4a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:02.988+00
cfb6be54-97b2-40f5-a48e-de4a6d4dc4a9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:03.123+00
0ce9037c-2626-4996-9067-6247fe806f76	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:03.331+00
949be079-b3e8-427d-b9c5-cbeedebb4202	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:03.484+00
7a1e5db0-9429-44f5-b1a0-e6a9da55b339	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-23 13:13:03.615+00
762ba282-568c-431b-8037-df7a4a672d1e	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	20198d31-2e96-4be5-a6d3-be8096c23089	null	{"weightKg": "1", "labelCode": "LBL-20261123-373517", "productId": "3fd3a633-ab0f-4116-aad6-54112ebd84f6", "unitPrice": "120", "productName": "Gotukola", "totalAmount": "120"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:21.383+00
379fe4f4-9f5d-416f-99bb-9a4c19e3d538	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:27.983+00
403f06c5-8f9c-4054-b257-fa302b620e96	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGIN_SUCCESS	User	ba1810b8-54f1-409f-a6e1-2078f71fa5be	null	{"role": "CASHIER", "username": "cashier1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:34.019+00
25fede3d-a88a-4208-b872-5fd4d5a785c4	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 13:13:03.786+00
7caebfa4-9fc9-4b7c-8303-9dc0be7b969e	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 06:47:39.996+00
7e5dd0a2-874a-4ac8-97aa-e5ad975a091a	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 06:47:42.488+00
303f6626-38c9-48f9-a96f-15cac8889dc0	\N	AUTH_LOGIN_SUCCESS	User	8eaa58a2-594e-4268-94a5-03fb8d7bbac3	null	{"role": "CASHIER", "username": "cashier_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:39.065+00
ce9f6cc3-f03c-41f4-a1f9-4f59cee5c305	\N	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:38.92+00
52d584e4-138c-4fec-8fe5-d8afec7ead09	\N	GENERATE_LABEL	WeighingLabel	ef50904f-f9d1-4c05-8b3c-4e4ce9f18e60	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-262295", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 06:57:38.949+00
a55a474d-95cb-49be-9f9d-54f41b2a6215	\N	RECEIVE_DELIVERY	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-b20888fc-f0ea-4e88-8a4e-da9cca76d61c", "batchNumbers": ["BATCH-20261124-1452", "BATCH-20261124-9235"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 06:57:38.989+00
493924da-0783-4b66-9d41-03f7d6447b7b	\N	STOCK_ADJUSTMENT	Product	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "deaa9e75-03e6-4254-a80e-3710c4b200de", "movementId": "492e80fa-111f-4889-bc2b-7eb257f1e893", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 06:57:39.188+00
68f54489-daf0-49dd-ba5d-fd264b82210b	\N	VOID_LABEL	WeighingLabel	ef50904f-f9d1-4c05-8b3c-4e4ce9f18e60	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 06:57:39.027+00
97978cc5-424b-43bf-ad00-dd9b97b874f7	\N	CANCEL_CHECKOUT	Sale	2bd5f08f-1ac1-483f-aa1f-1360a216eab5	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 06:57:39.051+00
8721514f-39ea-4f13-a647-a3cd0f37ed80	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 06:57:39.491+00
b5028b1f-4d5c-4fab-ab39-dc64417bd13e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.338+00
fcaacda0-83dd-4fe7-b8d4-76c85fc81153	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.414+00
2315b132-6b93-4a44-9038-3fcb3b632982	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.488+00
b68eea5f-f661-402d-ade6-7a05a5811be4	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.563+00
c2ae4ff6-c193-4723-a756-1ac51b91f427	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.638+00
5fa7af68-ec84-433d-ba62-b0d449609e79	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.719+00
228555eb-3c3a-41d6-9de8-535d260277a4	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.812+00
60687ec2-d949-4f3d-acd9-f64f277feae8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:40.905+00
7c2600de-36d7-45ce-b6c4-a9608c6ffdcc	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:41.001+00
e85cc631-cd1e-41a2-bfc5-20923328b9f1	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 06:57:41.105+00
feb9dd76-8d44-4faa-b34d-755772cb7b60	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 06:57:41.249+00
07b172ce-de43-471f-8774-d164687bb09d	\N	RECORD_WASTAGE	WastageRecord	a0dd091f-92e8-4406-b737-9b04176d390a	null	{"reason": "SPOILED", "batchId": "9d6f6087-fa5f-48be-8401-e3e15086484d", "productId": "c8b1d428-2ea1-4755-8233-63ccf030e3ab", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-057140", "productName": "P9 Lettuce 057140"}	127.0.0.1	\N	2026-11-24 07:07:37.963+00
515b0d86-e08b-4d4f-9131-c17adfb38f03	\N	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 3}	127.0.0.1	\N	2026-11-24 07:07:39.196+00
27431be7-10c2-4ef2-99aa-0c889d0eb083	\N	VOID_LABEL	WeighingLabel	510c99c6-fed0-4b23-b83e-b54d2b7cfd6f	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 07:07:38.443+00
026d6d10-d510-4a13-a4fb-ae8c3403bf7f	\N	GENERATE_LABEL	WeighingLabel	ce30fa5b-c24b-4373-b19f-819f90ab7ec0	null	{"weightKg": "2", "labelCode": "LBL-20261124-290747", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 07:07:37.921+00
bedbd144-003a-4647-a9a1-dfcf63a7140d	\N	REPRINT_LABEL	WeighingLabel	4d14645e-10e0-4920-b3fa-19da39702914	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-800006", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 07:07:38.329+00
c297282b-13e7-4f83-a37b-25bd853d9751	\N	GENERATE_LABEL	WeighingLabel	4d14645e-10e0-4920-b3fa-19da39702914	null	{"weightKg": "1", "labelCode": "LBL-20261124-800006", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 07:07:38.249+00
b86be0c1-2a8d-4770-8041-b68ed53d9410	\N	GENERATE_LABEL	WeighingLabel	510c99c6-fed0-4b23-b83e-b54d2b7cfd6f	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-100976", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 07:07:38.376+00
1420773e-8638-4c2c-92da-5f17fd384f3b	\N	GENERATE_LABEL	WeighingLabel	ca964a7a-0d70-41c9-b192-79169ad92164	null	{"weightKg": "3", "labelCode": "LBL-20261124-210561", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 07:07:37.982+00
cc4704d2-d154-454b-82fe-377f07494dd8	\N	UPDATE_PO_STATUS	PurchaseOrder	56deca52-ac7c-4ee0-8cba-4621866a9ef4	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:07:38.119+00
9cec40d6-02b8-48a0-86c6-b556b4301419	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "itemCount": 2, "totalCost": "5400", "supplierId": "e6fd0824-570a-44c1-a72a-e2deac2b726d"}	127.0.0.1	\N	2026-11-24 07:07:38.177+00
8c0ab6fb-a365-4f74-a69d-b8d7114b1b13	\N	UPDATE_PO_STATUS	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:07:38.228+00
e97cd46c-82d4-4ff8-945a-782d2db2131f	\N	RECEIVE_DELIVERY	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-9cd34461-7a97-4290-aba4-e654c0a79e16", "batchNumbers": ["BATCH-20261124-6346"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 07:07:38.335+00
e3949c00-44dd-406a-bf98-eb341f8ba571	\N	RECEIVE_DELIVERY	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-77009531-9e2b-4246-bdbe-6fdb0c434ff1", "batchNumbers": ["BATCH-20261124-6411", "BATCH-20261124-2718"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 07:07:38.47+00
e44889fd-a751-40a4-8437-557ddc3d999f	\N	STOCK_ADJUSTMENT	Product	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "07619b43-59d8-480f-a22e-4fc084fbc2ae", "movementId": "6c16fdc5-f237-46f8-b203-f23204a43460", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 07:07:38.727+00
8606bac2-2178-46e0-99c6-b28b8a94ff22	\N	STOCK_ADJUSTMENT	Product	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "5678427e-7ec8-48bb-9e03-611239f63cac", "movementId": "df41f5f3-4175-4fcb-ab8c-c22329e0da9e", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 07:07:38.777+00
bca235e9-1adf-4e8e-9e9e-abc45ac76737	\N	PRODUCT_CREATE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	null	{"sku": "SKU-TOM-6548", "name": "Organic Tomato 56548", "categoryId": "988e0c6f-326a-4054-8032-67a560cb7d3b", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 07:07:38.091+00
b932a5d5-6b63-4872-85e3-f2548890e098	\N	PRODUCT_PRICE_CHANGE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 07:07:38.278+00
d28ea82e-7990-4549-a33a-ab5a836567b8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 07:07:39.123+00
dcb6cbdc-c043-4aac-ac8c-06dc96deb033	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:39.863+00
66c91ba7-65c5-4da3-88a5-173c70b51303	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:39.988+00
2e2c0821-a4d2-49f2-a15a-69afc795cba8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.07+00
b4926254-2845-4e13-a6ab-255a6e5220f6	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.154+00
0e41358b-eeba-4fbd-9c2e-dc8e6e11e7e9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.238+00
d0814f6a-18cd-438d-add3-f8af841b4210	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.319+00
7246cade-b01d-4fd2-baf1-7d3e408001fe	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.393+00
088d9236-189f-48dc-b99c-e95e33eb9860	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.486+00
236da1e5-7fb3-4d4b-b526-b8ed1cee25e1	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.592+00
0b351fa3-7d06-4ffc-b1b2-6e2b5228f0b5	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:07:40.7+00
b7b2983f-acd6-4a19-9faa-e433b7b466ba	\N	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 55}	127.0.0.1	\N	2026-11-24 07:07:39.159+00
02370247-e7f5-4689-87f8-ab20b97af857	\N	RECORD_WASTAGE	WastageRecord	7ff4bf39-025c-41ce-be30-2e416a94275a	null	{"reason": "SPOILED", "batchId": "32d980b9-f7d7-4d6b-90df-2c1d41fa8a60", "productId": "576addd4-e18f-4d8c-bc14-ccf7c0e56e15", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-149815", "productName": "P9 Lettuce 149815"}	127.0.0.1	\N	2026-11-24 07:09:10.698+00
bdab4f87-1d3f-47b9-a0bb-ce811b02d7f3	\N	UPDATE_PO_STATUS	PurchaseOrder	f7b46a9e-bb3b-479f-85e1-38b51e25c508	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:09:10.994+00
83707ed8-b2d6-42e3-8e91-788d64321df0	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "itemCount": 2, "totalCost": "5400", "supplierId": "d426cfeb-65d3-416a-96ff-2672efcb4df7"}	127.0.0.1	\N	2026-11-24 07:09:11.096+00
d3545c7f-428d-41a1-951c-d11709a21c24	\N	UPDATE_PO_STATUS	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:09:11.17+00
6ddca73c-3db1-4ffd-9244-add00e1c8bce	\N	RECEIVE_DELIVERY	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-6cce6f21-e411-4390-9807-b131b56f2499", "batchNumbers": ["BATCH-20261124-6438"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 07:09:11.252+00
cf5d47cb-53cc-4b5e-b80e-71d0d8e69284	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 07:09:11.948+00
4fe02943-e129-4615-a535-97aa743af2b8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:12.805+00
af38ff5d-0780-4d31-8b7a-8c475083c6c4	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:12.894+00
65401395-1bd1-44b2-91da-c1055053b9dd	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:12.978+00
b6af2a18-e5a1-4762-9359-32fcab4d2a75	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.071+00
a782f809-8336-4768-bc3a-78f05c1b7b61	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.162+00
dfece269-b8db-484d-86e5-f20e31884436	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.245+00
9738e1e2-7521-4828-9860-c3780f1ca875	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.338+00
3c1d2f17-4b4d-442e-af0c-005e9062076c	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.427+00
92439e0c-d4cb-4c55-84ad-dc9f70710127	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.515+00
d8027f87-0705-4377-b385-b013ec9f6999	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 07:09:13.598+00
2e95f130-964a-4321-9057-5d2d64f42396	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 08:06:18.45+00
d0077b84-6c20-469a-964a-559220e0a468	\N	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 59}	127.0.0.1	\N	2026-11-24 07:09:11.661+00
4f164f1a-2709-40d2-ba3f-11dc6f5ac7c3	\N	STOCK_ADJUSTMENT	Product	26249704-a83b-4314-b038-20c7748caf15	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "ed2b9722-0541-4ba1-a04d-d35440d79323", "movementId": "f4f970bd-2f00-4d28-a448-0d85dac05680", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 08:44:46.695+00
5526dbfa-4a9c-4106-a85f-48754876876f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 08:44:47.016+00
3011a063-7892-42b9-b3cb-97e65ef1a605	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:47.828+00
d249d090-0a47-4ba1-9aa0-3b4846826c22	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:47.898+00
6d8da025-0fe3-43a2-96e8-e607357b1e00	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:47.968+00
76a9f8a6-27ca-4d36-a421-f38b2ce18b0b	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.036+00
55274b8c-44a1-4a8d-8f3f-3cdca25bb8a0	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.106+00
16e170fa-182a-4a16-b30a-06d906ef7ceb	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.176+00
6981ead2-cfe4-46e4-8393-2603371f112e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.244+00
f554dfdb-19a8-4d89-80f9-51da9641435a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.314+00
6b5c6be4-9c96-409d-987d-df21be136763	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.383+00
c52b7e08-240a-45e6-82a7-9c8ccdbcde8e	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "brute_force_user"}	null	127.0.0.1	\N	2026-11-24 08:44:48.457+00
2bf549a9-8353-4a2d-a059-558d6142d099	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 09:03:26.81+00
289d9dee-8d47-4cfc-991d-78bc4bd9d838	e05d1e06-cc2b-4439-bd79-e345de2ead45	RUN_FORECAST	ForecastRun	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	null	{"runDate": "2026-11-24", "modelVersion": "v1.0.0-lgb", "productsCount": 72}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 09:08:38.783+00
483a1d34-06ce-4bf6-a2e4-2158879cc79a	\N	CHECKOUT_SALE	Sale	d423e341-6032-46aa-92b7-25d553fe93cf	null	{"itemCount": 2, "paymentId": "8a3415f4-8db1-4c08-828a-c88639552bf4", "saleNumber": "SALE-20261124-3642", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 08:44:46.798+00
eec2df21-ddc4-4e73-beea-11b11b417e08	\N	CHECKOUT_SALE	Sale	c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	null	{"itemCount": 1, "paymentId": "0249320e-8f1a-4dc4-bc1b-24f2cc11abc9", "saleNumber": "SALE-20261124-2611", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 08:44:47.099+00
0f970fd9-c00a-453a-a3c1-7caacf91f14f	\N	CHECKOUT_SALE	Sale	24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	null	{"itemCount": 1, "paymentId": "3494e0df-e0bb-4514-8d3f-83d7fa08910c", "saleNumber": "SALE-20261124-2810", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 08:44:47.312+00
3191f49d-1008-470f-90a2-fec3f72ad426	\N	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.904+00
fd851d4f-1f1d-4d1d-9c06-4d9a104a2afa	\N	AUTH_LOGIN_FAILURE	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	{"attempts": 1, "username": "admin_test_884818"}	null	127.0.0.1	\N	2026-11-24 08:44:47.128+00
fc43a88b-1853-4f6d-9297-f1df52fbdb66	\N	USER_DEACTIVATE	User	65983ce4-14fa-49f3-a42e-0519b532e589	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 08:44:48.726+00
d0623295-ea5f-4753-a372-c4079dbe3c74	\N	USER_SESSIONS_REVOKED	Session	66f3d77e-a805-4664-922c-c0ae362e9c6f	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:03:45.811+00
7bcec17d-551d-46e2-bbfc-98d142f63b8e	\N	TEST_ACTION	TestEntity	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	\N	\N	\N	\N	2026-10-19 04:28:21.566+00
23069ff3-4e61-4cd7-9c05-df5a4c5a8e81	\N	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.394+00
f1ce33f4-b88e-4f65-b3c6-fb5a4c799889	\N	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:06.665+00
dd85b005-bdfb-4bae-830c-f1010b41fc58	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:00:06.686+00
a38291ab-a098-4c9c-97e8-eaa5f84280e9	\N	AUTH_PASSWORD_CHANGE	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	null	127.0.0.1	\N	2026-10-20 04:00:07.249+00
e303e0cb-7b4f-4723-b506-1f1e337e5ab5	\N	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:07.34+00
ba763137-7147-4299-b108-2305ee8284a0	\N	AUTH_LOGIN_SUCCESS	User	27c9cdad-0559-4e23-a934-b0eb75dd41a2	null	{"role": "CASHIER", "username": "cashier_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.293+00
1ba210e9-c502-4ef1-972d-dc5ee8943924	\N	AUTH_LOGIN_SUCCESS	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	null	{"role": "ADMIN", "username": "admin_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.083+00
d56afd43-baed-44a6-a593-bb830119cbb2	\N	AUTH_LOGIN_SUCCESS	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	null	{"role": "ADMIN", "username": "admin_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.506+00
2b48c69c-581d-45e4-af41-316fded31a62	\N	AUTH_LOGIN_FAILURE	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	{"attempts": 1, "username": "admin_test_692528"}	null	127.0.0.1	\N	2026-10-20 03:58:13.762+00
e5e028ec-5d2e-422c-bd41-aaf23edb1e6e	\N	USER_SESSIONS_REVOKED	Session	23037422-95dc-43fe-9057-592577a3ea97	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 03:58:13.929+00
f006aed6-a51e-476c-844a-eca9a06d81ba	\N	USER_DEACTIVATE	User	23037422-95dc-43fe-9057-592577a3ea97	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 03:58:13.933+00
3a7ca224-fe16-4324-a779-8d517e359668	\N	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.442+00
686ca211-4017-48af-9397-2f5dba07802f	\N	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.828+00
0952c5ed-47de-4fbb-9260-2bd5f3a27b35	\N	AUTH_LOGIN_FAILURE	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	{"attempts": 1, "username": "admin_test_022961"}	null	127.0.0.1	\N	2026-10-20 04:03:44.02+00
b882ca4e-3fed-4905-8a0e-497643dfdf83	\N	USER_DEACTIVATE	User	66f3d77e-a805-4664-922c-c0ae362e9c6f	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:03:45.815+00
d930313a-8b44-4b4e-839c-62b76423e425	\N	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:45.922+00
31b1b6e3-b508-4a70-aed5-9f8acbfaa928	\N	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 1, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.786+00
d9f35375-28ba-4ddc-9e5f-af69a00c6755	\N	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 2, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.8+00
e3b40998-d457-4211-a0fa-5744daeeed47	\N	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 3, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.817+00
e5237062-2e1d-4bc0-befa-bb43950f42ff	\N	AUTH_LOGIN_SUCCESS	User	8bcf2919-6801-421a-acfc-dfc53e85db81	null	{"role": "WEIGHER", "username": "weigher_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.193+00
c53207a6-3004-47c0-bf1b-4fb75e5a100e	\N	AUTH_PASSWORD_CHANGE	User	8bcf2919-6801-421a-acfc-dfc53e85db81	null	null	127.0.0.1	\N	2026-10-20 03:58:14.328+00
ced848e1-e4e7-4db7-b2a9-a26f11b6c512	\N	TEST_ACTION	TestEntity	c4d5e40a-1ac8-449f-a2d9-92319886c803	\N	\N	\N	\N	2026-10-20 05:35:53.133+00
05aeb81b-3fa1-4039-9226-cbda36d3938d	\N	AUTH_LOGIN_SUCCESS	User	cdedeabe-a476-42d7-8f2a-c42f08c100d5	null	{"role": "CASHIER", "username": "cashier_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.999+00
266bb5c5-8d1a-4925-b733-81f46c403217	\N	AUTH_LOGIN_SUCCESS	User	31c15b2d-860c-46e0-82e2-29cbbd913f3f	null	{"role": "CASHIER", "username": "cashier_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.498+00
83a84849-c6a6-40f3-ba30-a997aa91f891	\N	AUTH_LOGIN_SUCCESS	User	99b02142-5887-48fb-9bac-79111fd086a5	null	{"role": "CASHIER", "username": "cashier_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.654+00
01a15fd0-7c92-4c19-9d23-bba205e751e7	\N	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.554+00
6eff33e0-9b5b-406a-ae2c-ae516e095a5d	\N	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:45.624+00
af73ff3e-1fff-476d-8bc1-6d0cb2e99d6f	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:03:45.652+00
0901a68b-1c86-49eb-bdab-40b73779a2d9	\N	AUTH_PASSWORD_CHANGE	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	null	127.0.0.1	\N	2026-10-20 04:03:46.266+00
b266a0e4-83b9-49f0-88b5-6522fc36cc88	\N	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:46.387+00
9e761255-f70f-4f83-9ff9-7aae2cd8d23e	\N	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 1, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.074+00
a9dc61fd-4b3b-4b1c-b035-ff885d2659c1	\N	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 2, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.184+00
a011527a-7a90-4bb8-9ebc-aa3c73e3a31f	\N	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 3, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.294+00
78f74c63-9d0c-4e0c-a19c-8cf25fb5da74	\N	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 4, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.393+00
43031f8a-b8c9-4e82-9563-1a46773e971b	\N	AUTH_ACCOUNT_LOCKED	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 5, "username": "lock_test_1792468804892", "lockedUntil": "2026-10-20T04:15:05.403Z"}	null	127.0.0.1	\N	2026-10-20 04:00:05.493+00
83a4014e-e728-458b-b6d6-fbda087491ce	\N	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.282+00
3eb35354-c639-4834-a436-03ff6483324c	\N	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.7+00
dee7d80d-68f2-4254-932b-4ce7163d6adc	\N	AUTH_LOGIN_FAILURE	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	{"attempts": 1, "username": "admin_test_803786"}	null	127.0.0.1	\N	2026-10-20 04:00:04.886+00
3cc2afad-602c-4bd8-987e-d68c4ca85255	\N	USER_SESSIONS_REVOKED	Session	72ee6845-dd6b-4381-b78b-4c9db33889e7	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:00:06.828+00
94ee08bc-b98b-4584-9909-abb15ef90c3d	\N	USER_DEACTIVATE	User	72ee6845-dd6b-4381-b78b-4c9db33889e7	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:00:06.831+00
031def02-65af-496e-a331-58d4a01a33aa	\N	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:06.936+00
11ed7236-77fa-43e9-90e5-18f8b561807a	\N	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 1, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.524+00
e531737c-5597-48c7-a14d-17783ac740ab	\N	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 2, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.611+00
ed080a84-23aa-4f0e-ac9c-983009c68c6a	\N	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 3, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.696+00
b6c52448-2ff5-4362-8dd5-0c098c0e05a5	\N	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 4, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.781+00
7d461a7c-2ad2-4b12-a672-2281885d2eca	\N	AUTH_ACCOUNT_LOCKED	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 5, "username": "lock_test_1792468890366", "lockedUntil": "2026-10-20T04:16:30.789Z"}	null	127.0.0.1	\N	2026-10-20 04:01:30.865+00
a5054912-ecf6-4cc1-b5d6-d9eb651dc511	\N	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.816+00
2e8cdde3-cdcc-4c28-b19f-ec491b51768e	\N	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:30.178+00
74237a55-ef94-4636-a7fe-98a5302ea21b	\N	AUTH_LOGIN_FAILURE	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	{"attempts": 1, "username": "admin_test_889296"}	null	127.0.0.1	\N	2026-10-20 04:01:30.362+00
ad53e003-c9f0-4516-a05e-39badc4aecf6	\N	USER_SESSIONS_REVOKED	Session	3afbe6e7-e961-4c18-87bf-5526e8c01a40	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:01:32.105+00
25cedc1f-8846-4f78-b3fe-75f415fb3f89	\N	USER_DEACTIVATE	User	3afbe6e7-e961-4c18-87bf-5526e8c01a40	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:01:32.11+00
907e7e2d-b8a7-4158-a89a-6ea8847d8439	\N	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:32.229+00
3abe55a2-7d6c-43db-99be-f689749de827	\N	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 1, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.204+00
c1d54e15-2630-4a0f-b2c9-bdba2f1aca4c	\N	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 2, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.287+00
5c5320f5-5b67-4a15-a464-31c114f60d96	\N	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 3, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.378+00
92801a4b-67cd-4212-b16d-9c9f2ebaf52d	\N	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 4, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.469+00
f2f25a49-215c-4504-b224-3d76125b0ad4	\N	AUTH_ACCOUNT_LOCKED	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 5, "username": "lock_test_1792469024026", "lockedUntil": "2026-10-20T04:18:44.477Z"}	null	127.0.0.1	\N	2026-10-20 04:03:44.559+00
2288c1a4-db1a-4feb-9150-c2c9500cf93e	\N	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.908+00
bde4a7e0-4fe6-4f7b-9f05-039497a34c0b	\N	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:31.908+00
f1311402-1b09-46d4-bc33-add89e8e83ce	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:01:31.933+00
b2e0cf75-b05d-4c0d-897e-1765c2f878cf	\N	AUTH_PASSWORD_CHANGE	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	null	127.0.0.1	\N	2026-10-20 04:01:32.615+00
f9b85603-ec32-494a-8413-cc794ef3a9a2	\N	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:32.731+00
734e7649-2374-440c-9184-452abea8be00	\N	TEST_ACTION	TestEntity	070d9d26-3ea8-4bae-8101-588485fc5601	\N	\N	\N	\N	2026-10-20 04:01:52.659+00
6054678e-2066-4840-9915-fcd497ebce58	\N	TEST_ACTION	TestEntity	500d784a-49fd-43dc-a4b2-c905f7e79459	\N	\N	\N	\N	2026-10-20 04:03:40.535+00
a3486709-064d-4221-9210-689cbb01359d	\N	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.132+00
3296270f-4387-409d-be76-954679b466db	\N	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.213+00
e74264e1-394f-4455-aa91-fe12944b62a8	\N	AUTH_PASSWORD_CHANGE	User	61236352-1055-4936-a34a-793d65b0778e	null	null	127.0.0.1	\N	2026-10-20 05:36:12.871+00
27ae71eb-d113-4db4-b1da-211731c0af84	\N	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.976+00
8ffff579-4a11-4dd1-894e-9ba0397b775e	\N	CATEGORY_CREATE	Category	0fcf3e3e-ef61-4928-bb40-008ddfdc671e	null	{"name": "Leafy Vegetables 35651", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:12:15.99+00
b702487e-2993-403e-9727-0648d3dc6ab2	\N	SUPPLIER_CREATE	Supplier	9bd6d112-f9dc-49e5-a6e6-3921ea587251	null	{"code": "SUP_5652", "name": "Wholesale Farm 35652", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:12:16.059+00
ab803f9a-b9bf-4227-96aa-7d86b4c20254	\N	PRODUCT_CREATE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	null	{"sku": "SKU-TOM-5652", "name": "Organic Tomato 35652", "categoryId": "9255033b-d54e-4012-ba12-03798d0f8959", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:12:16.125+00
80c8daba-1dbd-4d9c-905d-d80b58a575f9	\N	PRODUCT_PRICE_CHANGE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:12:16.19+00
0a8cbd77-f17c-46b5-a610-645dec84922f	\N	PRODUCT_PRICE_CHANGE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 10:12:16.216+00
cd68c5ee-be37-42fe-af9e-f8546f2b4439	\N	AUTH_LOGIN_SUCCESS	User	df9d6e55-03ca-4c82-8b60-cac714fe6aee	null	{"role": "CASHIER", "username": "cashier_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.238+00
ef78e992-fe0c-4149-ae10-b30b2c3c54e3	\N	CATEGORY_CREATE	Category	69e5038a-411a-48bd-acc4-a4ae13a3a323	null	{"name": "Leafy Vegetables 86039", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:11:26.406+00
6299a6ad-540d-4562-bac9-3053106926a4	\N	SUPPLIER_CREATE	Supplier	667dab85-e471-40b7-963b-ca9b9f69d959	null	{"code": "SUP_6040", "name": "Wholesale Farm 86040", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:11:26.48+00
1907c081-9f07-45f2-80e6-180052ad03af	\N	PRODUCT_PRICE_CHANGE	Product	16344194-169a-4f14-95a5-63be91541230	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:11:26.653+00
04e58e68-215c-443e-8cd3-965f821f4e8c	\N	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.029+00
da2b53d8-7d17-4293-93a7-62985b6147af	\N	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.418+00
4fa8f224-3a28-47da-b8b1-f40cc8ca997d	\N	AUTH_LOGIN_FAILURE	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	{"attempts": 1, "username": "admin_test_569504"}	null	127.0.0.1	\N	2026-10-20 05:36:10.624+00
3c0f7df0-8577-42c0-af2b-e314024fffa3	\N	USER_SESSIONS_REVOKED	Session	f835b00c-876f-47e5-be72-ddf5ff5f16b8	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 05:36:12.406+00
470fb2ce-0b0b-446d-9edc-97004a097cca	\N	USER_DEACTIVATE	User	f835b00c-876f-47e5-be72-ddf5ff5f16b8	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 05:36:12.409+00
726b2c00-3bb4-4370-af6a-e7ed5eaa13fb	\N	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.514+00
c181b2a3-8982-47a9-9a10-f35a56bed111	\N	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 1, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.799+00
608b51fd-03b2-4aba-9f31-417f62f5b4be	\N	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 2, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.891+00
c5eb713a-e47e-4503-9f5c-cb8a8d0e20ed	\N	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 3, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.985+00
3390a819-0223-4d2c-8689-1775827e6d9b	\N	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 4, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:11.088+00
a3660c11-fa4c-4fe0-b5b2-d8832376d16d	\N	AUTH_ACCOUNT_LOCKED	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 5, "username": "lock_test_1792474570628", "lockedUntil": "2026-10-20T05:51:11.097Z"}	null	127.0.0.1	\N	2026-10-20 05:36:11.186+00
55d6ac50-2bee-4cf9-9529-8ebaf68b4b4b	\N	TEST_ACTION	TestEntity	e2a97ba9-ef90-48cf-b962-328d401327d6	\N	\N	\N	\N	2026-11-23 10:12:36.296+00
40352db0-d8a8-4d65-b161-ba833c65a27b	\N	CATEGORY_CREATE	Category	90bb1e68-24c7-4d10-8ed0-8f5c86472b03	null	{"name": "Leafy Vegetables 61197", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:12:42.16+00
d2f78cee-bcbe-41f7-a695-9d5c267e00a0	\N	SUPPLIER_CREATE	Supplier	1787d763-a976-4ad5-af22-7436569e4c9d	null	{"code": "SUP_1198", "name": "Wholesale Farm 61198", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:12:42.277+00
f707cab4-2b76-4fc9-bd88-fe6a3f6af17e	\N	PRODUCT_CREATE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	null	{"sku": "SKU-TOM-1198", "name": "Organic Tomato 61198", "categoryId": "7de00cce-8722-452a-b7a8-7502ffa77267", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:12:42.509+00
57869a60-7370-49a7-b599-d11e46da7afb	\N	PRODUCT_PRICE_CHANGE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:12:42.807+00
b06782bb-6613-4745-82e4-a2d74ae361d7	\N	PRODUCT_PRICE_CHANGE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 10:12:42.92+00
8e426b6d-c4d6-4454-969e-1044a92d5137	\N	AUTH_LOGIN_SUCCESS	User	71d71a38-a157-4f5b-8058-118dbdd53268	null	{"role": "CASHIER", "username": "cashier_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.924+00
b7b9cdb8-3a5a-42d2-b1e4-28c5225aac22	\N	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.005+00
3d164063-a760-4e21-963e-ce68c7c66b50	\N	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.679+00
071d74f9-7c8f-40d8-8ed7-9ce6bc3d1ac7	\N	AUTH_LOGIN_FAILURE	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	{"attempts": 1, "username": "admin_test_320052"}	null	127.0.0.1	\N	2026-11-23 12:02:01.935+00
836f4cca-f753-45b0-82ac-ff58aa558ec8	\N	USER_SESSIONS_REVOKED	Session	def3643b-7453-43ed-81ff-af8be10656e7	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 12:02:04.157+00
39327519-2586-4433-8961-54b09564581c	\N	USER_DEACTIVATE	User	def3643b-7453-43ed-81ff-af8be10656e7	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 12:02:04.163+00
2340fd14-ef30-4889-b9cb-feb7b981b306	\N	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:04.318+00
636d78ff-a291-4c50-900c-2f46bd61367e	\N	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 1, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.72+00
f6f45a65-4f41-4920-8e89-27bbcfdf0aa7	\N	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 2, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.821+00
f994e21a-2882-40e4-97cc-f781684d07d4	\N	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 3, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.919+00
a747b611-f97c-42fd-b6df-438a35c4ab44	\N	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 4, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:02.011+00
0b8f79f3-76d5-4346-a6bc-f000a3ac322e	\N	AUTH_ACCOUNT_LOCKED	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 5, "username": "lock_test_1795434481553", "lockedUntil": "2026-11-23T12:03:02.022Z"}	null	127.0.0.1	\N	2026-11-23 11:48:02.105+00
87579eda-d2d0-45a8-a908-36776eac3c30	\N	AUTH_LOGIN_SUCCESS	User	b92338dd-bf6e-4e37-93a8-df3bf4aa9d3a	null	{"role": "CASHIER", "username": "cashier_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.329+00
aac96f07-a518-4261-8947-16aad3a182be	\N	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 1, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:43.964+00
afb892de-5598-4e02-b79b-c74edc646d22	\N	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 2, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.128+00
ccb03911-8488-4297-9b71-0bca6c66e80a	\N	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 3, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.28+00
ef4688fa-195b-415b-8e10-cb50cf477d44	\N	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 4, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.466+00
c0758498-bfe5-4987-9a25-6e4287a8f2ba	\N	AUTH_ACCOUNT_LOCKED	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 5, "username": "lock_test_1795428763720", "lockedUntil": "2026-11-23T10:27:44.484Z"}	null	127.0.0.1	\N	2026-11-23 10:12:44.642+00
39ccc8d9-3ddf-4108-9085-09a412b84bb1	\N	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.484+00
3455600e-a561-4c9f-834f-37959c08abc6	\N	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:43.325+00
0d8488a5-cc06-40a5-b90b-de6bc8892a51	\N	AUTH_LOGIN_FAILURE	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	{"attempts": 1, "username": "admin_test_761701"}	null	127.0.0.1	\N	2026-11-23 10:12:43.713+00
f5a00421-9d40-4a70-8f53-249376abbf90	\N	USER_SESSIONS_REVOKED	Session	fed2fa6a-496a-4136-a5a3-6b672cfa95ed	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 10:12:46.762+00
65bd5032-3a4d-46c3-b29e-cf2cf0f0ef62	\N	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.697+00
7a30a0e2-16c5-42b9-8d98-b306e554708e	\N	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:46.373+00
4808013f-2b00-4f0b-b93e-ec56c9bd226f	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 10:12:46.428+00
22e6100a-924b-4ba2-940d-06bf4b7c501c	\N	AUTH_PASSWORD_CHANGE	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	null	127.0.0.1	\N	2026-11-23 10:12:47.625+00
7668b4b1-0325-43f1-b6a2-5b03e939017d	\N	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:47.784+00
2013237a-c33e-464d-961e-145cdacddc49	\N	TEST_ACTION	TestEntity	3e28ee08-b644-448f-b656-230e0d998308	\N	\N	\N	\N	2026-11-23 11:47:43.637+00
a9df31b3-36fc-48a2-a644-4d7a04508dd4	\N	CATEGORY_CREATE	Category	07f7dcd7-1d86-4dfb-b38f-9b88ca9bf6ae	null	{"name": "Leafy Vegetables 79849", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 11:48:00.673+00
f3a58028-486e-4db7-a488-d2d2e8998622	\N	SUPPLIER_CREATE	Supplier	21f75fe3-48af-49aa-a785-d5870e389cd0	null	{"code": "SUP_9851", "name": "Wholesale Farm 79851", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 11:48:00.783+00
5dcc7fc4-24d5-4b93-9e42-942b22c3ba1e	\N	PRODUCT_CREATE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	null	{"sku": "SKU-TOM-9851", "name": "Organic Tomato 79851", "categoryId": "9345da51-c46f-4cd5-b08b-e0de57da21ab", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 11:48:00.936+00
0a58f905-ad40-4e44-acca-a41d0df9fe06	\N	PRODUCT_PRICE_CHANGE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 11:48:01.111+00
6e2e3131-e992-44b8-a0c0-6e5b7c4c3bfe	\N	PRODUCT_PRICE_CHANGE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 11:48:01.168+00
5d6f17c8-88f0-4ac6-85d0-91da309cf59b	\N	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:00.91+00
e07e2067-65fa-4a0c-8d5e-1372ca10bd37	\N	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.354+00
40b952ca-6873-436f-b24a-ac226acf3bd9	\N	AUTH_LOGIN_FAILURE	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	{"attempts": 1, "username": "admin_test_480195"}	null	127.0.0.1	\N	2026-11-23 11:48:01.548+00
9c59ce89-491b-4837-b366-4936e77c351f	\N	USER_SESSIONS_REVOKED	Session	900d1e83-6536-407f-9cbe-cf7771dc4ab0	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 11:48:03.23+00
907cc48a-7fc7-498f-a01b-4d311fd59f76	\N	USER_DEACTIVATE	User	900d1e83-6536-407f-9cbe-cf7771dc4ab0	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 11:48:03.233+00
db77bf3c-767f-4b85-bbcb-259e8c94acaa	\N	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.342+00
ecc8bebd-c9a7-4a09-960b-d83e5d340095	\N	VOID_LABEL	WeighingLabel	bb01ded8-4b66-4dc4-90d3-1129da303531	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-23 12:32:29.041+00
e46d83f9-8599-4b30-9111-b10598953a9d	\N	AUTH_LOGIN_SUCCESS	User	b47d1edc-a93b-4bfd-91a8-0d9daaa6e23e	null	{"role": "CASHIER", "username": "cashier_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.147+00
e6240463-28d8-4743-bc29-b973eb92725a	\N	CATEGORY_CREATE	Category	ef7cfa21-d403-400a-899a-715b128cd3da	null	{"name": "Leafy Vegetables 46839", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 12:32:28.034+00
391054e1-9433-40e8-9b38-d85819aaec10	\N	SUPPLIER_CREATE	Supplier	99b26dd7-5e84-4d24-9397-c5a162e66a23	null	{"code": "SUP_6841", "name": "Wholesale Farm 46841", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 12:32:28.361+00
21ac3a6b-cec5-4ad6-bc53-cea7ae1d8c3a	\N	PRODUCT_CREATE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	null	{"sku": "SKU-TOM-6841", "name": "Organic Tomato 46841", "categoryId": "debcaaa3-3389-43a0-b006-9babc2b07635", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 12:32:28.558+00
1251608f-42d3-4b7f-b983-98cf4abbd54b	\N	PRODUCT_PRICE_CHANGE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 12:32:28.775+00
35987c69-b18b-40ae-8ada-8993b57e62bc	\N	PRODUCT_PRICE_CHANGE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 12:32:28.863+00
61d73610-f812-4478-ba5c-ad3263737d51	\N	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.031+00
96d11375-8257-40d5-b77c-2f1e74e721d5	\N	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.027+00
80d23fb4-a0cc-4134-b65d-b9f7fa437594	\N	AUTH_PASSWORD_CHANGE	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	null	127.0.0.1	\N	2026-11-23 11:48:03.683+00
d21a4d30-0fe3-4550-810e-53dad63d5270	\N	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.797+00
9ec59404-c094-408d-abd6-59137aafc29b	\N	TEST_ACTION	TestEntity	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	\N	\N	\N	\N	2026-11-23 12:01:42.737+00
da0b1fc0-35bf-467c-81b7-b1cac49a37ae	\N	CATEGORY_CREATE	Category	cc630f33-5a57-4080-8d96-0ff501120d74	null	{"name": "Leafy Vegetables 19549", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 12:02:00.61+00
5a7935d0-118d-4307-a45a-a2cc96b0d33c	\N	SUPPLIER_CREATE	Supplier	059e37ec-ce18-4525-85dd-20e62290b384	null	{"code": "SUP_9551", "name": "Wholesale Farm 19551", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 12:02:00.779+00
142d38f0-71e1-4f88-a424-964f2b2cb028	\N	PRODUCT_CREATE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	null	{"sku": "SKU-TOM-9552", "name": "Organic Tomato 19552", "categoryId": "9b61ed1c-3467-405d-ad4b-aa014e891ac5", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 12:02:00.984+00
016a784a-5b96-458c-a763-8b61413dc2ab	\N	PRODUCT_PRICE_CHANGE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 12:02:01.209+00
de6bfcdf-a5ee-4817-8898-c7bb860094fa	\N	PRODUCT_PRICE_CHANGE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 12:02:01.301+00
874e8386-2adc-4818-8ac5-606c00783949	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	12112f29-7b82-4ca4-a391-23bbf77c7cb4	null	{"poNumber": "PO-20261123-6887", "itemCount": 2, "totalCost": "3540", "supplierId": "7b2f438b-b66c-443a-9dc3-75fcaf18e38b"}	127.0.0.1	\N	2026-11-23 12:02:00.798+00
c421d3e6-70f7-4ed3-b07c-f8a7f29800b3	\N	UPDATE_PO_STATUS	PurchaseOrder	12112f29-7b82-4ca4-a391-23bbf77c7cb4	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:02:00.991+00
f131502e-adda-4a1e-a860-a0b927373ab9	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "itemCount": 2, "totalCost": "5400", "supplierId": "7b2f438b-b66c-443a-9dc3-75fcaf18e38b"}	127.0.0.1	\N	2026-11-23 12:02:01.069+00
1f9bce6f-63d0-46f2-bdc4-2c36a37c7a48	\N	UPDATE_PO_STATUS	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:02:01.142+00
4d563ad3-dbbd-4da7-a9f4-1d8f9e4f475f	\N	RECEIVE_DELIVERY	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-5b7e4b41-dba0-4a8f-8048-5e40ea5f5c40", "batchNumbers": ["BATCH-20261123-7438"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 12:02:01.241+00
e5dd6c52-fcf2-4c7d-8d3f-f61e6a4df641	\N	RECEIVE_DELIVERY	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-f0f48038-0fa3-427f-97fb-bdc35b26e231", "batchNumbers": ["BATCH-20261123-4745", "BATCH-20261123-3756"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 12:02:01.387+00
5661e18f-37e5-45bd-b9ec-3f9a31e96bd2	\N	STOCK_ADJUSTMENT	Product	9a5f97d0-dacf-48a6-a994-ffd47d96893c	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "da881315-29dc-463f-8714-8d9e5d0e4e45", "movementId": "7d67d01e-3a3a-4060-95d1-59e86cd56ae8", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 12:02:01.627+00
45e57965-1bc0-4069-b31a-986b10f94c9c	\N	STOCK_ADJUSTMENT	Product	9a5f97d0-dacf-48a6-a994-ffd47d96893c	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "b1b2f0ad-359e-4c32-9923-a69dffa826a2", "movementId": "432f439f-cecb-4e54-8846-eb61d22c279a", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 12:02:01.676+00
614b8393-d75c-4e7a-868b-575c05797c2a	\N	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.18+00
8c423781-389d-4ed0-a168-002189eda0dd	\N	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:03.937+00
d56cce67-a759-4f59-9807-668d44186ac3	\N	AUTH_PASSWORD_CHANGE	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	null	127.0.0.1	\N	2026-11-23 12:02:04.639+00
11908325-1d82-4339-9f22-cc3f319fc44a	\N	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:04.73+00
b7b2829a-023f-4969-94dd-d83cb8d1f1b6	\N	TEST_ACTION	TestEntity	f507b2af-7799-4d64-8c08-8d7dbad913d9	\N	\N	\N	\N	2026-11-23 12:32:08.54+00
a0e95d49-ba46-4f37-a73b-1a603c697dff	\N	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 1, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.185+00
c3d1855f-23f7-49c2-bc04-325bf57ad5bb	\N	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 2, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.352+00
69ab1f12-5b48-4614-91cd-9ab987255bc9	\N	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 3, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.481+00
ea3decbd-a086-4c23-8a88-10068f39f24f	\N	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 4, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.6+00
331c12c9-5ec4-4a7e-9a0d-b0395cbda4a2	\N	AUTH_ACCOUNT_LOCKED	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 5, "username": "lock_test_1795435321943", "lockedUntil": "2026-11-23T12:17:02.622Z"}	null	127.0.0.1	\N	2026-11-23 12:02:02.728+00
070a1322-11e1-467b-bc0b-92ac732db006	\N	GENERATE_LABEL	WeighingLabel	0ec2f73f-5a83-4d0e-afa2-226dfaac6922	null	{"weightKg": "1.25", "labelCode": "LBL-20261123-200054", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-23 12:32:28.356+00
c39648c9-180c-42a0-93b3-84e5dcabe37e	\N	GENERATE_LABEL	WeighingLabel	46c43830-15da-481f-867b-a53680735c8c	null	{"weightKg": "2", "labelCode": "LBL-20261123-150044", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "300"}	127.0.0.1	\N	2026-11-23 12:32:28.449+00
6651124c-d7f8-4d4c-8b9c-2cee06fefd9b	\N	GENERATE_LABEL	WeighingLabel	6c9ba4c3-08b5-4f25-80a2-e2eae1a00506	null	{"weightKg": "1", "labelCode": "LBL-20261123-993657", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "150"}	127.0.0.1	\N	2026-11-23 12:32:28.803+00
0159f8f4-b6e7-4064-8bb1-79bb54fa0f37	\N	REPRINT_LABEL	WeighingLabel	6c9ba4c3-08b5-4f25-80a2-e2eae1a00506	null	{"reason": "Label smudge", "labelCode": "LBL-20261123-993657", "newPrintCount": 2}	127.0.0.1	\N	2026-11-23 12:32:28.89+00
52f6473d-efdb-43d6-8083-5ae7d399e15f	\N	GENERATE_LABEL	WeighingLabel	bb01ded8-4b66-4dc4-90d3-1129da303531	null	{"weightKg": "0.75", "labelCode": "LBL-20261123-146005", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-23 12:32:28.955+00
bff86e49-5825-4eb7-b2b0-c29cc8056787	\N	GENERATE_LABEL	WeighingLabel	6f5dd5c1-113f-4b26-b60c-19aeaf8f8a53	null	{"weightKg": "3", "labelCode": "LBL-20261123-241651", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "450"}	127.0.0.1	\N	2026-11-23 12:32:28.51+00
2e57f03b-ad9f-4f95-87e8-95da6e883718	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	78a6399d-0b15-4f99-a740-8f639a94cbfa	null	{"poNumber": "PO-20261123-8251", "itemCount": 2, "totalCost": "3540", "supplierId": "ed47f187-3294-45a1-b1d7-3cce3e18f122"}	127.0.0.1	\N	2026-11-23 12:32:28.423+00
ff802c68-41a3-498b-8fe6-e993b9573563	\N	UPDATE_PO_STATUS	PurchaseOrder	78a6399d-0b15-4f99-a740-8f639a94cbfa	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:32:28.63+00
7a2e47a0-c9b3-49df-98d6-6ae75e6b2103	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "itemCount": 2, "totalCost": "5400", "supplierId": "ed47f187-3294-45a1-b1d7-3cce3e18f122"}	127.0.0.1	\N	2026-11-23 12:32:28.717+00
abdb15be-d732-4e9c-9ca1-98f889b1ba69	\N	UPDATE_PO_STATUS	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:32:28.781+00
463bc72b-81d8-4a77-aaf1-2fca3ff4e467	\N	RECEIVE_DELIVERY	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-ec8e4af7-2af3-4d72-80b6-0e79c0ec0433", "batchNumbers": ["BATCH-20261123-6657"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 12:32:28.885+00
e82d174b-6444-43a8-a811-69be59071d5f	\N	RECEIVE_DELIVERY	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-a6c98a68-6397-4465-8081-89eb6dd875a3", "batchNumbers": ["BATCH-20261123-5341", "BATCH-20261123-4263"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 12:32:29.043+00
cd6e8aeb-b86d-4376-8a3e-debb4910d02b	\N	STOCK_ADJUSTMENT	Product	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "ecdce476-b1f9-4661-b712-9036417acb81", "movementId": "01f031e3-20f1-4bdb-9c41-6af5a4ae03e5", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 12:32:29.346+00
912e775f-5a70-4e8c-ae26-4e8723f947b6	\N	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 1, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.185+00
93cb182a-5a77-454b-88e2-fc377b43ae52	\N	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 2, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.373+00
df3b3229-fab9-4172-8a63-469b642a5e9a	\N	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 3, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.546+00
e20d202a-2c0e-427f-badc-79bbdcd29509	\N	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 4, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.698+00
6d80ec72-f912-4947-9c41-69f0472b59a0	\N	AUTH_ACCOUNT_LOCKED	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 5, "username": "lock_test_1795437149923", "lockedUntil": "2026-11-23T12:47:30.712Z"}	null	127.0.0.1	\N	2026-11-23 12:32:30.833+00
aa537166-1d1a-4aa6-a096-efa3ce0f0852	\N	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:28.888+00
427b72fb-a004-4d1f-98b2-4c22ccbd436d	\N	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.58+00
c0e40e55-3376-459c-ac0e-0d4fc0c3a797	\N	AUTH_LOGIN_FAILURE	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	{"attempts": 1, "username": "admin_test_147434"}	null	127.0.0.1	\N	2026-11-23 12:32:29.916+00
2019a7ba-a87c-4b1b-b25b-eb6fd8e6faf3	\N	USER_SESSIONS_REVOKED	Session	8a6b0800-73a2-4d11-812d-706a7240c7a6	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 12:32:32.414+00
b6fadd80-22fd-4344-8d9b-18a1b85d7773	\N	USER_DEACTIVATE	User	8a6b0800-73a2-4d11-812d-706a7240c7a6	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 12:32:32.416+00
4c0dc240-e975-4a72-ba39-bcfacc8b50c7	\N	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:32.549+00
d03864c0-acba-4205-926d-8596031644e2	\N	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.057+00
9293a8ac-ea71-4111-8af5-34ba464fc9a6	\N	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:32.182+00
f096483a-3d44-4a53-9ac1-ea6216ba8aef	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 12:32:32.212+00
4a6e9a9d-ae71-400a-8698-280186ff3fbf	\N	AUTH_PASSWORD_CHANGE	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	null	127.0.0.1	\N	2026-11-23 12:32:33.06+00
45538c5c-a1f0-4d20-b11f-51d49e893f47	\N	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:33.315+00
22357dd6-98ca-4834-98fe-fd9e349fff37	\N	TEST_ACTION	TestEntity	fe92a566-f81e-4f79-a944-2363a85b5a5b	\N	\N	\N	\N	2026-11-23 12:45:51.75+00
a950803f-8407-41d9-9662-070b1acc1a64	\N	CANCEL_CHECKOUT	Sale	e304b074-47a2-4e1d-802b-cc19ccc29650	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:11:31.731+00
9a3d3b33-3df9-4846-b5e6-fa0d14924e8d	\N	CHECKOUT_SALE	Sale	c9ae8019-1ef2-41ba-9168-19f33c7c71b0	null	{"itemCount": 1, "paymentId": "a424bf56-fd56-433f-9af2-f4940d92579f", "saleNumber": "SALE-20261123-2072", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:11:31.999+00
6675a096-8d08-4bf1-a93b-4ddb485f0b09	\N	CHECKOUT_SALE	Sale	bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	null	{"itemCount": 1, "paymentId": "f0ff3800-ab29-46ec-a68f-9852fb61cc52", "saleNumber": "SALE-20261123-4910", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:11:32.231+00
06238df7-f0b9-4067-8775-0795cec0b0e3	\N	CANCEL_CHECKOUT	Sale	827e7f6a-ee96-4e91-b95b-23c1b55caff8	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:12:29.25+00
ac5b866a-01e3-4e94-acf4-3e31435b2be0	\N	CHECKOUT_SALE	Sale	3e312a27-72aa-428b-abc0-20a38073a66a	null	{"itemCount": 2, "paymentId": "b3501bb5-b7d4-43d6-902c-c0cc1eaa7ba3", "saleNumber": "SALE-20261123-8049", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:12:29.571+00
7a5cb5b5-d286-4915-ba77-954e615e3b1f	\N	CHECKOUT_SALE	Sale	ade646b3-5a3d-48be-b00d-fe376dc66062	null	{"itemCount": 1, "paymentId": "4342a9df-593f-4934-b80b-ff6d9c761c40", "saleNumber": "SALE-20261123-4409", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:12:29.824+00
c776563a-49f6-461b-8878-5c3003eaed99	\N	CHECKOUT_SALE	Sale	4a0ea530-a769-46a8-af0f-8708301cc83c	null	{"itemCount": 1, "paymentId": "d574062e-8079-4dc9-ad71-6e44f7473e57", "saleNumber": "SALE-20261123-3472", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:12:30.039+00
62165676-59e2-4a13-ac0f-13914c817ed3	\N	CATEGORY_CREATE	Category	43d43be8-76b3-4c27-9245-5c0ead3ad87a	null	{"name": "Leafy Vegetables 78351", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 13:12:59.742+00
36b0b0fd-adcb-4d91-80b1-bb4fc5bcb45c	\N	SUPPLIER_CREATE	Supplier	800eb2e7-5888-4812-9a1a-e03f04b60dd6	null	{"code": "SUP_8354", "name": "Wholesale Farm 78354", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 13:12:59.959+00
bd314211-804c-4dd8-9084-8f29a1e39cc2	\N	PRODUCT_CREATE	Product	03fc7292-09b2-430f-8574-7c38040e8063	null	{"sku": "SKU-TOM-8355", "name": "Organic Tomato 78355", "categoryId": "4d6e73bf-5178-4a45-9a30-d1cd6680f264", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 13:13:00.168+00
d69e2d38-a203-4d08-8b66-d011ed674fea	\N	PRODUCT_PRICE_CHANGE	Product	03fc7292-09b2-430f-8574-7c38040e8063	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 13:13:00.393+00
2b4bb563-1047-4137-9b05-5914926c557f	\N	PRODUCT_PRICE_CHANGE	Product	03fc7292-09b2-430f-8574-7c38040e8063	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 13:13:00.483+00
912ef235-5846-461a-851d-a1dd0fb885bd	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	032540ac-d46b-468f-ab7e-f29ba3480e4b	null	{"poNumber": "PO-20261123-5524", "itemCount": 2, "totalCost": "3540", "supplierId": "ad7f1acd-6d1d-4d6a-8adf-04d201609e51"}	127.0.0.1	\N	2026-11-23 13:12:59.939+00
1f630c5a-bb89-41e0-999d-48b29c6cf525	\N	UPDATE_PO_STATUS	PurchaseOrder	032540ac-d46b-468f-ab7e-f29ba3480e4b	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 13:13:00.181+00
0174132f-d595-4ac6-9c98-e841a00e315a	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "itemCount": 2, "totalCost": "5400", "supplierId": "ad7f1acd-6d1d-4d6a-8adf-04d201609e51"}	127.0.0.1	\N	2026-11-23 13:13:00.271+00
d6588e86-b739-4815-b0ca-d77e2aec1138	\N	UPDATE_PO_STATUS	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 13:13:00.326+00
c9d2c69f-7bd8-473c-a9bd-b2468fa2a141	\N	RECEIVE_DELIVERY	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-1a09a2ee-bbc4-415d-b9a2-988bc77e5ce8", "batchNumbers": ["BATCH-20261123-8288"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 13:13:00.429+00
99b73167-3985-44bb-9c88-4c243249fe15	\N	RECEIVE_DELIVERY	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-47d47b31-5a1e-4b5c-ae05-fe484aead93f", "batchNumbers": ["BATCH-20261123-8225", "BATCH-20261123-1762"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 13:13:00.589+00
c852b2f8-6c53-433b-b99f-591e6408acce	\N	STOCK_ADJUSTMENT	Product	7a92c754-f5b1-4824-b2b0-3818d46f22de	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "0fc3aadb-6fdf-4c2a-b429-15e75c504f6e", "movementId": "228c48ab-3d3d-4ec7-9b17-a46f34927371", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 13:13:00.818+00
0838edde-398b-4eab-9428-59f264c70866	\N	VOID_LABEL	WeighingLabel	a65bcbc1-a22d-45c6-bcb3-142b8bb3f874	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-23 13:13:00.625+00
cb37beb0-289a-4df3-8264-1b38769d22f1	\N	GENERATE_LABEL	WeighingLabel	6a6ae762-58a7-4a58-910c-4ecb4c93f253	null	{"weightKg": "1.25", "labelCode": "LBL-20261123-912231", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-23 13:12:59.924+00
e2c6aaea-07d7-482e-b4c5-fa446e97e854	\N	GENERATE_LABEL	WeighingLabel	88ffdb9d-3a09-4809-86f8-4076d803f938	null	{"weightKg": "2", "labelCode": "LBL-20261123-944605", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "300"}	127.0.0.1	\N	2026-11-23 13:13:00+00
cc78f824-4044-433b-a7b3-92541bae897a	\N	GENERATE_LABEL	WeighingLabel	dea190d5-5e48-4927-aee2-8ef682d3dd19	null	{"weightKg": "1", "labelCode": "LBL-20261123-618281", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "150"}	127.0.0.1	\N	2026-11-23 13:13:00.365+00
e5323334-6704-4ff6-b4a3-86c9a3afc8cf	\N	REPRINT_LABEL	WeighingLabel	dea190d5-5e48-4927-aee2-8ef682d3dd19	null	{"reason": "Label smudge", "labelCode": "LBL-20261123-618281", "newPrintCount": 2}	127.0.0.1	\N	2026-11-23 13:13:00.487+00
747e2a7f-7cc4-485e-9cac-c28e2edd94fb	\N	GENERATE_LABEL	WeighingLabel	a65bcbc1-a22d-45c6-bcb3-142b8bb3f874	null	{"weightKg": "0.75", "labelCode": "LBL-20261123-959455", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-23 13:13:00.548+00
92a6b13b-b720-4261-a63d-8823880a8f34	\N	CANCEL_CHECKOUT	Sale	b47a58f8-06d5-4415-a6ff-763dd25bb2f2	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:13:00.56+00
aae0e52c-a90d-41c6-a4e7-014a4974c5cc	\N	CHECKOUT_SALE	Sale	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	null	{"itemCount": 2, "paymentId": "9a52be9f-7247-489f-9c30-9619eda3f106", "saleNumber": "SALE-20261123-8919", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:13:00.893+00
a9c608b2-c357-460b-9c40-d0bd8fb97ea8	\N	CHECKOUT_SALE	Sale	88b06a07-c067-4695-8b91-5f71ca94d411	null	{"itemCount": 1, "paymentId": "ae281075-0f2e-4680-be15-1aa3d3b86078", "saleNumber": "SALE-20261123-7731", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:13:01.178+00
6226c7ed-3102-4007-8e8d-42045830ff82	\N	CHECKOUT_SALE	Sale	632729b4-15c2-466c-a40f-4ea8d648e7c1	null	{"itemCount": 1, "paymentId": "cce76313-6dc6-4ebc-8eff-340ee1243be8", "saleNumber": "SALE-20261123-2810", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:13:01.462+00
b0923796-d8dd-426d-8365-6a9f1ee77d76	\N	GENERATE_LABEL	WeighingLabel	5f2879f1-a1ac-40f6-b89d-70e1077f4a6f	null	{"weightKg": "3", "labelCode": "LBL-20261123-475319", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "450"}	127.0.0.1	\N	2026-11-23 13:13:00.069+00
00bdbaa2-04ce-44f7-b7a7-b0dfae447fe9	\N	AUTH_LOGIN_SUCCESS	User	e180a158-610e-4d45-be30-47e587a5fd51	null	{"role": "CASHIER", "username": "cashier_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.731+00
015e7f15-c5b5-4ab1-a7e3-42f4b7b5bc4d	\N	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 1, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.591+00
86723f37-766a-4d11-b578-5a438b7b0511	\N	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 2, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.712+00
0c5b2aef-7ed4-4e5f-ba64-594208408025	\N	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 3, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.845+00
7d42e929-b8d2-4c06-bec4-78a08ebd76c5	\N	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 4, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.999+00
d9257349-a07c-4e2d-be7f-647056950d61	\N	AUTH_ACCOUNT_LOCKED	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 5, "username": "lock_test_1795439581361", "lockedUntil": "2026-11-23T13:28:02.022Z"}	null	127.0.0.1	\N	2026-11-23 13:13:02.151+00
ffa82f04-46e8-4016-a7e1-f49361076318	\N	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.35+00
6c95691d-8801-4028-b0ec-95ca39ae66ad	\N	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:01.057+00
38c46008-ffef-42a7-9b5d-460bbee3e407	\N	AUTH_LOGIN_FAILURE	User	910576dd-056e-4a34-a676-ef17c2e670f9	{"attempts": 1, "username": "admin_test_578911"}	null	127.0.0.1	\N	2026-11-23 13:13:01.353+00
ff0b6b19-2b0c-477e-9e3e-1ee60c508e19	\N	USER_SESSIONS_REVOKED	Session	c6edc8f6-e93a-4b12-b1c0-6f5520f0e377	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 13:13:04.034+00
ff1ddf5e-f5fe-42f0-9ae4-c965d99c17e1	\N	USER_DEACTIVATE	User	c6edc8f6-e93a-4b12-b1c0-6f5520f0e377	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 13:13:04.041+00
fe4ab656-64ab-4d2b-9f51-0788b4e15687	\N	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:04.191+00
827d4a1b-753c-4417-9029-4a485ca2a32e	\N	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.59+00
99e5716f-028d-44ff-81f0-f102c402b023	\N	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:03.748+00
0df12191-f321-4285-bdf1-3dce8b80fb35	\N	AUTH_PASSWORD_CHANGE	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	null	127.0.0.1	\N	2026-11-23 13:13:05.028+00
de36388e-e804-4201-9f27-c700fb7dd490	\N	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:05.208+00
3204b5af-9975-4783-b535-63ca93c6a6bd	\N	CANCEL_CHECKOUT	Sale	fe964ef9-7d7a-409f-8a83-51993a68f256	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:36:05.994+00
483c70db-42fe-4045-8af4-d672db4355bc	\N	CHECKOUT_SALE	Sale	48ac3809-92ae-47ad-93b4-ebfff1714632	null	{"itemCount": 2, "paymentId": "f6734ac2-ea9d-4168-8ec8-38792c71d533", "saleNumber": "SALE-20261123-5799", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:36:06.138+00
e0a5ab19-0c33-4136-b5e7-8280e16d4b2e	\N	CHECKOUT_SALE	Sale	f9ca66cf-adaf-4190-b08d-2ddd68121179	null	{"itemCount": 1, "paymentId": "78c7551a-39f8-4b30-8caf-f8e3974edadf", "saleNumber": "SALE-20261123-9775", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:36:06.273+00
83c67502-a067-4ba1-ac3b-b0d850f7772e	\N	CHECKOUT_SALE	Sale	ecd2dd09-ccae-4466-ab36-5b37928378d3	null	{"itemCount": 1, "paymentId": "ad25018b-6380-4d04-aefa-e268a369df54", "saleNumber": "SALE-20261123-3103", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:36:06.368+00
ac01920f-cddd-437d-baa0-de6d79920ba3	\N	CANCEL_CHECKOUT	Sale	3c8032c6-4232-4969-ad90-8df6ce192b25	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:53:22.144+00
cc91ec96-1195-40ec-b0b3-c15fe9704f97	\N	CHECKOUT_SALE	Sale	666e8056-d538-46bb-a7cf-8493a2849712	null	{"itemCount": 2, "paymentId": "aa195b02-ee79-4737-a2b3-6def855b902e", "saleNumber": "SALE-20261123-5117", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:53:22.314+00
cbb63ac2-1cac-45f8-a2b2-b27c117057ad	\N	CHECKOUT_SALE	Sale	2b869f05-176a-4d6e-a78c-f624f73fcb00	null	{"itemCount": 1, "paymentId": "78dc3046-7001-44b0-985f-0f4fae925e4b", "saleNumber": "SALE-20261123-9967", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:53:22.504+00
23d16f21-0a2b-4724-85b5-a0da70729b3b	\N	CHECKOUT_SALE	Sale	16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	null	{"itemCount": 1, "paymentId": "157c85cf-9310-41ce-8fb6-6d5fc24b0896", "saleNumber": "SALE-20261123-6647", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:53:22.76+00
34bab78c-9da0-4785-8981-491d53123f67	\N	RECORD_WASTAGE	WastageRecord	27fd4cd9-4418-4997-889a-4ca7a7b147bc	null	{"reason": "SPOILED", "batchId": "1f3b614b-fc27-4506-b786-246accf030ca", "productId": "5c0e9964-227e-49c2-a368-512e248625a3", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-434558", "productName": "P9 Lettuce 434558"}	127.0.0.1	\N	2026-11-24 06:57:14.909+00
a1a1eafb-03f4-4e13-8c40-61dd65d0348d	\N	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 39}	127.0.0.1	\N	2026-11-24 06:57:15.471+00
d7cfec60-f49a-4c25-a262-65f1727ad7a0	\N	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 1}	127.0.0.1	\N	2026-11-24 06:57:15.491+00
55f406f5-38e1-4a4d-9963-b99aaa4dc44b	\N	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 47}	127.0.0.1	\N	2026-11-24 06:57:15.546+00
b6c8f5d8-c29e-41b0-b645-a97bc854102e	\N	TEST_ACTION	TestEntity	b792c33b-cfd6-4452-b2bf-2309c033576b	\N	\N	\N	\N	2026-11-24 06:57:29.87+00
aeec66bd-aa44-4642-a894-c72d7404f7b2	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	7a6595de-2392-4f99-b664-4f971fff303e	null	{"poNumber": "PO-20261124-4125", "itemCount": 2, "totalCost": "3540", "supplierId": "f8aaa2b0-8e94-471d-870d-31331a4aa6a0"}	127.0.0.1	\N	2026-11-24 06:57:38.432+00
6b5bf6a8-3963-4133-8db5-66004a7ff529	\N	UPDATE_PO_STATUS	PurchaseOrder	7a6595de-2392-4f99-b664-4f971fff303e	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 06:57:38.644+00
036c90a0-216a-43c7-8406-26ed60fb7c19	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "itemCount": 2, "totalCost": "5400", "supplierId": "f8aaa2b0-8e94-471d-870d-31331a4aa6a0"}	127.0.0.1	\N	2026-11-24 06:57:38.725+00
236c844c-2a88-4fae-b1fe-8f3ea3b3e866	\N	UPDATE_PO_STATUS	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 06:57:38.772+00
83287326-5829-4ce7-9f99-8e41ee511de5	\N	RECEIVE_DELIVERY	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-c5a93590-cb1b-4ff9-8c94-a3581e21c818", "batchNumbers": ["BATCH-20261124-4309"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 06:57:38.864+00
4cf88dd7-8411-4108-b583-8d38d220b25a	\N	STOCK_ADJUSTMENT	Product	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "cf10fe46-5bcc-48f1-b280-e06c394e92e2", "movementId": "2a06bdb7-0dfc-4d04-a30f-977de6e4b454", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 06:57:39.219+00
c462377f-1a73-49f6-85e8-55470ba48533	\N	GENERATE_LABEL	WeighingLabel	bfe36029-0c0b-46de-86c1-63b17af63e69	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-236320", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 06:57:38.437+00
a191de52-4c82-4df5-82c6-add7d55c1a38	\N	GENERATE_LABEL	WeighingLabel	ebb8d439-d89c-4874-98df-8a7626fca9d5	null	{"weightKg": "2", "labelCode": "LBL-20261124-541204", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 06:57:38.495+00
c62d4970-ffe1-4574-8f3e-f034cd11ea18	\N	GENERATE_LABEL	WeighingLabel	614a1b63-9eb7-4f1e-ac50-ca72d88452f6	null	{"weightKg": "1", "labelCode": "LBL-20261124-689653", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 06:57:38.825+00
e4c9bd6a-26b0-4133-ad22-6b8ceac2fe84	\N	REPRINT_LABEL	WeighingLabel	614a1b63-9eb7-4f1e-ac50-ca72d88452f6	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-689653", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 06:57:38.907+00
2c69d772-410c-4782-8262-d076af81e9bd	\N	RECORD_WASTAGE	WastageRecord	b691fcc0-d2d0-4529-a740-72cecff975c4	null	{"reason": "SPOILED", "batchId": "44399bb3-5017-4ac9-83a0-40c8fc57acdf", "productId": "8b007852-3c45-46ba-92e7-56f3d29ba3be", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-457708", "productName": "P9 Lettuce 457708"}	127.0.0.1	\N	2026-11-24 06:57:38.443+00
b8f34c49-10ca-49f8-a492-528b3d300ad6	\N	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 47}	127.0.0.1	\N	2026-11-24 06:57:39.495+00
5adaef9b-625b-4ada-9e5b-9be97d04ecec	\N	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 2}	127.0.0.1	\N	2026-11-24 06:57:39.528+00
ccba7366-449f-47fb-993c-b01ba3a99a79	\N	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 51}	127.0.0.1	\N	2026-11-24 06:57:39.609+00
a94653ca-2844-444a-abbe-7ed7c73d5684	\N	GENERATE_LABEL	WeighingLabel	ae295028-fa4d-4cb7-adad-b3fc0a967d8c	null	{"weightKg": "3", "labelCode": "LBL-20261124-975807", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 06:57:38.552+00
a37c9e0e-d145-42a0-b215-4cedec5d438b	\N	CATEGORY_CREATE	Category	c2cf411e-9cca-4c69-8da7-b09d549d2c2d	null	{"name": "Leafy Vegetables 57290", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 06:57:38.251+00
05bde549-04ec-4c70-a27d-8818f299026f	\N	SUPPLIER_CREATE	Supplier	402926f0-3ed9-4195-8528-1bbccd794718	null	{"code": "SUP_7292", "name": "Wholesale Farm 57292", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 06:57:38.456+00
63a63396-c8ce-4c25-ab24-65fd06b522ad	\N	PRODUCT_CREATE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	null	{"sku": "SKU-TOM-7293", "name": "Organic Tomato 57293", "categoryId": "7a621d6c-76a3-4981-9724-7c638538a711", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 06:57:38.641+00
9b0b0212-39a4-4c2b-8ecb-66de7b74e0ba	\N	PRODUCT_PRICE_CHANGE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 06:57:38.818+00
9a44dac9-b866-4176-bbbe-cf752af54bc1	\N	PRODUCT_PRICE_CHANGE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 06:57:38.892+00
6d4fc388-1e87-406c-abe7-3173f35fef62	\N	CHECKOUT_SALE	Sale	1b0e1d15-34e6-4285-a002-04e7c7de03f9	null	{"itemCount": 2, "paymentId": "39a8ba6f-101a-429c-b1ae-bd141b26a03f", "saleNumber": "SALE-20261124-2711", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 06:57:39.364+00
40b56e2a-b102-44d8-b135-a3af487bc17a	\N	CHECKOUT_SALE	Sale	3d7d71f5-cc6a-4c9b-b54a-932fd6975715	null	{"itemCount": 1, "paymentId": "fd9a8509-0a38-4f07-a104-01abc1e8bf2f", "saleNumber": "SALE-20261124-3437", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 06:57:39.67+00
d7b41709-74f5-4630-85c9-a51b1b7cc62e	\N	CHECKOUT_SALE	Sale	29c178a8-61d7-4a81-a09c-df1f951a1974	null	{"itemCount": 1, "paymentId": "441c369f-8b25-41f9-8e1c-1a87677f2e2c", "saleNumber": "SALE-20261124-9222", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 06:57:39.902+00
44aea857-b220-4d9c-a175-c81dd1b3ac0c	\N	CHECKOUT_SALE	Sale	ddcc3199-f2f8-4a39-89fe-cbfce25e1397	null	{"itemCount": 1, "paymentId": "7999bc75-47bb-4cfa-8680-4223d2baf6dc", "saleNumber": "SALE-20261124-1229", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:07:39.322+00
643f8c4e-572c-4196-a5ce-2000cde3ffcb	\N	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 58}	127.0.0.1	\N	2026-11-24 07:07:39.265+00
59a6ce35-7b48-4901-8ab0-71adff098f7e	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	56deca52-ac7c-4ee0-8cba-4621866a9ef4	null	{"poNumber": "PO-20261124-7599", "itemCount": 2, "totalCost": "3540", "supplierId": "e6fd0824-570a-44c1-a72a-e2deac2b726d"}	127.0.0.1	\N	2026-11-24 07:07:37.915+00
99e9acf5-aaae-4cec-8dc3-c43c5f79f76d	\N	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 1, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:39.828+00
21364951-8a16-4080-8d36-355b3df59577	\N	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 2, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:39.926+00
c3d1b2d4-c163-49d8-9a50-f5d1af910d14	\N	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 3, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:40.049+00
42604cc1-9a9e-4c37-b4af-c0e684cfde40	\N	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 4, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:40.168+00
5ae57eb8-77b4-4332-a94d-3ee1d5657370	\N	AUTH_ACCOUNT_LOCKED	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 5, "username": "lock_test_1795503459623", "lockedUntil": "2026-11-24T07:12:40.177Z"}	null	127.0.0.1	\N	2026-11-24 06:57:40.262+00
79630c5a-32a0-4254-9c0e-39cd4e996654	\N	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:38.767+00
01da09e8-207e-4d1b-824b-d356b58752dd	\N	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:39.363+00
c1cb2ba8-5596-4c0e-a8d9-cfd51504704c	\N	AUTH_LOGIN_FAILURE	User	116f8cee-df48-475d-b897-5bc9a039760e	{"attempts": 1, "username": "admin_test_457743"}	null	127.0.0.1	\N	2026-11-24 06:57:39.615+00
7a58b343-279b-41fb-893f-86e630cd3e22	\N	USER_SESSIONS_REVOKED	Session	fd6f1b12-d875-4fe7-8cd8-f2c2f0eb91dc	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 06:57:41.407+00
b499e986-8133-488a-9aad-6b897173ec46	\N	USER_DEACTIVATE	User	fd6f1b12-d875-4fe7-8cd8-f2c2f0eb91dc	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 06:57:41.409+00
393cc46f-eff7-4217-8728-3a9ab745158a	\N	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.514+00
583d52c9-faf2-47c5-a9b2-483ce8d262c8	\N	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.221+00
1d75201f-369d-4571-87ee-eed336c330c8	\N	AUTH_PASSWORD_CHANGE	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	null	127.0.0.1	\N	2026-11-24 06:57:41.855+00
23a3040e-9528-4559-9766-4ed7d24f8eb5	\N	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.949+00
2e660d44-2c9e-441b-9686-8b54c688d8b3	\N	TEST_ACTION	TestEntity	9c6f883d-0451-4dff-9ae3-1ed678c09513	\N	\N	\N	\N	2026-11-24 07:07:17.073+00
63759939-7a14-4cec-95f6-f5d1fba04f11	\N	GENERATE_LABEL	WeighingLabel	33baf91f-5209-4feb-bd23-f8d0979e07d9	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-282125", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 07:07:37.838+00
108980bc-4e05-41f9-97f2-80dcc3f9d904	\N	CATEGORY_CREATE	Category	66e6ebb8-6ee4-4664-a50c-3f019f5a3e87	null	{"name": "Leafy Vegetables 56546", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 07:07:37.657+00
1d277ade-a9d7-4dca-9aee-9ea4b6e17b54	\N	SUPPLIER_CREATE	Supplier	21edcbca-2ef0-497c-82d7-7a76d95dcda3	null	{"code": "SUP_6547", "name": "Wholesale Farm 56548", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 07:07:37.875+00
5504b85a-9de1-434a-9e9f-7f404ad057e7	\N	PRODUCT_PRICE_CHANGE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 07:07:38.353+00
f0303773-0395-4fe1-8a70-d863c5645925	\N	CANCEL_CHECKOUT	Sale	e412485e-f956-4834-984c-380e420488a3	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 07:07:38.473+00
b44b0761-c663-460b-a508-850aaff738e5	\N	CHECKOUT_SALE	Sale	b4dacabf-52f2-4381-b88d-ab61862933f6	null	{"itemCount": 2, "paymentId": "d3ea3b6b-68b5-4472-b4b7-af05a37582e8", "saleNumber": "SALE-20261124-9922", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:07:38.841+00
b4d7b315-2a2b-4b44-8c0e-2dca764d106e	\N	CHECKOUT_SALE	Sale	685486b4-846c-4f9c-92ca-db517006f04c	null	{"itemCount": 1, "paymentId": "8562dfd3-70c7-4dbb-8ae0-d49a5272b8ae", "saleNumber": "SALE-20261124-7235", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 07:07:39.089+00
a5ff4416-0bab-440b-a2eb-d841a589021b	\N	AUTH_LOGIN_SUCCESS	User	53e18425-f840-4079-b2f5-90273ac93655	null	{"role": "CASHIER", "username": "cashier_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.73+00
a9cc99e1-6797-47bd-b54a-18c484055a12	\N	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.581+00
bdc5697e-e8fd-4d4f-ae14-c7f2d9245c22	\N	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:40.792+00
4660ffe4-fb5b-4757-b091-f82daef330cb	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 07:07:40.813+00
d110fab2-c008-4281-adc7-cf102a802429	\N	AUTH_PASSWORD_CHANGE	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	null	127.0.0.1	\N	2026-11-24 07:07:41.3+00
905d6cfc-100b-4d2a-8fec-69432fc5cf15	\N	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:41.38+00
dbf8d902-a09a-4573-af9f-6c12ce81e517	\N	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 62}	127.0.0.1	\N	2026-11-24 07:09:11.561+00
8be3dc2d-16de-4e7c-96d0-f63339b3a5ba	\N	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 4}	127.0.0.1	\N	2026-11-24 07:09:11.589+00
4727f5fb-65d5-42f6-821b-fddc873210b9	\N	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 1, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.443+00
717eeffe-5d40-42ae-a4dc-78616f1a9d75	\N	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 2, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.552+00
130e4b73-aa85-42a3-8ecd-fe058b8c469e	\N	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 3, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.632+00
c6514c9a-c694-451a-b541-bab593ecd8af	\N	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 4, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.709+00
2ffec0b0-ed1c-4f17-aee0-b07f2fc59d27	\N	AUTH_ACCOUNT_LOCKED	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 5, "username": "lock_test_1795504059250", "lockedUntil": "2026-11-24T07:22:39.717Z"}	null	127.0.0.1	\N	2026-11-24 07:07:39.789+00
43962e66-8a25-4673-a93c-dc98501ea6d9	\N	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.393+00
fad733cf-50c2-4734-92d7-370138593911	\N	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:39.023+00
2ca97efe-ad02-405d-b5fd-e90d2499f63a	\N	AUTH_LOGIN_FAILURE	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	{"attempts": 1, "username": "admin_test_057121"}	null	127.0.0.1	\N	2026-11-24 07:07:39.245+00
fd038503-9e51-447e-b358-1f8857aa38cc	\N	USER_SESSIONS_REVOKED	Session	e933221c-5f0a-43af-9f66-ee60452d0755	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 07:07:40.94+00
746d857d-30be-4c6f-8101-d0ec7f2a8b56	\N	USER_DEACTIVATE	User	e933221c-5f0a-43af-9f66-ee60452d0755	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 07:07:40.943+00
0049707a-6bcf-4830-b476-1b09d4104651	\N	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:41.033+00
5a890aa2-e0bc-4e1b-9108-4ed6a136f841	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	f7b46a9e-bb3b-479f-85e1-38b51e25c508	null	{"poNumber": "PO-20261124-6186", "itemCount": 2, "totalCost": "3540", "supplierId": "d426cfeb-65d3-416a-96ff-2672efcb4df7"}	127.0.0.1	\N	2026-11-24 07:09:10.679+00
8f759d1e-6c94-43fe-96eb-449a0bd6e608	\N	RECEIVE_DELIVERY	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-bfc6e595-7a63-472d-a1d6-3f480373665d", "batchNumbers": ["BATCH-20261124-6193", "BATCH-20261124-2584"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 07:09:11.401+00
0be30fb4-c439-41af-89e2-04e85474178a	\N	STOCK_ADJUSTMENT	Product	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "6e044bfb-19aa-4d5b-851f-ec6f6117fea2", "movementId": "fb823d10-9ff5-4ab9-a137-cfa707e2fdb8", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 07:09:11.632+00
5871d418-4310-45be-93b1-075b5b6e974b	\N	SUPPLIER_CREATE	Supplier	476486fc-f531-4b3b-8474-6dcb1d67a58c	null	{"code": "SUP_4300", "name": "Wholesale Farm 84300", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 08:44:45.885+00
ef94b8a3-2c40-404c-867f-23a73a16e7f2	\N	STOCK_ADJUSTMENT	Product	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "e24b2c37-97e6-4362-9af4-5e34393254c2", "movementId": "c8bc5c2d-8095-4b3d-a623-53f7f66c7e4d", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 07:09:11.671+00
278ecf9a-e3cb-4e93-a585-d886a89a1c28	\N	VOID_LABEL	WeighingLabel	75e4ab35-f1f0-4eae-946c-1d38e5876e28	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 07:09:11.339+00
53729c6d-03a2-4f5c-94b2-841b84d43737	\N	CATEGORY_CREATE	Category	d8a12ba9-1587-4890-9c77-48c512b18fb0	null	{"name": "Leafy Vegetables 49411", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 07:09:10.491+00
f1213817-00e3-4e9c-b0f8-61ad6ca5982c	\N	SUPPLIER_CREATE	Supplier	4b6fb98a-70c3-4ecd-85d5-0a882af2e00e	null	{"code": "SUP_9413", "name": "Wholesale Farm 49413", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 07:09:10.703+00
18ebc9b2-9498-4132-a2b5-f5f57de360b4	\N	PRODUCT_CREATE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	null	{"sku": "SKU-TOM-9413", "name": "Organic Tomato 49413", "categoryId": "e5ea6d9a-8719-4054-9ddc-888c81219f55", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 07:09:10.944+00
b02f2909-bf2c-4b7e-9abb-69fdb4f55384	\N	PRODUCT_PRICE_CHANGE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 07:09:11.154+00
6ace2311-8b79-46e4-9330-b0e580994167	\N	PRODUCT_PRICE_CHANGE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 07:09:11.224+00
58495484-1fb9-49cd-8181-3162280a625a	\N	GENERATE_LABEL	WeighingLabel	19af9504-4ab9-4c14-9e63-f45c79a82653	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-818640", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 07:09:10.689+00
29e08823-770e-42ce-b403-338f7b952e94	\N	GENERATE_LABEL	WeighingLabel	130ccc93-ef4d-4020-a0c4-e1c302131b50	null	{"weightKg": "2", "labelCode": "LBL-20261124-831966", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 07:09:10.769+00
10f54cd2-a4dc-424e-8138-4047fcc6a596	\N	GENERATE_LABEL	WeighingLabel	1537b5fe-8651-47fc-b074-a5bbe427972a	null	{"weightKg": "1", "labelCode": "LBL-20261124-259286", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 07:09:11.137+00
3cd2471d-c62f-45dc-befd-f16572b12b38	\N	REPRINT_LABEL	WeighingLabel	1537b5fe-8651-47fc-b074-a5bbe427972a	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-259286", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 07:09:11.215+00
aa76491e-446a-487a-b91c-4b15f223c7a0	\N	GENERATE_LABEL	WeighingLabel	75e4ab35-f1f0-4eae-946c-1d38e5876e28	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-209377", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 07:09:11.263+00
4903e49b-fbe7-4bc7-8b16-705e5846d949	\N	GENERATE_LABEL	WeighingLabel	4a9999b5-c9bb-41bf-a170-3d4ecad41c9e	null	{"weightKg": "3", "labelCode": "LBL-20261124-495950", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 07:09:10.876+00
de34280a-57cb-4e42-897e-8eceb6f4982d	\N	CANCEL_CHECKOUT	Sale	fb9894c8-a47c-438c-99bc-e1dbc5c726d9	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 07:09:11.357+00
317ed145-8c38-4c35-b447-1589c7c936fc	\N	CHECKOUT_SALE	Sale	b4c4e161-f1e3-43a8-a422-90fe82eda288	null	{"itemCount": 2, "paymentId": "8638bcdf-e263-47c2-a3be-e58031581d34", "saleNumber": "SALE-20261124-5784", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:09:11.698+00
4e24db3d-a95e-4683-8382-d72145a2a73b	\N	CHECKOUT_SALE	Sale	18260e76-2ee1-40f9-a27d-c194fe9fd7a4	null	{"itemCount": 1, "paymentId": "041faa15-d55a-4fb7-bead-d34ac1590204", "saleNumber": "SALE-20261124-6330", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 07:09:11.986+00
80ff735b-7094-43bd-910f-97819a309c83	\N	CHECKOUT_SALE	Sale	42a1b3a3-f506-49cb-a74f-b99e5b69c507	null	{"itemCount": 1, "paymentId": "37fc4c77-09d0-4695-a2bc-db2f0400d98d", "saleNumber": "SALE-20261124-9056", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:09:12.208+00
d319c523-52ec-428c-88f0-c4540c84e8fd	\N	RUN_FORECAST	ForecastRun	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 69}	127.0.0.1	\N	2026-11-24 08:44:46.084+00
81ed3e1e-5607-49af-a4c6-a534a67c2d76	\N	AUTH_LOGIN_SUCCESS	User	fa636aa4-cfd9-47f4-a65a-0bef67d44d1c	null	{"role": "CASHIER", "username": "cashier_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.548+00
34b22dd3-d900-4617-a5ec-a3be9f5848f8	\N	VOID_LABEL	WeighingLabel	4242b3e6-b49a-4646-b8f1-30f987e327d2	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 08:44:46.459+00
471ce02f-6d40-4371-89a3-14b06654ed93	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	null	{"poNumber": "PO-20261124-8586", "itemCount": 2, "totalCost": "3540", "supplierId": "22035f63-7df1-4e25-863c-e6f99337e141"}	127.0.0.1	\N	2026-11-24 08:44:45.923+00
8002ebdb-7b84-45fb-b6ea-958164f1d809	\N	UPDATE_PO_STATUS	PurchaseOrder	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 08:44:46.145+00
cce38f1b-d46c-4a20-943a-96813b6482ad	\N	CREATE_PURCHASE_ORDER	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "itemCount": 2, "totalCost": "5400", "supplierId": "22035f63-7df1-4e25-863c-e6f99337e141"}	127.0.0.1	\N	2026-11-24 08:44:46.211+00
69b8dd5c-6c51-4cf3-b48d-49d12bb7e1a1	\N	UPDATE_PO_STATUS	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 08:44:46.265+00
44604885-ae1d-44f1-a266-6a83118fb3a1	\N	RECEIVE_DELIVERY	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-d8b311bf-2cef-4778-b99b-06f197dccfd5", "batchNumbers": ["BATCH-20261124-8977"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 08:44:46.351+00
1007ebef-5137-460b-8e32-3bfc6da67687	\N	RECEIVE_DELIVERY	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-a4ab9154-7469-44c1-9912-97994459356a", "batchNumbers": ["BATCH-20261124-1462", "BATCH-20261124-6567"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 08:44:46.464+00
a63415cc-31dc-4fa5-85ec-08671d99c3d3	\N	STOCK_ADJUSTMENT	Product	26249704-a83b-4314-b038-20c7748caf15	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "86cd617d-57d5-4841-81b2-4eae55a7d252", "movementId": "b4ea8004-fff4-4f44-aa16-bb350778def7", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 08:44:46.66+00
e909e3b0-6879-419c-826e-a7c9b9babf13	\N	CATEGORY_CREATE	Category	d193d9da-e72c-4717-b666-f8c8b4ad319c	null	{"name": "Leafy Vegetables 84299", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 08:44:45.636+00
5489348d-06b0-4b8f-8a3f-0ab629bf553f	\N	PRODUCT_CREATE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	null	{"sku": "SKU-TOM-4301", "name": "Organic Tomato 84301", "categoryId": "c434a792-3aa1-4dc4-808e-833ca7b6f358", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 08:44:46.089+00
c6e691bc-b245-4e73-88cf-2b18b2f38705	\N	PRODUCT_PRICE_CHANGE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 08:44:46.258+00
7a35e9a5-9ec6-4ba8-bbaa-8842c70d085c	\N	PRODUCT_PRICE_CHANGE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 08:44:46.332+00
b3f9941a-0175-4091-badf-3338edec43ee	\N	GENERATE_LABEL	WeighingLabel	df004cfc-70f1-4a80-b29e-8acb136392b3	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-396835", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 08:44:45.852+00
63c11517-335f-4675-bae0-abacfc8366d3	\N	GENERATE_LABEL	WeighingLabel	84cae3e5-2431-438f-a5ac-cd1a74ce5d44	null	{"weightKg": "2", "labelCode": "LBL-20261124-252745", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 08:44:45.943+00
475caa6d-2562-4f4d-9ca8-7c4be3aca8d8	\N	GENERATE_LABEL	WeighingLabel	b5db7411-0120-4cc5-9583-9ed6dfdac562	null	{"weightKg": "1", "labelCode": "LBL-20261124-766489", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 08:44:46.271+00
150f48d1-86b5-43df-ac38-f6dfe0bd6a8f	\N	REPRINT_LABEL	WeighingLabel	b5db7411-0120-4cc5-9583-9ed6dfdac562	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-766489", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 08:44:46.347+00
a23b5506-1729-4246-9c8c-d7326d4a9c4b	\N	GENERATE_LABEL	WeighingLabel	4242b3e6-b49a-4646-b8f1-30f987e327d2	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-807682", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 08:44:46.397+00
706fe15c-bbee-4c1a-a653-d27265aaffe9	\N	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 1, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.25+00
93e622a9-4250-42ef-9915-2a4035793c4c	\N	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 2, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.356+00
3eb001f6-8571-416e-9b2c-3ae6c499c0c4	\N	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 3, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.451+00
37d2ac1c-30e2-49db-9c2e-695c50af4654	\N	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 4, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.599+00
4b6c7c95-9384-4d18-81e9-0c7ba1d5b323	\N	AUTH_ACCOUNT_LOCKED	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 5, "username": "lock_test_1795504152069", "lockedUntil": "2026-11-24T07:24:12.610Z"}	null	127.0.0.1	\N	2026-11-24 07:09:12.714+00
72719a46-74f2-436e-b614-8dd43d3ae756	\N	GENERATE_LABEL	WeighingLabel	ac68ddc7-eefc-4539-bf64-010026d786bf	null	{"weightKg": "3", "labelCode": "LBL-20261124-779044", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 08:44:46.009+00
939b0435-4cec-4cc8-9f9e-d5b2438575e6	\N	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.21+00
2a662a52-8c8d-449a-b63f-d73a85d78a6e	\N	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.848+00
3871d7d3-da26-491c-b798-e9956d666315	\N	AUTH_LOGIN_FAILURE	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	{"attempts": 1, "username": "admin_test_149815"}	null	127.0.0.1	\N	2026-11-24 07:09:12.062+00
4e34624c-2c7e-4d13-a578-84dffaee7c44	\N	USER_SESSIONS_REVOKED	Session	6bfb7780-dafa-412c-b1b8-1865c42d1f88	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 07:09:13.885+00
3cbd4651-99b5-49af-bfb0-a4c886939111	\N	USER_DEACTIVATE	User	6bfb7780-dafa-412c-b1b8-1865c42d1f88	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 07:09:13.89+00
4e183862-b88c-41da-8edf-bfb106a693fd	\N	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:14.006+00
4e569ef9-e839-4d11-8129-80d936128a3e	\N	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.397+00
17210f6c-fcbe-4e63-844b-46cd16b230ff	\N	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:13.693+00
a283891c-7379-425e-a7f5-f3ad0ca72e46	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 07:09:13.716+00
5c78c914-a856-483f-9252-5bf158e1ae11	\N	AUTH_PASSWORD_CHANGE	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	null	127.0.0.1	\N	2026-11-24 07:09:14.322+00
5f18d57d-540f-43b6-a44d-85cb5380681c	\N	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:14.416+00
0423163d-1430-495a-9fff-19b704628963	\N	TEST_ACTION	TestEntity	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	\N	\N	\N	\N	2026-11-24 08:37:56.942+00
f728e375-da79-459a-987f-3edbe4300542	\N	RUN_FORECAST	ForecastRun	bdb9e6e6-7a08-4ca2-836c-4241fa3bda4d	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 63}	127.0.0.1	\N	2026-11-24 08:40:23.793+00
e7e09c69-557e-4a46-b763-559cf22e95aa	\N	RUN_FORECAST	ForecastRun	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 63}	127.0.0.1	\N	2026-11-24 08:41:35.611+00
10d74f30-5da1-45e0-a9ac-1c9557109803	\N	TEST_ACTION	TestEntity	608a78aa-fb09-47d8-b70b-78efbfcb389a	\N	\N	\N	\N	2026-11-24 08:44:25.472+00
3b47edca-3929-4336-a065-c7d305fd4884	\N	RECORD_WASTAGE	WastageRecord	49c5a9b6-6b5f-4ce4-8b99-080ed37aba60	null	{"reason": "SPOILED", "batchId": "cdbb2d33-0d93-478d-8a5f-8f30fa0a4944", "productId": "b5f7285c-5fbb-4234-9f20-4afd8ce2b3db", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-884830", "productName": "P9 Lettuce 884830"}	127.0.0.1	\N	2026-11-24 08:44:45.931+00
83912493-f755-4352-a5ff-c05d9fe63b15	\N	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 71}	127.0.0.1	\N	2026-11-24 08:44:46.62+00
8842b29d-7d1f-413d-bb71-3d52e424f6dd	\N	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 5}	127.0.0.1	\N	2026-11-24 08:44:46.647+00
f21dab34-3c6c-4968-b2e5-083b05d56f85	\N	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 68}	127.0.0.1	\N	2026-11-24 08:44:46.708+00
51b2dac7-a9f9-448e-832c-ca7085606bb6	\N	CANCEL_CHECKOUT	Sale	bf763d6c-1014-4aca-bcb8-8757a75175e2	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 08:44:46.492+00
039911b9-ccfd-4417-b5ad-1417f67b2def	\N	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.368+00
d3a84480-6e2d-476c-8b49-48b3dd4cf4e0	\N	USER_SESSIONS_REVOKED	Session	65983ce4-14fa-49f3-a42e-0519b532e589	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 08:44:48.723+00
024b2e82-dd78-466d-953b-86876ea25e4e	\N	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:48.823+00
91b9b213-edd7-4adf-a6bb-591258c0ae4a	\N	AUTH_LOGIN_SUCCESS	User	1eedfd1f-c438-4e62-bffe-17af97c0d8ea	null	{"role": "CASHIER", "username": "cashier_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.638+00
b5801ad0-639f-45bf-9123-7eda633957ff	\N	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.521+00
6cc6128e-9732-4fae-9f32-dbf9c57c5c61	\N	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:48.552+00
a0c0e6e7-94e6-413b-9d86-d8ebbc39c39f	\N	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 08:44:48.575+00
d7a9a0db-0c85-4097-a393-c6473835d95d	\N	AUTH_PASSWORD_CHANGE	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	null	127.0.0.1	\N	2026-11-24 08:44:49.126+00
bcc429ff-6558-4a97-8426-53b4c58bb087	\N	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:49.224+00
5d551fdd-aba5-43dd-b30a-e656bcfb303d	\N	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 1, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.311+00
ed269e73-95c7-4db8-8f4f-e6cd30772f5f	\N	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 2, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.4+00
0391b5c8-1bb9-453d-8b85-1e6207bdf649	\N	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 3, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.509+00
c505173a-d452-4892-9955-ddbf04ee6ac6	\N	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 4, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.609+00
d0e7fca4-1528-4cc9-8db2-ff95f0bc3eae	\N	AUTH_ACCOUNT_LOCKED	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 5, "username": "lock_test_1795509887135", "lockedUntil": "2026-11-24T08:59:47.650Z"}	null	127.0.0.1	\N	2026-11-24 08:44:47.747+00
f1877151-2248-47bd-938b-6a3d9f7007c3	\N	TEST_ACTION	TestEntity	636364c2-8fdb-47cb-a19f-331d0320e7a0	\N	\N	\N	\N	2026-11-24 08:58:33.736+00
\.


--
-- Data for Name: Category; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Category" (id, name, description, "isActive", "createdAt", "updatedAt") FROM stdin;
0c5f8485-bd52-4773-95c8-743198924a2c	Leafy Greens	Fresh culinary and traditional green leaves	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
f8940bc9-2c9e-45a4-9326-4d0bf1f29cc9	Nightshades	Tomatoes, brinjals, and peppers	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
b7728d48-91ba-4643-b7c7-b48bd820bb7a	Root Vegetables	Underground tubers and root crops	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
f7ec6c8a-2521-4a12-a01b-b200b344d8fd	Cruciferous	Cabbages, cauliflower, and knol khol	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
\.


--
-- Data for Name: ForecastResult; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."ForecastResult" (id, "forecastRunId", "productId", "targetDate", "forecastedQtyKg", "lowerBoundKg", "upperBoundKg", "actualQtyKg", "createdAt") FROM stdin;
066ac064-3467-4b6b-ab1d-4a8286710bff	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	c4341c35-12ce-40b4-81a8-f3bc0803429d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.526+00
29dd74d8-7233-47e7-8089-245043335071	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.535+00
3e9862a6-0ee3-4014-b41b-6314ef38531b	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.536+00
e29afeb9-d3dc-4874-adb9-46173dadefa8	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.605+00
9415f2ac-542c-46d4-bf4d-9c79008315f2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	c4341c35-12ce-40b4-81a8-f3bc0803429d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.712+00
7f459652-5569-4ea3-b384-4c6157f38b91	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.775+00
9a49d508-4db5-494e-b650-b7f10ec89709	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.779+00
83e3e67e-a092-48be-b4f2-c1ef6075c78f	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.042+00
622b9526-36d9-4a2e-b734-76d7ad726f25	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	c4341c35-12ce-40b4-81a8-f3bc0803429d	2026-11-24 00:00:00+00	22.191	14.482	29.900	\N	2026-11-24 09:08:38.631+00
16fefac0-44d5-42d6-b9f2-c36430684f7f	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.658+00
36a49a95-8f3e-4091-93c8-4fca7079c534	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.66+00
bb90c8a1-5978-4e71-af55-fe2dbeda04eb	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2026-11-24 00:00:00+00	41.632	33.923	49.341	\N	2026-11-24 09:08:38.776+00
\.


--
-- Data for Name: ForecastRun; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."ForecastRun" (id, "runDate", "modelVersion", status, "metricsJson", "startedAt", "completedAt", "triggeredById", "createdAt") FROM stdin;
fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	2026-11-24 00:00:00+00	v1.0.0-lgb	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 09:08:38.619+00	2026-11-24 09:08:38.619+00	e05d1e06-cc2b-4439-bd79-e345de2ead45	2026-11-24 09:08:38.626+00
1d71c9f0-1406-4be7-865d-5a7db17b1cb6	2025-12-10 00:00:00+00	fallback-heuristic	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 08:44:45.693+00	2026-11-24 08:44:45.693+00	\N	2026-11-24 08:44:45.704+00
abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	2025-12-10 00:00:00+00	fallback-heuristic	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 08:41:35.52+00	2026-11-24 08:41:35.52+00	\N	2026-11-24 08:41:35.523+00
\.


--
-- Data for Name: InventoryBatch; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."InventoryBatch" (id, "batchNumber", "productId", "purchaseOrderItemId", "receivedQtyKg", "remainingQtyKg", "unitCost", "receivedAt", "expiryDate", "receiveKey", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: InventoryMovement; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."InventoryMovement" (id, "productId", "batchId", "movementType", "quantityKg", "unitCost", "totalCost", "referenceId", notes, "createdById", "createdAt") FROM stdin;
\.


--
-- Data for Name: Notification; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Notification" (id, type, title, message, "isRead", "deduplicationKey", "productId", "createdAt") FROM stdin;
91a1f54b-b793-477f-88c0-84719e794f06	LOW_STOCK	Low Stock: Gotukola	Usable stock (0.000 kg) has fallen below the minimum threshold (2.000 kg).	t	LOW_STOCK:3fd3a633-ab0f-4116-aad6-54112ebd84f6:2026-11-24	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2026-11-24 06:57:15.048+00
b42a995e-bb91-4315-8fba-5f3c38807252	LOW_STOCK	Low Stock: Mukunuwenna	Usable stock (0.000 kg) has fallen below the minimum threshold (2.000 kg).	t	LOW_STOCK:4f23d5c1-e4db-461e-ac15-f7053bdd29a6:2026-11-24	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2026-11-24 06:57:15.055+00
3a9a8d4f-9c74-4255-8577-598a97682765	LOW_STOCK	Low Stock: Tomatoes	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:96ee9ab9-a069-4129-b1b1-931c24d71d6d:2026-11-24	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2026-11-24 06:57:15.066+00
80b0cf2c-245d-4d1b-8942-7a3123d3a24e	LOW_STOCK	Low Stock: Carrots	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:c4341c35-12ce-40b4-81a8-f3bc0803429d:2026-11-24	c4341c35-12ce-40b4-81a8-f3bc0803429d	2026-11-24 06:57:15.12+00
c2636e25-18f1-4704-929a-5405b0974b9e	LOW_STOCK	Low Stock: Test Veg 6ee09d90	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:1a35c647-0e43-48f9-8426-efd613c41818:2026-11-24	\N	2026-11-24 06:57:15.022+00
4cdba0c3-340f-4798-adff-050deeb4710c	LOW_STOCK	Low Stock: Test Veg 067c301e	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3:2026-11-24	\N	2026-11-24 06:57:15.03+00
3ddf232f-0fc6-44ce-bdd8-2355eba4f79a	LOW_STOCK	Low Stock: Test Veg ae481b48	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:a806303a-65c2-4ac2-9949-a559fdcd5ac1:2026-11-24	\N	2026-11-24 06:57:15.035+00
53a7ee84-0fab-4390-bf21-cd0d93b93408	LOW_STOCK	Low Stock: Test Veg d50526d5	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:81a36031-8624-4fc4-815e-4f018db192ca:2026-11-24	\N	2026-11-24 06:57:15.04+00
1b170ed2-a712-4df8-be7e-fb4bc426ab50	LOW_STOCK	Low Stock: Test Veg 147fc9ba	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:493553d9-69b8-4a81-b12d-cb024d808aee:2026-11-24	\N	2026-11-24 06:57:15.076+00
f0c834a8-7f80-401c-9399-ca003c695d8d	LOW_STOCK	Low Stock: Organic Tomato 86040	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:16344194-169a-4f14-95a5-63be91541230:2026-11-24	\N	2026-11-24 06:57:15.086+00
913ee351-a2e5-421e-8f03-493cd4305684	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 434558 (Batch BATCH-P9-EXP-434558)	Batch "BATCH-P9-EXP-434558" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:2c97ad1b-75ef-4cc8-93f1-eb5b6a829248:2026-11-24	\N	2026-11-24 06:57:15.193+00
4e7eb296-7fa9-48b9-af9d-fa15771cd078	LOW_STOCK	Low Stock: Organic Tomato 35652	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:72e104d5-2588-4e8b-a8f7-30104f7d21e9:2026-11-24	\N	2026-11-24 06:57:15.098+00
bd860c33-9d4d-41fd-ae2d-76bef416cf2b	LOW_STOCK	Low Stock: Organic Tomato 61198	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:8814b556-bbac-40e8-9c7e-a33c4ffae4b7:2026-11-24	\N	2026-11-24 06:57:15.108+00
00c16ac7-1e53-47ff-900e-c55facd3a390	LOW_STOCK	Low Stock: Organic Tomato 79851	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:cc070c79-33e2-45c5-871e-f6659dc8be3c:2026-11-24	\N	2026-11-24 06:57:15.125+00
9c0800e2-cbb0-4d9e-b937-e57087106414	LOW_STOCK	Low Stock: Organic Tomato 19552	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:efb9db59-9ac4-4dcc-8a79-3597e2f27e30:2026-11-24	\N	2026-11-24 06:57:15.134+00
ba4b584d-6f67-43c9-9f5c-e57f8fe16f52	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 4f5d7465 (Batch BATCH-EARLY-e289e0)	Batch "BATCH-EARLY-e289e0" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:d4230cc0-149d-4bc6-bf0e-fdc40a6e0fcd:2026-11-24	\N	2026-11-24 06:57:15.174+00
b5449152-ebd0-4fb3-bf22-2c30e23e0d9c	LOW_STOCK	Low Stock: P7 Tomato 147292	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:066fc851-150d-49ea-b17a-6935385ccf1a:2026-11-24	\N	2026-11-24 06:57:15.14+00
7503d721-19db-4980-9c8a-13034e0c1638	LOW_STOCK	Low Stock: Organic Tomato 46841	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:aa24db18-19b9-4ac6-acfc-e5db33401e56:2026-11-24	\N	2026-11-24 06:57:15.149+00
d44c8040-0828-4b96-a95b-4a62727a44cd	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 0f356a78 (Batch BATCH-EARLY-250400)	Batch "BATCH-EARLY-250400" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:0752c151-4056-459a-a46d-0e523b0f3b7f:2026-11-24	\N	2026-11-24 06:57:15.183+00
95d536b5-78d4-4459-a2c9-e246a2dc65cd	LOW_STOCK	Low Stock: P7 Tomato 578933	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa:2026-11-24	\N	2026-11-24 06:57:15.155+00
760e7928-f19b-4f38-88b9-2e35bf0d6392	LOW_STOCK	Low Stock: Organic Tomato 78355	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:03fc7292-09b2-430f-8574-7c38040e8063:2026-11-24	\N	2026-11-24 06:57:15.162+00
a76ae671-d4da-4590-824a-17bfd3c8c701	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg f6e088c1 (Batch BATCH-EARLY-059076)	Batch "BATCH-EARLY-059076" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:2aa37af2-dcad-46b9-9e8f-05dcc679004c:2026-11-24	\N	2026-11-24 06:57:15.188+00
ba7c08a8-7fa0-4682-b928-e534428af936	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 457708 (Batch BATCH-P9-EXP-457708)	Batch "BATCH-P9-EXP-457708" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:42d3e119-a62b-4ca6-83e1-dd19e402d3ba:2026-11-24	\N	2026-11-24 06:57:39.008+00
444975c8-06df-41db-bfde-d4daf0824216	LOW_STOCK	Low Stock: P6 Product 1 457743	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:cbf6c6f0-0301-49b7-9821-a1cbd82b9898:2026-11-24	\N	2026-11-24 06:57:38.906+00
ea439f83-de0a-4e84-af30-0b98b687a625	LOW_STOCK	Low Stock: P7 Tomato 457657	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:5fa5552f-d8da-48da-86cb-c9617ca4e1ea:2026-11-24	\N	2026-11-24 06:57:38.916+00
d7be8b35-0ebb-4243-8b41-d7cfe48254ef	LOW_STOCK	Low Stock: P6 Product 2 457743	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:94b7177a-1c12-4d25-8a1b-4fc7a93d479a:2026-11-24	\N	2026-11-24 06:57:38.927+00
444deac4-2d14-46a7-85d4-211b850520c2	LOW_STOCK	Low Stock: Organic Tomato 57293	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:5e4c9496-43e1-4c57-b20d-408f668c5242:2026-11-24	\N	2026-11-24 06:57:38.878+00
2cc9ba5e-f395-48cd-be5e-b02d0f43c45e	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg d1d41f43 (Batch BATCH-EARLY-e81f2f)	Batch "BATCH-EARLY-e81f2f" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:e9d327fe-12e8-4f2a-999c-44b188e6f731:2026-11-24	\N	2026-11-24 07:07:38.596+00
bbc3afed-3e0a-4b43-bf11-43539a224b39	LOW_STOCK	Low Stock: P7 Tomato 056896	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:1516be35-2b79-4b72-85f9-692cdf9cf7bf:2026-11-24	\N	2026-11-24 07:07:38.435+00
3e447245-fb99-4d37-887a-1b491de5b505	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 057140 (Batch BATCH-P9-EXP-057140)	Batch "BATCH-P9-EXP-057140" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:515500cd-c761-4588-b978-6cc94dba389c:2026-11-24	\N	2026-11-24 07:07:38.61+00
7f8007c1-8f1c-49e2-a65b-8fee7b218347	LOW_STOCK	Low Stock: P6 Product 1 057207	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:9498ce3d-45c9-4c47-9cd2-d0337f1667e7:2026-11-24	\N	2026-11-24 07:07:38.457+00
04c781c9-1a9e-4226-b90c-fa4727e8fce4	LOW_STOCK	Low Stock: P6 Product 2 057207	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:c3ba89b1-9590-4295-87a5-e388ea0d5c62:2026-11-24	\N	2026-11-24 07:07:38.482+00
de830691-e73b-46ee-8ef1-472eb80332b6	LOW_STOCK	Low Stock: Organic Tomato 56548	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:3c80c1ba-3f80-4b58-9817-d712f9b588e6:2026-11-24	\N	2026-11-24 07:07:38.507+00
a6526d27-0663-4dd8-8904-84879c6578cd	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 275e58c1 (Batch BATCH-EARLY-17dae3)	Batch "BATCH-EARLY-17dae3" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:d764cea0-1c1d-4474-97df-4acaa4db0e99:2026-11-24	\N	2026-11-24 07:07:39.004+00
d5be10c0-0ce5-4c62-b7b5-bb3663a61e76	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 149815 (Batch BATCH-P9-EXP-149815)	Batch "BATCH-P9-EXP-149815" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:824e252b-02d6-4538-a4f3-d35ccf5de281:2026-11-24	\N	2026-11-24 07:09:11.197+00
09614d20-904f-4cb7-9328-43e4aec76cf6	LOW_STOCK	Low Stock: P6 Product 1 149920	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb:2026-11-24	\N	2026-11-24 07:09:11.114+00
85dddc4f-51f6-4c7a-8fe1-aea00ba20ef8	LOW_STOCK	Low Stock: P6 Product 2 149920	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79:2026-11-24	\N	2026-11-24 07:09:11.126+00
69114ae0-cc28-4a8d-bfb0-69c4ba0c007e	LOW_STOCK	Low Stock: P7 Tomato 149850	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:b2738904-fa50-4000-a77d-166cf95da78c:2026-11-24	\N	2026-11-24 07:09:11.139+00
e65129dd-ad72-4a69-a096-381e8df74ef4	LOW_STOCK	Low Stock: Organic Tomato 49413	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1:2026-11-24	\N	2026-11-24 07:09:11.151+00
082f67de-1f76-4960-99ae-dc1d2deab929	LOW_STOCK	Low Stock: P7 Tomato 884911	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:08b2af15-9c96-4586-a917-4b22899c0ef2:2026-11-24	\N	2026-11-24 08:44:46.218+00
450d88dd-c772-44d2-9c1e-a460bd40bcf1	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 89e199ba (Batch BATCH-EARLY-35dfc3)	Batch "BATCH-EARLY-35dfc3" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:4b002093-008d-469d-adf5-77ba1c9b5082:2026-11-24	\N	2026-11-24 08:44:46.3+00
9e249e73-290e-4b81-b5c3-085de74b4b55	LOW_STOCK	Low Stock: P6 Product 1 884793	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:26249704-a83b-4314-b038-20c7748caf15:2026-11-24	\N	2026-11-24 08:44:46.231+00
47d32c11-b8ab-49de-97a8-38e6acbda399	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 884830 (Batch BATCH-P9-EXP-884830)	Batch "BATCH-P9-EXP-884830" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:0078ae10-b1c3-4f49-915c-b4de1787e336:2026-11-24	\N	2026-11-24 08:44:46.312+00
31ec192c-c1a3-40bc-91ef-6558e7668924	LOW_STOCK	Low Stock: P6 Product 2 884793	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:608f70ab-eb0d-4157-ac30-23aefc21dedd:2026-11-24	\N	2026-11-24 08:44:46.242+00
85c2e6c0-8575-48d8-ad2a-e8cc9173fcc1	LOW_STOCK	Low Stock: Organic Tomato 84301	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:74d458ce-6163-4fca-a909-ffa5cb0382d1:2026-11-24	\N	2026-11-24 08:44:46.252+00
\.


--
-- Data for Name: Payment; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Payment" (id, "saleId", amount, "paymentMethod", status, "idempotencyKey", "referenceNumber", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: PriceHistory; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PriceHistory" (id, "productId", "oldSellingPrice", "newSellingPrice", "oldPurchaseCost", "newPurchaseCost", reason, "changedById", "createdAt") FROM stdin;
\.


--
-- Data for Name: Product; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Product" (id, name, sku, "categoryId", "sellingPrice", "purchaseCost", "shelfLifeDays", "safetyStockKg", "minStockKg", "imageUrl", "isActive", "createdAt", "updatedAt") FROM stdin;
3fd3a633-ab0f-4116-aad6-54112ebd84f6	Gotukola	VEG-GOT-001	0c5f8485-bd52-4773-95c8-743198924a2c	120.00	80.00	3	5.000	2.000	\N	t	2026-10-19 04:25:05.044+00	2026-10-20 05:17:54.794+00
4f23d5c1-e4db-461e-ac15-f7053bdd29a6	Mukunuwenna	VEG-MUK-002	0c5f8485-bd52-4773-95c8-743198924a2c	100.00	65.00	3	5.000	2.000	\N	t	2026-10-19 04:25:05.053+00	2026-10-20 05:17:54.805+00
96ee9ab9-a069-4129-b1b1-931c24d71d6d	Tomatoes	VEG-TOM-004	f8940bc9-2c9e-45a4-9326-4d0bf1f29cc9	450.00	320.00	5	15.000	5.000	\N	t	2026-10-19 04:25:05.068+00	2026-10-20 05:17:54.82+00
c4341c35-12ce-40b4-81a8-f3bc0803429d	Carrots	VEG-CAR-003	b7728d48-91ba-4643-b7c7-b48bd820bb7a	380.00	280.00	13	20.000	10.000	\N	t	2026-10-19 04:25:05.06+00	2026-11-23 11:08:58.216+00
\.


--
-- Data for Name: PurchaseOrder; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PurchaseOrder" (id, "poNumber", "supplierId", status, "totalCost", notes, "createdById", "orderedAt", "expectedAt", "receivedAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: PurchaseOrderItem; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PurchaseOrderItem" (id, "purchaseOrderId", "productId", "orderedQtyKg", "receivedQtyKg", "unitCost", "lineTotal", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Refund; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Refund" (id, "refundNumber", "saleId", "saleItemId", amount, reason, status, "requestedById", "approvedById", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: ReplenishmentRecommendation; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."ReplenishmentRecommendation" (id, "productId", "forecastRunId", "recommendedQtyKg", "currentStockKg", "leadTimeDays", "safetyStockKg", "formulaInputsJson", status, "approvedPoId", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Sale; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Sale" (id, "saleNumber", status, "subtotalAmount", "taxAmount", "discountAmount", "totalAmount", "cashierId", "openedAt", "completedAt", "cancelledAt", "createdAt", "updatedAt") FROM stdin;
acf77eb1-e8b8-406b-a55f-147cdcb96cb1	\N	OPEN	120.00	0.00	0.00	120.00	ba1810b8-54f1-409f-a6e1-2078f71fa5be	2026-11-23 13:35:36.81+00	\N	\N	2026-11-23 13:35:36.81+00	2026-11-23 13:54:49.027+00
\.


--
-- Data for Name: SaleItem; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."SaleItem" (id, "saleId", "labelId", "productId", "weightKg", "unitPrice", "lineAmount", "createdAt") FROM stdin;
0d2e2b99-3aee-4ffb-9394-b8f780cdd16b	acf77eb1-e8b8-406b-a55f-147cdcb96cb1	20198d31-2e96-4be5-a6d3-be8096c23089	3fd3a633-ab0f-4116-aad6-54112ebd84f6	1.000	120.00	120.00	2026-11-23 13:54:49.009+00
\.


--
-- Data for Name: Session; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Session" (id, "userId", "tokenHash", "ipAddress", "userAgent", "expiresAt", "lastActivityAt", "createdAt", "updatedAt") FROM stdin;
7e6cce18-ad47-45eb-b471-b6a279e86a61	e05d1e06-cc2b-4439-bd79-e345de2ead45	a3be90e7dd1670ecf5bd2e04d181152828ab95c2f92bca0486ec36663ed22fcd	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 17:55:32.088+00	2026-10-20 05:55:32.088+00	2026-10-20 05:55:32.177+00	2026-10-20 05:55:32.177+00
982b923e-b362-48b8-9a66-be1f0a239ff1	d2000ccd-1611-4927-a464-bee8d623e8fc	8b1141f0267b43d032a7780c518dc5e6aab5474344f576c12591142a1f9c4d65	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 18:47:39.82+00	2026-11-24 06:47:42.306+00	2026-11-24 06:47:39.982+00	2026-11-24 06:47:42.313+00
2dfdec13-877b-4f51-a75b-2751a4f740b7	e05d1e06-cc2b-4439-bd79-e345de2ead45	7ba06a18f7bb4ec4a4df5a2be63577816e7a079083e5b3a0cb57d47ddcc9e72a	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 21:03:26.613+00	2026-11-24 09:36:34.923+00	2026-11-24 09:03:26.793+00	2026-11-24 09:36:34.924+00
7fc597a6-0d25-4492-ac50-c4c868b7d16d	ba1810b8-54f1-409f-a6e1-2078f71fa5be	2dbaf5f4255896f4c85110ef64ec2ff23df2a21f68dd3dd382f87ae915f25c9e	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 01:32:33.878+00	2026-11-23 13:55:06.139+00	2026-11-23 13:32:34.014+00	2026-11-23 13:55:06.14+00
\.


--
-- Data for Name: StrategySimulation; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."StrategySimulation" (id, "simulationDate", name, "baselineStrategy", "parametersJson", "createdById", "createdAt") FROM stdin;
\.


--
-- Data for Name: StrategySimulationResult; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."StrategySimulationResult" (id, "strategySimulationId", "strategyName", "totalRevenue", "totalCost", "totalWastageCost", "grossProfit", "metricsJson", "createdAt") FROM stdin;
\.


--
-- Data for Name: Supplier; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Supplier" (id, name, code, "contactPerson", email, phone, "leadTimeDays", "isActive", "createdAt", "updatedAt") FROM stdin;
a1479bf2-c6b7-4673-a644-e51ca87e00ac	Lanka Fresh Produce Ltd	SUP-001	Sunil Perera	orders@lankafreshproduce.lk	+94 11 234 5678	1	t	2026-10-19 04:25:05.037+00	2026-10-20 05:17:54.781+00
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."User" (id, username, "passwordHash", role, "fullName", "isActive", "mustChangePassword", "failedLoginAttempts", "lockedUntil", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
ba1810b8-54f1-409f-a6e1-2078f71fa5be	cashier1	$argon2id$v=19$m=65536,p=4,t=3$HuMftzHsBdX/FQkCcCjRug$d/2ElfiKI/KYtWieuKEw2OTJFbhbsU1YsCp22wCGdwc	CASHIER	Nimali Silva (Cashier)	t	f	0	\N	2026-11-23 13:32:33.878+00	2026-10-20 05:17:54.734+00	2026-11-23 13:32:34.008+00
d2000ccd-1611-4927-a464-bee8d623e8fc	weigher1	$argon2id$v=19$m=65536,p=4,t=3$HjLKfWWFxhPlXAE80VwzKA$1lnM8OsEDkg1GrTGBQypO5fbBwz6xgZ+vEvKprrpeBI	WEIGHER	Kamal Perera (Weigher)	t	f	0	\N	2026-11-24 06:47:39.82+00	2026-10-20 05:17:54.622+00	2026-11-24 06:47:39.964+00
e05d1e06-cc2b-4439-bd79-e345de2ead45	admin	$argon2id$v=19$m=65536,p=4,t=3$trzy+x9jSjMhTCWTUX2uOg$BTscz0MHWP/udiGeHfx6EH3B8XbxehaPIcAH1bpW1j4	ADMIN	System Administrator	t	f	0	\N	2026-11-24 09:03:26.613+00	2026-10-19 04:25:04.962+00	2026-11-24 09:03:26.776+00
\.


--
-- Data for Name: WastageRecord; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."WastageRecord" (id, "productId", "batchId", "quantityKg", "unitCost", "totalCost", reason, notes, "recordedById", "recordedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: WeighingLabel; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."WeighingLabel" (id, "labelCode", "productId", "weightKg", "unitPrice", "totalAmount", status, "printCount", "printedAt", "expiresAt", "reservedBySaleId", "saleId", "createdById", "createdAt", "updatedAt") FROM stdin;
24c13763-517f-486a-9d53-227b40370d88	LBL-20261123-207255	c4341c35-12ce-40b4-81a8-f3bc0803429d	1.000	380.00	380.00	ACTIVE	2	2026-11-23 12:40:52.158+00	2026-11-25 12:40:52.158+00	\N	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 12:40:52.173+00	2026-11-23 12:41:25.676+00
185fe489-045e-406a-9dd7-4731130af485	LBL-20261123-134225	c4341c35-12ce-40b4-81a8-f3bc0803429d	1.000	380.00	380.00	ACTIVE	1	2026-11-23 13:02:08.905+00	2026-11-25 13:02:08.905+00	\N	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 13:02:08.911+00	2026-11-23 13:02:08.911+00
20198d31-2e96-4be5-a6d3-be8096c23089	LBL-20261123-373517	3fd3a633-ab0f-4116-aad6-54112ebd84f6	1.000	120.00	120.00	ACTIVE	1	2026-11-23 13:32:21.311+00	2026-11-25 13:32:21.311+00	acf77eb1-e8b8-406b-a55f-147cdcb96cb1	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 13:32:21.34+00	2026-11-23 13:54:48.998+00
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
838b8caf-851c-45a8-9352-80f5d93cc4cc	09888251700e185f8f05e27f31881077da3a0f5b5cdc5b3e923eb9dbf9865b16	2026-10-19 04:21:12.276672+00	20261019042018_init	\N	\N	2026-10-19 04:21:11.714408+00	1
\.


--
-- Name: AuditLog AuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_pkey" PRIMARY KEY (id);


--
-- Name: Category Category_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Category"
    ADD CONSTRAINT "Category_pkey" PRIMARY KEY (id);


--
-- Name: ForecastResult ForecastResult_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ForecastResult"
    ADD CONSTRAINT "ForecastResult_pkey" PRIMARY KEY (id);


--
-- Name: ForecastRun ForecastRun_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ForecastRun"
    ADD CONSTRAINT "ForecastRun_pkey" PRIMARY KEY (id);


--
-- Name: InventoryBatch InventoryBatch_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryBatch"
    ADD CONSTRAINT "InventoryBatch_pkey" PRIMARY KEY (id);


--
-- Name: InventoryMovement InventoryMovement_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryMovement"
    ADD CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY (id);


--
-- Name: Notification Notification_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Notification"
    ADD CONSTRAINT "Notification_pkey" PRIMARY KEY (id);


--
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- Name: PriceHistory PriceHistory_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PriceHistory"
    ADD CONSTRAINT "PriceHistory_pkey" PRIMARY KEY (id);


--
-- Name: Product Product_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_pkey" PRIMARY KEY (id);


--
-- Name: PurchaseOrderItem PurchaseOrderItem_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrderItem"
    ADD CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY (id);


--
-- Name: PurchaseOrder PurchaseOrder_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrder"
    ADD CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY (id);


--
-- Name: Refund Refund_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Refund"
    ADD CONSTRAINT "Refund_pkey" PRIMARY KEY (id);


--
-- Name: ReplenishmentRecommendation ReplenishmentRecommendation_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ReplenishmentRecommendation"
    ADD CONSTRAINT "ReplenishmentRecommendation_pkey" PRIMARY KEY (id);


--
-- Name: SaleItem SaleItem_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."SaleItem"
    ADD CONSTRAINT "SaleItem_pkey" PRIMARY KEY (id);


--
-- Name: Sale Sale_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Sale"
    ADD CONSTRAINT "Sale_pkey" PRIMARY KEY (id);


--
-- Name: Session Session_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_pkey" PRIMARY KEY (id);


--
-- Name: StrategySimulationResult StrategySimulationResult_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."StrategySimulationResult"
    ADD CONSTRAINT "StrategySimulationResult_pkey" PRIMARY KEY (id);


--
-- Name: StrategySimulation StrategySimulation_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."StrategySimulation"
    ADD CONSTRAINT "StrategySimulation_pkey" PRIMARY KEY (id);


--
-- Name: Supplier Supplier_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Supplier"
    ADD CONSTRAINT "Supplier_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: WastageRecord WastageRecord_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WastageRecord"
    ADD CONSTRAINT "WastageRecord_pkey" PRIMARY KEY (id);


--
-- Name: WeighingLabel WeighingLabel_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WeighingLabel"
    ADD CONSTRAINT "WeighingLabel_pkey" PRIMARY KEY (id);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: AuditLog_action_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "AuditLog_action_idx" ON public."AuditLog" USING btree (action);


--
-- Name: AuditLog_actorId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "AuditLog_actorId_idx" ON public."AuditLog" USING btree ("actorId");


--
-- Name: AuditLog_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "AuditLog_createdAt_idx" ON public."AuditLog" USING btree ("createdAt");


--
-- Name: AuditLog_entity_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "AuditLog_entity_idx" ON public."AuditLog" USING btree (entity);


--
-- Name: Category_isActive_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Category_isActive_idx" ON public."Category" USING btree ("isActive");


--
-- Name: Category_name_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Category_name_key" ON public."Category" USING btree (name);


--
-- Name: ForecastResult_forecastRunId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ForecastResult_forecastRunId_idx" ON public."ForecastResult" USING btree ("forecastRunId");


--
-- Name: ForecastResult_productId_targetDate_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ForecastResult_productId_targetDate_idx" ON public."ForecastResult" USING btree ("productId", "targetDate");


--
-- Name: ForecastRun_modelVersion_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ForecastRun_modelVersion_idx" ON public."ForecastRun" USING btree ("modelVersion");


--
-- Name: ForecastRun_runDate_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ForecastRun_runDate_idx" ON public."ForecastRun" USING btree ("runDate");


--
-- Name: InventoryBatch_batchNumber_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "InventoryBatch_batchNumber_key" ON public."InventoryBatch" USING btree ("batchNumber");


--
-- Name: InventoryBatch_expiryDate_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryBatch_expiryDate_idx" ON public."InventoryBatch" USING btree ("expiryDate");


--
-- Name: InventoryBatch_productId_expiryDate_receivedAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryBatch_productId_expiryDate_receivedAt_idx" ON public."InventoryBatch" USING btree ("productId", "expiryDate", "receivedAt");


--
-- Name: InventoryBatch_receiveKey_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "InventoryBatch_receiveKey_key" ON public."InventoryBatch" USING btree ("receiveKey");


--
-- Name: InventoryBatch_remainingQtyKg_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryBatch_remainingQtyKg_idx" ON public."InventoryBatch" USING btree ("remainingQtyKg");


--
-- Name: InventoryMovement_batchId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryMovement_batchId_idx" ON public."InventoryMovement" USING btree ("batchId");


--
-- Name: InventoryMovement_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryMovement_createdAt_idx" ON public."InventoryMovement" USING btree ("createdAt");


--
-- Name: InventoryMovement_movementType_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryMovement_movementType_idx" ON public."InventoryMovement" USING btree ("movementType");


--
-- Name: InventoryMovement_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "InventoryMovement_productId_idx" ON public."InventoryMovement" USING btree ("productId");


--
-- Name: Notification_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Notification_createdAt_idx" ON public."Notification" USING btree ("createdAt");


--
-- Name: Notification_deduplicationKey_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Notification_deduplicationKey_key" ON public."Notification" USING btree ("deduplicationKey");


--
-- Name: Notification_isRead_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Notification_isRead_idx" ON public."Notification" USING btree ("isRead");


--
-- Name: Payment_idempotencyKey_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON public."Payment" USING btree ("idempotencyKey");


--
-- Name: Payment_saleId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Payment_saleId_idx" ON public."Payment" USING btree ("saleId");


--
-- Name: Payment_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Payment_status_idx" ON public."Payment" USING btree (status);


--
-- Name: PriceHistory_changedById_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PriceHistory_changedById_idx" ON public."PriceHistory" USING btree ("changedById");


--
-- Name: PriceHistory_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PriceHistory_createdAt_idx" ON public."PriceHistory" USING btree ("createdAt");


--
-- Name: PriceHistory_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PriceHistory_productId_idx" ON public."PriceHistory" USING btree ("productId");


--
-- Name: Product_categoryId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Product_categoryId_idx" ON public."Product" USING btree ("categoryId");


--
-- Name: Product_isActive_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Product_isActive_idx" ON public."Product" USING btree ("isActive");


--
-- Name: Product_name_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Product_name_key" ON public."Product" USING btree (name);


--
-- Name: Product_sku_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Product_sku_key" ON public."Product" USING btree (sku);


--
-- Name: PurchaseOrderItem_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrderItem_productId_idx" ON public."PurchaseOrderItem" USING btree ("productId");


--
-- Name: PurchaseOrderItem_purchaseOrderId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrderItem_purchaseOrderId_idx" ON public."PurchaseOrderItem" USING btree ("purchaseOrderId");


--
-- Name: PurchaseOrder_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrder_createdAt_idx" ON public."PurchaseOrder" USING btree ("createdAt");


--
-- Name: PurchaseOrder_createdById_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrder_createdById_idx" ON public."PurchaseOrder" USING btree ("createdById");


--
-- Name: PurchaseOrder_poNumber_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "PurchaseOrder_poNumber_key" ON public."PurchaseOrder" USING btree ("poNumber");


--
-- Name: PurchaseOrder_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrder_status_idx" ON public."PurchaseOrder" USING btree (status);


--
-- Name: PurchaseOrder_supplierId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "PurchaseOrder_supplierId_idx" ON public."PurchaseOrder" USING btree ("supplierId");


--
-- Name: Refund_refundNumber_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Refund_refundNumber_key" ON public."Refund" USING btree ("refundNumber");


--
-- Name: Refund_saleId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Refund_saleId_idx" ON public."Refund" USING btree ("saleId");


--
-- Name: Refund_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Refund_status_idx" ON public."Refund" USING btree (status);


--
-- Name: ReplenishmentRecommendation_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ReplenishmentRecommendation_productId_idx" ON public."ReplenishmentRecommendation" USING btree ("productId");


--
-- Name: ReplenishmentRecommendation_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "ReplenishmentRecommendation_status_idx" ON public."ReplenishmentRecommendation" USING btree (status);


--
-- Name: SaleItem_labelId_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "SaleItem_labelId_key" ON public."SaleItem" USING btree ("labelId");


--
-- Name: SaleItem_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "SaleItem_productId_idx" ON public."SaleItem" USING btree ("productId");


--
-- Name: SaleItem_saleId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "SaleItem_saleId_idx" ON public."SaleItem" USING btree ("saleId");


--
-- Name: Sale_cashierId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Sale_cashierId_idx" ON public."Sale" USING btree ("cashierId");


--
-- Name: Sale_createdAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Sale_createdAt_idx" ON public."Sale" USING btree ("createdAt");


--
-- Name: Sale_saleNumber_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Sale_saleNumber_key" ON public."Sale" USING btree ("saleNumber");


--
-- Name: Sale_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Sale_status_idx" ON public."Sale" USING btree (status);


--
-- Name: Session_expiresAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Session_expiresAt_idx" ON public."Session" USING btree ("expiresAt");


--
-- Name: Session_tokenHash_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Session_tokenHash_idx" ON public."Session" USING btree ("tokenHash");


--
-- Name: Session_tokenHash_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Session_tokenHash_key" ON public."Session" USING btree ("tokenHash");


--
-- Name: Session_userId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Session_userId_idx" ON public."Session" USING btree ("userId");


--
-- Name: StrategySimulationResult_strategySimulationId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "StrategySimulationResult_strategySimulationId_idx" ON public."StrategySimulationResult" USING btree ("strategySimulationId");


--
-- Name: StrategySimulation_createdById_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "StrategySimulation_createdById_idx" ON public."StrategySimulation" USING btree ("createdById");


--
-- Name: StrategySimulation_simulationDate_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "StrategySimulation_simulationDate_idx" ON public."StrategySimulation" USING btree ("simulationDate");


--
-- Name: Supplier_code_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Supplier_code_key" ON public."Supplier" USING btree (code);


--
-- Name: Supplier_isActive_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "Supplier_isActive_idx" ON public."Supplier" USING btree ("isActive");


--
-- Name: Supplier_name_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "Supplier_name_key" ON public."Supplier" USING btree (name);


--
-- Name: User_isActive_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "User_isActive_idx" ON public."User" USING btree ("isActive");


--
-- Name: User_role_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "User_role_idx" ON public."User" USING btree (role);


--
-- Name: User_username_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "User_username_key" ON public."User" USING btree (username);


--
-- Name: WastageRecord_batchId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WastageRecord_batchId_idx" ON public."WastageRecord" USING btree ("batchId");


--
-- Name: WastageRecord_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WastageRecord_productId_idx" ON public."WastageRecord" USING btree ("productId");


--
-- Name: WastageRecord_recordedAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WastageRecord_recordedAt_idx" ON public."WastageRecord" USING btree ("recordedAt");


--
-- Name: WeighingLabel_createdById_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WeighingLabel_createdById_idx" ON public."WeighingLabel" USING btree ("createdById");


--
-- Name: WeighingLabel_expiresAt_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WeighingLabel_expiresAt_idx" ON public."WeighingLabel" USING btree ("expiresAt");


--
-- Name: WeighingLabel_labelCode_key; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX "WeighingLabel_labelCode_key" ON public."WeighingLabel" USING btree ("labelCode");


--
-- Name: WeighingLabel_productId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WeighingLabel_productId_idx" ON public."WeighingLabel" USING btree ("productId");


--
-- Name: WeighingLabel_reservedBySaleId_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WeighingLabel_reservedBySaleId_idx" ON public."WeighingLabel" USING btree ("reservedBySaleId");


--
-- Name: WeighingLabel_status_idx; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE INDEX "WeighingLabel_status_idx" ON public."WeighingLabel" USING btree (status);


--
-- Name: unique_active_category_name; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX unique_active_category_name ON public."Category" USING btree (name) WHERE ("isActive" = true);


--
-- Name: unique_active_product_name; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX unique_active_product_name ON public."Product" USING btree (name) WHERE ("isActive" = true);


--
-- Name: unique_active_supplier_code; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX unique_active_supplier_code ON public."Supplier" USING btree (code) WHERE ("isActive" = true);


--
-- Name: unique_paid_payment_per_sale; Type: INDEX; Schema: public; Owner: aifreshstock_user
--

CREATE UNIQUE INDEX unique_paid_payment_per_sale ON public."Payment" USING btree ("saleId") WHERE (status = 'PAID'::public."PaymentStatus");


--
-- Name: AuditLog audit_log_prevent_update_delete; Type: TRIGGER; Schema: public; Owner: aifreshstock_user
--

CREATE TRIGGER audit_log_prevent_update_delete BEFORE DELETE OR UPDATE ON public."AuditLog" FOR EACH ROW EXECUTE FUNCTION public.prevent_modification_append_only();


--
-- Name: InventoryMovement inventory_movement_prevent_update_delete; Type: TRIGGER; Schema: public; Owner: aifreshstock_user
--

CREATE TRIGGER inventory_movement_prevent_update_delete BEFORE DELETE OR UPDATE ON public."InventoryMovement" FOR EACH ROW EXECUTE FUNCTION public.prevent_modification_append_only();


--
-- Name: PriceHistory price_history_prevent_update_delete; Type: TRIGGER; Schema: public; Owner: aifreshstock_user
--

CREATE TRIGGER price_history_prevent_update_delete BEFORE DELETE OR UPDATE ON public."PriceHistory" FOR EACH ROW EXECUTE FUNCTION public.prevent_modification_append_only();


--
-- Name: AuditLog AuditLog_actorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ForecastResult ForecastResult_forecastRunId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ForecastResult"
    ADD CONSTRAINT "ForecastResult_forecastRunId_fkey" FOREIGN KEY ("forecastRunId") REFERENCES public."ForecastRun"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ForecastResult ForecastResult_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ForecastResult"
    ADD CONSTRAINT "ForecastResult_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ForecastRun ForecastRun_triggeredById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ForecastRun"
    ADD CONSTRAINT "ForecastRun_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: InventoryBatch InventoryBatch_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryBatch"
    ADD CONSTRAINT "InventoryBatch_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: InventoryBatch InventoryBatch_purchaseOrderItemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryBatch"
    ADD CONSTRAINT "InventoryBatch_purchaseOrderItemId_fkey" FOREIGN KEY ("purchaseOrderItemId") REFERENCES public."PurchaseOrderItem"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: InventoryMovement InventoryMovement_batchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryMovement"
    ADD CONSTRAINT "InventoryMovement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES public."InventoryBatch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: InventoryMovement InventoryMovement_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryMovement"
    ADD CONSTRAINT "InventoryMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: InventoryMovement InventoryMovement_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."InventoryMovement"
    ADD CONSTRAINT "InventoryMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Notification Notification_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Notification"
    ADD CONSTRAINT "Notification_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Payment Payment_saleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES public."Sale"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PriceHistory PriceHistory_changedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PriceHistory"
    ADD CONSTRAINT "PriceHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PriceHistory PriceHistory_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PriceHistory"
    ADD CONSTRAINT "PriceHistory_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Product Product_categoryId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES public."Category"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PurchaseOrderItem PurchaseOrderItem_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrderItem"
    ADD CONSTRAINT "PurchaseOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PurchaseOrderItem PurchaseOrderItem_purchaseOrderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrderItem"
    ADD CONSTRAINT "PurchaseOrderItem_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES public."PurchaseOrder"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PurchaseOrder PurchaseOrder_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrder"
    ADD CONSTRAINT "PurchaseOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: PurchaseOrder PurchaseOrder_supplierId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."PurchaseOrder"
    ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES public."Supplier"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Refund Refund_approvedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Refund"
    ADD CONSTRAINT "Refund_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Refund Refund_requestedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Refund"
    ADD CONSTRAINT "Refund_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Refund Refund_saleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Refund"
    ADD CONSTRAINT "Refund_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES public."Sale"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Refund Refund_saleItemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Refund"
    ADD CONSTRAINT "Refund_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES public."SaleItem"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ReplenishmentRecommendation ReplenishmentRecommendation_approvedPoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ReplenishmentRecommendation"
    ADD CONSTRAINT "ReplenishmentRecommendation_approvedPoId_fkey" FOREIGN KEY ("approvedPoId") REFERENCES public."PurchaseOrder"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ReplenishmentRecommendation ReplenishmentRecommendation_forecastRunId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ReplenishmentRecommendation"
    ADD CONSTRAINT "ReplenishmentRecommendation_forecastRunId_fkey" FOREIGN KEY ("forecastRunId") REFERENCES public."ForecastRun"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ReplenishmentRecommendation ReplenishmentRecommendation_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."ReplenishmentRecommendation"
    ADD CONSTRAINT "ReplenishmentRecommendation_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SaleItem SaleItem_labelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."SaleItem"
    ADD CONSTRAINT "SaleItem_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES public."WeighingLabel"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SaleItem SaleItem_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."SaleItem"
    ADD CONSTRAINT "SaleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SaleItem SaleItem_saleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."SaleItem"
    ADD CONSTRAINT "SaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES public."Sale"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Sale Sale_cashierId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Sale"
    ADD CONSTRAINT "Sale_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Session Session_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StrategySimulationResult StrategySimulationResult_strategySimulationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."StrategySimulationResult"
    ADD CONSTRAINT "StrategySimulationResult_strategySimulationId_fkey" FOREIGN KEY ("strategySimulationId") REFERENCES public."StrategySimulation"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StrategySimulation StrategySimulation_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."StrategySimulation"
    ADD CONSTRAINT "StrategySimulation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: WastageRecord WastageRecord_batchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WastageRecord"
    ADD CONSTRAINT "WastageRecord_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES public."InventoryBatch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: WastageRecord WastageRecord_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WastageRecord"
    ADD CONSTRAINT "WastageRecord_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: WastageRecord WastageRecord_recordedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WastageRecord"
    ADD CONSTRAINT "WastageRecord_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: WeighingLabel WeighingLabel_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WeighingLabel"
    ADD CONSTRAINT "WeighingLabel_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: WeighingLabel WeighingLabel_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: aifreshstock_user
--

ALTER TABLE ONLY public."WeighingLabel"
    ADD CONSTRAINT "WeighingLabel_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict J3gti1eAFZC77bGoblEaVSN8ouCVRJc9PACGjj2ORKLTmC1cZdfv5Ld0uzeAR82

