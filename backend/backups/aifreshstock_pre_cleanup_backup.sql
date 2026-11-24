--
-- PostgreSQL database dump
--

\restrict Zjfm0BFeAMzGkRbmkpC7I1k4zTg3M5Qtbs3Yp39lDqgQqD5CMX6iKZCL7cNGVpc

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
3017c103-2103-4007-818e-661cc4d9fbb4	3ba6cc37-9915-4640-a007-c68ff4857d90	TEST_ACTION	TestEntity	3ba6cc37-9915-4640-a007-c68ff4857d90	\N	\N	\N	\N	2026-10-19 04:26:02.927+00
7bcec17d-551d-46e2-bbfc-98d142f63b8e	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	TEST_ACTION	TestEntity	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	\N	\N	\N	\N	2026-10-19 04:28:21.566+00
1ba210e9-c502-4ef1-972d-dc5ee8943924	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	AUTH_LOGIN_SUCCESS	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	null	{"role": "ADMIN", "username": "admin_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.083+00
e5237062-2e1d-4bc0-befa-bb43950f42ff	8bcf2919-6801-421a-acfc-dfc53e85db81	AUTH_LOGIN_SUCCESS	User	8bcf2919-6801-421a-acfc-dfc53e85db81	null	{"role": "WEIGHER", "username": "weigher_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.193+00
ba763137-7147-4299-b108-2305ee8284a0	27c9cdad-0559-4e23-a934-b0eb75dd41a2	AUTH_LOGIN_SUCCESS	User	27c9cdad-0559-4e23-a934-b0eb75dd41a2	null	{"role": "CASHIER", "username": "cashier_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.293+00
d56afd43-baed-44a6-a593-bb830119cbb2	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	AUTH_LOGIN_SUCCESS	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	null	{"role": "ADMIN", "username": "admin_test_692528"}	127.0.0.1	\N	2026-10-20 03:58:13.506+00
b67d78ab-94c8-4d26-a7b8-c4915051b341	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 03:58:13.632+00
2b48c69c-581d-45e4-af41-316fded31a62	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	AUTH_LOGIN_FAILURE	User	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	{"attempts": 1, "username": "admin_test_692528"}	null	127.0.0.1	\N	2026-10-20 03:58:13.762+00
31b1b6e3-b508-4a70-aed5-9f8acbfaa928	a3fdac2f-3409-4019-97a1-d5eefac3184c	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 1, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.786+00
d9f35375-28ba-4ddc-9e5f-af69a00c6755	a3fdac2f-3409-4019-97a1-d5eefac3184c	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 2, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.8+00
e3b40998-d457-4211-a0fa-5744daeeed47	a3fdac2f-3409-4019-97a1-d5eefac3184c	AUTH_LOGIN_FAILURE	User	a3fdac2f-3409-4019-97a1-d5eefac3184c	{"attempts": 3, "username": "lock_test_1792468693768"}	null	127.0.0.1	\N	2026-10-20 03:58:13.817+00
e5e028ec-5d2e-422c-bd41-aaf23edb1e6e	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	USER_SESSIONS_REVOKED	Session	23037422-95dc-43fe-9057-592577a3ea97	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 03:58:13.929+00
f006aed6-a51e-476c-844a-eca9a06d81ba	9f65b5d9-9d85-41dc-ba61-78adb50d5aff	USER_DEACTIVATE	User	23037422-95dc-43fe-9057-592577a3ea97	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 03:58:13.933+00
c53207a6-3004-47c0-bf1b-4fb75e5a100e	8bcf2919-6801-421a-acfc-dfc53e85db81	AUTH_PASSWORD_CHANGE	User	8bcf2919-6801-421a-acfc-dfc53e85db81	null	null	127.0.0.1	\N	2026-10-20 03:58:14.328+00
83a4014e-e728-458b-b6d6-fbda087491ce	fe0abf60-cebf-49d3-a80a-9f571925ce3b	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.282+00
23069ff3-4e61-4cd7-9c05-df5a4c5a8e81	dc988276-3f92-4ee0-826c-00bc1c8bdea7	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.394+00
266bb5c5-8d1a-4925-b733-81f46c403217	31c15b2d-860c-46e0-82e2-29cbbd913f3f	AUTH_LOGIN_SUCCESS	User	31c15b2d-860c-46e0-82e2-29cbbd913f3f	null	{"role": "CASHIER", "username": "cashier_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.498+00
3eb35354-c639-4834-a436-03ff6483324c	fe0abf60-cebf-49d3-a80a-9f571925ce3b	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:04.7+00
c4c73b6a-359b-4fa7-bd8d-4d6a5018f79f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:00:04.786+00
dee7d80d-68f2-4254-932b-4ce7163d6adc	fe0abf60-cebf-49d3-a80a-9f571925ce3b	AUTH_LOGIN_FAILURE	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	{"attempts": 1, "username": "admin_test_803786"}	null	127.0.0.1	\N	2026-10-20 04:00:04.886+00
9e761255-f70f-4f83-9ff9-7aae2cd8d23e	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 1, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.074+00
a9dc61fd-4b3b-4b1c-b035-ff885d2659c1	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 2, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.184+00
a011527a-7a90-4bb8-9ebc-aa3c73e3a31f	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 3, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.294+00
78f74c63-9d0c-4e0c-a19c-8cf25fb5da74	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	AUTH_LOGIN_FAILURE	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 4, "username": "lock_test_1792468804892"}	null	127.0.0.1	\N	2026-10-20 04:00:05.393+00
43031f8a-b8c9-4e82-9563-1a46773e971b	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	AUTH_ACCOUNT_LOCKED	User	afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	{"attempts": 5, "username": "lock_test_1792468804892", "lockedUntil": "2026-10-20T04:15:05.403Z"}	null	127.0.0.1	\N	2026-10-20 04:00:05.493+00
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
f1ce33f4-b88e-4f65-b3c6-fb5a4c799889	dc988276-3f92-4ee0-826c-00bc1c8bdea7	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:06.665+00
dd85b005-bdfb-4bae-830c-f1010b41fc58	dc988276-3f92-4ee0-826c-00bc1c8bdea7	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:00:06.686+00
3cc2afad-602c-4bd8-987e-d68c4ca85255	fe0abf60-cebf-49d3-a80a-9f571925ce3b	USER_SESSIONS_REVOKED	Session	72ee6845-dd6b-4381-b78b-4c9db33889e7	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:00:06.828+00
94ee08bc-b98b-4584-9909-abb15ef90c3d	fe0abf60-cebf-49d3-a80a-9f571925ce3b	USER_DEACTIVATE	User	72ee6845-dd6b-4381-b78b-4c9db33889e7	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:00:06.831+00
031def02-65af-496e-a331-58d4a01a33aa	fe0abf60-cebf-49d3-a80a-9f571925ce3b	AUTH_LOGIN_SUCCESS	User	fe0abf60-cebf-49d3-a80a-9f571925ce3b	null	{"role": "ADMIN", "username": "admin_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:06.936+00
a38291ab-a098-4c9c-97e8-eaa5f84280e9	dc988276-3f92-4ee0-826c-00bc1c8bdea7	AUTH_PASSWORD_CHANGE	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	null	127.0.0.1	\N	2026-10-20 04:00:07.249+00
e303e0cb-7b4f-4723-b506-1f1e337e5ab5	dc988276-3f92-4ee0-826c-00bc1c8bdea7	AUTH_LOGIN_SUCCESS	User	dc988276-3f92-4ee0-826c-00bc1c8bdea7	null	{"role": "WEIGHER", "username": "weigher_test_803786"}	127.0.0.1	\N	2026-10-20 04:00:07.34+00
a5054912-ecf6-4cc1-b5d6-d9eb651dc511	34efd4ad-dd1c-4072-9e58-49be2a7733b7	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.816+00
2288c1a4-db1a-4feb-9150-c2c9500cf93e	721e89f5-67f9-427d-b9f3-4558277a767d	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.908+00
05aeb81b-3fa1-4039-9226-cbda36d3938d	cdedeabe-a476-42d7-8f2a-c42f08c100d5	AUTH_LOGIN_SUCCESS	User	cdedeabe-a476-42d7-8f2a-c42f08c100d5	null	{"role": "CASHIER", "username": "cashier_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:29.999+00
2e8cdde3-cdcc-4c28-b19f-ec491b51768e	34efd4ad-dd1c-4072-9e58-49be2a7733b7	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:30.178+00
43d3c09c-acc3-49bf-a716-298d6fb90706	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:01:30.26+00
74237a55-ef94-4636-a7fe-98a5302ea21b	34efd4ad-dd1c-4072-9e58-49be2a7733b7	AUTH_LOGIN_FAILURE	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	{"attempts": 1, "username": "admin_test_889296"}	null	127.0.0.1	\N	2026-10-20 04:01:30.362+00
11ed7236-77fa-43e9-90e5-18f8b561807a	2759cb95-edf5-41f6-a3d0-8e04183343fd	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 1, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.524+00
e531737c-5597-48c7-a14d-17783ac740ab	2759cb95-edf5-41f6-a3d0-8e04183343fd	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 2, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.611+00
ed080a84-23aa-4f0e-ac9c-983009c68c6a	2759cb95-edf5-41f6-a3d0-8e04183343fd	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 3, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.696+00
b6c52448-2ff5-4362-8dd5-0c098c0e05a5	2759cb95-edf5-41f6-a3d0-8e04183343fd	AUTH_LOGIN_FAILURE	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 4, "username": "lock_test_1792468890366"}	null	127.0.0.1	\N	2026-10-20 04:01:30.781+00
7d461a7c-2ad2-4b12-a672-2281885d2eca	2759cb95-edf5-41f6-a3d0-8e04183343fd	AUTH_ACCOUNT_LOCKED	User	2759cb95-edf5-41f6-a3d0-8e04183343fd	{"attempts": 5, "username": "lock_test_1792468890366", "lockedUntil": "2026-10-20T04:16:30.789Z"}	null	127.0.0.1	\N	2026-10-20 04:01:30.865+00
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
bde4a7e0-4fe6-4f7b-9f05-039497a34c0b	721e89f5-67f9-427d-b9f3-4558277a767d	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:31.908+00
f1311402-1b09-46d4-bc33-add89e8e83ce	721e89f5-67f9-427d-b9f3-4558277a767d	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:01:31.933+00
ad53e003-c9f0-4516-a05e-39badc4aecf6	34efd4ad-dd1c-4072-9e58-49be2a7733b7	USER_SESSIONS_REVOKED	Session	3afbe6e7-e961-4c18-87bf-5526e8c01a40	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:01:32.105+00
25cedc1f-8846-4f78-b3fe-75f415fb3f89	34efd4ad-dd1c-4072-9e58-49be2a7733b7	USER_DEACTIVATE	User	3afbe6e7-e961-4c18-87bf-5526e8c01a40	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:01:32.11+00
907e7e2d-b8a7-4158-a89a-6ea8847d8439	34efd4ad-dd1c-4072-9e58-49be2a7733b7	AUTH_LOGIN_SUCCESS	User	34efd4ad-dd1c-4072-9e58-49be2a7733b7	null	{"role": "ADMIN", "username": "admin_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:32.229+00
b2e0cf75-b05d-4c0d-897e-1765c2f878cf	721e89f5-67f9-427d-b9f3-4558277a767d	AUTH_PASSWORD_CHANGE	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	null	127.0.0.1	\N	2026-10-20 04:01:32.615+00
f9b85603-ec32-494a-8413-cc794ef3a9a2	721e89f5-67f9-427d-b9f3-4558277a767d	AUTH_LOGIN_SUCCESS	User	721e89f5-67f9-427d-b9f3-4558277a767d	null	{"role": "WEIGHER", "username": "weigher_test_889296"}	127.0.0.1	\N	2026-10-20 04:01:32.731+00
734e7649-2374-440c-9184-452abea8be00	070d9d26-3ea8-4bae-8101-588485fc5601	TEST_ACTION	TestEntity	070d9d26-3ea8-4bae-8101-588485fc5601	\N	\N	\N	\N	2026-10-20 04:01:52.659+00
6054678e-2066-4840-9915-fcd497ebce58	500d784a-49fd-43dc-a4b2-c905f7e79459	TEST_ACTION	TestEntity	500d784a-49fd-43dc-a4b2-c905f7e79459	\N	\N	\N	\N	2026-10-20 04:03:40.535+00
3a7ca224-fe16-4324-a779-8d517e359668	6cc205cb-b46f-4175-9732-1677b3ccc68e	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.442+00
01a15fd0-7c92-4c19-9d23-bba205e751e7	e0756222-0746-4904-8484-a94a8ebe21b2	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.554+00
83a84849-c6a6-40f3-ba30-a997aa91f891	99b02142-5887-48fb-9bac-79111fd086a5	AUTH_LOGIN_SUCCESS	User	99b02142-5887-48fb-9bac-79111fd086a5	null	{"role": "CASHIER", "username": "cashier_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.654+00
686ca211-4017-48af-9397-2f5dba07802f	6cc205cb-b46f-4175-9732-1677b3ccc68e	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:43.828+00
e37f2036-f5d7-4f46-bf2c-19f4f4791909	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 04:03:43.916+00
0952c5ed-47de-4fbb-9260-2bd5f3a27b35	6cc205cb-b46f-4175-9732-1677b3ccc68e	AUTH_LOGIN_FAILURE	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	{"attempts": 1, "username": "admin_test_022961"}	null	127.0.0.1	\N	2026-10-20 04:03:44.02+00
3abe55a2-7d6c-43db-99be-f689749de827	3bcae394-bf21-47e1-951a-1b0673c78de4	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 1, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.204+00
c1d54e15-2630-4a0f-b2c9-bdba2f1aca4c	3bcae394-bf21-47e1-951a-1b0673c78de4	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 2, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.287+00
5c5320f5-5b67-4a15-a464-31c114f60d96	3bcae394-bf21-47e1-951a-1b0673c78de4	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 3, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.378+00
92801a4b-67cd-4212-b16d-9c9f2ebaf52d	3bcae394-bf21-47e1-951a-1b0673c78de4	AUTH_LOGIN_FAILURE	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 4, "username": "lock_test_1792469024026"}	null	127.0.0.1	\N	2026-10-20 04:03:44.469+00
f2f25a49-215c-4504-b224-3d76125b0ad4	3bcae394-bf21-47e1-951a-1b0673c78de4	AUTH_ACCOUNT_LOCKED	User	3bcae394-bf21-47e1-951a-1b0673c78de4	{"attempts": 5, "username": "lock_test_1792469024026", "lockedUntil": "2026-10-20T04:18:44.477Z"}	null	127.0.0.1	\N	2026-10-20 04:03:44.559+00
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
6eff33e0-9b5b-406a-ae2c-ae516e095a5d	e0756222-0746-4904-8484-a94a8ebe21b2	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:45.624+00
af73ff3e-1fff-476d-8bc1-6d0cb2e99d6f	e0756222-0746-4904-8484-a94a8ebe21b2	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 04:03:45.652+00
d0623295-ea5f-4753-a372-c4079dbe3c74	6cc205cb-b46f-4175-9732-1677b3ccc68e	USER_SESSIONS_REVOKED	Session	66f3d77e-a805-4664-922c-c0ae362e9c6f	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 04:03:45.811+00
b882ca4e-3fed-4905-8a0e-497643dfdf83	6cc205cb-b46f-4175-9732-1677b3ccc68e	USER_DEACTIVATE	User	66f3d77e-a805-4664-922c-c0ae362e9c6f	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 04:03:45.815+00
d930313a-8b44-4b4e-839c-62b76423e425	6cc205cb-b46f-4175-9732-1677b3ccc68e	AUTH_LOGIN_SUCCESS	User	6cc205cb-b46f-4175-9732-1677b3ccc68e	null	{"role": "ADMIN", "username": "admin_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:45.922+00
0901a68b-1c86-49eb-bdab-40b73779a2d9	e0756222-0746-4904-8484-a94a8ebe21b2	AUTH_PASSWORD_CHANGE	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	null	127.0.0.1	\N	2026-10-20 04:03:46.266+00
b266a0e4-83b9-49f0-88b5-6522fc36cc88	e0756222-0746-4904-8484-a94a8ebe21b2	AUTH_LOGIN_SUCCESS	User	e0756222-0746-4904-8484-a94a8ebe21b2	null	{"role": "WEIGHER", "username": "weigher_test_022961"}	127.0.0.1	\N	2026-10-20 04:03:46.387+00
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
ced848e1-e4e7-4db7-b2a9-a26f11b6c512	c4d5e40a-1ac8-449f-a2d9-92319886c803	TEST_ACTION	TestEntity	c4d5e40a-1ac8-449f-a2d9-92319886c803	\N	\N	\N	\N	2026-10-20 05:35:53.133+00
04e58e68-215c-443e-8cd3-965f821f4e8c	7b46c4a2-91c1-4982-89e9-6e993720e9fa	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.029+00
a3486709-064d-4221-9210-689cbb01359d	61236352-1055-4936-a34a-793d65b0778e	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.132+00
cd68c5ee-be37-42fe-af9e-f8546f2b4439	df9d6e55-03ca-4c82-8b60-cac714fe6aee	AUTH_LOGIN_SUCCESS	User	df9d6e55-03ca-4c82-8b60-cac714fe6aee	null	{"role": "CASHIER", "username": "cashier_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.238+00
da2b53d8-7d17-4293-93a7-62985b6147af	7b46c4a2-91c1-4982-89e9-6e993720e9fa	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:10.418+00
c4ceb23a-6c5c-48bb-9282-b7d19ebd3a0a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-10-20 05:36:10.514+00
4fa8f224-3a28-47da-b8b1-f40cc8ca997d	7b46c4a2-91c1-4982-89e9-6e993720e9fa	AUTH_LOGIN_FAILURE	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	{"attempts": 1, "username": "admin_test_569504"}	null	127.0.0.1	\N	2026-10-20 05:36:10.624+00
c181b2a3-8982-47a9-9a10-f35a56bed111	86188826-a32f-4118-98cb-b7b857c2c64d	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 1, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.799+00
608b51fd-03b2-4aba-9f31-417f62f5b4be	86188826-a32f-4118-98cb-b7b857c2c64d	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 2, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.891+00
c5eb713a-e47e-4503-9f5c-cb8a8d0e20ed	86188826-a32f-4118-98cb-b7b857c2c64d	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 3, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:10.985+00
3390a819-0223-4d2c-8689-1775827e6d9b	86188826-a32f-4118-98cb-b7b857c2c64d	AUTH_LOGIN_FAILURE	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 4, "username": "lock_test_1792474570628"}	null	127.0.0.1	\N	2026-10-20 05:36:11.088+00
a3660c11-fa4c-4fe0-b5b2-d8832376d16d	86188826-a32f-4118-98cb-b7b857c2c64d	AUTH_ACCOUNT_LOCKED	User	86188826-a32f-4118-98cb-b7b857c2c64d	{"attempts": 5, "username": "lock_test_1792474570628", "lockedUntil": "2026-10-20T05:51:11.097Z"}	null	127.0.0.1	\N	2026-10-20 05:36:11.186+00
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
3296270f-4387-409d-be76-954679b466db	61236352-1055-4936-a34a-793d65b0778e	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.213+00
92319824-c960-44e6-9a83-cdbec5e36c77	61236352-1055-4936-a34a-793d65b0778e	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-10-20 05:36:12.242+00
3c0f7df0-8577-42c0-af2b-e314024fffa3	7b46c4a2-91c1-4982-89e9-6e993720e9fa	USER_SESSIONS_REVOKED	Session	f835b00c-876f-47e5-be72-ddf5ff5f16b8	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-10-20 05:36:12.406+00
470fb2ce-0b0b-446d-9edc-97004a097cca	7b46c4a2-91c1-4982-89e9-6e993720e9fa	USER_DEACTIVATE	User	f835b00c-876f-47e5-be72-ddf5ff5f16b8	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-10-20 05:36:12.409+00
726b2c00-3bb4-4370-af6a-e7ed5eaa13fb	7b46c4a2-91c1-4982-89e9-6e993720e9fa	AUTH_LOGIN_SUCCESS	User	7b46c4a2-91c1-4982-89e9-6e993720e9fa	null	{"role": "ADMIN", "username": "admin_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.514+00
e74264e1-394f-4455-aa91-fe12944b62a8	61236352-1055-4936-a34a-793d65b0778e	AUTH_PASSWORD_CHANGE	User	61236352-1055-4936-a34a-793d65b0778e	null	null	127.0.0.1	\N	2026-10-20 05:36:12.871+00
27ae71eb-d113-4db4-b1da-211731c0af84	61236352-1055-4936-a34a-793d65b0778e	AUTH_LOGIN_SUCCESS	User	61236352-1055-4936-a34a-793d65b0778e	null	{"role": "WEIGHER", "username": "weigher_test_569504"}	127.0.0.1	\N	2026-10-20 05:36:12.976+00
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
ef78e992-fe0c-4149-ae10-b30b2c3c54e3	0d790ef0-1d91-4900-803b-5711c7d1e69b	CATEGORY_CREATE	Category	69e5038a-411a-48bd-acc4-a4ae13a3a323	null	{"name": "Leafy Vegetables 86039", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:11:26.406+00
6299a6ad-540d-4562-bac9-3053106926a4	0d790ef0-1d91-4900-803b-5711c7d1e69b	SUPPLIER_CREATE	Supplier	667dab85-e471-40b7-963b-ca9b9f69d959	null	{"code": "SUP_6040", "name": "Wholesale Farm 86040", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:11:26.48+00
62475436-33e4-4aca-849d-254220737cd4	0d790ef0-1d91-4900-803b-5711c7d1e69b	PRODUCT_CREATE	Product	16344194-169a-4f14-95a5-63be91541230	null	{"sku": "SKU-TOM-6040", "name": "Organic Tomato 86040", "categoryId": "1a727af5-195b-47a3-8f16-56770a3a7b07", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:11:26.567+00
1907c081-9f07-45f2-80e6-180052ad03af	0d790ef0-1d91-4900-803b-5711c7d1e69b	PRODUCT_PRICE_CHANGE	Product	16344194-169a-4f14-95a5-63be91541230	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:11:26.653+00
8ffff579-4a11-4dd1-894e-9ba0397b775e	6f82cbb2-5d53-4379-be6d-c18bbc06df19	CATEGORY_CREATE	Category	0fcf3e3e-ef61-4928-bb40-008ddfdc671e	null	{"name": "Leafy Vegetables 35651", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:12:15.99+00
b702487e-2993-403e-9727-0648d3dc6ab2	6f82cbb2-5d53-4379-be6d-c18bbc06df19	SUPPLIER_CREATE	Supplier	9bd6d112-f9dc-49e5-a6e6-3921ea587251	null	{"code": "SUP_5652", "name": "Wholesale Farm 35652", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:12:16.059+00
ab803f9a-b9bf-4227-96aa-7d86b4c20254	6f82cbb2-5d53-4379-be6d-c18bbc06df19	PRODUCT_CREATE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	null	{"sku": "SKU-TOM-5652", "name": "Organic Tomato 35652", "categoryId": "9255033b-d54e-4012-ba12-03798d0f8959", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:12:16.125+00
80c8daba-1dbd-4d9c-905d-d80b58a575f9	6f82cbb2-5d53-4379-be6d-c18bbc06df19	PRODUCT_PRICE_CHANGE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:12:16.19+00
0a8cbd77-f17c-46b5-a610-645dec84922f	6f82cbb2-5d53-4379-be6d-c18bbc06df19	PRODUCT_PRICE_CHANGE	Product	72e104d5-2588-4e8b-a8f7-30104f7d21e9	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 10:12:16.216+00
55d6ac50-2bee-4cf9-9529-8ebaf68b4b4b	e2a97ba9-ef90-48cf-b962-328d401327d6	TEST_ACTION	TestEntity	e2a97ba9-ef90-48cf-b962-328d401327d6	\N	\N	\N	\N	2026-11-23 10:12:36.296+00
40352db0-d8a8-4d65-b161-ba833c65a27b	abb50762-ab04-44ce-a82f-415f64f3f996	CATEGORY_CREATE	Category	90bb1e68-24c7-4d10-8ed0-8f5c86472b03	null	{"name": "Leafy Vegetables 61197", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 10:12:42.16+00
d2f78cee-bcbe-41f7-a695-9d5c267e00a0	abb50762-ab04-44ce-a82f-415f64f3f996	SUPPLIER_CREATE	Supplier	1787d763-a976-4ad5-af22-7436569e4c9d	null	{"code": "SUP_1198", "name": "Wholesale Farm 61198", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 10:12:42.277+00
39ccc8d9-3ddf-4108-9085-09a412b84bb1	9d50af21-7cd1-4924-b3dd-10a05e4fff45	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.484+00
f707cab4-2b76-4fc9-bd88-fe6a3f6af17e	abb50762-ab04-44ce-a82f-415f64f3f996	PRODUCT_CREATE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	null	{"sku": "SKU-TOM-1198", "name": "Organic Tomato 61198", "categoryId": "7de00cce-8722-452a-b7a8-7502ffa77267", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 10:12:42.509+00
65bd5032-3a4d-46c3-b29e-cf2cf0f0ef62	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.697+00
57869a60-7370-49a7-b599-d11e46da7afb	abb50762-ab04-44ce-a82f-415f64f3f996	PRODUCT_PRICE_CHANGE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 10:12:42.807+00
b06782bb-6613-4745-82e4-a2d74ae361d7	abb50762-ab04-44ce-a82f-415f64f3f996	PRODUCT_PRICE_CHANGE	Product	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 10:12:42.92+00
8e426b6d-c4d6-4454-969e-1044a92d5137	71d71a38-a157-4f5b-8058-118dbdd53268	AUTH_LOGIN_SUCCESS	User	71d71a38-a157-4f5b-8058-118dbdd53268	null	{"role": "CASHIER", "username": "cashier_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:42.924+00
3455600e-a561-4c9f-834f-37959c08abc6	9d50af21-7cd1-4924-b3dd-10a05e4fff45	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:43.325+00
09514670-b6d2-446a-a070-bba5744afcb0	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 10:12:43.507+00
0d8488a5-cc06-40a5-b90b-de6bc8892a51	9d50af21-7cd1-4924-b3dd-10a05e4fff45	AUTH_LOGIN_FAILURE	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	{"attempts": 1, "username": "admin_test_761701"}	null	127.0.0.1	\N	2026-11-23 10:12:43.713+00
aac96f07-a518-4261-8947-16aad3a182be	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 1, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:43.964+00
afb892de-5598-4e02-b79b-c74edc646d22	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 2, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.128+00
ccb03911-8488-4297-9b71-0bca6c66e80a	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 3, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.28+00
ef4688fa-195b-415b-8e10-cb50cf477d44	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	AUTH_LOGIN_FAILURE	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 4, "username": "lock_test_1795428763720"}	null	127.0.0.1	\N	2026-11-23 10:12:44.466+00
c0758498-bfe5-4987-9a25-6e4287a8f2ba	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	AUTH_ACCOUNT_LOCKED	User	32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	{"attempts": 5, "username": "lock_test_1795428763720", "lockedUntil": "2026-11-23T10:27:44.484Z"}	null	127.0.0.1	\N	2026-11-23 10:12:44.642+00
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
7a30a0e2-16c5-42b9-8d98-b306e554708e	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:46.373+00
4808013f-2b00-4f0b-b93e-ec56c9bd226f	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 10:12:46.428+00
f5a00421-9d40-4a70-8f53-249376abbf90	9d50af21-7cd1-4924-b3dd-10a05e4fff45	USER_SESSIONS_REVOKED	Session	fed2fa6a-496a-4136-a5a3-6b672cfa95ed	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 10:12:46.762+00
22e6100a-924b-4ba2-940d-06bf4b7c501c	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	AUTH_PASSWORD_CHANGE	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	null	127.0.0.1	\N	2026-11-23 10:12:47.625+00
2475ffcb-3f18-4868-a202-9cbf23874fa7	9d50af21-7cd1-4924-b3dd-10a05e4fff45	USER_DEACTIVATE	User	fed2fa6a-496a-4136-a5a3-6b672cfa95ed	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 10:12:46.767+00
cb34a2f4-79ea-4d58-9bb6-9bae119d7480	9d50af21-7cd1-4924-b3dd-10a05e4fff45	AUTH_LOGIN_SUCCESS	User	9d50af21-7cd1-4924-b3dd-10a05e4fff45	null	{"role": "ADMIN", "username": "admin_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:46.985+00
7668b4b1-0325-43f1-b6a2-5b03e939017d	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	AUTH_LOGIN_SUCCESS	User	b6813a44-63ac-42e2-9ec3-ce35b76a99f0	null	{"role": "WEIGHER", "username": "weigher_test_761701"}	127.0.0.1	\N	2026-11-23 10:12:47.784+00
53a6b36b-d4f7-4bfb-9655-e8a0b018ee2f	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:08:00.053+00
1e6776b0-a1af-4b60-86cb-41b1aae62480	e05d1e06-cc2b-4439-bd79-e345de2ead45	PRODUCT_UPDATE	Product	c4341c35-12ce-40b4-81a8-f3bc0803429d	{"sku": "VEG-CAR-003", "name": "Carrots", "categoryId": "b7728d48-91ba-4643-b7c7-b48bd820bb7a", "shelfLifeDays": 14}	{"minStockKg": "10", "safetyStockKg": "20", "shelfLifeDays": 13}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:08:58.233+00
2013237a-c33e-464d-961e-145cdacddc49	3e28ee08-b644-448f-b656-230e0d998308	TEST_ACTION	TestEntity	3e28ee08-b644-448f-b656-230e0d998308	\N	\N	\N	\N	2026-11-23 11:47:43.637+00
a9df31b3-36fc-48a2-a644-4d7a04508dd4	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	CATEGORY_CREATE	Category	07f7dcd7-1d86-4dfb-b38f-9b88ca9bf6ae	null	{"name": "Leafy Vegetables 79849", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 11:48:00.673+00
f3a58028-486e-4db7-a488-d2d2e8998622	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	SUPPLIER_CREATE	Supplier	21f75fe3-48af-49aa-a785-d5870e389cd0	null	{"code": "SUP_9851", "name": "Wholesale Farm 79851", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 11:48:00.783+00
5d6f17c8-88f0-4ac6-85d0-91da309cf59b	76ce3dfa-7864-467e-b583-ece8f5a5413c	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:00.91+00
5dcc7fc4-24d5-4b93-9e42-942b22c3ba1e	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	PRODUCT_CREATE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	null	{"sku": "SKU-TOM-9851", "name": "Organic Tomato 79851", "categoryId": "9345da51-c46f-4cd5-b08b-e0de57da21ab", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 11:48:00.936+00
61d73610-f812-4478-ba5c-ad3263737d51	a0f881a1-7cd4-4de8-8334-0db1539ccc79	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.031+00
0a58f905-ad40-4e44-acca-a41d0df9fe06	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	PRODUCT_PRICE_CHANGE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 11:48:01.111+00
e46d83f9-8599-4b30-9111-b10598953a9d	b47d1edc-a93b-4bfd-91a8-0d9daaa6e23e	AUTH_LOGIN_SUCCESS	User	b47d1edc-a93b-4bfd-91a8-0d9daaa6e23e	null	{"role": "CASHIER", "username": "cashier_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.147+00
6e2e3131-e992-44b8-a0c0-6e5b7c4c3bfe	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	PRODUCT_PRICE_CHANGE	Product	cc070c79-33e2-45c5-871e-f6659dc8be3c	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 11:48:01.168+00
e07e2067-65fa-4a0c-8d5e-1372ca10bd37	76ce3dfa-7864-467e-b583-ece8f5a5413c	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:01.354+00
8c971023-c561-4374-88e4-d2148cda22ba	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 11:48:01.439+00
40b952ca-6873-436f-b24a-ac226acf3bd9	76ce3dfa-7864-467e-b583-ece8f5a5413c	AUTH_LOGIN_FAILURE	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	{"attempts": 1, "username": "admin_test_480195"}	null	127.0.0.1	\N	2026-11-23 11:48:01.548+00
636d78ff-a291-4c50-900c-2f46bd61367e	ac0518d4-eb54-4f0f-a541-f3551b8faf45	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 1, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.72+00
f6f45a65-4f41-4920-8e89-27bbcfdf0aa7	ac0518d4-eb54-4f0f-a541-f3551b8faf45	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 2, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.821+00
f994e21a-2882-40e4-97cc-f781684d07d4	ac0518d4-eb54-4f0f-a541-f3551b8faf45	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 3, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:01.919+00
a747b611-f97c-42fd-b6df-438a35c4ab44	ac0518d4-eb54-4f0f-a541-f3551b8faf45	AUTH_LOGIN_FAILURE	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 4, "username": "lock_test_1795434481553"}	null	127.0.0.1	\N	2026-11-23 11:48:02.011+00
0b8f79f3-76d5-4346-a6bc-f000a3ac322e	ac0518d4-eb54-4f0f-a541-f3551b8faf45	AUTH_ACCOUNT_LOCKED	User	ac0518d4-eb54-4f0f-a541-f3551b8faf45	{"attempts": 5, "username": "lock_test_1795434481553", "lockedUntil": "2026-11-23T12:03:02.022Z"}	null	127.0.0.1	\N	2026-11-23 11:48:02.105+00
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
96d11375-8257-40d5-b77c-2f1e74e721d5	a0f881a1-7cd4-4de8-8334-0db1539ccc79	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.027+00
1c8a8c4c-6bee-4eb4-ae48-21aeabe004cc	a0f881a1-7cd4-4de8-8334-0db1539ccc79	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 11:48:03.061+00
9c59ce89-491b-4837-b366-4936e77c351f	76ce3dfa-7864-467e-b583-ece8f5a5413c	USER_SESSIONS_REVOKED	Session	900d1e83-6536-407f-9cbe-cf7771dc4ab0	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 11:48:03.23+00
907cc48a-7fc7-498f-a01b-4d311fd59f76	76ce3dfa-7864-467e-b583-ece8f5a5413c	USER_DEACTIVATE	User	900d1e83-6536-407f-9cbe-cf7771dc4ab0	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 11:48:03.233+00
db77bf3c-767f-4b85-bbcb-259e8c94acaa	76ce3dfa-7864-467e-b583-ece8f5a5413c	AUTH_LOGIN_SUCCESS	User	76ce3dfa-7864-467e-b583-ece8f5a5413c	null	{"role": "ADMIN", "username": "admin_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.342+00
80d23fb4-a0cc-4134-b65d-b9f7fa437594	a0f881a1-7cd4-4de8-8334-0db1539ccc79	AUTH_PASSWORD_CHANGE	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	null	127.0.0.1	\N	2026-11-23 11:48:03.683+00
d21a4d30-0fe3-4550-810e-53dad63d5270	a0f881a1-7cd4-4de8-8334-0db1539ccc79	AUTH_LOGIN_SUCCESS	User	a0f881a1-7cd4-4de8-8334-0db1539ccc79	null	{"role": "WEIGHER", "username": "weigher_test_480195"}	127.0.0.1	\N	2026-11-23 11:48:03.797+00
3b81422e-b840-4855-99f0-f45f31f6ad4d	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 11:53:41.285+00
9ec59404-c094-408d-abd6-59137aafc29b	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	TEST_ACTION	TestEntity	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	\N	\N	\N	\N	2026-11-23 12:01:42.737+00
da0b1fc0-35bf-467c-81b7-b1cac49a37ae	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	CATEGORY_CREATE	Category	cc630f33-5a57-4080-8d96-0ff501120d74	null	{"name": "Leafy Vegetables 19549", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 12:02:00.61+00
5a7935d0-118d-4307-a45a-a2cc96b0d33c	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	SUPPLIER_CREATE	Supplier	059e37ec-ce18-4525-85dd-20e62290b384	null	{"code": "SUP_9551", "name": "Wholesale Farm 19551", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 12:02:00.779+00
874e8386-2adc-4818-8ac5-606c00783949	6c6fb566-0179-48fa-9063-d13358189a35	CREATE_PURCHASE_ORDER	PurchaseOrder	12112f29-7b82-4ca4-a391-23bbf77c7cb4	null	{"poNumber": "PO-20261123-6887", "itemCount": 2, "totalCost": "3540", "supplierId": "7b2f438b-b66c-443a-9dc3-75fcaf18e38b"}	127.0.0.1	\N	2026-11-23 12:02:00.798+00
142d38f0-71e1-4f88-a424-964f2b2cb028	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	PRODUCT_CREATE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	null	{"sku": "SKU-TOM-9552", "name": "Organic Tomato 19552", "categoryId": "9b61ed1c-3467-405d-ad4b-aa014e891ac5", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 12:02:00.984+00
c421d3e6-70f7-4ed3-b07c-f8a7f29800b3	6c6fb566-0179-48fa-9063-d13358189a35	UPDATE_PO_STATUS	PurchaseOrder	12112f29-7b82-4ca4-a391-23bbf77c7cb4	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:02:00.991+00
b7b9cdb8-3a5a-42d2-b1e4-28c5225aac22	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.005+00
f131502e-adda-4a1e-a860-a0b927373ab9	6c6fb566-0179-48fa-9063-d13358189a35	CREATE_PURCHASE_ORDER	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "itemCount": 2, "totalCost": "5400", "supplierId": "7b2f438b-b66c-443a-9dc3-75fcaf18e38b"}	127.0.0.1	\N	2026-11-23 12:02:01.069+00
1f9bce6f-63d0-46f2-bdc4-2c36a37c7a48	6c6fb566-0179-48fa-9063-d13358189a35	UPDATE_PO_STATUS	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:02:01.142+00
614b8393-d75c-4e7a-868b-575c05797c2a	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.18+00
016a784a-5b96-458c-a763-8b61413dc2ab	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	PRODUCT_PRICE_CHANGE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 12:02:01.209+00
4d563ad3-dbbd-4da7-a9f4-1d8f9e4f475f	6c6fb566-0179-48fa-9063-d13358189a35	RECEIVE_DELIVERY	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-5b7e4b41-dba0-4a8f-8048-5e40ea5f5c40", "batchNumbers": ["BATCH-20261123-7438"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 12:02:01.241+00
de6bfcdf-a5ee-4817-8898-c7bb860094fa	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	PRODUCT_PRICE_CHANGE	Product	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 12:02:01.301+00
87579eda-d2d0-45a8-a908-36776eac3c30	b92338dd-bf6e-4e37-93a8-df3bf4aa9d3a	AUTH_LOGIN_SUCCESS	User	b92338dd-bf6e-4e37-93a8-df3bf4aa9d3a	null	{"role": "CASHIER", "username": "cashier_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.329+00
e5dd6c52-fcf2-4c7d-8d3f-f61e6a4df641	6c6fb566-0179-48fa-9063-d13358189a35	RECEIVE_DELIVERY	PurchaseOrder	1cc320fb-e697-41a0-9e14-cc200022413c	null	{"poNumber": "PO-20261123-3642", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-f0f48038-0fa3-427f-97fb-bdc35b26e231", "batchNumbers": ["BATCH-20261123-4745", "BATCH-20261123-3756"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 12:02:01.387+00
5661e18f-37e5-45bd-b9ec-3f9a31e96bd2	6c6fb566-0179-48fa-9063-d13358189a35	STOCK_ADJUSTMENT	Product	9a5f97d0-dacf-48a6-a994-ffd47d96893c	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "da881315-29dc-463f-8714-8d9e5d0e4e45", "movementId": "7d67d01e-3a3a-4060-95d1-59e86cd56ae8", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 12:02:01.627+00
45e57965-1bc0-4069-b31a-986b10f94c9c	6c6fb566-0179-48fa-9063-d13358189a35	STOCK_ADJUSTMENT	Product	9a5f97d0-dacf-48a6-a994-ffd47d96893c	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "b1b2f0ad-359e-4c32-9923-a69dffa826a2", "movementId": "432f439f-cecb-4e54-8846-eb61d22c279a", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 12:02:01.676+00
3d164063-a760-4e21-963e-ce68c7c66b50	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:01.679+00
1a020754-9843-4a99-8101-fd492624ebdf	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 12:02:01.801+00
071d74f9-7c8f-40d8-8ed7-9ce6bc3d1ac7	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	AUTH_LOGIN_FAILURE	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	{"attempts": 1, "username": "admin_test_320052"}	null	127.0.0.1	\N	2026-11-23 12:02:01.935+00
a0e95d49-ba46-4f37-a73b-1a603c697dff	caf55579-c5e7-4dca-9b00-9ba59b804a6c	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 1, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.185+00
c3d1855f-23f7-49c2-bc04-325bf57ad5bb	caf55579-c5e7-4dca-9b00-9ba59b804a6c	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 2, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.352+00
69ab1f12-5b48-4614-91cd-9ab987255bc9	caf55579-c5e7-4dca-9b00-9ba59b804a6c	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 3, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.481+00
ea3decbd-a086-4c23-8a88-10068f39f24f	caf55579-c5e7-4dca-9b00-9ba59b804a6c	AUTH_LOGIN_FAILURE	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 4, "username": "lock_test_1795435321943"}	null	127.0.0.1	\N	2026-11-23 12:02:02.6+00
331c12c9-5ec4-4a7e-9a0d-b0395cbda4a2	caf55579-c5e7-4dca-9b00-9ba59b804a6c	AUTH_ACCOUNT_LOCKED	User	caf55579-c5e7-4dca-9b00-9ba59b804a6c	{"attempts": 5, "username": "lock_test_1795435321943", "lockedUntil": "2026-11-23T12:17:02.622Z"}	null	127.0.0.1	\N	2026-11-23 12:02:02.728+00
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
8c423781-389d-4ed0-a168-002189eda0dd	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:03.937+00
a9809ff5-e86c-4b7d-a966-57acbcfe5f58	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 12:02:03.969+00
836f4cca-f753-45b0-82ac-ff58aa558ec8	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	USER_SESSIONS_REVOKED	Session	def3643b-7453-43ed-81ff-af8be10656e7	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 12:02:04.157+00
39327519-2586-4433-8961-54b09564581c	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	USER_DEACTIVATE	User	def3643b-7453-43ed-81ff-af8be10656e7	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 12:02:04.163+00
2340fd14-ef30-4889-b9cb-feb7b981b306	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	AUTH_LOGIN_SUCCESS	User	15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	null	{"role": "ADMIN", "username": "admin_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:04.318+00
d56cce67-a759-4f59-9807-668d44186ac3	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	AUTH_PASSWORD_CHANGE	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	null	127.0.0.1	\N	2026-11-23 12:02:04.639+00
11908325-1d82-4339-9f22-cc3f319fc44a	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	AUTH_LOGIN_SUCCESS	User	f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	null	{"role": "WEIGHER", "username": "weigher_test_320052"}	127.0.0.1	\N	2026-11-23 12:02:04.73+00
b7b2829a-023f-4969-94dd-d83cb8d1f1b6	f507b2af-7799-4d64-8c08-8d7dbad913d9	TEST_ACTION	TestEntity	f507b2af-7799-4d64-8c08-8d7dbad913d9	\N	\N	\N	\N	2026-11-23 12:32:08.54+00
e6240463-28d8-4743-bc29-b973eb92725a	08864498-e8bd-4693-acaf-211fd0406cb2	CATEGORY_CREATE	Category	ef7cfa21-d403-400a-899a-715b128cd3da	null	{"name": "Leafy Vegetables 46839", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 12:32:28.034+00
070a1322-11e1-467b-bc0b-92ac732db006	44b7614e-4bd0-4479-baa6-57a3f56a147b	GENERATE_LABEL	WeighingLabel	0ec2f73f-5a83-4d0e-afa2-226dfaac6922	null	{"weightKg": "1.25", "labelCode": "LBL-20261123-200054", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-23 12:32:28.356+00
391054e1-9433-40e8-9b38-d85819aaec10	08864498-e8bd-4693-acaf-211fd0406cb2	SUPPLIER_CREATE	Supplier	99b26dd7-5e84-4d24-9397-c5a162e66a23	null	{"code": "SUP_6841", "name": "Wholesale Farm 46841", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 12:32:28.361+00
2e57f03b-ad9f-4f95-87e8-95da6e883718	565f9746-013a-41c5-9bb9-eff9253dbb11	CREATE_PURCHASE_ORDER	PurchaseOrder	78a6399d-0b15-4f99-a740-8f639a94cbfa	null	{"poNumber": "PO-20261123-8251", "itemCount": 2, "totalCost": "3540", "supplierId": "ed47f187-3294-45a1-b1d7-3cce3e18f122"}	127.0.0.1	\N	2026-11-23 12:32:28.423+00
c39648c9-180c-42a0-93b3-84e5dcabe37e	44b7614e-4bd0-4479-baa6-57a3f56a147b	GENERATE_LABEL	WeighingLabel	46c43830-15da-481f-867b-a53680735c8c	null	{"weightKg": "2", "labelCode": "LBL-20261123-150044", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "300"}	127.0.0.1	\N	2026-11-23 12:32:28.449+00
bff86e49-5825-4eb7-b2b0-c29cc8056787	9a6e79d6-c4c0-4c69-a513-06d6d8afb395	GENERATE_LABEL	WeighingLabel	6f5dd5c1-113f-4b26-b60c-19aeaf8f8a53	null	{"weightKg": "3", "labelCode": "LBL-20261123-241651", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "450"}	127.0.0.1	\N	2026-11-23 12:32:28.51+00
21ac3a6b-cec5-4ad6-bc53-cea7ae1d8c3a	08864498-e8bd-4693-acaf-211fd0406cb2	PRODUCT_CREATE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	null	{"sku": "SKU-TOM-6841", "name": "Organic Tomato 46841", "categoryId": "debcaaa3-3389-43a0-b006-9babc2b07635", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 12:32:28.558+00
ff802c68-41a3-498b-8fe6-e993b9573563	565f9746-013a-41c5-9bb9-eff9253dbb11	UPDATE_PO_STATUS	PurchaseOrder	78a6399d-0b15-4f99-a740-8f639a94cbfa	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:32:28.63+00
7a2e47a0-c9b3-49df-98d6-6ae75e6b2103	565f9746-013a-41c5-9bb9-eff9253dbb11	CREATE_PURCHASE_ORDER	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "itemCount": 2, "totalCost": "5400", "supplierId": "ed47f187-3294-45a1-b1d7-3cce3e18f122"}	127.0.0.1	\N	2026-11-23 12:32:28.717+00
1251608f-42d3-4b7f-b983-98cf4abbd54b	08864498-e8bd-4693-acaf-211fd0406cb2	PRODUCT_PRICE_CHANGE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 12:32:28.775+00
abdb15be-d732-4e9c-9ca1-98f889b1ba69	565f9746-013a-41c5-9bb9-eff9253dbb11	UPDATE_PO_STATUS	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 12:32:28.781+00
6651124c-d7f8-4d4c-8b9c-2cee06fefd9b	44b7614e-4bd0-4479-baa6-57a3f56a147b	GENERATE_LABEL	WeighingLabel	6c9ba4c3-08b5-4f25-80a2-e2eae1a00506	null	{"weightKg": "1", "labelCode": "LBL-20261123-993657", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "150"}	127.0.0.1	\N	2026-11-23 12:32:28.803+00
35987c69-b18b-40ae-8ada-8993b57e62bc	08864498-e8bd-4693-acaf-211fd0406cb2	PRODUCT_PRICE_CHANGE	Product	aa24db18-19b9-4ac6-acfc-e5db33401e56	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 12:32:28.863+00
463bc72b-81d8-4a77-aaf1-2fca3ff4e467	565f9746-013a-41c5-9bb9-eff9253dbb11	RECEIVE_DELIVERY	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-ec8e4af7-2af3-4d72-80b6-0e79c0ec0433", "batchNumbers": ["BATCH-20261123-6657"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 12:32:28.885+00
aa537166-1d1a-4aa6-a096-efa3ce0f0852	7c5b041b-49ad-4b0a-97ff-78bdcd295714	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:28.888+00
0159f8f4-b6e7-4064-8bb1-79bb54fa0f37	44b7614e-4bd0-4479-baa6-57a3f56a147b	REPRINT_LABEL	WeighingLabel	6c9ba4c3-08b5-4f25-80a2-e2eae1a00506	null	{"reason": "Label smudge", "labelCode": "LBL-20261123-993657", "newPrintCount": 2}	127.0.0.1	\N	2026-11-23 12:32:28.89+00
52f6473d-efdb-43d6-8083-5ae7d399e15f	44b7614e-4bd0-4479-baa6-57a3f56a147b	GENERATE_LABEL	WeighingLabel	bb01ded8-4b66-4dc4-90d3-1129da303531	null	{"weightKg": "0.75", "labelCode": "LBL-20261123-146005", "productId": "066fc851-150d-49ea-b17a-6935385ccf1a", "unitPrice": "150", "productName": "P7 Tomato 147292", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-23 12:32:28.955+00
ecc8bebd-c9a7-4a09-960b-d83e5d340095	0531457b-1d1e-4a53-a5fd-322d6695fc3a	VOID_LABEL	WeighingLabel	bb01ded8-4b66-4dc4-90d3-1129da303531	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-23 12:32:29.041+00
e82d174b-6444-43a8-a811-69be59071d5f	565f9746-013a-41c5-9bb9-eff9253dbb11	RECEIVE_DELIVERY	PurchaseOrder	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	null	{"poNumber": "PO-20261123-5444", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-a6c98a68-6397-4465-8081-89eb6dd875a3", "batchNumbers": ["BATCH-20261123-5341", "BATCH-20261123-4263"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 12:32:29.043+00
d03864c0-acba-4205-926d-8596031644e2	38056c82-2a3a-4b35-80e7-4da9ec26035c	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.057+00
c615e2a6-e31e-40b3-87ef-b5e6a7de8e1c	d37e261d-56e4-4d63-97e4-6bb48916e7db	AUTH_LOGIN_SUCCESS	User	d37e261d-56e4-4d63-97e4-6bb48916e7db	null	{"role": "CASHIER", "username": "cashier_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.206+00
19b2f684-138e-4ec3-8424-073efc6ce289	565f9746-013a-41c5-9bb9-eff9253dbb11	STOCK_ADJUSTMENT	Product	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "a0d0b6c1-85ba-4c01-810d-c8d3b47b01a7", "movementId": "94805483-eedf-47f4-adca-95ba13e3bc9b", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 12:32:29.288+00
cd6e8aeb-b86d-4376-8a3e-debb4910d02b	565f9746-013a-41c5-9bb9-eff9253dbb11	STOCK_ADJUSTMENT	Product	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "ecdce476-b1f9-4661-b712-9036417acb81", "movementId": "01f031e3-20f1-4bdb-9c41-6af5a4ae03e5", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 12:32:29.346+00
427b72fb-a004-4d1f-98b2-4c22ccbd436d	7c5b041b-49ad-4b0a-97ff-78bdcd295714	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:29.58+00
43abc11d-a465-472d-a090-77aeb1db8b9a	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 12:32:29.769+00
c0e40e55-3376-459c-ac0e-0d4fc0c3a797	7c5b041b-49ad-4b0a-97ff-78bdcd295714	AUTH_LOGIN_FAILURE	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	{"attempts": 1, "username": "admin_test_147434"}	null	127.0.0.1	\N	2026-11-23 12:32:29.916+00
912e775f-5a70-4e8c-ae26-4e8723f947b6	e468ff7c-0f3f-449a-9d67-5c66ad073f17	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 1, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.185+00
93cb182a-5a77-454b-88e2-fc377b43ae52	e468ff7c-0f3f-449a-9d67-5c66ad073f17	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 2, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.373+00
df3b3229-fab9-4172-8a63-469b642a5e9a	e468ff7c-0f3f-449a-9d67-5c66ad073f17	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 3, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.546+00
e20d202a-2c0e-427f-badc-79bbdcd29509	e468ff7c-0f3f-449a-9d67-5c66ad073f17	AUTH_LOGIN_FAILURE	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 4, "username": "lock_test_1795437149923"}	null	127.0.0.1	\N	2026-11-23 12:32:30.698+00
6d80ec72-f912-4947-9c41-69f0472b59a0	e468ff7c-0f3f-449a-9d67-5c66ad073f17	AUTH_ACCOUNT_LOCKED	User	e468ff7c-0f3f-449a-9d67-5c66ad073f17	{"attempts": 5, "username": "lock_test_1795437149923", "lockedUntil": "2026-11-23T12:47:30.712Z"}	null	127.0.0.1	\N	2026-11-23 12:32:30.833+00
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
9293a8ac-ea71-4111-8af5-34ba464fc9a6	38056c82-2a3a-4b35-80e7-4da9ec26035c	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:32.182+00
f096483a-3d44-4a53-9ac1-ea6216ba8aef	38056c82-2a3a-4b35-80e7-4da9ec26035c	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 12:32:32.212+00
2019a7ba-a87c-4b1b-b25b-eb6fd8e6faf3	7c5b041b-49ad-4b0a-97ff-78bdcd295714	USER_SESSIONS_REVOKED	Session	8a6b0800-73a2-4d11-812d-706a7240c7a6	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 12:32:32.414+00
b6fadd80-22fd-4344-8d9b-18a1b85d7773	7c5b041b-49ad-4b0a-97ff-78bdcd295714	USER_DEACTIVATE	User	8a6b0800-73a2-4d11-812d-706a7240c7a6	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 12:32:32.416+00
4c0dc240-e975-4a72-ba39-bcfacc8b50c7	7c5b041b-49ad-4b0a-97ff-78bdcd295714	AUTH_LOGIN_SUCCESS	User	7c5b041b-49ad-4b0a-97ff-78bdcd295714	null	{"role": "ADMIN", "username": "admin_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:32.549+00
4a6e9a9d-ae71-400a-8698-280186ff3fbf	38056c82-2a3a-4b35-80e7-4da9ec26035c	AUTH_PASSWORD_CHANGE	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	null	127.0.0.1	\N	2026-11-23 12:32:33.06+00
45538c5c-a1f0-4d20-b11f-51d49e893f47	38056c82-2a3a-4b35-80e7-4da9ec26035c	AUTH_LOGIN_SUCCESS	User	38056c82-2a3a-4b35-80e7-4da9ec26035c	null	{"role": "WEIGHER", "username": "weigher_test_147434"}	127.0.0.1	\N	2026-11-23 12:32:33.315+00
bbc5a9d4-8629-4fa0-bf0a-db8b15c640af	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:39:56.203+00
ef2e89ec-8d2f-4bbc-b76c-c7e46b95fd58	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	24c13763-517f-486a-9d53-227b40370d88	null	{"weightKg": "1", "labelCode": "LBL-20261123-207255", "productId": "c4341c35-12ce-40b4-81a8-f3bc0803429d", "unitPrice": "380", "productName": "Carrots", "totalAmount": "380"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:40:52.191+00
784a66b6-15cd-4540-a624-1da84fb6b144	d2000ccd-1611-4927-a464-bee8d623e8fc	REPRINT_LABEL	WeighingLabel	24c13763-517f-486a-9d53-227b40370d88	null	{"reason": "Immediate re-print from station terminal", "labelCode": "LBL-20261123-207255", "newPrintCount": 2}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 12:41:25.704+00
22357dd6-98ca-4834-98fe-fd9e349fff37	fe92a566-f81e-4f79-a944-2363a85b5a5b	TEST_ACTION	TestEntity	fe92a566-f81e-4f79-a944-2363a85b5a5b	\N	\N	\N	\N	2026-11-23 12:45:51.75+00
54b56553-80f0-4d89-bbd2-0439696eadf8	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	185fe489-045e-406a-9dd7-4731130af485	null	{"weightKg": "1", "labelCode": "LBL-20261123-134225", "productId": "c4341c35-12ce-40b4-81a8-f3bc0803429d", "unitPrice": "380", "productName": "Carrots", "totalAmount": "380"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:02:08.94+00
a950803f-8407-41d9-9662-070b1acc1a64	d1a59729-d218-42bd-ba1e-823e1b8b45be	CANCEL_CHECKOUT	Sale	e304b074-47a2-4e1d-802b-cc19ccc29650	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:11:31.731+00
9a3d3b33-3df9-4846-b5e6-fa0d14924e8d	d1a59729-d218-42bd-ba1e-823e1b8b45be	CHECKOUT_SALE	Sale	c9ae8019-1ef2-41ba-9168-19f33c7c71b0	null	{"itemCount": 1, "paymentId": "a424bf56-fd56-433f-9af2-f4940d92579f", "saleNumber": "SALE-20261123-2072", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:11:31.999+00
6675a096-8d08-4bf1-a93b-4ddb485f0b09	083a7129-dd02-46bc-8be2-41e9abf11726	CHECKOUT_SALE	Sale	bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	null	{"itemCount": 1, "paymentId": "f0ff3800-ab29-46ec-a68f-9852fb61cc52", "saleNumber": "SALE-20261123-4910", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:11:32.231+00
06238df7-f0b9-4067-8775-0795cec0b0e3	9f388838-25df-48fc-beea-ab1b1a7cf6b0	CANCEL_CHECKOUT	Sale	827e7f6a-ee96-4e91-b95b-23c1b55caff8	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:12:29.25+00
ac5b866a-01e3-4e94-acf4-3e31435b2be0	9f388838-25df-48fc-beea-ab1b1a7cf6b0	CHECKOUT_SALE	Sale	3e312a27-72aa-428b-abc0-20a38073a66a	null	{"itemCount": 2, "paymentId": "b3501bb5-b7d4-43d6-902c-c0cc1eaa7ba3", "saleNumber": "SALE-20261123-8049", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:12:29.571+00
7a5cb5b5-d286-4915-ba77-954e615e3b1f	9f388838-25df-48fc-beea-ab1b1a7cf6b0	CHECKOUT_SALE	Sale	ade646b3-5a3d-48be-b00d-fe376dc66062	null	{"itemCount": 1, "paymentId": "4342a9df-593f-4934-b80b-ff6d9c761c40", "saleNumber": "SALE-20261123-4409", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:12:29.824+00
c776563a-49f6-461b-8878-5c3003eaed99	9645a255-cba6-4219-a9d8-18dda14dd916	CHECKOUT_SALE	Sale	4a0ea530-a769-46a8-af0f-8708301cc83c	null	{"itemCount": 1, "paymentId": "d574062e-8079-4dc9-ad71-6e44f7473e57", "saleNumber": "SALE-20261123-3472", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:12:30.039+00
e3decc1a-928e-4542-bd7f-50cfb4a6fd4d	bb2c0141-e0d0-4605-b431-cf1d8767586a	TEST_ACTION	TestEntity	bb2c0141-e0d0-4605-b431-cf1d8767586a	\N	\N	\N	\N	2026-11-23 13:12:49.641+00
62165676-59e2-4a13-ac0f-13914c817ed3	9d02ef61-6852-4b4a-8184-c33ff65d0b75	CATEGORY_CREATE	Category	43d43be8-76b3-4c27-9245-5c0ead3ad87a	null	{"name": "Leafy Vegetables 78351", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-23 13:12:59.742+00
cb37beb0-289a-4df3-8264-1b38769d22f1	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	GENERATE_LABEL	WeighingLabel	6a6ae762-58a7-4a58-910c-4ecb4c93f253	null	{"weightKg": "1.25", "labelCode": "LBL-20261123-912231", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-23 13:12:59.924+00
912ef235-5846-461a-851d-a1dd0fb885bd	724ba465-5566-4a0c-af19-8164e35da971	CREATE_PURCHASE_ORDER	PurchaseOrder	032540ac-d46b-468f-ab7e-f29ba3480e4b	null	{"poNumber": "PO-20261123-5524", "itemCount": 2, "totalCost": "3540", "supplierId": "ad7f1acd-6d1d-4d6a-8adf-04d201609e51"}	127.0.0.1	\N	2026-11-23 13:12:59.939+00
36b0b0fd-adcb-4d91-80b1-bb4fc5bcb45c	9d02ef61-6852-4b4a-8184-c33ff65d0b75	SUPPLIER_CREATE	Supplier	800eb2e7-5888-4812-9a1a-e03f04b60dd6	null	{"code": "SUP_8354", "name": "Wholesale Farm 78354", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-23 13:12:59.959+00
e2c6aaea-07d7-482e-b4c5-fa446e97e854	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	GENERATE_LABEL	WeighingLabel	88ffdb9d-3a09-4809-86f8-4076d803f938	null	{"weightKg": "2", "labelCode": "LBL-20261123-944605", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "300"}	127.0.0.1	\N	2026-11-23 13:13:00+00
b0923796-d8dd-426d-8365-6a9f1ee77d76	0685a006-07f5-4df2-b82f-01f1e2be7c31	GENERATE_LABEL	WeighingLabel	5f2879f1-a1ac-40f6-b89d-70e1077f4a6f	null	{"weightKg": "3", "labelCode": "LBL-20261123-475319", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "450"}	127.0.0.1	\N	2026-11-23 13:13:00.069+00
bd314211-804c-4dd8-9084-8f29a1e39cc2	9d02ef61-6852-4b4a-8184-c33ff65d0b75	PRODUCT_CREATE	Product	03fc7292-09b2-430f-8574-7c38040e8063	null	{"sku": "SKU-TOM-8355", "name": "Organic Tomato 78355", "categoryId": "4d6e73bf-5178-4a45-9a30-d1cd6680f264", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-23 13:13:00.168+00
1f630c5a-bb89-41e0-999d-48b29c6cf525	724ba465-5566-4a0c-af19-8164e35da971	UPDATE_PO_STATUS	PurchaseOrder	032540ac-d46b-468f-ab7e-f29ba3480e4b	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-23 13:13:00.181+00
0174132f-d595-4ac6-9c98-e841a00e315a	724ba465-5566-4a0c-af19-8164e35da971	CREATE_PURCHASE_ORDER	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "itemCount": 2, "totalCost": "5400", "supplierId": "ad7f1acd-6d1d-4d6a-8adf-04d201609e51"}	127.0.0.1	\N	2026-11-23 13:13:00.271+00
d6588e86-b739-4815-b0ca-d77e2aec1138	724ba465-5566-4a0c-af19-8164e35da971	UPDATE_PO_STATUS	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-23 13:13:00.326+00
ffa82f04-46e8-4016-a7e1-f49361076318	910576dd-056e-4a34-a676-ef17c2e670f9	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.35+00
cc78f824-4044-433b-a7b3-92541bae897a	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	GENERATE_LABEL	WeighingLabel	dea190d5-5e48-4927-aee2-8ef682d3dd19	null	{"weightKg": "1", "labelCode": "LBL-20261123-618281", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "150"}	127.0.0.1	\N	2026-11-23 13:13:00.365+00
d69e2d38-a203-4d08-8b66-d011ed674fea	9d02ef61-6852-4b4a-8184-c33ff65d0b75	PRODUCT_PRICE_CHANGE	Product	03fc7292-09b2-430f-8574-7c38040e8063	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-23 13:13:00.393+00
c9d2c69f-7bd8-473c-a9bd-b2468fa2a141	724ba465-5566-4a0c-af19-8164e35da971	RECEIVE_DELIVERY	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-1a09a2ee-bbc4-415d-b9a2-988bc77e5ce8", "batchNumbers": ["BATCH-20261123-8288"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-23 13:13:00.429+00
2b4bb563-1047-4137-9b05-5914926c557f	9d02ef61-6852-4b4a-8184-c33ff65d0b75	PRODUCT_PRICE_CHANGE	Product	03fc7292-09b2-430f-8574-7c38040e8063	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-23 13:13:00.483+00
e5323334-6704-4ff6-b4a3-86c9a3afc8cf	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	REPRINT_LABEL	WeighingLabel	dea190d5-5e48-4927-aee2-8ef682d3dd19	null	{"reason": "Label smudge", "labelCode": "LBL-20261123-618281", "newPrintCount": 2}	127.0.0.1	\N	2026-11-23 13:13:00.487+00
747e2a7f-7cc4-485e-9cac-c28e2edd94fb	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	GENERATE_LABEL	WeighingLabel	a65bcbc1-a22d-45c6-bcb3-142b8bb3f874	null	{"weightKg": "0.75", "labelCode": "LBL-20261123-959455", "productId": "9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa", "unitPrice": "150", "productName": "P7 Tomato 578933", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-23 13:13:00.548+00
92a6b13b-b720-4261-a63d-8823880a8f34	46e8c575-502d-44bf-a4b8-f4a5ad30a630	CANCEL_CHECKOUT	Sale	b47a58f8-06d5-4415-a6ff-763dd25bb2f2	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:13:00.56+00
99b73167-3985-44bb-9c88-4c243249fe15	724ba465-5566-4a0c-af19-8164e35da971	RECEIVE_DELIVERY	PurchaseOrder	4e81b3af-5275-492c-8b09-6ca6f2be652f	null	{"poNumber": "PO-20261123-8772", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-47d47b31-5a1e-4b5c-ae05-fe484aead93f", "batchNumbers": ["BATCH-20261123-8225", "BATCH-20261123-1762"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-23 13:13:00.589+00
827d4a1b-753c-4417-9029-4a485ca2a32e	06d5d275-ac26-4b9f-a363-382e3a0a830e	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.59+00
0838edde-398b-4eab-9428-59f264c70866	ccc139e8-2622-40e4-948a-ebed8a5212ac	VOID_LABEL	WeighingLabel	a65bcbc1-a22d-45c6-bcb3-142b8bb3f874	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-23 13:13:00.625+00
00bdbaa2-04ce-44f7-b7a7-b0dfae447fe9	e180a158-610e-4d45-be30-47e587a5fd51	AUTH_LOGIN_SUCCESS	User	e180a158-610e-4d45-be30-47e587a5fd51	null	{"role": "CASHIER", "username": "cashier_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:00.731+00
c852b2f8-6c53-433b-b99f-591e6408acce	724ba465-5566-4a0c-af19-8164e35da971	STOCK_ADJUSTMENT	Product	7a92c754-f5b1-4824-b2b0-3818d46f22de	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "0fc3aadb-6fdf-4c2a-b429-15e75c504f6e", "movementId": "228c48ab-3d3d-4ec7-9b17-a46f34927371", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-23 13:13:00.818+00
8bd58e87-30c5-46ab-81de-0083267f4cc3	724ba465-5566-4a0c-af19-8164e35da971	STOCK_ADJUSTMENT	Product	7a92c754-f5b1-4824-b2b0-3818d46f22de	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "cbebac01-3f52-431e-89d1-133f1300e37a", "movementId": "ed23250b-5c6a-4df6-a592-0346182848bd", "quantityKg": "5"}	127.0.0.1	\N	2026-11-23 13:13:00.859+00
aae0e52c-a90d-41c6-a4e7-014a4974c5cc	46e8c575-502d-44bf-a4b8-f4a5ad30a630	CHECKOUT_SALE	Sale	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	null	{"itemCount": 2, "paymentId": "9a52be9f-7247-489f-9c30-9619eda3f106", "saleNumber": "SALE-20261123-8919", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:13:00.893+00
6c95691d-8801-4028-b0ec-95ca39ae66ad	910576dd-056e-4a34-a676-ef17c2e670f9	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:01.057+00
a9c608b2-c357-460b-9c40-d0bd8fb97ea8	46e8c575-502d-44bf-a4b8-f4a5ad30a630	CHECKOUT_SALE	Sale	88b06a07-c067-4695-8b91-5f71ca94d411	null	{"itemCount": 1, "paymentId": "ae281075-0f2e-4680-be15-1aa3d3b86078", "saleNumber": "SALE-20261123-7731", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:13:01.178+00
6385e8aa-b373-492f-8eb9-42a8757dbad9	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-23 13:13:01.193+00
38c46008-ffef-42a7-9b5d-460bbee3e407	910576dd-056e-4a34-a676-ef17c2e670f9	AUTH_LOGIN_FAILURE	User	910576dd-056e-4a34-a676-ef17c2e670f9	{"attempts": 1, "username": "admin_test_578911"}	null	127.0.0.1	\N	2026-11-23 13:13:01.353+00
6226c7ed-3102-4007-8e8d-42045830ff82	46756714-1765-46ed-a539-9b24dc65f0a3	CHECKOUT_SALE	Sale	632729b4-15c2-466c-a40f-4ea8d648e7c1	null	{"itemCount": 1, "paymentId": "cce76313-6dc6-4ebc-8eff-340ee1243be8", "saleNumber": "SALE-20261123-2810", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:13:01.462+00
015e7f15-c5b5-4ab1-a7e3-42f4b7b5bc4d	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 1, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.591+00
86723f37-766a-4d11-b578-5a438b7b0511	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 2, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.712+00
0c5b2aef-7ed4-4e5f-ba64-594208408025	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 3, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.845+00
7d42e929-b8d2-4c06-bec4-78a08ebd76c5	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	AUTH_LOGIN_FAILURE	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 4, "username": "lock_test_1795439581361"}	null	127.0.0.1	\N	2026-11-23 13:13:01.999+00
d9257349-a07c-4e2d-be7f-647056950d61	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	AUTH_ACCOUNT_LOCKED	User	a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	{"attempts": 5, "username": "lock_test_1795439581361", "lockedUntil": "2026-11-23T13:28:02.022Z"}	null	127.0.0.1	\N	2026-11-23 13:13:02.151+00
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
99e5716f-028d-44ff-81f0-f102c402b023	06d5d275-ac26-4b9f-a363-382e3a0a830e	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:03.748+00
25fede3d-a88a-4208-b872-5fd4d5a785c4	06d5d275-ac26-4b9f-a363-382e3a0a830e	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-23 13:13:03.786+00
ff0b6b19-2b0c-477e-9e3e-1ee60c508e19	910576dd-056e-4a34-a676-ef17c2e670f9	USER_SESSIONS_REVOKED	Session	c6edc8f6-e93a-4b12-b1c0-6f5520f0e377	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-23 13:13:04.034+00
ff1ddf5e-f5fe-42f0-9ae4-c965d99c17e1	910576dd-056e-4a34-a676-ef17c2e670f9	USER_DEACTIVATE	User	c6edc8f6-e93a-4b12-b1c0-6f5520f0e377	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-23 13:13:04.041+00
fe4ab656-64ab-4d2b-9f51-0788b4e15687	910576dd-056e-4a34-a676-ef17c2e670f9	AUTH_LOGIN_SUCCESS	User	910576dd-056e-4a34-a676-ef17c2e670f9	null	{"role": "ADMIN", "username": "admin_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:04.191+00
0df12191-f321-4285-bdf1-3dce8b80fb35	06d5d275-ac26-4b9f-a363-382e3a0a830e	AUTH_PASSWORD_CHANGE	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	null	127.0.0.1	\N	2026-11-23 13:13:05.028+00
de36388e-e804-4201-9f27-c700fb7dd490	06d5d275-ac26-4b9f-a363-382e3a0a830e	AUTH_LOGIN_SUCCESS	User	06d5d275-ac26-4b9f-a363-382e3a0a830e	null	{"role": "WEIGHER", "username": "weigher_test_578911"}	127.0.0.1	\N	2026-11-23 13:13:05.208+00
762ba282-568c-431b-8037-df7a4a672d1e	d2000ccd-1611-4927-a464-bee8d623e8fc	GENERATE_LABEL	WeighingLabel	20198d31-2e96-4be5-a6d3-be8096c23089	null	{"weightKg": "1", "labelCode": "LBL-20261123-373517", "productId": "3fd3a633-ab0f-4116-aad6-54112ebd84f6", "unitPrice": "120", "productName": "Gotukola", "totalAmount": "120"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:21.383+00
379fe4f4-9f5d-416f-99bb-9a4c19e3d538	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGOUT	Session	\N	null	null	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:27.983+00
403f06c5-8f9c-4054-b257-fa302b620e96	ba1810b8-54f1-409f-a6e1-2078f71fa5be	AUTH_LOGIN_SUCCESS	User	ba1810b8-54f1-409f-a6e1-2078f71fa5be	null	{"role": "CASHIER", "username": "cashier1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-23 13:32:34.019+00
3204b5af-9975-4783-b535-63ca93c6a6bd	3dc217aa-6232-46e8-9681-5ec0d13b3598	CANCEL_CHECKOUT	Sale	fe964ef9-7d7a-409f-8a83-51993a68f256	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:36:05.994+00
483c70db-42fe-4045-8af4-d672db4355bc	3dc217aa-6232-46e8-9681-5ec0d13b3598	CHECKOUT_SALE	Sale	48ac3809-92ae-47ad-93b4-ebfff1714632	null	{"itemCount": 2, "paymentId": "f6734ac2-ea9d-4168-8ec8-38792c71d533", "saleNumber": "SALE-20261123-5799", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:36:06.138+00
e0a5ab19-0c33-4136-b5e7-8280e16d4b2e	3dc217aa-6232-46e8-9681-5ec0d13b3598	CHECKOUT_SALE	Sale	f9ca66cf-adaf-4190-b08d-2ddd68121179	null	{"itemCount": 1, "paymentId": "78c7551a-39f8-4b30-8caf-f8e3974edadf", "saleNumber": "SALE-20261123-9775", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:36:06.273+00
83c67502-a067-4ba1-ac3b-b0d850f7772e	ffa9dec5-5cf8-43fc-a65d-6c62a17bbe84	CHECKOUT_SALE	Sale	ecd2dd09-ccae-4466-ab36-5b37928378d3	null	{"itemCount": 1, "paymentId": "ad25018b-6380-4d04-aefa-e268a369df54", "saleNumber": "SALE-20261123-3103", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:36:06.368+00
ac01920f-cddd-437d-baa0-de6d79920ba3	53246500-cb8c-42d2-aa12-fe68648390a1	CANCEL_CHECKOUT	Sale	3c8032c6-4232-4969-ad90-8df6ce192b25	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-23 13:53:22.144+00
cc91ec96-1195-40ec-b0b3-c15fe9704f97	53246500-cb8c-42d2-aa12-fe68648390a1	CHECKOUT_SALE	Sale	666e8056-d538-46bb-a7cf-8493a2849712	null	{"itemCount": 2, "paymentId": "aa195b02-ee79-4737-a2b3-6def855b902e", "saleNumber": "SALE-20261123-5117", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:53:22.314+00
cbb63ac2-1cac-45f8-a2b2-b27c117057ad	53246500-cb8c-42d2-aa12-fe68648390a1	CHECKOUT_SALE	Sale	2b869f05-176a-4d6e-a78c-f624f73fcb00	null	{"itemCount": 1, "paymentId": "78dc3046-7001-44b0-985f-0f4fae925e4b", "saleNumber": "SALE-20261123-9967", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-23 13:53:22.504+00
23d16f21-0a2b-4724-85b5-a0da70729b3b	316c9862-5afe-4999-ab6a-e62c9a2738da	CHECKOUT_SALE	Sale	16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	null	{"itemCount": 1, "paymentId": "157c85cf-9310-41ce-8fb6-6d5fc24b0896", "saleNumber": "SALE-20261123-6647", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-23 13:53:22.76+00
7caebfa4-9fc9-4b7c-8303-9dc0be7b969e	d2000ccd-1611-4927-a464-bee8d623e8fc	AUTH_LOGIN_SUCCESS	User	d2000ccd-1611-4927-a464-bee8d623e8fc	null	{"role": "WEIGHER", "username": "weigher1"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 06:47:39.996+00
7e5dd0a2-874a-4ac8-97aa-e5ad975a091a	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 06:47:42.488+00
34bab78c-9da0-4785-8981-491d53123f67	79b7560e-ff3a-447a-a200-914d033f1321	RECORD_WASTAGE	WastageRecord	27fd4cd9-4418-4997-889a-4ca7a7b147bc	null	{"reason": "SPOILED", "batchId": "1f3b614b-fc27-4506-b786-246accf030ca", "productId": "5c0e9964-227e-49c2-a368-512e248625a3", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-434558", "productName": "P9 Lettuce 434558"}	127.0.0.1	\N	2026-11-24 06:57:14.909+00
a1a1eafb-03f4-4e13-8c40-61dd65d0348d	79b7560e-ff3a-447a-a200-914d033f1321	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 39}	127.0.0.1	\N	2026-11-24 06:57:15.471+00
d7cfec60-f49a-4c25-a262-65f1727ad7a0	79b7560e-ff3a-447a-a200-914d033f1321	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 1}	127.0.0.1	\N	2026-11-24 06:57:15.491+00
55f406f5-38e1-4a4d-9963-b99aaa4dc44b	79b7560e-ff3a-447a-a200-914d033f1321	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 47}	127.0.0.1	\N	2026-11-24 06:57:15.546+00
b6c8f5d8-c29e-41b0-b645-a97bc854102e	b792c33b-cfd6-4452-b2bf-2309c033576b	TEST_ACTION	TestEntity	b792c33b-cfd6-4452-b2bf-2309c033576b	\N	\N	\N	\N	2026-11-24 06:57:29.87+00
a37c9e0e-d145-42a0-b215-4cedec5d438b	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	CATEGORY_CREATE	Category	c2cf411e-9cca-4c69-8da7-b09d549d2c2d	null	{"name": "Leafy Vegetables 57290", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 06:57:38.251+00
aeec66bd-aa44-4642-a894-c72d7404f7b2	c48dc42b-5c32-458b-bbb3-7785e1db127f	CREATE_PURCHASE_ORDER	PurchaseOrder	7a6595de-2392-4f99-b664-4f971fff303e	null	{"poNumber": "PO-20261124-4125", "itemCount": 2, "totalCost": "3540", "supplierId": "f8aaa2b0-8e94-471d-870d-31331a4aa6a0"}	127.0.0.1	\N	2026-11-24 06:57:38.432+00
c462377f-1a73-49f6-85e8-55470ba48533	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	GENERATE_LABEL	WeighingLabel	bfe36029-0c0b-46de-86c1-63b17af63e69	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-236320", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 06:57:38.437+00
2c69d772-410c-4782-8262-d076af81e9bd	130e5a8a-4357-4577-846f-ea7669ca45b5	RECORD_WASTAGE	WastageRecord	b691fcc0-d2d0-4529-a740-72cecff975c4	null	{"reason": "SPOILED", "batchId": "44399bb3-5017-4ac9-83a0-40c8fc57acdf", "productId": "8b007852-3c45-46ba-92e7-56f3d29ba3be", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-457708", "productName": "P9 Lettuce 457708"}	127.0.0.1	\N	2026-11-24 06:57:38.443+00
05bde549-04ec-4c70-a27d-8818f299026f	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	SUPPLIER_CREATE	Supplier	402926f0-3ed9-4195-8528-1bbccd794718	null	{"code": "SUP_7292", "name": "Wholesale Farm 57292", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 06:57:38.456+00
a191de52-4c82-4df5-82c6-add7d55c1a38	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	GENERATE_LABEL	WeighingLabel	ebb8d439-d89c-4874-98df-8a7626fca9d5	null	{"weightKg": "2", "labelCode": "LBL-20261124-541204", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 06:57:38.495+00
a94653ca-2844-444a-abbe-7ed7c73d5684	044ab63c-46ea-4d6b-a0ec-2c61ed5f2ee7	GENERATE_LABEL	WeighingLabel	ae295028-fa4d-4cb7-adad-b3fc0a967d8c	null	{"weightKg": "3", "labelCode": "LBL-20261124-975807", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 06:57:38.552+00
63a63396-c8ce-4c25-ab24-65fd06b522ad	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	PRODUCT_CREATE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	null	{"sku": "SKU-TOM-7293", "name": "Organic Tomato 57293", "categoryId": "7a621d6c-76a3-4981-9724-7c638538a711", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 06:57:38.641+00
6b5bf6a8-3963-4133-8db5-66004a7ff529	c48dc42b-5c32-458b-bbb3-7785e1db127f	UPDATE_PO_STATUS	PurchaseOrder	7a6595de-2392-4f99-b664-4f971fff303e	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 06:57:38.644+00
036c90a0-216a-43c7-8406-26ed60fb7c19	c48dc42b-5c32-458b-bbb3-7785e1db127f	CREATE_PURCHASE_ORDER	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "itemCount": 2, "totalCost": "5400", "supplierId": "f8aaa2b0-8e94-471d-870d-31331a4aa6a0"}	127.0.0.1	\N	2026-11-24 06:57:38.725+00
79630c5a-32a0-4254-9c0e-39cd4e996654	116f8cee-df48-475d-b897-5bc9a039760e	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:38.767+00
236c844c-2a88-4fae-b1fe-8f3ea3b3e866	c48dc42b-5c32-458b-bbb3-7785e1db127f	UPDATE_PO_STATUS	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 06:57:38.772+00
9b0b0212-39a4-4c2b-8ecb-66de7b74e0ba	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	PRODUCT_PRICE_CHANGE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 06:57:38.818+00
c62d4970-ffe1-4574-8f3e-f034cd11ea18	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	GENERATE_LABEL	WeighingLabel	614a1b63-9eb7-4f1e-ac50-ca72d88452f6	null	{"weightKg": "1", "labelCode": "LBL-20261124-689653", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 06:57:38.825+00
83287326-5829-4ce7-9f99-8e41ee511de5	c48dc42b-5c32-458b-bbb3-7785e1db127f	RECEIVE_DELIVERY	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-c5a93590-cb1b-4ff9-8c94-a3581e21c818", "batchNumbers": ["BATCH-20261124-4309"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 06:57:38.864+00
9a44dac9-b866-4176-bbbe-cf752af54bc1	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	PRODUCT_PRICE_CHANGE	Product	5e4c9496-43e1-4c57-b20d-408f668c5242	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 06:57:38.892+00
e4c9bd6a-26b0-4133-ad22-6b8ceac2fe84	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	REPRINT_LABEL	WeighingLabel	614a1b63-9eb7-4f1e-ac50-ca72d88452f6	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-689653", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 06:57:38.907+00
ce9f6cc3-f03c-41f4-a1f9-4f59cee5c305	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:38.92+00
303f6626-38c9-48f9-a96f-15cac8889dc0	8eaa58a2-594e-4268-94a5-03fb8d7bbac3	AUTH_LOGIN_SUCCESS	User	8eaa58a2-594e-4268-94a5-03fb8d7bbac3	null	{"role": "CASHIER", "username": "cashier_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:39.065+00
52d584e4-138c-4fec-8fe5-d8afec7ead09	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	GENERATE_LABEL	WeighingLabel	ef50904f-f9d1-4c05-8b3c-4e4ce9f18e60	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-262295", "productId": "5fa5552f-d8da-48da-86cb-c9617ca4e1ea", "unitPrice": "150", "productName": "P7 Tomato 457657", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 06:57:38.949+00
a55a474d-95cb-49be-9f9d-54f41b2a6215	c48dc42b-5c32-458b-bbb3-7785e1db127f	RECEIVE_DELIVERY	PurchaseOrder	bf55606d-7c85-4a16-b350-10e1215fdbe0	null	{"poNumber": "PO-20261124-2806", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-b20888fc-f0ea-4e88-8a4e-da9cca76d61c", "batchNumbers": ["BATCH-20261124-1452", "BATCH-20261124-9235"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 06:57:38.989+00
493924da-0783-4b66-9d41-03f7d6447b7b	c48dc42b-5c32-458b-bbb3-7785e1db127f	STOCK_ADJUSTMENT	Product	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "deaa9e75-03e6-4254-a80e-3710c4b200de", "movementId": "492e80fa-111f-4889-bc2b-7eb257f1e893", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 06:57:39.188+00
68f54489-daf0-49dd-ba5d-fd264b82210b	aced0585-f5ee-40d0-9630-6d5caa42b481	VOID_LABEL	WeighingLabel	ef50904f-f9d1-4c05-8b3c-4e4ce9f18e60	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 06:57:39.027+00
97978cc5-424b-43bf-ad00-dd9b97b874f7	08dc7991-2e2c-4618-9fa9-3782cdc1e258	CANCEL_CHECKOUT	Sale	2bd5f08f-1ac1-483f-aa1f-1360a216eab5	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 06:57:39.051+00
4cf88dd7-8411-4108-b583-8d38d220b25a	c48dc42b-5c32-458b-bbb3-7785e1db127f	STOCK_ADJUSTMENT	Product	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "cf10fe46-5bcc-48f1-b280-e06c394e92e2", "movementId": "2a06bdb7-0dfc-4d04-a30f-977de6e4b454", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 06:57:39.219+00
01da09e8-207e-4d1b-824b-d356b58752dd	116f8cee-df48-475d-b897-5bc9a039760e	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:39.363+00
6d4fc388-1e87-406c-abe7-3173f35fef62	08dc7991-2e2c-4618-9fa9-3782cdc1e258	CHECKOUT_SALE	Sale	1b0e1d15-34e6-4285-a002-04e7c7de03f9	null	{"itemCount": 2, "paymentId": "39a8ba6f-101a-429c-b1ae-bd141b26a03f", "saleNumber": "SALE-20261124-2711", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 06:57:39.364+00
8721514f-39ea-4f13-a647-a3cd0f37ed80	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 06:57:39.491+00
b8f34c49-10ca-49f8-a492-528b3d300ad6	130e5a8a-4357-4577-846f-ea7669ca45b5	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 47}	127.0.0.1	\N	2026-11-24 06:57:39.495+00
5adaef9b-625b-4ada-9e5b-9be97d04ecec	130e5a8a-4357-4577-846f-ea7669ca45b5	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 2}	127.0.0.1	\N	2026-11-24 06:57:39.528+00
ccba7366-449f-47fb-993c-b01ba3a99a79	130e5a8a-4357-4577-846f-ea7669ca45b5	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 51}	127.0.0.1	\N	2026-11-24 06:57:39.609+00
c1cb2ba8-5596-4c0e-a8d9-cfd51504704c	116f8cee-df48-475d-b897-5bc9a039760e	AUTH_LOGIN_FAILURE	User	116f8cee-df48-475d-b897-5bc9a039760e	{"attempts": 1, "username": "admin_test_457743"}	null	127.0.0.1	\N	2026-11-24 06:57:39.615+00
40b56e2a-b102-44d8-b135-a3af487bc17a	08dc7991-2e2c-4618-9fa9-3782cdc1e258	CHECKOUT_SALE	Sale	3d7d71f5-cc6a-4c9b-b54a-932fd6975715	null	{"itemCount": 1, "paymentId": "fd9a8509-0a38-4f07-a104-01abc1e8bf2f", "saleNumber": "SALE-20261124-3437", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 06:57:39.67+00
99e9acf5-aaae-4cec-8dc3-c43c5f79f76d	4a2b2e75-a229-4ad2-8b18-01b07934f221	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 1, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:39.828+00
d7b41709-74f5-4630-85c9-a51b1b7cc62e	633b30fd-d1e9-4a50-8eb4-f9ec65437803	CHECKOUT_SALE	Sale	29c178a8-61d7-4a81-a09c-df1f951a1974	null	{"itemCount": 1, "paymentId": "441c369f-8b25-41f9-8e1c-1a87677f2e2c", "saleNumber": "SALE-20261124-9222", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 06:57:39.902+00
21364951-8a16-4080-8d36-355b3df59577	4a2b2e75-a229-4ad2-8b18-01b07934f221	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 2, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:39.926+00
c3d1b2d4-c163-49d8-9a50-f5d1af910d14	4a2b2e75-a229-4ad2-8b18-01b07934f221	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 3, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:40.049+00
42604cc1-9a9e-4c37-b4af-c0e684cfde40	4a2b2e75-a229-4ad2-8b18-01b07934f221	AUTH_LOGIN_FAILURE	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 4, "username": "lock_test_1795503459623"}	null	127.0.0.1	\N	2026-11-24 06:57:40.168+00
5ae57eb8-77b4-4332-a94d-3ee1d5657370	4a2b2e75-a229-4ad2-8b18-01b07934f221	AUTH_ACCOUNT_LOCKED	User	4a2b2e75-a229-4ad2-8b18-01b07934f221	{"attempts": 5, "username": "lock_test_1795503459623", "lockedUntil": "2026-11-24T07:12:40.177Z"}	null	127.0.0.1	\N	2026-11-24 06:57:40.262+00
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
583d52c9-faf2-47c5-a9b2-483ce8d262c8	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.221+00
feb9dd76-8d44-4faa-b34d-755772cb7b60	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 06:57:41.249+00
7a58b343-279b-41fb-893f-86e630cd3e22	116f8cee-df48-475d-b897-5bc9a039760e	USER_SESSIONS_REVOKED	Session	fd6f1b12-d875-4fe7-8cd8-f2c2f0eb91dc	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 06:57:41.407+00
b499e986-8133-488a-9aad-6b897173ec46	116f8cee-df48-475d-b897-5bc9a039760e	USER_DEACTIVATE	User	fd6f1b12-d875-4fe7-8cd8-f2c2f0eb91dc	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 06:57:41.409+00
393cc46f-eff7-4217-8728-3a9ab745158a	116f8cee-df48-475d-b897-5bc9a039760e	AUTH_LOGIN_SUCCESS	User	116f8cee-df48-475d-b897-5bc9a039760e	null	{"role": "ADMIN", "username": "admin_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.514+00
1d75201f-369d-4571-87ee-eed336c330c8	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	AUTH_PASSWORD_CHANGE	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	null	127.0.0.1	\N	2026-11-24 06:57:41.855+00
23a3040e-9528-4559-9766-4ed7d24f8eb5	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	AUTH_LOGIN_SUCCESS	User	0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	null	{"role": "WEIGHER", "username": "weigher_test_457743"}	127.0.0.1	\N	2026-11-24 06:57:41.949+00
2e660d44-2c9e-441b-9686-8b54c688d8b3	9c6f883d-0451-4dff-9ae3-1ed678c09513	TEST_ACTION	TestEntity	9c6f883d-0451-4dff-9ae3-1ed678c09513	\N	\N	\N	\N	2026-11-24 07:07:17.073+00
108980bc-4e05-41f9-97f2-80dcc3f9d904	a0293312-aa5b-4f6a-9b69-7db2986ccd68	CATEGORY_CREATE	Category	66e6ebb8-6ee4-4664-a50c-3f019f5a3e87	null	{"name": "Leafy Vegetables 56546", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 07:07:37.657+00
63759939-7a14-4cec-95f6-f5d1fba04f11	24ec3daa-8686-433a-b910-49ba154a5e40	GENERATE_LABEL	WeighingLabel	33baf91f-5209-4feb-bd23-f8d0979e07d9	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-282125", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 07:07:37.838+00
1d277ade-a9d7-4dca-9aee-9ea4b6e17b54	a0293312-aa5b-4f6a-9b69-7db2986ccd68	SUPPLIER_CREATE	Supplier	21edcbca-2ef0-497c-82d7-7a76d95dcda3	null	{"code": "SUP_6547", "name": "Wholesale Farm 56548", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 07:07:37.875+00
59a6ce35-7b48-4901-8ab0-71adff098f7e	30dce753-59a9-46eb-83fa-2c2d617be503	CREATE_PURCHASE_ORDER	PurchaseOrder	56deca52-ac7c-4ee0-8cba-4621866a9ef4	null	{"poNumber": "PO-20261124-7599", "itemCount": 2, "totalCost": "3540", "supplierId": "e6fd0824-570a-44c1-a72a-e2deac2b726d"}	127.0.0.1	\N	2026-11-24 07:07:37.915+00
026d6d10-d510-4a13-a4fb-ae8c3403bf7f	24ec3daa-8686-433a-b910-49ba154a5e40	GENERATE_LABEL	WeighingLabel	ce30fa5b-c24b-4373-b19f-819f90ab7ec0	null	{"weightKg": "2", "labelCode": "LBL-20261124-290747", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 07:07:37.921+00
07b172ce-de43-471f-8774-d164687bb09d	e5dff263-0e10-436b-9114-09d9b6d4c0f8	RECORD_WASTAGE	WastageRecord	a0dd091f-92e8-4406-b737-9b04176d390a	null	{"reason": "SPOILED", "batchId": "9d6f6087-fa5f-48be-8401-e3e15086484d", "productId": "c8b1d428-2ea1-4755-8233-63ccf030e3ab", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-057140", "productName": "P9 Lettuce 057140"}	127.0.0.1	\N	2026-11-24 07:07:37.963+00
bedbd144-003a-4647-a9a1-dfcf63a7140d	24ec3daa-8686-433a-b910-49ba154a5e40	REPRINT_LABEL	WeighingLabel	4d14645e-10e0-4920-b3fa-19da39702914	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-800006", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 07:07:38.329+00
27431be7-10c2-4ef2-99aa-0c889d0eb083	2a68c2d9-818d-4369-8b64-88b58869ab93	VOID_LABEL	WeighingLabel	510c99c6-fed0-4b23-b83e-b54d2b7cfd6f	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 07:07:38.443+00
515b0d86-e08b-4d4f-9131-c17adfb38f03	e5dff263-0e10-436b-9114-09d9b6d4c0f8	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 3}	127.0.0.1	\N	2026-11-24 07:07:39.196+00
1420773e-8638-4c2c-92da-5f17fd384f3b	7c3d088a-4244-4f5a-9392-c1fd7402880b	GENERATE_LABEL	WeighingLabel	ca964a7a-0d70-41c9-b192-79169ad92164	null	{"weightKg": "3", "labelCode": "LBL-20261124-210561", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 07:07:37.982+00
c297282b-13e7-4f83-a37b-25bd853d9751	24ec3daa-8686-433a-b910-49ba154a5e40	GENERATE_LABEL	WeighingLabel	4d14645e-10e0-4920-b3fa-19da39702914	null	{"weightKg": "1", "labelCode": "LBL-20261124-800006", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 07:07:38.249+00
b86be0c1-2a8d-4770-8041-b68ed53d9410	24ec3daa-8686-433a-b910-49ba154a5e40	GENERATE_LABEL	WeighingLabel	510c99c6-fed0-4b23-b83e-b54d2b7cfd6f	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-100976", "productId": "1516be35-2b79-4b72-85f9-692cdf9cf7bf", "unitPrice": "150", "productName": "P7 Tomato 056896", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 07:07:38.376+00
bca235e9-1adf-4e8e-9e9e-abc45ac76737	a0293312-aa5b-4f6a-9b69-7db2986ccd68	PRODUCT_CREATE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	null	{"sku": "SKU-TOM-6548", "name": "Organic Tomato 56548", "categoryId": "988e0c6f-326a-4054-8032-67a560cb7d3b", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 07:07:38.091+00
cc4704d2-d154-454b-82fe-377f07494dd8	30dce753-59a9-46eb-83fa-2c2d617be503	UPDATE_PO_STATUS	PurchaseOrder	56deca52-ac7c-4ee0-8cba-4621866a9ef4	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:07:38.119+00
9cec40d6-02b8-48a0-86c6-b556b4301419	30dce753-59a9-46eb-83fa-2c2d617be503	CREATE_PURCHASE_ORDER	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "itemCount": 2, "totalCost": "5400", "supplierId": "e6fd0824-570a-44c1-a72a-e2deac2b726d"}	127.0.0.1	\N	2026-11-24 07:07:38.177+00
8c0ab6fb-a365-4f74-a69d-b8d7114b1b13	30dce753-59a9-46eb-83fa-2c2d617be503	UPDATE_PO_STATUS	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:07:38.228+00
b932a5d5-6b63-4872-85e3-f2548890e098	a0293312-aa5b-4f6a-9b69-7db2986ccd68	PRODUCT_PRICE_CHANGE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 07:07:38.278+00
e97cd46c-82d4-4ff8-945a-782d2db2131f	30dce753-59a9-46eb-83fa-2c2d617be503	RECEIVE_DELIVERY	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-9cd34461-7a97-4290-aba4-e654c0a79e16", "batchNumbers": ["BATCH-20261124-6346"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 07:07:38.335+00
e3949c00-44dd-406a-bf98-eb341f8ba571	30dce753-59a9-46eb-83fa-2c2d617be503	RECEIVE_DELIVERY	PurchaseOrder	8333b2bd-3c78-4773-8124-c985c4f5ec28	null	{"poNumber": "PO-20261124-2796", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-77009531-9e2b-4246-bdbe-6fdb0c434ff1", "batchNumbers": ["BATCH-20261124-6411", "BATCH-20261124-2718"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 07:07:38.47+00
e44889fd-a751-40a4-8437-557ddc3d999f	30dce753-59a9-46eb-83fa-2c2d617be503	STOCK_ADJUSTMENT	Product	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "07619b43-59d8-480f-a22e-4fc084fbc2ae", "movementId": "6c16fdc5-f237-46f8-b203-f23204a43460", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 07:07:38.727+00
8606bac2-2178-46e0-99c6-b28b8a94ff22	30dce753-59a9-46eb-83fa-2c2d617be503	STOCK_ADJUSTMENT	Product	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "5678427e-7ec8-48bb-9e03-611239f63cac", "movementId": "df41f5f3-4175-4fcb-ab8c-c22329e0da9e", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 07:07:38.777+00
5504b85a-9de1-434a-9e9f-7f404ad057e7	a0293312-aa5b-4f6a-9b69-7db2986ccd68	PRODUCT_PRICE_CHANGE	Product	3c80c1ba-3f80-4b58-9817-d712f9b588e6	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 07:07:38.353+00
43962e66-8a25-4673-a93c-dc98501ea6d9	4831fdc5-84e0-43b0-a914-a9e62db66e19	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.393+00
f0303773-0395-4fe1-8a70-d863c5645925	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	CANCEL_CHECKOUT	Sale	e412485e-f956-4834-984c-380e420488a3	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 07:07:38.473+00
a9cc99e1-6797-47bd-b54a-18c484055a12	3e5aeabd-accc-4674-bf53-bea471e8a12f	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.581+00
a5ff4416-0bab-440b-a2eb-d841a589021b	53e18425-f840-4079-b2f5-90273ac93655	AUTH_LOGIN_SUCCESS	User	53e18425-f840-4079-b2f5-90273ac93655	null	{"role": "CASHIER", "username": "cashier_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:38.73+00
b44b0761-c663-460b-a508-850aaff738e5	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	CHECKOUT_SALE	Sale	b4dacabf-52f2-4381-b88d-ab61862933f6	null	{"itemCount": 2, "paymentId": "d3ea3b6b-68b5-4472-b4b7-af05a37582e8", "saleNumber": "SALE-20261124-9922", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:07:38.841+00
fad733cf-50c2-4734-92d7-370138593911	4831fdc5-84e0-43b0-a914-a9e62db66e19	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:39.023+00
b4d7b315-2a2b-4b44-8c0e-2dca764d106e	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	CHECKOUT_SALE	Sale	685486b4-846c-4f9c-92ca-db517006f04c	null	{"itemCount": 1, "paymentId": "8562dfd3-70c7-4dbb-8ae0-d49a5272b8ae", "saleNumber": "SALE-20261124-7235", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 07:07:39.089+00
d28ea82e-7990-4549-a33a-ab5a836567b8	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 07:07:39.123+00
b7b2983f-acd6-4a19-9faa-e433b7b466ba	e5dff263-0e10-436b-9114-09d9b6d4c0f8	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 55}	127.0.0.1	\N	2026-11-24 07:07:39.159+00
2ca97efe-ad02-405d-b5fd-e90d2499f63a	4831fdc5-84e0-43b0-a914-a9e62db66e19	AUTH_LOGIN_FAILURE	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	{"attempts": 1, "username": "admin_test_057121"}	null	127.0.0.1	\N	2026-11-24 07:07:39.245+00
643f8c4e-572c-4196-a5ce-2000cde3ffcb	e5dff263-0e10-436b-9114-09d9b6d4c0f8	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 58}	127.0.0.1	\N	2026-11-24 07:07:39.265+00
44aea857-b220-4d9c-a175-c81dd1b3ac0c	51567a2d-a9e0-4185-8646-0f98a0f0b646	CHECKOUT_SALE	Sale	ddcc3199-f2f8-4a39-89fe-cbfce25e1397	null	{"itemCount": 1, "paymentId": "7999bc75-47bb-4cfa-8680-4223d2baf6dc", "saleNumber": "SALE-20261124-1229", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:07:39.322+00
4727f5fb-65d5-42f6-821b-fddc873210b9	e4fb6afe-3522-432a-a698-d848a67f8f04	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 1, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.443+00
717eeffe-5d40-42ae-a4dc-78616f1a9d75	e4fb6afe-3522-432a-a698-d848a67f8f04	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 2, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.552+00
130e4b73-aa85-42a3-8ecd-fe058b8c469e	e4fb6afe-3522-432a-a698-d848a67f8f04	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 3, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.632+00
c6514c9a-c694-451a-b541-bab593ecd8af	e4fb6afe-3522-432a-a698-d848a67f8f04	AUTH_LOGIN_FAILURE	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 4, "username": "lock_test_1795504059250"}	null	127.0.0.1	\N	2026-11-24 07:07:39.709+00
2ffec0b0-ed1c-4f17-aee0-b07f2fc59d27	e4fb6afe-3522-432a-a698-d848a67f8f04	AUTH_ACCOUNT_LOCKED	User	e4fb6afe-3522-432a-a698-d848a67f8f04	{"attempts": 5, "username": "lock_test_1795504059250", "lockedUntil": "2026-11-24T07:22:39.717Z"}	null	127.0.0.1	\N	2026-11-24 07:07:39.789+00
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
bdc5697e-e8fd-4d4f-ae14-c7f2d9245c22	3e5aeabd-accc-4674-bf53-bea471e8a12f	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:40.792+00
4660ffe4-fb5b-4757-b091-f82daef330cb	3e5aeabd-accc-4674-bf53-bea471e8a12f	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 07:07:40.813+00
fd038503-9e51-447e-b358-1f8857aa38cc	4831fdc5-84e0-43b0-a914-a9e62db66e19	USER_SESSIONS_REVOKED	Session	e933221c-5f0a-43af-9f66-ee60452d0755	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 07:07:40.94+00
746d857d-30be-4c6f-8101-d0ec7f2a8b56	4831fdc5-84e0-43b0-a914-a9e62db66e19	USER_DEACTIVATE	User	e933221c-5f0a-43af-9f66-ee60452d0755	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 07:07:40.943+00
0049707a-6bcf-4830-b476-1b09d4104651	4831fdc5-84e0-43b0-a914-a9e62db66e19	AUTH_LOGIN_SUCCESS	User	4831fdc5-84e0-43b0-a914-a9e62db66e19	null	{"role": "ADMIN", "username": "admin_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:41.033+00
d110fab2-c008-4281-adc7-cf102a802429	3e5aeabd-accc-4674-bf53-bea471e8a12f	AUTH_PASSWORD_CHANGE	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	null	127.0.0.1	\N	2026-11-24 07:07:41.3+00
905d6cfc-100b-4d2a-8fec-69432fc5cf15	3e5aeabd-accc-4674-bf53-bea471e8a12f	AUTH_LOGIN_SUCCESS	User	3e5aeabd-accc-4674-bf53-bea471e8a12f	null	{"role": "WEIGHER", "username": "weigher_test_057121"}	127.0.0.1	\N	2026-11-24 07:07:41.38+00
53729c6d-03a2-4f5c-94b2-841b84d43737	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	CATEGORY_CREATE	Category	d8a12ba9-1587-4890-9c77-48c512b18fb0	null	{"name": "Leafy Vegetables 49411", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 07:09:10.491+00
5a890aa2-e0bc-4e1b-9108-4ed6a136f841	cfda598f-d411-4430-97a4-0fa198343927	CREATE_PURCHASE_ORDER	PurchaseOrder	f7b46a9e-bb3b-479f-85e1-38b51e25c508	null	{"poNumber": "PO-20261124-6186", "itemCount": 2, "totalCost": "3540", "supplierId": "d426cfeb-65d3-416a-96ff-2672efcb4df7"}	127.0.0.1	\N	2026-11-24 07:09:10.679+00
58495484-1fb9-49cd-8181-3162280a625a	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	GENERATE_LABEL	WeighingLabel	19af9504-4ab9-4c14-9e63-f45c79a82653	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-818640", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 07:09:10.689+00
02370247-e7f5-4689-87f8-ab20b97af857	44d00831-336c-4001-b9de-e31dd81c0043	RECORD_WASTAGE	WastageRecord	7ff4bf39-025c-41ce-be30-2e416a94275a	null	{"reason": "SPOILED", "batchId": "32d980b9-f7d7-4d6b-90df-2c1d41fa8a60", "productId": "576addd4-e18f-4d8c-bc14-ccf7c0e56e15", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-149815", "productName": "P9 Lettuce 149815"}	127.0.0.1	\N	2026-11-24 07:09:10.698+00
f1213817-00e3-4e9c-b0f8-61ad6ca5982c	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	SUPPLIER_CREATE	Supplier	4b6fb98a-70c3-4ecd-85d5-0a882af2e00e	null	{"code": "SUP_9413", "name": "Wholesale Farm 49413", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 07:09:10.703+00
29e08823-770e-42ce-b403-338f7b952e94	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	GENERATE_LABEL	WeighingLabel	130ccc93-ef4d-4020-a0c4-e1c302131b50	null	{"weightKg": "2", "labelCode": "LBL-20261124-831966", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 07:09:10.769+00
4903e49b-fbe7-4bc7-8b16-705e5846d949	2b9282a5-bee9-42c4-9274-67b75680df3f	GENERATE_LABEL	WeighingLabel	4a9999b5-c9bb-41bf-a170-3d4ecad41c9e	null	{"weightKg": "3", "labelCode": "LBL-20261124-495950", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 07:09:10.876+00
18ebc9b2-9498-4132-a2b5-f5f57de360b4	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	PRODUCT_CREATE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	null	{"sku": "SKU-TOM-9413", "name": "Organic Tomato 49413", "categoryId": "e5ea6d9a-8719-4054-9ddc-888c81219f55", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 07:09:10.944+00
bdab4f87-1d3f-47b9-a0bb-ce811b02d7f3	cfda598f-d411-4430-97a4-0fa198343927	UPDATE_PO_STATUS	PurchaseOrder	f7b46a9e-bb3b-479f-85e1-38b51e25c508	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:09:10.994+00
83707ed8-b2d6-42e3-8e91-788d64321df0	cfda598f-d411-4430-97a4-0fa198343927	CREATE_PURCHASE_ORDER	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "itemCount": 2, "totalCost": "5400", "supplierId": "d426cfeb-65d3-416a-96ff-2672efcb4df7"}	127.0.0.1	\N	2026-11-24 07:09:11.096+00
10f54cd2-a4dc-424e-8138-4047fcc6a596	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	GENERATE_LABEL	WeighingLabel	1537b5fe-8651-47fc-b074-a5bbe427972a	null	{"weightKg": "1", "labelCode": "LBL-20261124-259286", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 07:09:11.137+00
b02f2909-bf2c-4b7e-9abb-69fdb4f55384	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	PRODUCT_PRICE_CHANGE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 07:09:11.154+00
d3545c7f-428d-41a1-951c-d11709a21c24	cfda598f-d411-4430-97a4-0fa198343927	UPDATE_PO_STATUS	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 07:09:11.17+00
939b0435-4cec-4cc8-9f9e-d5b2438575e6	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.21+00
3cd2471d-c62f-45dc-befd-f16572b12b38	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	REPRINT_LABEL	WeighingLabel	1537b5fe-8651-47fc-b074-a5bbe427972a	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-259286", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 07:09:11.215+00
6ddca73c-3db1-4ffd-9244-add00e1c8bce	cfda598f-d411-4430-97a4-0fa198343927	RECEIVE_DELIVERY	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-6cce6f21-e411-4390-9807-b131b56f2499", "batchNumbers": ["BATCH-20261124-6438"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 07:09:11.252+00
aa76491e-446a-487a-b91c-4b15f223c7a0	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	GENERATE_LABEL	WeighingLabel	75e4ab35-f1f0-4eae-946c-1d38e5876e28	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-209377", "productId": "b2738904-fa50-4000-a77d-166cf95da78c", "unitPrice": "150", "productName": "P7 Tomato 149850", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 07:09:11.263+00
278ecf9a-e3cb-4e93-a585-d886a89a1c28	47bfcadc-14f5-491e-b663-6115996d525e	VOID_LABEL	WeighingLabel	75e4ab35-f1f0-4eae-946c-1d38e5876e28	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 07:09:11.339+00
4e569ef9-e839-4d11-8129-80d936128a3e	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.397+00
8f759d1e-6c94-43fe-96eb-449a0bd6e608	cfda598f-d411-4430-97a4-0fa198343927	RECEIVE_DELIVERY	PurchaseOrder	a1987082-2cfa-440f-a6d3-b9d804b7acaf	null	{"poNumber": "PO-20261124-1372", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-bfc6e595-7a63-472d-a1d6-3f480373665d", "batchNumbers": ["BATCH-20261124-6193", "BATCH-20261124-2584"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 07:09:11.401+00
81ed3e1e-5607-49af-a4c6-a534a67c2d76	fa636aa4-cfd9-47f4-a65a-0bef67d44d1c	AUTH_LOGIN_SUCCESS	User	fa636aa4-cfd9-47f4-a65a-0bef67d44d1c	null	{"role": "CASHIER", "username": "cashier_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.548+00
0be30fb4-c439-41af-89e2-04e85474178a	cfda598f-d411-4430-97a4-0fa198343927	STOCK_ADJUSTMENT	Product	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "6e044bfb-19aa-4d5b-851f-ec6f6117fea2", "movementId": "fb823d10-9ff5-4ab9-a137-cfa707e2fdb8", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 07:09:11.632+00
ef94b8a3-2c40-404c-867f-23a73a16e7f2	cfda598f-d411-4430-97a4-0fa198343927	STOCK_ADJUSTMENT	Product	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "e24b2c37-97e6-4362-9af4-5e34393254c2", "movementId": "c8bc5c2d-8095-4b3d-a623-53f7f66c7e4d", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 07:09:11.671+00
6ace2311-8b79-46e4-9330-b0e580994167	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	PRODUCT_PRICE_CHANGE	Product	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 07:09:11.224+00
de34280a-57cb-4e42-897e-8eceb6f4982d	55566226-a152-49f0-92f8-f502f0b584a2	CANCEL_CHECKOUT	Sale	fb9894c8-a47c-438c-99bc-e1dbc5c726d9	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 07:09:11.357+00
dbf8d902-a09a-4573-af9f-6c12ce81e517	44d00831-336c-4001-b9de-e31dd81c0043	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 62}	127.0.0.1	\N	2026-11-24 07:09:11.561+00
8be3dc2d-16de-4e7c-96d0-f63339b3a5ba	44d00831-336c-4001-b9de-e31dd81c0043	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 4}	127.0.0.1	\N	2026-11-24 07:09:11.589+00
d0077b84-6c20-469a-964a-559220e0a468	44d00831-336c-4001-b9de-e31dd81c0043	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 59}	127.0.0.1	\N	2026-11-24 07:09:11.661+00
317ed145-8c38-4c35-b447-1589c7c936fc	55566226-a152-49f0-92f8-f502f0b584a2	CHECKOUT_SALE	Sale	b4c4e161-f1e3-43a8-a422-90fe82eda288	null	{"itemCount": 2, "paymentId": "8638bcdf-e263-47c2-a3be-e58031581d34", "saleNumber": "SALE-20261124-5784", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:09:11.698+00
2a662a52-8c8d-449a-b63f-d73a85d78a6e	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:11.848+00
cf5d47cb-53cc-4b5e-b80e-71d0d8e69284	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 07:09:11.948+00
4e24db3d-a95e-4683-8382-d72145a2a73b	55566226-a152-49f0-92f8-f502f0b584a2	CHECKOUT_SALE	Sale	18260e76-2ee1-40f9-a27d-c194fe9fd7a4	null	{"itemCount": 1, "paymentId": "041faa15-d55a-4fb7-bead-d34ac1590204", "saleNumber": "SALE-20261124-6330", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 07:09:11.986+00
3871d7d3-da26-491c-b798-e9956d666315	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	AUTH_LOGIN_FAILURE	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	{"attempts": 1, "username": "admin_test_149815"}	null	127.0.0.1	\N	2026-11-24 07:09:12.062+00
80ff735b-7094-43bd-910f-97819a309c83	f3fd9946-205c-4954-9a95-f857dcec8562	CHECKOUT_SALE	Sale	42a1b3a3-f506-49cb-a74f-b99e5b69c507	null	{"itemCount": 1, "paymentId": "37fc4c77-09d0-4695-a2bc-db2f0400d98d", "saleNumber": "SALE-20261124-9056", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 07:09:12.208+00
706fe15c-bbee-4c1a-a653-d27265aaffe9	d3d62579-0158-4165-a267-e6b72673cbaf	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 1, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.25+00
93e622a9-4250-42ef-9915-2a4035793c4c	d3d62579-0158-4165-a267-e6b72673cbaf	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 2, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.356+00
3eb001f6-8571-416e-9b2c-3ae6c499c0c4	d3d62579-0158-4165-a267-e6b72673cbaf	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 3, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.451+00
37d2ac1c-30e2-49db-9c2e-695c50af4654	d3d62579-0158-4165-a267-e6b72673cbaf	AUTH_LOGIN_FAILURE	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 4, "username": "lock_test_1795504152069"}	null	127.0.0.1	\N	2026-11-24 07:09:12.599+00
4b6c7c95-9384-4d18-81e9-0c7ba1d5b323	d3d62579-0158-4165-a267-e6b72673cbaf	AUTH_ACCOUNT_LOCKED	User	d3d62579-0158-4165-a267-e6b72673cbaf	{"attempts": 5, "username": "lock_test_1795504152069", "lockedUntil": "2026-11-24T07:24:12.610Z"}	null	127.0.0.1	\N	2026-11-24 07:09:12.714+00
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
17210f6c-fcbe-4e63-844b-46cd16b230ff	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:13.693+00
a283891c-7379-425e-a7f5-f3ad0ca72e46	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 07:09:13.716+00
4e34624c-2c7e-4d13-a578-84dffaee7c44	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	USER_SESSIONS_REVOKED	Session	6bfb7780-dafa-412c-b1b8-1865c42d1f88	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 07:09:13.885+00
3cbd4651-99b5-49af-bfb0-a4c886939111	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	USER_DEACTIVATE	User	6bfb7780-dafa-412c-b1b8-1865c42d1f88	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 07:09:13.89+00
4e183862-b88c-41da-8edf-bfb106a693fd	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	AUTH_LOGIN_SUCCESS	User	f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	null	{"role": "ADMIN", "username": "admin_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:14.006+00
5c78c914-a856-483f-9252-5bf158e1ae11	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	AUTH_PASSWORD_CHANGE	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	null	127.0.0.1	\N	2026-11-24 07:09:14.322+00
5f18d57d-540f-43b6-a44d-85cb5380681c	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	AUTH_LOGIN_SUCCESS	User	538fde9a-b548-4cf1-bbbc-b74be4c4dabf	null	{"role": "WEIGHER", "username": "weigher_test_149815"}	127.0.0.1	\N	2026-11-24 07:09:14.416+00
2e95f130-964a-4321-9057-5d2d64f42396	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 08:06:18.45+00
0423163d-1430-495a-9fff-19b704628963	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	TEST_ACTION	TestEntity	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	\N	\N	\N	\N	2026-11-24 08:37:56.942+00
f728e375-da79-459a-987f-3edbe4300542	026350b5-fe27-4607-a7d8-a8afc51ed7c8	RUN_FORECAST	ForecastRun	bdb9e6e6-7a08-4ca2-836c-4241fa3bda4d	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 63}	127.0.0.1	\N	2026-11-24 08:40:23.793+00
e7e09c69-557e-4a46-b763-559cf22e95aa	aa5646ea-def9-4915-9171-40f7ddf432a8	RUN_FORECAST	ForecastRun	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 63}	127.0.0.1	\N	2026-11-24 08:41:35.611+00
10d74f30-5da1-45e0-a9ac-1c9557109803	608a78aa-fb09-47d8-b70b-78efbfcb389a	TEST_ACTION	TestEntity	608a78aa-fb09-47d8-b70b-78efbfcb389a	\N	\N	\N	\N	2026-11-24 08:44:25.472+00
e909e3b0-6879-419c-826e-a7c9b9babf13	c53f7e70-063d-4290-9420-8050ac9ce9bb	CATEGORY_CREATE	Category	d193d9da-e72c-4717-b666-f8c8b4ad319c	null	{"name": "Leafy Vegetables 84299", "description": "Fresh organic greens"}	127.0.0.1	\N	2026-11-24 08:44:45.636+00
b3f9941a-0175-4091-badf-3338edec43ee	7e338ea8-8e4f-49dd-8cae-6da9144a1306	GENERATE_LABEL	WeighingLabel	df004cfc-70f1-4a80-b29e-8acb136392b3	null	{"weightKg": "1.25", "labelCode": "LBL-20261124-396835", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "187.5"}	127.0.0.1	\N	2026-11-24 08:44:45.852+00
5871d418-4310-45be-93b1-075b5b6e974b	c53f7e70-063d-4290-9420-8050ac9ce9bb	SUPPLIER_CREATE	Supplier	476486fc-f531-4b3b-8474-6dcb1d67a58c	null	{"code": "SUP_4300", "name": "Wholesale Farm 84300", "leadTimeDays": 2}	127.0.0.1	\N	2026-11-24 08:44:45.885+00
471ce02f-6d40-4371-89a3-14b06654ed93	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	CREATE_PURCHASE_ORDER	PurchaseOrder	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	null	{"poNumber": "PO-20261124-8586", "itemCount": 2, "totalCost": "3540", "supplierId": "22035f63-7df1-4e25-863c-e6f99337e141"}	127.0.0.1	\N	2026-11-24 08:44:45.923+00
3b47edca-3929-4336-a065-c7d305fd4884	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	RECORD_WASTAGE	WastageRecord	49c5a9b6-6b5f-4ce4-8b99-080ed37aba60	null	{"reason": "SPOILED", "batchId": "cdbb2d33-0d93-478d-8a5f-8f30fa0a4944", "productId": "b5f7285c-5fbb-4234-9f20-4afd8ce2b3db", "totalCost": "500", "quantityKg": "5", "batchNumber": "BATCH-P9-OK-884830", "productName": "P9 Lettuce 884830"}	127.0.0.1	\N	2026-11-24 08:44:45.931+00
63c11517-335f-4675-bae0-abacfc8366d3	7e338ea8-8e4f-49dd-8cae-6da9144a1306	GENERATE_LABEL	WeighingLabel	84cae3e5-2431-438f-a5ac-cd1a74ce5d44	null	{"weightKg": "2", "labelCode": "LBL-20261124-252745", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "300"}	127.0.0.1	\N	2026-11-24 08:44:45.943+00
72719a46-74f2-436e-b614-8dd43d3ae756	396650fa-02c9-45b5-afc7-47b13b03362d	GENERATE_LABEL	WeighingLabel	ac68ddc7-eefc-4539-bf64-010026d786bf	null	{"weightKg": "3", "labelCode": "LBL-20261124-779044", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "450"}	127.0.0.1	\N	2026-11-24 08:44:46.009+00
d319c523-52ec-428c-88f0-c4540c84e8fd	4cf0c9e0-9957-416e-89b6-56559bd4c446	RUN_FORECAST	ForecastRun	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	null	{"runDate": "2025-12-10", "modelVersion": "fallback-heuristic", "productsCount": 69}	127.0.0.1	\N	2026-11-24 08:44:46.084+00
5489348d-06b0-4b8f-8a3f-0ab629bf553f	c53f7e70-063d-4290-9420-8050ac9ce9bb	PRODUCT_CREATE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	null	{"sku": "SKU-TOM-4301", "name": "Organic Tomato 84301", "categoryId": "c434a792-3aa1-4dc4-808e-833ca7b6f358", "purchaseCost": "280", "sellingPrice": "400"}	127.0.0.1	\N	2026-11-24 08:44:46.089+00
8002ebdb-7b84-45fb-b6ea-958164f1d809	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	UPDATE_PO_STATUS	PurchaseOrder	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	{"status": "DRAFT"}	{"notes": "Sent to supplier", "status": "ORDERED"}	127.0.0.1	\N	2026-11-24 08:44:46.145+00
cce38f1b-d46c-4a20-943a-96813b6482ad	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	CREATE_PURCHASE_ORDER	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "itemCount": 2, "totalCost": "5400", "supplierId": "22035f63-7df1-4e25-863c-e6f99337e141"}	127.0.0.1	\N	2026-11-24 08:44:46.211+00
c6e691bc-b245-4e73-88cf-2b18b2f38705	c53f7e70-063d-4290-9420-8050ac9ce9bb	PRODUCT_PRICE_CHANGE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	{"purchaseCost": "280", "sellingPrice": "400"}	{"reason": "Wholesale market price inflation", "purchaseCost": "310", "sellingPrice": "450"}	127.0.0.1	\N	2026-11-24 08:44:46.258+00
69b8dd5c-6c51-4cf3-b48d-49d12bb7e1a1	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	UPDATE_PO_STATUS	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	{"status": "DRAFT"}	{"status": "ORDERED"}	127.0.0.1	\N	2026-11-24 08:44:46.265+00
475caa6d-2562-4f4d-9ca8-7c4be3aca8d8	7e338ea8-8e4f-49dd-8cae-6da9144a1306	GENERATE_LABEL	WeighingLabel	b5db7411-0120-4cc5-9583-9ed6dfdac562	null	{"weightKg": "1", "labelCode": "LBL-20261124-766489", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "150"}	127.0.0.1	\N	2026-11-24 08:44:46.271+00
7a35e9a5-9ec6-4ba8-bbaa-8842c70d085c	c53f7e70-063d-4290-9420-8050ac9ce9bb	PRODUCT_PRICE_CHANGE	Product	74d458ce-6163-4fca-a909-ffa5cb0382d1	{"purchaseCost": "310", "sellingPrice": "450"}	{"reason": "Subsequent weekend price adjustment", "purchaseCost": "310", "sellingPrice": "500"}	127.0.0.1	\N	2026-11-24 08:44:46.332+00
150f48d1-86b5-43df-ac38-f6dfe0bd6a8f	7e338ea8-8e4f-49dd-8cae-6da9144a1306	REPRINT_LABEL	WeighingLabel	b5db7411-0120-4cc5-9583-9ed6dfdac562	null	{"reason": "Label smudge", "labelCode": "LBL-20261124-766489", "newPrintCount": 2}	127.0.0.1	\N	2026-11-24 08:44:46.347+00
44604885-ae1d-44f1-a266-6a83118fb3a1	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	RECEIVE_DELIVERY	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "newStatus": "PARTIALLY_RECEIVED", "receiveKey": "RCV-KEY-d8b311bf-2cef-4778-b99b-06f197dccfd5", "batchNumbers": ["BATCH-20261124-8977"], "receivedBatchesCount": 1}	127.0.0.1	\N	2026-11-24 08:44:46.351+00
039911b9-ccfd-4417-b5ad-1417f67b2def	28f48706-92a3-4c64-9702-4ee33ffe0c21	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.368+00
a23b5506-1729-4246-9c8c-d7326d4a9c4b	7e338ea8-8e4f-49dd-8cae-6da9144a1306	GENERATE_LABEL	WeighingLabel	4242b3e6-b49a-4646-b8f1-30f987e327d2	null	{"weightKg": "0.75", "labelCode": "LBL-20261124-807682", "productId": "08b2af15-9c96-4586-a917-4b22899c0ef2", "unitPrice": "150", "productName": "P7 Tomato 884911", "totalAmount": "112.5"}	127.0.0.1	\N	2026-11-24 08:44:46.397+00
34b22dd3-d900-4617-a5ec-a3be9f5848f8	57fd6586-2629-4c0b-9ce7-d7bec3fe7419	VOID_LABEL	WeighingLabel	4242b3e6-b49a-4646-b8f1-30f987e327d2	{"status": "ACTIVE"}	{"reason": "Damaged item removed from weighing area", "status": "VOID"}	127.0.0.1	\N	2026-11-24 08:44:46.459+00
1007ebef-5137-460b-8e32-3bfc6da67687	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	RECEIVE_DELIVERY	PurchaseOrder	a19d3742-f1fd-4d50-a33c-d766572746a4	null	{"poNumber": "PO-20261124-4393", "newStatus": "RECEIVED", "receiveKey": "RCV-KEY-a4ab9154-7469-44c1-9912-97994459356a", "batchNumbers": ["BATCH-20261124-1462", "BATCH-20261124-6567"], "receivedBatchesCount": 2}	127.0.0.1	\N	2026-11-24 08:44:46.464+00
51b2dac7-a9f9-448e-832c-ca7085606bb6	77763a3e-2c73-4084-b5fe-98f85a7518f8	CANCEL_CHECKOUT	Sale	bf763d6c-1014-4aca-bcb8-8757a75175e2	{"status": "OPEN"}	{"status": "CANCELLED", "itemsReleased": 1}	127.0.0.1	\N	2026-11-24 08:44:46.492+00
b5801ad0-639f-45bf-9123-7eda633957ff	4724ea18-b15c-4c16-8ae5-24f8fe27731a	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.521+00
83912493-f755-4352-a5ff-c05d9fe63b15	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	EXPORT_REPORT	Report:Inventory	\N	null	{"format": "csv", "productCount": 71}	127.0.0.1	\N	2026-11-24 08:44:46.62+00
91b9b213-edd7-4adf-a6bb-591258c0ae4a	1eedfd1f-c438-4e62-bffe-17af97c0d8ea	AUTH_LOGIN_SUCCESS	User	1eedfd1f-c438-4e62-bffe-17af97c0d8ea	null	{"role": "CASHIER", "username": "cashier_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.638+00
8842b29d-7d1f-413d-bb71-3d52e424f6dd	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	EXPORT_REPORT	Report:Wastage	\N	null	{"format": "csv", "recordCount": 5}	127.0.0.1	\N	2026-11-24 08:44:46.647+00
a63415cc-31dc-4fa5-85ec-08671d99c3d3	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	STOCK_ADJUSTMENT	Product	26249704-a83b-4314-b038-20c7748caf15	null	{"type": "DECREASE", "reason": "Routine physical count adjustment", "batchId": "86cd617d-57d5-4841-81b2-4eae55a7d252", "movementId": "b4ea8004-fff4-4f44-aa16-bb350778def7", "quantityKg": "3.5"}	127.0.0.1	\N	2026-11-24 08:44:46.66+00
f21dab34-3c6c-4968-b2e5-083b05d56f85	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	EXPORT_REPORT	Report:Sales	\N	null	{"format": "csv", "recordCount": 68}	127.0.0.1	\N	2026-11-24 08:44:46.708+00
4f164f1a-2709-40d2-ba3f-11dc6f5ac7c3	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	STOCK_ADJUSTMENT	Product	26249704-a83b-4314-b038-20c7748caf15	null	{"type": "INCREASE", "reason": "Found extra unopened crates in cold room", "batchId": "ed2b9722-0541-4ba1-a04d-d35440d79323", "movementId": "f4f970bd-2f00-4d28-a448-0d85dac05680", "quantityKg": "5"}	127.0.0.1	\N	2026-11-24 08:44:46.695+00
483a1d34-06ce-4bf6-a2e4-2158879cc79a	77763a3e-2c73-4084-b5fe-98f85a7518f8	CHECKOUT_SALE	Sale	d423e341-6032-46aa-92b7-25d553fe93cf	null	{"itemCount": 2, "paymentId": "8a3415f4-8db1-4c08-828a-c88639552bf4", "saleNumber": "SALE-20261124-3642", "totalAmount": "600", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 08:44:46.798+00
3191f49d-1008-470f-90a2-fec3f72ad426	28f48706-92a3-4c64-9702-4ee33ffe0c21	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:46.904+00
5526dbfa-4a9c-4106-a85f-48754876876f	\N	AUTH_LOGIN_FAILURE	User	\N	{"reason": "Unknown user", "username": "non_existent_ghost_user_999"}	null	127.0.0.1	\N	2026-11-24 08:44:47.016+00
eec2df21-ddc4-4e73-beea-11b11b417e08	77763a3e-2c73-4084-b5fe-98f85a7518f8	CHECKOUT_SALE	Sale	c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	null	{"itemCount": 1, "paymentId": "0249320e-8f1a-4dc4-bc1b-24f2cc11abc9", "saleNumber": "SALE-20261124-2611", "totalAmount": "160", "paymentMethod": "SIMULATED"}	127.0.0.1	\N	2026-11-24 08:44:47.099+00
fd851d4f-1f1d-4d1d-9c06-4d9a104a2afa	28f48706-92a3-4c64-9702-4ee33ffe0c21	AUTH_LOGIN_FAILURE	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	{"attempts": 1, "username": "admin_test_884818"}	null	127.0.0.1	\N	2026-11-24 08:44:47.128+00
0f970fd9-c00a-453a-a3c1-7caacf91f14f	89460626-15b6-45e4-89c0-3c37b2d1884a	CHECKOUT_SALE	Sale	24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	null	{"itemCount": 1, "paymentId": "3494e0df-e0bb-4514-8d3f-83d7fa08910c", "saleNumber": "SALE-20261124-2810", "totalAmount": "80", "paymentMethod": "CASH"}	127.0.0.1	\N	2026-11-24 08:44:47.312+00
5d551fdd-aba5-43dd-b30a-e656bcfb303d	94513707-d429-4f59-a8c6-500b35981aae	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 1, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.311+00
ed269e73-95c7-4db8-8f4f-e6cd30772f5f	94513707-d429-4f59-a8c6-500b35981aae	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 2, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.4+00
0391b5c8-1bb9-453d-8b85-1e6207bdf649	94513707-d429-4f59-a8c6-500b35981aae	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 3, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.509+00
c505173a-d452-4892-9955-ddbf04ee6ac6	94513707-d429-4f59-a8c6-500b35981aae	AUTH_LOGIN_FAILURE	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 4, "username": "lock_test_1795509887135"}	null	127.0.0.1	\N	2026-11-24 08:44:47.609+00
d0e7fca4-1528-4cc9-8db2-ff95f0bc3eae	94513707-d429-4f59-a8c6-500b35981aae	AUTH_ACCOUNT_LOCKED	User	94513707-d429-4f59-a8c6-500b35981aae	{"attempts": 5, "username": "lock_test_1795509887135", "lockedUntil": "2026-11-24T08:59:47.650Z"}	null	127.0.0.1	\N	2026-11-24 08:44:47.747+00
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
6cc6128e-9732-4fae-9f32-dbf9c57c5c61	4724ea18-b15c-4c16-8ae5-24f8fe27731a	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:48.552+00
a0c0e6e7-94e6-413b-9d86-d8ebbc39c39f	4724ea18-b15c-4c16-8ae5-24f8fe27731a	AUTH_LOGOUT	Session	\N	null	null	127.0.0.1	\N	2026-11-24 08:44:48.575+00
d3a84480-6e2d-476c-8b49-48b3dd4cf4e0	28f48706-92a3-4c64-9702-4ee33ffe0c21	USER_SESSIONS_REVOKED	Session	65983ce4-14fa-49f3-a42e-0519b532e589	null	{"revokedSessionCount": 1}	127.0.0.1	\N	2026-11-24 08:44:48.723+00
fc43a88b-1853-4f6d-9297-f1df52fbdb66	28f48706-92a3-4c64-9702-4ee33ffe0c21	USER_DEACTIVATE	User	65983ce4-14fa-49f3-a42e-0519b532e589	{"isActive": true}	{"isActive": false}	127.0.0.1	\N	2026-11-24 08:44:48.726+00
024b2e82-dd78-466d-953b-86876ea25e4e	28f48706-92a3-4c64-9702-4ee33ffe0c21	AUTH_LOGIN_SUCCESS	User	28f48706-92a3-4c64-9702-4ee33ffe0c21	null	{"role": "ADMIN", "username": "admin_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:48.823+00
d7a9a0db-0c85-4097-a393-c6473835d95d	4724ea18-b15c-4c16-8ae5-24f8fe27731a	AUTH_PASSWORD_CHANGE	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	null	127.0.0.1	\N	2026-11-24 08:44:49.126+00
bcc429ff-6558-4a97-8426-53b4c58bb087	4724ea18-b15c-4c16-8ae5-24f8fe27731a	AUTH_LOGIN_SUCCESS	User	4724ea18-b15c-4c16-8ae5-24f8fe27731a	null	{"role": "WEIGHER", "username": "weigher_test_884818"}	127.0.0.1	\N	2026-11-24 08:44:49.224+00
f1877151-2248-47bd-938b-6a3d9f7007c3	636364c2-8fdb-47cb-a19f-331d0320e7a0	TEST_ACTION	TestEntity	636364c2-8fdb-47cb-a19f-331d0320e7a0	\N	\N	\N	\N	2026-11-24 08:58:33.736+00
2bf549a9-8353-4a2d-a059-558d6142d099	e05d1e06-cc2b-4439-bd79-e345de2ead45	AUTH_LOGIN_SUCCESS	User	e05d1e06-cc2b-4439-bd79-e345de2ead45	null	{"role": "ADMIN", "username": "admin"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 09:03:26.81+00
289d9dee-8d47-4cfc-991d-78bc4bd9d838	e05d1e06-cc2b-4439-bd79-e345de2ead45	RUN_FORECAST	ForecastRun	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	null	{"runDate": "2026-11-24", "modelVersion": "v1.0.0-lgb", "productsCount": 72}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 09:08:38.783+00
\.


--
-- Data for Name: Category; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Category" (id, name, description, "isActive", "createdAt", "updatedAt") FROM stdin;
596e2cce-f3af-45ff-b1ce-b6da15221462	Test Cat d4395e8f	Category for database constraint tests	t	2026-10-19 04:26:02.653+00	2026-10-19 04:26:02.653+00
22108f8d-6473-488c-8df2-c02817e07caa	Test Cat a1363ee3	Category for database constraint tests	t	2026-10-19 04:28:21.366+00	2026-10-19 04:28:21.366+00
eca4670c-8d44-4f45-9624-6f6e15dc9bab	Test Cat 62dcea67	Category for database constraint tests	t	2026-10-20 04:01:52.383+00	2026-10-20 04:01:52.383+00
b7984ffe-8662-4207-8a30-53bd2b1f5106	Test Cat 5f61d05a	Category for database constraint tests	t	2026-10-20 04:03:40.327+00	2026-10-20 04:03:40.327+00
0c5f8485-bd52-4773-95c8-743198924a2c	Leafy Greens	Fresh culinary and traditional green leaves	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
f8940bc9-2c9e-45a4-9326-4d0bf1f29cc9	Nightshades	Tomatoes, brinjals, and peppers	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
b7728d48-91ba-4643-b7c7-b48bd820bb7a	Root Vegetables	Underground tubers and root crops	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
f7ec6c8a-2521-4a12-a01b-b200b344d8fd	Cruciferous	Cabbages, cauliflower, and knol khol	t	2026-10-19 04:25:05.006+00	2026-10-20 05:17:54.745+00
4d504997-3b40-444f-8558-74c0eff222ab	Test Cat afd951c8	Category for database constraint tests	t	2026-10-20 05:35:52.866+00	2026-10-20 05:35:52.866+00
69e5038a-411a-48bd-acc4-a4ae13a3a323	Leafy Vegetables 86039	Fresh organic greens	t	2026-11-23 10:11:26.401+00	2026-11-23 10:11:26.401+00
1a727af5-195b-47a3-8f16-56770a3a7b07	Nightshades Test 86500	\N	t	2026-11-23 10:11:26.5+00	2026-11-23 10:11:26.5+00
0fcf3e3e-ef61-4928-bb40-008ddfdc671e	Leafy Vegetables 35651	Fresh organic greens	t	2026-11-23 10:12:15.986+00	2026-11-23 10:12:15.986+00
9255033b-d54e-4012-ba12-03798d0f8959	Nightshades Test 36076	\N	t	2026-11-23 10:12:16.077+00	2026-11-23 10:12:16.077+00
0129daed-f2d3-4b48-bd8f-145ce8feedf2	Test Cat 81d08997	Category for database constraint tests	t	2026-11-23 10:12:36.052+00	2026-11-23 10:12:36.052+00
90bb1e68-24c7-4d10-8ed0-8f5c86472b03	Leafy Vegetables 61197	Fresh organic greens	t	2026-11-23 10:12:42.153+00	2026-11-23 10:12:42.153+00
7de00cce-8722-452a-b7a8-7502ffa77267	Nightshades Test 62337	\N	t	2026-11-23 10:12:42.344+00	2026-11-23 10:12:42.344+00
2af870b9-ff68-468d-9016-7842af498b61	Test Cat ad13d22a	Category for database constraint tests	t	2026-11-23 11:47:43.338+00	2026-11-23 11:47:43.338+00
07f7dcd7-1d86-4dfb-b38f-9b88ca9bf6ae	Leafy Vegetables 79849	Fresh organic greens	t	2026-11-23 11:48:00.666+00	2026-11-23 11:48:00.666+00
9345da51-c46f-4cd5-b08b-e0de57da21ab	Nightshades Test 80839	\N	t	2026-11-23 11:48:00.841+00	2026-11-23 11:48:00.841+00
2b0d0425-5a51-4325-9bc8-11241a8b48ee	Test Cat df02ae0d	Category for database constraint tests	t	2026-11-23 12:01:42.451+00	2026-11-23 12:01:42.451+00
48a5fef8-96c5-42ae-b52e-6fbf288566d2	P6 Cat 320055	Category for Phase 6 tests	t	2026-11-23 12:02:00.397+00	2026-11-23 12:02:00.397+00
cc630f33-5a57-4080-8d96-0ff501120d74	Leafy Vegetables 19549	Fresh organic greens	t	2026-11-23 12:02:00.596+00	2026-11-23 12:02:00.596+00
9b61ed1c-3467-405d-ad4b-aa014e891ac5	Nightshades Test 20838	\N	t	2026-11-23 12:02:00.84+00	2026-11-23 12:02:00.84+00
359b6742-28fc-4e7a-9446-4cf9289706f8	Test Cat 54be890c	Category for database constraint tests	t	2026-11-23 12:32:08.033+00	2026-11-23 12:32:08.033+00
bbd7ba57-3df2-43ea-97f8-ca8eba789987	P7 Cat 147292	\N	t	2026-11-23 12:32:27.809+00	2026-11-23 12:32:27.809+00
1d09aea3-7daf-45bd-a9fe-a1967b6afe22	P6 Cat 147297	Category for Phase 6 tests	t	2026-11-23 12:32:27.82+00	2026-11-23 12:32:27.82+00
ef7cfa21-d403-400a-899a-715b128cd3da	Leafy Vegetables 46839	Fresh organic greens	t	2026-11-23 12:32:28.016+00	2026-11-23 12:32:28.016+00
debcaaa3-3389-43a0-b006-9babc2b07635	Nightshades Test 48436	\N	t	2026-11-23 12:32:28.438+00	2026-11-23 12:32:28.438+00
1dc7f9d2-7766-47ed-9b3d-4f46e99143c5	Test Cat 3f53a2b6	Category for database constraint tests	t	2026-11-23 12:45:51.436+00	2026-11-23 12:45:51.436+00
4fcc3d4f-5444-40ac-bf2d-409b6ce4c1c2	P8 Cat 490624	\N	t	2026-11-23 13:11:30.907+00	2026-11-23 13:11:30.907+00
989aa3c5-9b15-4c8b-b830-bd5a5899fd08	P8 Cat 548153	\N	t	2026-11-23 13:12:28.384+00	2026-11-23 13:12:28.384+00
129f5b33-fc00-4bd9-b0ba-04d5a6fc16a5	Test Cat 7bd5cd72	Category for database constraint tests	t	2026-11-23 13:12:49.382+00	2026-11-23 13:12:49.382+00
90b5d1ee-25c7-47a5-98f9-9fd27f96d87f	P6 Cat 578952	Category for Phase 6 tests	t	2026-11-23 13:12:59.452+00	2026-11-23 13:12:59.452+00
18750ae6-6148-4601-b361-dd1156be42bd	P8 Cat 578950	\N	t	2026-11-23 13:12:59.454+00	2026-11-23 13:12:59.454+00
d0997464-bab6-4386-8aa9-7e2b7bf77286	P7 Cat 578933	\N	t	2026-11-23 13:12:59.461+00	2026-11-23 13:12:59.461+00
43d43be8-76b3-4c27-9245-5c0ead3ad87a	Leafy Vegetables 78351	Fresh organic greens	t	2026-11-23 13:12:59.729+00	2026-11-23 13:12:59.729+00
4d6e73bf-5178-4a45-9a30-d1cd6680f264	Nightshades Test 80030	\N	t	2026-11-23 13:13:00.033+00	2026-11-23 13:13:00.033+00
a859925a-0a12-4fc7-a75f-619cf123f456	P8 Cat 965335	\N	t	2026-11-23 13:36:05.601+00	2026-11-23 13:36:05.601+00
1d9f06d6-c427-4892-a6d6-e287f19cec58	P8 Cat 001644	\N	t	2026-11-23 13:53:21.783+00	2026-11-23 13:53:21.783+00
81ef47a1-f5bd-4333-addd-692926c5a536	P9 Cat 434558	\N	t	2026-11-24 06:57:14.717+00	2026-11-24 06:57:14.717+00
0829008b-5a48-45e8-8d49-a96be8f567a4	Test Cat 883e6077	Category for database constraint tests	t	2026-11-24 06:57:29.561+00	2026-11-24 06:57:29.561+00
fe25d46d-e0f8-4958-870a-f69e3983fdd5	P6 Cat 457743	Category for Phase 6 tests	t	2026-11-24 06:57:38.063+00	2026-11-24 06:57:38.063+00
d1693a8f-fb9c-4702-8c99-c3a9abe5fc60	P9 Cat 457708	\N	t	2026-11-24 06:57:38.075+00	2026-11-24 06:57:38.075+00
5407141c-5d01-4a9b-bfbc-7786d8f8ddb5	P7 Cat 457657	\N	t	2026-11-24 06:57:38.077+00	2026-11-24 06:57:38.077+00
5486c262-4491-400b-bd12-2c15e244e432	P8 Cat 457847	\N	t	2026-11-24 06:57:38.16+00	2026-11-24 06:57:38.16+00
c2cf411e-9cca-4c69-8da7-b09d549d2c2d	Leafy Vegetables 57290	Fresh organic greens	t	2026-11-24 06:57:38.24+00	2026-11-24 06:57:38.24+00
7a621d6c-76a3-4981-9724-7c638538a711	Nightshades Test 58511	\N	t	2026-11-24 06:57:38.513+00	2026-11-24 06:57:38.513+00
d5e53083-4bcb-46cb-a85e-901fd9f98caa	Test Cat 236d8561	Category for database constraint tests	t	2026-11-24 07:07:16.75+00	2026-11-24 07:07:16.75+00
4da93ed9-ef0b-4bf0-b1ee-98c7ece1be36	P7 Cat 056896	\N	t	2026-11-24 07:07:37.456+00	2026-11-24 07:07:37.456+00
ec36aa2b-0613-40d6-b715-0ad83b4b1dbb	P8 Cat 057045	\N	t	2026-11-24 07:07:37.528+00	2026-11-24 07:07:37.528+00
38ed95e7-1928-41f2-ad13-206dc292bf45	P9 Cat 057140	\N	t	2026-11-24 07:07:37.547+00	2026-11-24 07:07:37.547+00
b6db444c-02d2-40e7-a2e3-0bad9656b735	P6 Cat 057207	Category for Phase 6 tests	t	2026-11-24 07:07:37.554+00	2026-11-24 07:07:37.554+00
66e6ebb8-6ee4-4664-a50c-3f019f5a3e87	Leafy Vegetables 56546	Fresh organic greens	t	2026-11-24 07:07:37.644+00	2026-11-24 07:07:37.644+00
988e0c6f-326a-4054-8032-67a560cb7d3b	Nightshades Test 57935	\N	t	2026-11-24 07:07:37.937+00	2026-11-24 07:07:37.937+00
749b73b8-dede-4de6-acd7-8e3d22fdda32	P9 Cat 149815	\N	t	2026-11-24 07:09:10.262+00	2026-11-24 07:09:10.262+00
8494b130-c3c0-465f-aa3b-5cfd0c2edd65	P6 Cat 149920	Category for Phase 6 tests	t	2026-11-24 07:09:10.283+00	2026-11-24 07:09:10.283+00
ed34fc9d-74ad-4fee-b75c-ed167a00c5a9	P7 Cat 149850	\N	t	2026-11-24 07:09:10.317+00	2026-11-24 07:09:10.317+00
e7e5c200-908c-4341-a628-c57c69187bef	P8 Cat 149938	\N	t	2026-11-24 07:09:10.317+00	2026-11-24 07:09:10.317+00
d8a12ba9-1587-4890-9c77-48c512b18fb0	Leafy Vegetables 49411	Fresh organic greens	t	2026-11-24 07:09:10.479+00	2026-11-24 07:09:10.479+00
e5ea6d9a-8719-4054-9ddc-888c81219f55	Nightshades Test 50774	\N	t	2026-11-24 07:09:10.776+00	2026-11-24 07:09:10.776+00
da0c29c4-cfa4-4c1d-a7b4-689b174552fc	Test Cat 3c8e7990	Category for database constraint tests	t	2026-11-24 08:37:56.571+00	2026-11-24 08:37:56.571+00
d07435c6-c39c-462b-b63a-373a25f82423	Test Cat 05cbc7e7	Category for database constraint tests	t	2026-11-24 08:44:25.049+00	2026-11-24 08:44:25.049+00
84de9b9b-3869-427f-9645-5884adbcde8e	P6 Cat 884793	Category for Phase 6 tests	t	2026-11-24 08:44:45.428+00	2026-11-24 08:44:45.428+00
7c59286a-7fa7-4c93-8ed7-de04337c7a30	P7 Cat 884911	\N	t	2026-11-24 08:44:45.443+00	2026-11-24 08:44:45.443+00
4abdaede-2da3-4caf-90a1-096fc5752d33	P9 Cat 884830	\N	t	2026-11-24 08:44:45.459+00	2026-11-24 08:44:45.459+00
297ebd53-05dc-4369-bcae-5987d791346f	P8 Cat 885033	\N	t	2026-11-24 08:44:45.474+00	2026-11-24 08:44:45.474+00
d193d9da-e72c-4717-b666-f8c8b4ad319c	Leafy Vegetables 84299	Fresh organic greens	t	2026-11-24 08:44:45.62+00	2026-11-24 08:44:45.62+00
c434a792-3aa1-4dc4-808e-833ca7b6f358	Nightshades Test 85940	\N	t	2026-11-24 08:44:45.942+00	2026-11-24 08:44:45.942+00
f8fe1561-6c59-41c1-b448-638ed2c16885	Test Cat 27726db9	Category for database constraint tests	t	2026-11-24 08:58:33.435+00	2026-11-24 08:58:33.435+00
\.


--
-- Data for Name: ForecastResult; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."ForecastResult" (id, "forecastRunId", "productId", "targetDate", "forecastedQtyKg", "lowerBoundKg", "upperBoundKg", "actualQtyKg", "createdAt") FROM stdin;
066ac064-3467-4b6b-ab1d-4a8286710bff	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	c4341c35-12ce-40b4-81a8-f3bc0803429d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.526+00
41c1a418-3a20-4c64-8442-41b582308c80	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	147f2301-d63c-43e6-9df4-e12dec5b882d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.528+00
fbdf7cdc-eebe-42d3-8bc8-d0c9d1be71c7	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	2be5f376-d6e9-4bff-b759-b5163bdbba55	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.529+00
de3ea04d-8498-4514-98b8-a03fb7639c40	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.53+00
0e4ca9d0-96b9-4e9d-8c8a-1f97c62bab91	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	60119f57-956d-4939-a905-2a508fb67d4b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.53+00
83d86863-1e6a-4b9a-920c-2754d02cfdf3	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.532+00
0ada5b2d-1574-4e1d-84e0-91919ecf03a5	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	4f9091c3-b983-463a-b5df-97b464cf521a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.533+00
29dd74d8-7233-47e7-8089-245043335071	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.535+00
3e9862a6-0ee3-4014-b41b-6314ef38531b	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.536+00
66803426-6d21-4a40-9e6b-2b8368d53f88	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.537+00
81889d37-2500-41d4-af58-6963b3c95550	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	72e104d5-2588-4e8b-a8f7-30104f7d21e9	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.537+00
20dd376b-f86f-449f-bc22-57edb3f19161	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	aa24db18-19b9-4ac6-acfc-e5db33401e56	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.538+00
315eecc8-3457-431c-a67f-3349eb59f0f1	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.539+00
f05bdf9a-06ba-4632-afbb-12e74e42b7a0	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	3c80c1ba-3f80-4b58-9817-d712f9b588e6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.54+00
6c72c51c-f5ce-4599-83cb-604455976379	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	5e4c9496-43e1-4c57-b20d-408f668c5242	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.541+00
66f52b99-c8ab-42a3-be10-bc5ca2e76eeb	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.542+00
8f705f03-b23e-48f4-a9d3-c8fc2c681e1a	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	03fc7292-09b2-430f-8574-7c38040e8063	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.543+00
d8b7a3b6-ef64-4841-9a72-de80f127d058	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	cc070c79-33e2-45c5-871e-f6659dc8be3c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.544+00
b7271128-3c0e-4d70-9799-a41eb3cadf57	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	16344194-169a-4f14-95a5-63be91541230	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.545+00
9c0a08bb-c5e3-4f9b-b30f-e20e763ad557	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.546+00
2eea6c19-c51b-42ba-8a39-1aeb0b9d6f11	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.547+00
33e3bd1b-10b2-465e-a6ee-b1e0a8fd6439	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.547+00
541172dd-a143-4742-8d3b-96bccb725575	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	9a5f97d0-dacf-48a6-a994-ffd47d96893c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.55+00
c43ba4d5-93c4-45e8-9920-043b5725e04f	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.552+00
bc975056-9497-480e-9fb9-1a3e7f4ccdcb	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	7a92c754-f5b1-4824-b2b0-3818d46f22de	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.554+00
1b78d6ae-7727-43b9-8125-ddf41d965509	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	c3ba89b1-9590-4295-87a5-e388ea0d5c62	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.555+00
d2e0f8a6-fb20-4659-b682-84b42dba8b25	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	2113f82c-0af1-4663-ae16-5d5c83a9f450	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.557+00
62828d2c-dae8-4ba7-9dcf-df516d663345	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.558+00
aaf886ba-ec93-43dd-b9da-f2425f89025a	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	2898669f-4bfe-41f9-881b-55f5b851d907	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.559+00
7258f15e-64ff-40c8-918d-dcb2d461d764	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.56+00
a3d4522d-3bbf-477c-84ca-31fc975c6604	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	6a16be39-bcc8-4430-811f-bbb4851e563a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.561+00
930f7110-791c-416b-b46d-2fcb83cb083a	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	1516be35-2b79-4b72-85f9-692cdf9cf7bf	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.563+00
bd6974e8-701b-4be3-8c57-b92573ea1003	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	066fc851-150d-49ea-b17a-6935385ccf1a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.565+00
882aaf86-d720-4050-a0f2-6fa9ca834257	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	b2738904-fa50-4000-a77d-166cf95da78c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.567+00
aa382768-2c09-47f3-973f-aae9b5afbbdf	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.57+00
1709fd17-876f-4a53-aa1e-ad6343d87d4e	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.572+00
0ab8f685-1497-4a8a-addb-9fba1ca2a394	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	6f0f8880-8fb7-4462-8f41-873f4377275b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.574+00
94168214-17f3-4566-98b9-40046eaeb9a8	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.575+00
bf5dd78f-caaf-44cc-a5fe-5a8e0896a2f5	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	8b327643-ef88-43ee-97fb-93a2f4172324	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.576+00
39b40add-5868-45ce-b7db-2fa9128e8504	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	0235b4b3-cf99-4745-b690-c68aeb19bb52	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.577+00
20cc4a0b-c46a-41c2-8a1b-fe6c9202d812	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	8bda3333-4bc8-452f-829e-f8769ed80eed	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.579+00
e28e008c-b11a-468e-a00a-d2cbffeaa35c	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	176b0120-49bb-4977-ab1a-4d49a8fe3db3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.58+00
8a53cf32-6d3a-4744-9f27-5596b5b6eab1	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	21730971-8a3c-41d0-a5bc-beda17715bcc	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.581+00
da337f05-769d-41d9-a79e-28ee732d4f4e	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.582+00
d15a0755-0db4-4394-8fb9-488c59c4903b	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	c8b1d428-2ea1-4755-8233-63ccf030e3ab	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.583+00
5aa9a00a-ee75-4158-890a-3998fbc9ba2d	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.585+00
c7395c5b-49c1-4ea8-9bd2-7bf17521d546	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	5c0e9964-227e-49c2-a368-512e248625a3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.586+00
77098a8f-fa4b-40af-9675-380423e8ed6a	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	8b007852-3c45-46ba-92e7-56f3d29ba3be	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.587+00
d3199167-20e5-4ab9-b2d5-db5197af6011	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.588+00
95e860db-1c8b-4221-9bbf-5e2534881583	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	493553d9-69b8-4a81-b12d-cb024d808aee	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.589+00
e6fc5634-5b79-4b85-aedc-5fdc8b2f94db	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.59+00
30f18ddb-3dbc-47d5-a2f4-28d33fea5255	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	fca83208-dd55-4a48-9980-5f597e991833	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.591+00
dc2dbf6f-89c5-47dd-a179-d7e679e7322a	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	f77c5af5-f522-4197-a739-ce8f049a4d2b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.591+00
b181d845-e9d2-4f95-bcdb-997a4c51f61d	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	1a35c647-0e43-48f9-8426-efd613c41818	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.592+00
38b29c3b-cd69-406a-a565-73b22738f74c	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.593+00
1d7cd465-8913-47a5-b04c-53c41b4d2c72	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	6a315cd7-ee48-47d0-9dba-79801fb449c6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.594+00
e798176f-0176-49cd-9f58-e3fc0ec02d4d	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	6f145480-3e1f-474e-bf9c-226da5aa9bbe	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.595+00
458c9a2e-d7bd-42cb-bd91-8138a1a8cbf3	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	a806303a-65c2-4ac2-9949-a559fdcd5ac1	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.596+00
729fcdd0-572b-4107-8710-8520a2511686	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	22412303-c3cf-4379-8c2e-6f787b1cbc74	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.598+00
11b7880b-fce1-44bd-b2e7-2f95cfb5efd9	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	81a36031-8624-4fc4-815e-4f018db192ca	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.6+00
93fff134-f852-4a45-9ff6-02fa45e07755	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	73576e5a-d68a-4d5f-b155-a46f17b5db82	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.602+00
e697ee15-a941-4d2d-ac9b-a008c2f2b531	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	548a97e6-a3a6-492d-bccf-310752b48feb	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.603+00
e29afeb9-d3dc-4874-adb9-46173dadefa8	abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:41:35.605+00
9415f2ac-542c-46d4-bf4d-9c79008315f2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	c4341c35-12ce-40b4-81a8-f3bc0803429d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.712+00
6e6881f6-5c5b-40f7-bbfb-20b5efbf1650	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	147f2301-d63c-43e6-9df4-e12dec5b882d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.718+00
1daa083a-9a00-4a26-9e62-cd6a3ea37f49	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	2be5f376-d6e9-4bff-b759-b5163bdbba55	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.723+00
072cd6bd-9f98-48a3-9449-982b5d4b6fb8	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.73+00
d224cbcb-6176-4f20-82a3-46f8004d5cef	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	60119f57-956d-4939-a905-2a508fb67d4b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.746+00
29d93b71-0588-4e63-a1bd-03070a79abd9	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.75+00
2b1ae65d-4057-4b84-aa75-4219d05e13ee	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	4f9091c3-b983-463a-b5df-97b464cf521a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.762+00
7f459652-5569-4ea3-b384-4c6157f38b91	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.775+00
9a49d508-4db5-494e-b650-b7f10ec89709	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.779+00
a71e6d0e-e6fd-4c4d-b013-76a5b0fa52b2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.781+00
d1648da0-daeb-4041-900d-f1b04867578c	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	72e104d5-2588-4e8b-a8f7-30104f7d21e9	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.798+00
6a2e62e5-b474-41da-ad15-c36758e9257e	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	aa24db18-19b9-4ac6-acfc-e5db33401e56	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.806+00
de38b829-296f-4c55-9b7c-47911252266a	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.813+00
5d8847ab-06be-443c-908f-7dd7e0ea7d68	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	3c80c1ba-3f80-4b58-9817-d712f9b588e6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.818+00
f31d38d5-0f61-47a0-81b5-6db93309197b	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	5e4c9496-43e1-4c57-b20d-408f668c5242	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.826+00
45957917-5014-49ae-a663-f93119ea47db	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.834+00
7c41a9d8-ff4f-43d1-8381-294a27091f84	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	03fc7292-09b2-430f-8574-7c38040e8063	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.838+00
b35b227e-feed-4b6c-a8c2-f9546c8cf829	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	cc070c79-33e2-45c5-871e-f6659dc8be3c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.841+00
d986c194-cd65-4a44-afaf-13289551f8d7	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	16344194-169a-4f14-95a5-63be91541230	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.847+00
47e27265-90da-4a6d-aa3c-26bb1f565cde	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.854+00
7703c91c-81aa-4665-a6d0-71b9557788ca	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.857+00
a6d8b18b-ccc6-413e-ae56-6fb227bd9163	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.863+00
725c529e-9b74-4fbf-8273-ff580889541d	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	9a5f97d0-dacf-48a6-a994-ffd47d96893c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.871+00
d4b70043-c13a-4046-9a90-cbe1c6bfdecc	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.876+00
4f2c1973-caef-452a-8401-cf99badf126b	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	7a92c754-f5b1-4824-b2b0-3818d46f22de	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.881+00
be082af2-5531-4daf-a88d-03ecbdc205b0	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	26249704-a83b-4314-b038-20c7748caf15	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.884+00
bba0668c-bbcd-4352-a4e9-e1a4346da0a3	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	c3ba89b1-9590-4295-87a5-e388ea0d5c62	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.887+00
20d4fc22-a2b1-46bb-9f44-b174a54e6d9d	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	2113f82c-0af1-4663-ae16-5d5c83a9f450	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.891+00
3c659c22-ab0d-4ff1-901c-d4469fbe606d	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.895+00
47266244-1d23-4c2c-bd91-78c212dc37ba	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	2898669f-4bfe-41f9-881b-55f5b851d907	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.901+00
547a86bc-6083-472b-86ea-e7fcf9e5cee6	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.907+00
f53633a6-2776-430d-8ea9-d891d214e890	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	6a16be39-bcc8-4430-811f-bbb4851e563a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.912+00
f2d17763-384b-428e-94ab-5c6119181b40	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	608f70ab-eb0d-4157-ac30-23aefc21dedd	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.917+00
0f278f67-ae6c-4d77-97cd-7d19bbad9f65	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	1516be35-2b79-4b72-85f9-692cdf9cf7bf	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.923+00
88cf2f85-ec15-46e3-843c-0d950f19f7b2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	066fc851-150d-49ea-b17a-6935385ccf1a	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.928+00
1f095514-e509-4329-aa9f-d99c6d3bc8be	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	b2738904-fa50-4000-a77d-166cf95da78c	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.931+00
e0afca63-c4f3-4a6c-ab32-b71275721806	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.934+00
77ead832-c6e8-4d15-ab87-05cfe063473d	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.937+00
89131c40-b94c-4002-b0d2-166649cc133b	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	08b2af15-9c96-4586-a917-4b22899c0ef2	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.94+00
e408f43d-79cf-427b-8113-a497c958dca5	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	6f0f8880-8fb7-4462-8f41-873f4377275b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.942+00
af53b577-5e3b-43fa-8383-c46f58033875	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.945+00
46e57da8-9f54-42a3-b77d-1313773e7c11	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	8b327643-ef88-43ee-97fb-93a2f4172324	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.948+00
444150b4-f144-42fa-9eca-9ee97dc25827	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	0235b4b3-cf99-4745-b690-c68aeb19bb52	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.953+00
ce426062-0f60-4300-80b2-c4af2992f98b	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	8bda3333-4bc8-452f-829e-f8769ed80eed	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.956+00
9141fe69-dbed-4b2a-a686-d0741755d1f1	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	176b0120-49bb-4977-ab1a-4d49a8fe3db3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.959+00
5eea0ff4-1376-4d9d-8fd5-36336b18b65e	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	21730971-8a3c-41d0-a5bc-beda17715bcc	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.962+00
8e6b5865-c8bf-429d-81e5-ef7736cf97d2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	90045f86-ed8d-41b8-85c2-93f330968f8b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.965+00
ee6dfa53-a2e3-47c4-a120-374e3484e58a	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.971+00
e4f7343c-c03b-4abc-8b3d-43ef1b330fbd	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	c8b1d428-2ea1-4755-8233-63ccf030e3ab	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.975+00
fa982c41-5362-4f85-9821-1f8f0d3736b2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.977+00
c6464dbb-b1a2-40b1-88e0-87b10c264dd6	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	5c0e9964-227e-49c2-a368-512e248625a3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.981+00
0bf82046-31c1-4675-8b0a-2633b15367d8	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	8b007852-3c45-46ba-92e7-56f3d29ba3be	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.985+00
312d4498-91f9-4fd6-86b2-68a2456798bb	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.991+00
0ba9f08f-c71d-42fb-ab64-1bdeb6c4259b	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.995+00
bacaf2ab-ad78-4233-91da-a7ffd1678537	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	493553d9-69b8-4a81-b12d-cb024d808aee	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:45.997+00
69096fd4-cc23-490a-a214-acc03c1bcc2e	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46+00
563bc762-0856-4942-92bc-7c73cbb444a2	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	fca83208-dd55-4a48-9980-5f597e991833	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.006+00
641dc269-f82e-4b72-ae8d-b080b57202c3	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	f77c5af5-f522-4197-a739-ce8f049a4d2b	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.009+00
7be601f4-b1e0-4de6-b3f2-5aa782892f18	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	1a35c647-0e43-48f9-8426-efd613c41818	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.012+00
c892a972-38f9-46e1-a345-bb914a913563	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.015+00
154d73fe-f7fa-4da1-a037-364c86f4fd8a	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	6a315cd7-ee48-47d0-9dba-79801fb449c6	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.018+00
c1db6414-3376-434b-a3fe-ddc358b64b13	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	6f145480-3e1f-474e-bf9c-226da5aa9bbe	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.021+00
e35a70a2-0920-4edb-ad26-63bfe55dd8e9	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	a806303a-65c2-4ac2-9949-a559fdcd5ac1	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.024+00
5072826e-b705-4dfd-a31c-bb3683ac45d5	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	22412303-c3cf-4379-8c2e-6f787b1cbc74	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.027+00
262d6cbb-6bb5-4b49-9aba-e72e5ef6b571	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	81a36031-8624-4fc4-815e-4f018db192ca	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.03+00
57a0392b-c5f8-443d-9729-4ce14d32f20e	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.032+00
89ffd8a8-9190-42ac-b153-787d2494ba86	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	73576e5a-d68a-4d5f-b155-a46f17b5db82	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.036+00
7d41b487-41fd-4c0f-8823-eb41bd50851e	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	548a97e6-a3a6-492d-bccf-310752b48feb	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.04+00
83e3e67e-a092-48be-b4f2-c1ef6075c78f	1d71c9f0-1406-4be7-865d-5a7db17b1cb6	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2025-12-10 00:00:00+00	15.000	10.000	20.000	\N	2026-11-24 08:44:46.042+00
622b9526-36d9-4a2e-b734-76d7ad726f25	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	c4341c35-12ce-40b4-81a8-f3bc0803429d	2026-11-24 00:00:00+00	22.191	14.482	29.900	\N	2026-11-24 09:08:38.631+00
e81de85e-cc62-47d5-b160-c9fb47e4540d	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	147f2301-d63c-43e6-9df4-e12dec5b882d	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.637+00
a2956ea1-1430-4c16-a876-fe1403eab80d	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	2be5f376-d6e9-4bff-b759-b5163bdbba55	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.64+00
d20f7c94-0548-4902-a542-71eb22a5b400	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.643+00
c7bf8431-a62a-4956-9b31-0a6b5466c7f5	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	60119f57-956d-4939-a905-2a508fb67d4b	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.646+00
599cbf69-1ac7-403b-9d39-48f7324c7b84	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.649+00
6e60ceb5-8d4d-454a-8cbe-cac022eaac66	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5ec124ef-b169-43f4-8b32-9b9f5d284c2e	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.652+00
1a711d60-8359-4155-8ffb-e95a27dd3702	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	4f9091c3-b983-463a-b5df-97b464cf521a	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.655+00
16fefac0-44d5-42d6-b9f2-c36430684f7f	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.658+00
36a49a95-8f3e-4091-93c8-4fca7079c534	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.66+00
3e6a8dd7-8e65-495a-8065-8c9d3eee4f59	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.662+00
0008b428-2875-43c8-845a-fa7b4191a3af	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	72e104d5-2588-4e8b-a8f7-30104f7d21e9	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.665+00
7abf8829-5160-4b70-be51-049ebff901fc	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	aa24db18-19b9-4ac6-acfc-e5db33401e56	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.666+00
19bf28ee-f242-42e5-8ed8-50d0481b0b36	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.669+00
49cbf9a8-78ba-42b0-befd-5da535dda57a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	3c80c1ba-3f80-4b58-9817-d712f9b588e6	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.672+00
5bd5c3a6-79a0-42cf-9fa2-85bf2c47248a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5e4c9496-43e1-4c57-b20d-408f668c5242	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.674+00
b9d924dd-bedb-4810-ad0a-6ff3cdecb40c	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.677+00
356ab901-9171-4ca7-8671-a63c82f518df	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	03fc7292-09b2-430f-8574-7c38040e8063	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.679+00
65b84d48-593a-4117-a887-23d40e3a3d45	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	cc070c79-33e2-45c5-871e-f6659dc8be3c	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.681+00
ab59aa98-c81e-4d3d-85ca-a2875fced37e	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	74d458ce-6163-4fca-a909-ffa5cb0382d1	2026-11-24 00:00:00+00	41.386	33.677	49.095	\N	2026-11-24 09:08:38.684+00
20023e3e-17ff-49c5-b5f2-5f15e65ae99a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	16344194-169a-4f14-95a5-63be91541230	2026-11-24 00:00:00+00	41.632	33.923	49.341	\N	2026-11-24 09:08:38.687+00
c0cd94c8-235e-4f36-bbec-5845364faf49	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.69+00
714dfe10-9245-47e4-8acb-c628ded46fe4	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.692+00
9ef6c2d9-89c6-4651-b817-6dfa041b8f02	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.695+00
5e8bdcc0-904e-442b-89c2-c8b07c7efc21	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	9a5f97d0-dacf-48a6-a994-ffd47d96893c	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.697+00
4f88e3ef-8d12-4c8a-98c8-be097f86b2da	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.7+00
c5ede151-fa56-4e6c-9e12-c2cc3330fdf8	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	7a92c754-f5b1-4824-b2b0-3818d46f22de	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.703+00
9058219b-992a-47d7-908f-b76555979f7a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	26249704-a83b-4314-b038-20c7748caf15	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.705+00
ed32eb62-3e99-498a-b7e9-d680c3a0156d	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	c3ba89b1-9590-4295-87a5-e388ea0d5c62	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.707+00
efab14cb-584a-4c6c-9941-cd5a217a336e	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	2113f82c-0af1-4663-ae16-5d5c83a9f450	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.71+00
61829e27-0575-431c-9dc9-3f1bca6365b9	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.712+00
6b818c49-1143-4031-bdbf-50f589c6f52d	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	2898669f-4bfe-41f9-881b-55f5b851d907	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.714+00
db2fd2d4-4503-45de-b88c-83d54d49bff1	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.716+00
698c4e20-baef-423a-8de3-fb806d2fa329	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	6a16be39-bcc8-4430-811f-bbb4851e563a	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.719+00
cd079f39-f3b1-4846-ab2d-5c63d4c3ec91	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	608f70ab-eb0d-4157-ac30-23aefc21dedd	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.721+00
851d8419-994f-4616-a1e2-661945b667d9	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	1516be35-2b79-4b72-85f9-692cdf9cf7bf	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.723+00
1ef1b1d4-5d99-4def-aca0-11186eed1efb	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	066fc851-150d-49ea-b17a-6935385ccf1a	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.724+00
5378dcbd-2dbb-4161-8106-0d8879f55040	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	b2738904-fa50-4000-a77d-166cf95da78c	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.725+00
6c2e9e83-7215-4c41-80d8-6472d520d253	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.727+00
d5c791e2-be6d-4dd0-b8a1-a85a6ac133b6	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.728+00
e33e8c0d-83b1-4c26-9e2f-3b1223007205	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	08b2af15-9c96-4586-a917-4b22899c0ef2	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.729+00
fb721e1d-61a3-4c78-a93e-7b7be5ad4282	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	6f0f8880-8fb7-4462-8f41-873f4377275b	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.73+00
ba9f786c-5854-49fa-bd46-e13ddeb3b06c	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.731+00
147512d5-ce5a-4efc-a733-0c2a9152fa54	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	8b327643-ef88-43ee-97fb-93a2f4172324	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.732+00
bd74e75f-5fce-4382-a60e-9f7b50cb74ad	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	0235b4b3-cf99-4745-b690-c68aeb19bb52	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.734+00
76400a98-5656-45c4-b650-205076cdb725	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	8bda3333-4bc8-452f-829e-f8769ed80eed	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.736+00
38d050c8-58ef-4c41-8998-b97da15d6b72	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	176b0120-49bb-4977-ab1a-4d49a8fe3db3	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.738+00
932aae60-1ddf-4c55-bdb9-379552ed7af6	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	21730971-8a3c-41d0-a5bc-beda17715bcc	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.739+00
3d9eed92-6da7-4305-b1cd-3ebe6fb4a520	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	90045f86-ed8d-41b8-85c2-93f330968f8b	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.741+00
31414f5c-6cf8-4562-a3e6-fb48b7cf85d7	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	2026-11-24 00:00:00+00	21.300	13.591	29.009	\N	2026-11-24 09:08:38.742+00
ec5d75b2-0239-40c3-a858-1f37d2f4e8de	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	c8b1d428-2ea1-4755-8233-63ccf030e3ab	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.743+00
90399f54-0457-4329-9e7c-ab346bbf53b9	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.744+00
519b5d18-8be0-4901-9079-6463ed7cc290	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	5c0e9964-227e-49c2-a368-512e248625a3	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.745+00
85a75e36-482d-44a6-87da-eec4324293f4	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	8b007852-3c45-46ba-92e7-56f3d29ba3be	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.746+00
27fbe547-6fbc-4c94-b943-8c50409038e8	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	2026-11-24 00:00:00+00	48.301	40.592	56.010	\N	2026-11-24 09:08:38.748+00
2b1efbac-2098-42e8-b0a7-8af5a80e63a7	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.75+00
a3b81d51-f5f7-49d3-959f-9ccfb1991f0a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	493553d9-69b8-4a81-b12d-cb024d808aee	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.752+00
097d5f3d-c76d-4cda-abaa-f47dd7adb6bb	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.754+00
89413eac-f7bd-4722-9faf-57cc20ad7ec9	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	fca83208-dd55-4a48-9980-5f597e991833	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.756+00
f8b81fe2-badf-4a2f-9881-506a8494c512	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	f77c5af5-f522-4197-a739-ce8f049a4d2b	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.758+00
f7852782-d064-4ac1-b44e-2e23bdf7cebb	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	1a35c647-0e43-48f9-8426-efd613c41818	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.759+00
0bd90a4f-0155-48b9-8e53-c634eae5176d	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.761+00
07719401-738a-4c9a-88eb-d46989c51fde	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	6a315cd7-ee48-47d0-9dba-79801fb449c6	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.762+00
12f8b1c5-16d6-4b08-9f9f-617678db9771	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	6f145480-3e1f-474e-bf9c-226da5aa9bbe	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.763+00
c04ab588-516d-424c-9538-0507fb2eb8f7	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	a806303a-65c2-4ac2-9949-a559fdcd5ac1	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.764+00
49f1d766-473f-4d8e-946c-5fa30b2a2fb7	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.766+00
f63346ae-165a-4be4-809c-bfb53e2d0b93	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	22412303-c3cf-4379-8c2e-6f787b1cbc74	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.767+00
15cac9a3-3a4a-4908-9ecf-ff8f3e12b1c8	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	81a36031-8624-4fc4-815e-4f018db192ca	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.77+00
45e70f38-7a12-494e-bd3d-477695d46912	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.771+00
73443258-8ec2-416d-b2de-169d13c703ce	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	73576e5a-d68a-4d5f-b155-a46f17b5db82	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.773+00
0a83c309-6ce3-49a5-88b1-975c633c0e6a	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	548a97e6-a3a6-492d-bccf-310752b48feb	2026-11-24 00:00:00+00	44.833	37.124	52.542	\N	2026-11-24 09:08:38.774+00
bb90c8a1-5978-4e71-af55-fe2dbeda04eb	fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2026-11-24 00:00:00+00	41.632	33.923	49.341	\N	2026-11-24 09:08:38.776+00
\.


--
-- Data for Name: ForecastRun; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."ForecastRun" (id, "runDate", "modelVersion", status, "metricsJson", "startedAt", "completedAt", "triggeredById", "createdAt") FROM stdin;
abfe53e0-82c1-491c-bcfd-4f7cf86f5c6d	2025-12-10 00:00:00+00	fallback-heuristic	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 08:41:35.52+00	2026-11-24 08:41:35.52+00	aa5646ea-def9-4915-9171-40f7ddf432a8	2026-11-24 08:41:35.523+00
1d71c9f0-1406-4be7-865d-5a7db17b1cb6	2025-12-10 00:00:00+00	fallback-heuristic	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 08:44:45.693+00	2026-11-24 08:44:45.693+00	4cf0c9e0-9957-416e-89b6-56559bd4c446	2026-11-24 08:44:45.704+00
fe93bd37-4a8e-407c-ba1c-4b6d9cc0d003	2026-11-24 00:00:00+00	v1.0.0-lgb	COMPLETED	{"mae": 2.521, "rmse": 3.94, "wape": 12.74}	2026-11-24 09:08:38.619+00	2026-11-24 09:08:38.619+00	e05d1e06-cc2b-4439-bd79-e345de2ead45	2026-11-24 09:08:38.626+00
\.


--
-- Data for Name: InventoryBatch; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."InventoryBatch" (id, "batchNumber", "productId", "purchaseOrderItemId", "receivedQtyKg", "remainingQtyKg", "unitCost", "receivedAt", "expiryDate", "receiveKey", "createdAt", "updatedAt") FROM stdin;
7c8a5559-8329-494c-a425-04c25ee7f44d	BATCH-RCV1-649671cd	1a35c647-0e43-48f9-8426-efd613c41818	\N	20.000	20.000	250.00	2026-10-19 04:26:02.759+00	2026-10-24 04:26:02.758+00	RCV-KEY-962f647d-de59-4859-a514-d7119a480ade	2026-10-19 04:26:02.759+00	2026-10-19 04:26:02.759+00
108b3cfa-761d-4cd2-a731-959f207cdb21	BATCH-RCV1-fff04233	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	\N	20.000	20.000	250.00	2026-10-19 04:28:21.427+00	2026-10-24 04:28:21.426+00	RCV-KEY-a84155bd-1d43-488b-9aa7-4603bf3d9fc5	2026-10-19 04:28:21.427+00	2026-10-19 04:28:21.427+00
a632fdea-517e-4efc-9d1e-ca38bd3e780f	BATCH-RCV1-aa10f5d8	a806303a-65c2-4ac2-9949-a559fdcd5ac1	\N	20.000	20.000	250.00	2026-10-20 04:01:52.471+00	2026-10-25 04:01:52.469+00	RCV-KEY-0af007d7-b2d2-4874-83f7-244e999f1089	2026-10-20 04:01:52.471+00	2026-10-20 04:01:52.471+00
a000b3ba-9be7-4514-bcc3-6adf91a00fa4	BATCH-RCV1-a6cd31ac	81a36031-8624-4fc4-815e-4f018db192ca	\N	20.000	20.000	250.00	2026-10-20 04:03:40.396+00	2026-10-25 04:03:40.395+00	RCV-KEY-e3636c28-2c08-4941-98f5-04b5d54da3e5	2026-10-20 04:03:40.396+00	2026-10-20 04:03:40.396+00
91d72ee6-bdb1-464d-8971-1663013bdff2	BATCH-RCV1-9053653d	493553d9-69b8-4a81-b12d-cb024d808aee	\N	20.000	20.000	250.00	2026-10-20 05:35:52.955+00	2026-10-25 05:35:52.953+00	RCV-KEY-40058680-4808-47be-9a1c-762d60092b2b	2026-10-20 05:35:52.955+00	2026-10-20 05:35:52.955+00
0544ad36-d7e5-44e5-be64-4d06765968c9	BATCH-RCV1-137b8c43	73576e5a-d68a-4d5f-b155-a46f17b5db82	\N	20.000	20.000	250.00	2026-11-23 10:12:36.133+00	2026-11-28 10:12:36.132+00	RCV-KEY-d6f3e69b-7061-4175-b6d6-f838f5c46544	2026-11-23 10:12:36.133+00	2026-11-23 10:12:36.133+00
2d5a17b3-c584-4e0f-811e-64c137e80ccf	BATCH-RCV1-eded45a2	548a97e6-a3a6-492d-bccf-310752b48feb	\N	20.000	20.000	250.00	2026-11-23 11:47:43.419+00	2026-11-28 11:47:43.417+00	RCV-KEY-d6d53a57-d275-45cb-a7c9-49ee59d21c46	2026-11-23 11:47:43.419+00	2026-11-23 11:47:43.419+00
94d386f9-a5c0-40ca-b4b8-4e51f82efc9c	BATCH-RCV1-b7e87e84	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	\N	20.000	20.000	250.00	2026-11-23 12:01:42.551+00	2026-11-28 12:01:42.549+00	RCV-KEY-899045db-84e2-4934-bda7-5f44d4e94d91	2026-11-23 12:01:42.551+00	2026-11-23 12:01:42.551+00
678acf8e-caf0-4862-b56d-72b61f32f28d	BATCH-20261123-4745	9a5f97d0-dacf-48a6-a994-ffd47d96893c	8eea777c-7b55-4adc-98e3-2f899d8bcab3	15.000	15.000	80.00	2026-11-23 12:02:01.341+00	2026-11-28 12:02:01.341+00	RCV-KEY-f0f48038-0fa3-427f-97fb-bdc35b26e231_8eea777c-7b55-4adc-98e3-2f899d8bcab3_0	2026-11-23 12:02:01.346+00	2026-11-23 12:02:01.346+00
583dde3e-db34-4c79-9131-969fb0ac2664	BATCH-20261123-3756	2898669f-4bfe-41f9-881b-55f5b851d907	f26b81fb-7bb1-4efa-8848-c39b342e91de	20.000	20.000	150.00	2026-11-23 12:02:01.341+00	2026-12-01 12:02:01.341+00	RCV-KEY-f0f48038-0fa3-427f-97fb-bdc35b26e231_f26b81fb-7bb1-4efa-8848-c39b342e91de_1	2026-11-23 12:02:01.357+00	2026-11-23 12:02:01.357+00
d4230cc0-149d-4bc6-bf0e-fdc40a6e0fcd	BATCH-EARLY-e289e0	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	\N	10.000	10.000	85.00	2026-11-23 12:02:01.492+00	2026-11-25 12:02:01.49+00	\N	2026-11-23 12:02:01.492+00	2026-11-23 12:02:01.492+00
1db6e0bc-f331-471e-99de-4fc545ee5a66	BATCH-LATE-bf7862	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	\N	15.000	15.000	95.00	2026-11-23 12:02:01.499+00	2026-11-30 12:02:01.498+00	\N	2026-11-23 12:02:01.499+00	2026-11-23 12:02:01.499+00
da881315-29dc-463f-8714-8d9e5d0e4e45	BATCH-20261123-7438	9a5f97d0-dacf-48a6-a994-ffd47d96893c	8eea777c-7b55-4adc-98e3-2f899d8bcab3	15.000	11.500	80.00	2026-11-23 12:02:01.194+00	2026-11-28 12:02:01.194+00	RCV-KEY-5b7e4b41-dba0-4a8f-8048-5e40ea5f5c40_8eea777c-7b55-4adc-98e3-2f899d8bcab3_0	2026-11-23 12:02:01.2+00	2026-11-23 12:02:01.613+00
b1b2f0ad-359e-4c32-9923-a69dffa826a2	BATCH-ADJ-20261123-1093	9a5f97d0-dacf-48a6-a994-ffd47d96893c	\N	5.000	5.000	80.00	2026-11-23 12:02:01.669+00	2026-11-28 12:02:01.669+00	\N	2026-11-23 12:02:01.671+00	2026-11-23 12:02:01.671+00
c40445db-4091-414c-8440-ad99d760203d	BATCH-RCV1-85706251	f77c5af5-f522-4197-a739-ce8f049a4d2b	\N	20.000	20.000	250.00	2026-11-23 12:32:08.203+00	2026-11-28 12:32:08.201+00	RCV-KEY-52512eb5-26c4-4bac-b5b0-230539fbae0a	2026-11-23 12:32:08.203+00	2026-11-23 12:32:08.203+00
24df592b-a5b7-4eda-a8bd-992d7742065a	BATCH-20261123-5341	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	b7c67854-3161-4344-b3cf-982178b6a1b6	15.000	15.000	80.00	2026-11-23 12:32:28.988+00	2026-11-28 12:32:28.988+00	RCV-KEY-a6c98a68-6397-4465-8081-89eb6dd875a3_b7c67854-3161-4344-b3cf-982178b6a1b6_0	2026-11-23 12:32:28.993+00	2026-11-23 12:32:28.993+00
41b9f1f4-2efc-4971-9f98-33e606ed7752	BATCH-20261123-4263	2113f82c-0af1-4663-ae16-5d5c83a9f450	a81ad685-1c3a-4494-96c3-aa30f59528f5	20.000	20.000	150.00	2026-11-23 12:32:28.988+00	2026-12-01 12:32:28.988+00	RCV-KEY-a6c98a68-6397-4465-8081-89eb6dd875a3_a81ad685-1c3a-4494-96c3-aa30f59528f5_1	2026-11-23 12:32:29.008+00	2026-11-23 12:32:29.008+00
0752c151-4056-459a-a46d-0e523b0f3b7f	BATCH-EARLY-250400	147f2301-d63c-43e6-9df4-e12dec5b882d	\N	10.000	10.000	85.00	2026-11-23 12:32:29.164+00	2026-11-25 12:32:29.162+00	\N	2026-11-23 12:32:29.164+00	2026-11-23 12:32:29.164+00
cf4e835d-7a1d-4f5e-97ae-54305ff89ca8	BATCH-LATE-1e0a20	147f2301-d63c-43e6-9df4-e12dec5b882d	\N	15.000	15.000	95.00	2026-11-23 12:32:29.174+00	2026-11-30 12:32:29.172+00	\N	2026-11-23 12:32:29.174+00	2026-11-23 12:32:29.174+00
a0d0b6c1-85ba-4c01-810d-c8d3b47b01a7	BATCH-20261123-6657	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	b7c67854-3161-4344-b3cf-982178b6a1b6	15.000	11.500	80.00	2026-11-23 12:32:28.844+00	2026-11-28 12:32:28.844+00	RCV-KEY-ec8e4af7-2af3-4d72-80b6-0e79c0ec0433_b7c67854-3161-4344-b3cf-982178b6a1b6_0	2026-11-23 12:32:28.852+00	2026-11-23 12:32:29.273+00
ecdce476-b1f9-4661-b712-9036417acb81	BATCH-ADJ-20261123-3108	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	\N	5.000	5.000	80.00	2026-11-23 12:32:29.326+00	2026-11-28 12:32:29.326+00	\N	2026-11-23 12:32:29.333+00	2026-11-23 12:32:29.333+00
971ebd1e-eb0f-4cd7-a226-6ff2cb465445	BATCH-RCV1-14182c34	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	\N	20.000	20.000	250.00	2026-11-23 12:45:51.538+00	2026-11-28 12:45:51.536+00	RCV-KEY-9dfbd4b9-45ae-4be7-bc64-cc5f427a3585	2026-11-23 12:45:51.538+00	2026-11-23 12:45:51.538+00
507b9fde-3d03-45db-a2a7-2debbfe12f8e	BATCH-P8-490624	8bda3333-4bc8-452f-829e-f8769ed80eed	\N	50.000	48.500	90.00	2026-11-23 13:11:30.926+00	2026-11-28 13:11:30.924+00	\N	2026-11-23 13:11:30.926+00	2026-11-23 13:11:32.227+00
83e00ba8-558e-4f8e-9bc8-4e9b47698b15	BATCH-P8-548153	176b0120-49bb-4977-ab1a-4d49a8fe3db3	\N	50.000	44.750	90.00	2026-11-23 13:12:28.4+00	2026-11-28 13:12:28.398+00	\N	2026-11-23 13:12:28.4+00	2026-11-23 13:12:30.034+00
27548857-f0d7-46e0-843a-6e78eee91ff5	BATCH-RCV1-8c4606a6	6a315cd7-ee48-47d0-9dba-79801fb449c6	\N	20.000	20.000	250.00	2026-11-23 13:12:49.464+00	2026-11-28 13:12:49.463+00	RCV-KEY-0681256e-2a66-4f59-8783-231306496b86	2026-11-23 13:12:49.464+00	2026-11-23 13:12:49.464+00
2098c762-c138-45a3-9cc1-873266913f71	BATCH-20261123-8225	7a92c754-f5b1-4824-b2b0-3818d46f22de	21128973-c2a5-4b9b-87a5-3d91c61615ed	15.000	15.000	80.00	2026-11-23 13:13:00.539+00	2026-11-28 13:13:00.539+00	RCV-KEY-47d47b31-5a1e-4b5c-ae05-fe484aead93f_21128973-c2a5-4b9b-87a5-3d91c61615ed_0	2026-11-23 13:13:00.543+00	2026-11-23 13:13:00.543+00
e79543fe-2e29-4020-ad06-67c8a2b1bda8	BATCH-20261123-1762	6a16be39-bcc8-4430-811f-bbb4851e563a	964485a2-204d-4e0a-872b-ef759cf4c6a3	20.000	20.000	150.00	2026-11-23 13:13:00.539+00	2026-12-01 13:13:00.539+00	RCV-KEY-47d47b31-5a1e-4b5c-ae05-fe484aead93f_964485a2-204d-4e0a-872b-ef759cf4c6a3_1	2026-11-23 13:13:00.558+00	2026-11-23 13:13:00.558+00
2aa37af2-dcad-46b9-9e8f-05dcc679004c	BATCH-EARLY-059076	4f9091c3-b983-463a-b5df-97b464cf521a	\N	10.000	10.000	85.00	2026-11-23 13:13:00.694+00	2026-11-25 13:13:00.692+00	\N	2026-11-23 13:13:00.694+00	2026-11-23 13:13:00.694+00
4c74ef7c-84db-46db-bc95-ddbfab3a85cd	BATCH-LATE-abd017	4f9091c3-b983-463a-b5df-97b464cf521a	\N	15.000	15.000	95.00	2026-11-23 13:13:00.702+00	2026-11-30 13:13:00.7+00	\N	2026-11-23 13:13:00.702+00	2026-11-23 13:13:00.702+00
0fc3aadb-6fdf-4c2a-b429-15e75c504f6e	BATCH-20261123-8288	7a92c754-f5b1-4824-b2b0-3818d46f22de	21128973-c2a5-4b9b-87a5-3d91c61615ed	15.000	11.500	80.00	2026-11-23 13:13:00.382+00	2026-11-28 13:13:00.382+00	RCV-KEY-1a09a2ee-bbc4-415d-b9a2-988bc77e5ce8_21128973-c2a5-4b9b-87a5-3d91c61615ed_0	2026-11-23 13:13:00.388+00	2026-11-23 13:13:00.808+00
cbebac01-3f52-431e-89d1-133f1300e37a	BATCH-ADJ-20261123-9372	7a92c754-f5b1-4824-b2b0-3818d46f22de	\N	5.000	5.000	80.00	2026-11-23 13:13:00.848+00	2026-11-28 13:13:00.848+00	\N	2026-11-23 13:13:00.852+00	2026-11-23 13:13:00.852+00
704972d0-b1cf-47cd-a16f-b484a6ebb6d9	BATCH-P8-578950	21730971-8a3c-41d0-a5bc-beda17715bcc	\N	50.000	44.750	90.00	2026-11-23 13:12:59.478+00	2026-11-28 13:12:59.476+00	\N	2026-11-23 13:12:59.478+00	2026-11-23 13:13:01.454+00
0643f098-f4e9-44ad-a7f8-0e3847b0bbc3	BATCH-P8-965335	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	\N	50.000	44.750	90.00	2026-11-23 13:36:05.616+00	2026-11-28 13:36:05.615+00	\N	2026-11-23 13:36:05.616+00	2026-11-23 13:36:06.365+00
8cfec8fd-105a-46fd-a171-1e2983923acc	BATCH-P8-001644	6f0f8880-8fb7-4462-8f41-873f4377275b	\N	50.000	44.750	90.00	2026-11-23 13:53:21.793+00	2026-11-28 13:53:21.792+00	\N	2026-11-23 13:53:21.793+00	2026-11-23 13:53:22.751+00
2c97ad1b-75ef-4cc8-93f1-eb5b6a829248	BATCH-P9-EXP-434558	5c0e9964-227e-49c2-a368-512e248625a3	\N	5.000	5.000	100.00	2026-11-24 06:57:14.751+00	2026-11-25 00:57:14.75+00	\N	2026-11-24 06:57:14.751+00	2026-11-24 06:57:14.751+00
1f3b614b-fc27-4506-b786-246accf030ca	BATCH-P9-OK-434558	5c0e9964-227e-49c2-a368-512e248625a3	\N	50.000	45.000	100.00	2026-11-24 06:57:14.743+00	2026-11-29 06:57:14.742+00	\N	2026-11-24 06:57:14.743+00	2026-11-24 06:57:14.885+00
bf9d99de-7535-4481-93ae-9ee9b59bd363	BATCH-RCV1-c72142d5	22412303-c3cf-4379-8c2e-6f787b1cbc74	\N	20.000	20.000	250.00	2026-11-24 06:57:29.658+00	2026-11-29 06:57:29.655+00	RCV-KEY-baa145dc-3ed4-4518-a391-9063ac479451	2026-11-24 06:57:29.658+00	2026-11-24 06:57:29.658+00
42d3e119-a62b-4ca6-83e1-dd19e402d3ba	BATCH-P9-EXP-457708	8b007852-3c45-46ba-92e7-56f3d29ba3be	\N	5.000	5.000	100.00	2026-11-24 06:57:38.113+00	2026-11-25 00:57:38.111+00	\N	2026-11-24 06:57:38.113+00	2026-11-24 06:57:38.113+00
44399bb3-5017-4ac9-83a0-40c8fc57acdf	BATCH-P9-OK-457708	8b007852-3c45-46ba-92e7-56f3d29ba3be	\N	50.000	45.000	100.00	2026-11-24 06:57:38.101+00	2026-11-29 06:57:38.098+00	\N	2026-11-24 06:57:38.101+00	2026-11-24 06:57:38.411+00
5963ac2c-26f9-43aa-bf07-8986f61607bb	BATCH-20261124-1452	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	4ec4d2ce-d01f-442a-98c9-ac98fe37905c	15.000	15.000	80.00	2026-11-24 06:57:38.933+00	2026-11-29 06:57:38.933+00	RCV-KEY-b20888fc-f0ea-4e88-8a4e-da9cca76d61c_4ec4d2ce-d01f-442a-98c9-ac98fe37905c_0	2026-11-24 06:57:38.937+00	2026-11-24 06:57:38.937+00
7cb429e8-5286-44fb-9909-a44bae4db4b5	BATCH-20261124-9235	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	3dff5d3d-89cc-46bc-b06a-8c0808c3daa4	20.000	20.000	150.00	2026-11-24 06:57:38.933+00	2026-12-02 06:57:38.933+00	RCV-KEY-b20888fc-f0ea-4e88-8a4e-da9cca76d61c_3dff5d3d-89cc-46bc-b06a-8c0808c3daa4_1	2026-11-24 06:57:38.96+00	2026-11-24 06:57:38.96+00
e9d327fe-12e8-4f2a-999c-44b188e6f731	BATCH-EARLY-e81f2f	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	\N	10.000	10.000	85.00	2026-11-24 06:57:39.085+00	2026-11-26 06:57:39.083+00	\N	2026-11-24 06:57:39.085+00	2026-11-24 06:57:39.085+00
dca9ad69-1598-4f8c-aabf-8eb17e6a2273	BATCH-LATE-3332cd	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	\N	15.000	15.000	95.00	2026-11-24 06:57:39.092+00	2026-12-01 06:57:39.09+00	\N	2026-11-24 06:57:39.092+00	2026-11-24 06:57:39.092+00
deaa9e75-03e6-4254-a80e-3710c4b200de	BATCH-20261124-4309	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	4ec4d2ce-d01f-442a-98c9-ac98fe37905c	15.000	11.500	80.00	2026-11-24 06:57:38.821+00	2026-11-29 06:57:38.821+00	RCV-KEY-c5a93590-cb1b-4ff9-8c94-a3581e21c818_4ec4d2ce-d01f-442a-98c9-ac98fe37905c_0	2026-11-24 06:57:38.826+00	2026-11-24 06:57:39.178+00
cf10fe46-5bcc-48f1-b280-e06c394e92e2	BATCH-ADJ-20261124-8966	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	\N	5.000	5.000	80.00	2026-11-24 06:57:39.21+00	2026-11-29 06:57:39.21+00	\N	2026-11-24 06:57:39.213+00	2026-11-24 06:57:39.213+00
52bb17ec-5c65-4193-9c70-c3d5e8c18b22	BATCH-P8-457847	0235b4b3-cf99-4745-b690-c68aeb19bb52	\N	50.000	44.750	90.00	2026-11-24 06:57:38.183+00	2026-11-29 06:57:38.181+00	\N	2026-11-24 06:57:38.183+00	2026-11-24 06:57:39.894+00
0ecb5f1a-f688-49d4-8772-d8d01be149d8	BATCH-RCV1-6f9c0f5c	6f145480-3e1f-474e-bf9c-226da5aa9bbe	\N	20.000	20.000	250.00	2026-11-24 07:07:16.845+00	2026-11-29 07:07:16.843+00	RCV-KEY-aff42ad9-442d-46dc-afbd-959ec132792c	2026-11-24 07:07:16.845+00	2026-11-24 07:07:16.845+00
515500cd-c761-4588-b978-6cc94dba389c	BATCH-P9-EXP-057140	c8b1d428-2ea1-4755-8233-63ccf030e3ab	\N	5.000	5.000	100.00	2026-11-24 07:07:37.595+00	2026-11-25 01:07:37.592+00	\N	2026-11-24 07:07:37.595+00	2026-11-24 07:07:37.595+00
9d6f6087-fa5f-48be-8401-e3e15086484d	BATCH-P9-OK-057140	c8b1d428-2ea1-4755-8233-63ccf030e3ab	\N	50.000	45.000	100.00	2026-11-24 07:07:37.581+00	2026-11-29 07:07:37.579+00	\N	2026-11-24 07:07:37.581+00	2026-11-24 07:07:37.929+00
56f436fc-1d59-4222-b915-6f0e207562e1	BATCH-20261124-6411	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	807f09e8-15a7-4efd-a1c0-610729eec1b8	15.000	15.000	80.00	2026-11-24 07:07:38.416+00	2026-11-29 07:07:38.416+00	RCV-KEY-77009531-9e2b-4246-bdbe-6fdb0c434ff1_807f09e8-15a7-4efd-a1c0-610729eec1b8_0	2026-11-24 07:07:38.421+00	2026-11-24 07:07:38.421+00
6ea28164-d417-4ef8-af34-0a3dd1ee08bb	BATCH-20261124-2718	c3ba89b1-9590-4295-87a5-e388ea0d5c62	90938a68-7131-4f72-b578-ea73bbc12f3a	20.000	20.000	150.00	2026-11-24 07:07:38.416+00	2026-12-02 07:07:38.416+00	RCV-KEY-77009531-9e2b-4246-bdbe-6fdb0c434ff1_90938a68-7131-4f72-b578-ea73bbc12f3a_1	2026-11-24 07:07:38.432+00	2026-11-24 07:07:38.432+00
d764cea0-1c1d-4474-97df-4acaa4db0e99	BATCH-EARLY-17dae3	2be5f376-d6e9-4bff-b759-b5163bdbba55	\N	10.000	10.000	85.00	2026-11-24 07:07:38.582+00	2026-11-26 07:07:38.58+00	\N	2026-11-24 07:07:38.582+00	2026-11-24 07:07:38.582+00
3dc2a58d-a82b-47c6-9179-a7017788811b	BATCH-LATE-b526f5	2be5f376-d6e9-4bff-b759-b5163bdbba55	\N	15.000	15.000	95.00	2026-11-24 07:07:38.59+00	2026-12-01 07:07:38.588+00	\N	2026-11-24 07:07:38.59+00	2026-11-24 07:07:38.59+00
07619b43-59d8-480f-a22e-4fc084fbc2ae	BATCH-20261124-6346	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	807f09e8-15a7-4efd-a1c0-610729eec1b8	15.000	11.500	80.00	2026-11-24 07:07:38.292+00	2026-11-29 07:07:38.292+00	RCV-KEY-9cd34461-7a97-4290-aba4-e654c0a79e16_807f09e8-15a7-4efd-a1c0-610729eec1b8_0	2026-11-24 07:07:38.298+00	2026-11-24 07:07:38.718+00
5678427e-7ec8-48bb-9e03-611239f63cac	BATCH-ADJ-20261124-6582	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	\N	5.000	5.000	80.00	2026-11-24 07:07:38.762+00	2026-11-29 07:07:38.762+00	\N	2026-11-24 07:07:38.767+00	2026-11-24 07:07:38.767+00
6663b6aa-dfb5-4a7d-8343-a1f04beafd7a	BATCH-P8-057045	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	\N	50.000	44.750	90.00	2026-11-24 07:07:37.559+00	2026-11-29 07:07:37.557+00	\N	2026-11-24 07:07:37.559+00	2026-11-24 07:07:39.313+00
824e252b-02d6-4538-a4f3-d35ccf5de281	BATCH-P9-EXP-149815	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	\N	5.000	5.000	100.00	2026-11-24 07:09:10.306+00	2026-11-25 01:09:10.303+00	\N	2026-11-24 07:09:10.306+00	2026-11-24 07:09:10.306+00
32d980b9-f7d7-4d6b-90df-2c1d41fa8a60	BATCH-P9-OK-149815	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	\N	50.000	45.000	100.00	2026-11-24 07:09:10.292+00	2026-11-29 07:09:10.289+00	\N	2026-11-24 07:09:10.292+00	2026-11-24 07:09:10.663+00
fb12a416-3e66-4c2a-8322-12e3db62e1de	BATCH-20261124-6193	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	d93131c2-cd51-4838-86ff-5e4566a3f812	15.000	15.000	80.00	2026-11-24 07:09:11.356+00	2026-11-29 07:09:11.356+00	RCV-KEY-bfc6e595-7a63-472d-a1d6-3f480373665d_d93131c2-cd51-4838-86ff-5e4566a3f812_0	2026-11-24 07:09:11.361+00	2026-11-24 07:09:11.361+00
6add80bc-8a7c-4a6c-a025-d36a03d838ce	BATCH-20261124-2584	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	5306b62e-2feb-4980-81d9-8cf7e5d7debc	20.000	20.000	150.00	2026-11-24 07:09:11.356+00	2026-12-02 07:09:11.356+00	RCV-KEY-bfc6e595-7a63-472d-a1d6-3f480373665d_5306b62e-2feb-4980-81d9-8cf7e5d7debc_1	2026-11-24 07:09:11.374+00	2026-11-24 07:09:11.374+00
4b002093-008d-469d-adf5-77ba1c9b5082	BATCH-EARLY-35dfc3	60119f57-956d-4939-a905-2a508fb67d4b	\N	10.000	10.000	85.00	2026-11-24 07:09:11.512+00	2026-11-26 07:09:11.51+00	\N	2026-11-24 07:09:11.512+00	2026-11-24 07:09:11.512+00
3bc37648-2219-4289-93cd-2ae29d9c480b	BATCH-LATE-21d0c5	60119f57-956d-4939-a905-2a508fb67d4b	\N	15.000	15.000	95.00	2026-11-24 07:09:11.522+00	2026-12-01 07:09:11.52+00	\N	2026-11-24 07:09:11.522+00	2026-11-24 07:09:11.522+00
6e044bfb-19aa-4d5b-851f-ec6f6117fea2	BATCH-20261124-6438	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	d93131c2-cd51-4838-86ff-5e4566a3f812	15.000	11.500	80.00	2026-11-24 07:09:11.213+00	2026-11-29 07:09:11.213+00	RCV-KEY-6cce6f21-e411-4390-9807-b131b56f2499_d93131c2-cd51-4838-86ff-5e4566a3f812_0	2026-11-24 07:09:11.218+00	2026-11-24 07:09:11.619+00
e24b2c37-97e6-4362-9af4-5e34393254c2	BATCH-ADJ-20261124-7630	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	\N	5.000	5.000	80.00	2026-11-24 07:09:11.66+00	2026-11-29 07:09:11.66+00	\N	2026-11-24 07:09:11.664+00	2026-11-24 07:09:11.664+00
61550d7e-20bf-428e-bccf-f9ac3b524536	BATCH-P8-149938	8b327643-ef88-43ee-97fb-93a2f4172324	\N	50.000	44.750	90.00	2026-11-24 07:09:10.345+00	2026-11-29 07:09:10.343+00	\N	2026-11-24 07:09:10.345+00	2026-11-24 07:09:12.199+00
ea0bfe9f-6c79-4032-b6f2-66bff76125ab	BATCH-RCV1-803c78f6	fca83208-dd55-4a48-9980-5f597e991833	\N	20.000	20.000	250.00	2026-11-24 08:37:56.684+00	2026-11-29 08:37:56.682+00	RCV-KEY-6d033a30-b848-43fe-b626-32522e91c0a6	2026-11-24 08:37:56.684+00	2026-11-24 08:37:56.684+00
cc1044b3-e759-45aa-964a-1426e7ab9e51	BATCH-RCV1-d65924cc	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	\N	20.000	20.000	250.00	2026-11-24 08:44:25.168+00	2026-11-29 08:44:25.165+00	RCV-KEY-e8bc19a3-d049-4c72-994a-dcf7b04c1e64	2026-11-24 08:44:25.168+00	2026-11-24 08:44:25.168+00
0078ae10-b1c3-4f49-915c-b4de1787e336	BATCH-P9-EXP-884830	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	\N	5.000	5.000	100.00	2026-11-24 08:44:45.499+00	2026-11-25 02:44:45.498+00	\N	2026-11-24 08:44:45.499+00	2026-11-24 08:44:45.499+00
cdbb2d33-0d93-478d-8a5f-8f30fa0a4944	BATCH-P9-OK-884830	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	\N	50.000	45.000	100.00	2026-11-24 08:44:45.484+00	2026-11-29 08:44:45.482+00	\N	2026-11-24 08:44:45.484+00	2026-11-24 08:44:45.882+00
50bac426-b2a3-49bf-a5d7-7039f4a32138	BATCH-20261124-1462	26249704-a83b-4314-b038-20c7748caf15	521fef45-0cc3-4790-9735-395404edc608	15.000	15.000	80.00	2026-11-24 08:44:46.422+00	2026-11-29 08:44:46.422+00	RCV-KEY-a4ab9154-7469-44c1-9912-97994459356a_521fef45-0cc3-4790-9735-395404edc608_0	2026-11-24 08:44:46.424+00	2026-11-24 08:44:46.424+00
d2cb4dd0-0471-448e-8537-3a92180aae26	BATCH-20261124-6567	608f70ab-eb0d-4157-ac30-23aefc21dedd	c1965cd8-cdc7-4286-8bb5-8f465c716fcf	20.000	20.000	150.00	2026-11-24 08:44:46.422+00	2026-12-02 08:44:46.422+00	RCV-KEY-a4ab9154-7469-44c1-9912-97994459356a_c1965cd8-cdc7-4286-8bb5-8f465c716fcf_1	2026-11-24 08:44:46.435+00	2026-11-24 08:44:46.435+00
7a6127d2-defb-4943-b886-ae345f500fc3	BATCH-EARLY-cd6aa5	5ec124ef-b169-43f4-8b32-9b9f5d284c2e	\N	10.000	10.000	85.00	2026-11-24 08:44:46.548+00	2026-11-26 08:44:46.546+00	\N	2026-11-24 08:44:46.548+00	2026-11-24 08:44:46.548+00
d7ab9e8e-6b61-4823-92b4-5d0a3e5e1661	BATCH-LATE-44c663	5ec124ef-b169-43f4-8b32-9b9f5d284c2e	\N	15.000	15.000	95.00	2026-11-24 08:44:46.557+00	2026-12-01 08:44:46.555+00	\N	2026-11-24 08:44:46.557+00	2026-11-24 08:44:46.557+00
86cd617d-57d5-4841-81b2-4eae55a7d252	BATCH-20261124-8977	26249704-a83b-4314-b038-20c7748caf15	521fef45-0cc3-4790-9735-395404edc608	15.000	11.500	80.00	2026-11-24 08:44:46.317+00	2026-11-29 08:44:46.317+00	RCV-KEY-d8b311bf-2cef-4778-b99b-06f197dccfd5_521fef45-0cc3-4790-9735-395404edc608_0	2026-11-24 08:44:46.323+00	2026-11-24 08:44:46.652+00
ed2b9722-0541-4ba1-a04d-d35440d79323	BATCH-ADJ-20261124-8781	26249704-a83b-4314-b038-20c7748caf15	\N	5.000	5.000	80.00	2026-11-24 08:44:46.683+00	2026-11-29 08:44:46.683+00	\N	2026-11-24 08:44:46.688+00	2026-11-24 08:44:46.688+00
e1c9aa0c-8201-4ebb-9036-a1d8afcb02bd	BATCH-P8-885033	90045f86-ed8d-41b8-85c2-93f330968f8b	\N	50.000	44.750	90.00	2026-11-24 08:44:45.501+00	2026-11-29 08:44:45.499+00	\N	2026-11-24 08:44:45.501+00	2026-11-24 08:44:47.308+00
1e4f9020-026a-4443-83a6-54fee7008815	BATCH-RCV1-e49a69a1	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	\N	20.000	20.000	250.00	2026-11-24 08:58:33.533+00	2026-11-29 08:58:33.531+00	RCV-KEY-729e9737-3830-4e24-9ae8-6e59973df8d4	2026-11-24 08:58:33.533+00	2026-11-24 08:58:33.533+00
\.


--
-- Data for Name: InventoryMovement; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."InventoryMovement" (id, "productId", "batchId", "movementType", "quantityKg", "unitCost", "totalCost", "referenceId", notes, "createdById", "createdAt") FROM stdin;
446ae736-e805-4cb7-98b8-20184ef9577a	1a35c647-0e43-48f9-8426-efd613c41818	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.968+00
12599536-dc8d-497c-86ed-ba462e889d0e	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.598+00
aaff5811-f4fd-4a1e-a959-61781788ac20	a806303a-65c2-4ac2-9949-a559fdcd5ac1	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.71+00
5d1f2462-d991-495c-8f98-d4e76518f33d	81a36031-8624-4fc4-815e-4f018db192ca	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.573+00
04e6c47e-dea4-46ff-8b8f-c57835a28da6	493553d9-69b8-4a81-b12d-cb024d808aee	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.204+00
450dbcde-ec12-4661-82ca-fa2c057ad2ff	73576e5a-d68a-4d5f-b155-a46f17b5db82	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.349+00
b0f32397-aaf5-4127-ad72-682290596c64	548a97e6-a3a6-492d-bccf-310752b48feb	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.697+00
88678987-1b3f-4663-8714-ceda4d460d38	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.785+00
acea2e1e-4636-470c-a3c8-d27f4e689a78	9a5f97d0-dacf-48a6-a994-ffd47d96893c	da881315-29dc-463f-8714-8d9e5d0e4e45	RECEIPT	15.000	80.00	1200.00	PO-20261123-3642	Receipt PO PO-20261123-3642: Received partial batch of Product 1	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.205+00
a35b1274-448e-4359-bd89-3c93d6774ca9	9a5f97d0-dacf-48a6-a994-ffd47d96893c	678acf8e-caf0-4862-b56d-72b61f32f28d	RECEIPT	15.000	80.00	1200.00	PO-20261123-3642	Receipt PO PO-20261123-3642: Received remaining goods	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.35+00
18ecfc2a-1ab6-4d9d-94a0-cd26227cd7b6	2898669f-4bfe-41f9-881b-55f5b851d907	583dde3e-db34-4c79-9131-969fb0ac2664	RECEIPT	20.000	150.00	3000.00	PO-20261123-3642	Receipt PO PO-20261123-3642: Received remaining goods	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.361+00
7d67d01e-3a3a-4060-95d1-59e86cd56ae8	9a5f97d0-dacf-48a6-a994-ffd47d96893c	da881315-29dc-463f-8714-8d9e5d0e4e45	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.621+00
432f439f-cecb-4e54-8846-eb61d22c279a	9a5f97d0-dacf-48a6-a994-ffd47d96893c	b1b2f0ad-359e-4c32-9923-a69dffa826a2	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.673+00
cc89f01e-9fce-4283-8b21-fa14b021538b	f77c5af5-f522-4197-a739-ce8f049a4d2b	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.621+00
7761206d-f758-4a2c-b741-32f1a1b8ba5c	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	a0d0b6c1-85ba-4c01-810d-c8d3b47b01a7	RECEIPT	15.000	80.00	1200.00	PO-20261123-5444	Receipt PO PO-20261123-5444: Received partial batch of Product 1	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:28.86+00
fcecfe93-3962-4119-9a5a-570a806e91cd	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	24df592b-a5b7-4eda-a8bd-992d7742065a	RECEIPT	15.000	80.00	1200.00	PO-20261123-5444	Receipt PO PO-20261123-5444: Received remaining goods	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:28.999+00
63067cff-a63d-4cf2-8d35-93c10a7b5514	2113f82c-0af1-4663-ae16-5d5c83a9f450	41b9f1f4-2efc-4971-9f98-33e606ed7752	RECEIPT	20.000	150.00	3000.00	PO-20261123-5444	Receipt PO PO-20261123-5444: Received remaining goods	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:29.013+00
94805483-eedf-47f4-adca-95ba13e3bc9b	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	a0d0b6c1-85ba-4c01-810d-c8d3b47b01a7	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:29.282+00
01f031e3-20f1-4bdb-9c41-6af5a4ae03e5	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	ecdce476-b1f9-4661-b712-9036417acb81	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:29.338+00
b804d9a9-b22a-4a8b-a48c-669ef5119955	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.842+00
bddbcaad-b773-4134-832a-4299eee05f09	8bda3333-4bc8-452f-829e-f8769ed80eed	507b9fde-3d03-45db-a2a7-2debbfe12f8e	SALE	1.000	90.00	90.00	SALE-20261123-2072	POS Sale SALE-20261123-2072 - Batch BATCH-P8-490624	d1a59729-d218-42bd-ba1e-823e1b8b45be	2026-11-23 13:11:31.989+00
07f92d01-b247-480e-a086-e35525feb699	8bda3333-4bc8-452f-829e-f8769ed80eed	507b9fde-3d03-45db-a2a7-2debbfe12f8e	SALE	0.500	90.00	45.00	SALE-20261123-4910	POS Sale SALE-20261123-4910 - Batch BATCH-P8-490624	083a7129-dd02-46bc-8be2-41e9abf11726	2026-11-23 13:11:32.229+00
4cb53454-03d4-4cbc-aea2-36693295d6dc	176b0120-49bb-4977-ab1a-4d49a8fe3db3	83e00ba8-558e-4f8e-9bc8-4e9b47698b15	SALE	2.500	90.00	225.00	SALE-20261123-8049	POS Sale SALE-20261123-8049 - Batch BATCH-P8-548153	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:29.556+00
a6d3eee1-e3eb-4b5c-9253-fcd34d418279	176b0120-49bb-4977-ab1a-4d49a8fe3db3	83e00ba8-558e-4f8e-9bc8-4e9b47698b15	SALE	1.250	90.00	112.50	SALE-20261123-8049	POS Sale SALE-20261123-8049 - Batch BATCH-P8-548153	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:29.566+00
d2f86251-6d89-494f-90c3-9c2b89af2b69	176b0120-49bb-4977-ab1a-4d49a8fe3db3	83e00ba8-558e-4f8e-9bc8-4e9b47698b15	SALE	1.000	90.00	90.00	SALE-20261123-4409	POS Sale SALE-20261123-4409 - Batch BATCH-P8-548153	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:29.821+00
78bb99bf-aad9-41e0-8cd5-481b8bc32f3d	176b0120-49bb-4977-ab1a-4d49a8fe3db3	83e00ba8-558e-4f8e-9bc8-4e9b47698b15	SALE	0.500	90.00	45.00	SALE-20261123-3472	POS Sale SALE-20261123-3472 - Batch BATCH-P8-548153	9645a255-cba6-4219-a9d8-18dda14dd916	2026-11-23 13:12:30.037+00
de670431-da97-4444-acc4-bd2660cf65f8	6a315cd7-ee48-47d0-9dba-79801fb449c6	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.686+00
370e6d28-7b3b-40b3-862c-23e86f010f7b	7a92c754-f5b1-4824-b2b0-3818d46f22de	0fc3aadb-6fdf-4c2a-b429-15e75c504f6e	RECEIPT	15.000	80.00	1200.00	PO-20261123-8772	Receipt PO PO-20261123-8772: Received partial batch of Product 1	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.397+00
94a5ddd2-59d1-4c41-bfec-63f24e32fef0	7a92c754-f5b1-4824-b2b0-3818d46f22de	2098c762-c138-45a3-9cc1-873266913f71	RECEIPT	15.000	80.00	1200.00	PO-20261123-8772	Receipt PO PO-20261123-8772: Received remaining goods	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.549+00
cd41e946-1f11-4f5f-9ec3-c01bbd364fda	6a16be39-bcc8-4430-811f-bbb4851e563a	e79543fe-2e29-4020-ad06-67c8a2b1bda8	RECEIPT	20.000	150.00	3000.00	PO-20261123-8772	Receipt PO PO-20261123-8772: Received remaining goods	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.562+00
228c48ab-3d3d-4ec7-9b17-a46f34927371	7a92c754-f5b1-4824-b2b0-3818d46f22de	0fc3aadb-6fdf-4c2a-b429-15e75c504f6e	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.813+00
ed23250b-5c6a-4df6-a592-0346182848bd	7a92c754-f5b1-4824-b2b0-3818d46f22de	cbebac01-3f52-431e-89d1-133f1300e37a	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.856+00
c9ffeba1-764c-4989-a6a1-280546352928	21730971-8a3c-41d0-a5bc-beda17715bcc	704972d0-b1cf-47cd-a16f-b484a6ebb6d9	SALE	2.500	90.00	225.00	SALE-20261123-8919	POS Sale SALE-20261123-8919 - Batch BATCH-P8-578950	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:13:00.876+00
6dc4c439-a84a-4307-ba77-d5f15a9c71eb	21730971-8a3c-41d0-a5bc-beda17715bcc	704972d0-b1cf-47cd-a16f-b484a6ebb6d9	SALE	1.250	90.00	112.50	SALE-20261123-8919	POS Sale SALE-20261123-8919 - Batch BATCH-P8-578950	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:13:00.888+00
ed953e82-79fa-4524-858e-48e00e61ffd0	21730971-8a3c-41d0-a5bc-beda17715bcc	704972d0-b1cf-47cd-a16f-b484a6ebb6d9	SALE	1.000	90.00	90.00	SALE-20261123-7731	POS Sale SALE-20261123-7731 - Batch BATCH-P8-578950	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:13:01.173+00
e5d35129-33bb-4096-9e9a-c9bbd6d3d8fd	21730971-8a3c-41d0-a5bc-beda17715bcc	704972d0-b1cf-47cd-a16f-b484a6ebb6d9	SALE	0.500	90.00	45.00	SALE-20261123-2810	POS Sale SALE-20261123-2810 - Batch BATCH-P8-578950	46756714-1765-46ed-a539-9b24dc65f0a3	2026-11-23 13:13:01.458+00
7222f004-2a30-4034-b707-7b810686f9db	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0643f098-f4e9-44ad-a7f8-0e3847b0bbc3	SALE	2.500	90.00	225.00	SALE-20261123-5799	POS Sale SALE-20261123-5799 - Batch BATCH-P8-965335	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:06.128+00
2e7b6d58-e420-42ba-9c64-0d0084d4575f	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0643f098-f4e9-44ad-a7f8-0e3847b0bbc3	SALE	1.250	90.00	112.50	SALE-20261123-5799	POS Sale SALE-20261123-5799 - Batch BATCH-P8-965335	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:06.135+00
1d32a266-e5d1-4c11-a236-6d3c2007b08a	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0643f098-f4e9-44ad-a7f8-0e3847b0bbc3	SALE	1.000	90.00	90.00	SALE-20261123-9775	POS Sale SALE-20261123-9775 - Batch BATCH-P8-965335	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:06.271+00
9002b3cc-6e60-42ee-9752-2b55a70a872d	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0643f098-f4e9-44ad-a7f8-0e3847b0bbc3	SALE	0.500	90.00	45.00	SALE-20261123-3103	POS Sale SALE-20261123-3103 - Batch BATCH-P8-965335	ffa9dec5-5cf8-43fc-a65d-6c62a17bbe84	2026-11-23 13:36:06.366+00
6b4681b0-f22b-4f2d-90d1-cdf5cc876e23	6f0f8880-8fb7-4462-8f41-873f4377275b	8cfec8fd-105a-46fd-a171-1e2983923acc	SALE	2.500	90.00	225.00	SALE-20261123-5117	POS Sale SALE-20261123-5117 - Batch BATCH-P8-001644	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:22.297+00
d0b24c89-d182-4ee1-893b-773565d288fe	6f0f8880-8fb7-4462-8f41-873f4377275b	8cfec8fd-105a-46fd-a171-1e2983923acc	SALE	1.250	90.00	112.50	SALE-20261123-5117	POS Sale SALE-20261123-5117 - Batch BATCH-P8-001644	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:22.31+00
653a0f29-4f4d-4977-bd2d-3880c0c7b3d0	6f0f8880-8fb7-4462-8f41-873f4377275b	8cfec8fd-105a-46fd-a171-1e2983923acc	SALE	1.000	90.00	90.00	SALE-20261123-9967	POS Sale SALE-20261123-9967 - Batch BATCH-P8-001644	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:22.501+00
7d1e8cde-79f7-467b-931a-fac3d96c50f6	6f0f8880-8fb7-4462-8f41-873f4377275b	8cfec8fd-105a-46fd-a171-1e2983923acc	SALE	0.500	90.00	45.00	SALE-20261123-6647	POS Sale SALE-20261123-6647 - Batch BATCH-P8-001644	316c9862-5afe-4999-ab6a-e62c9a2738da	2026-11-23 13:53:22.754+00
26cc9872-db2e-4f3e-a748-1e67ccec71b9	5c0e9964-227e-49c2-a368-512e248625a3	1f3b614b-fc27-4506-b786-246accf030ca	WASTAGE	5.000	100.00	500.00	27fd4cd9-4418-4997-889a-4ca7a7b147bc	Wastage (SPOILED): =SUM(test) Spoilage due to excessive heat	79b7560e-ff3a-447a-a200-914d033f1321	2026-11-24 06:57:14.902+00
8a849d65-d224-44ca-865b-499ac070f145	22412303-c3cf-4379-8c2e-6f787b1cbc74	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.935+00
3457906a-93b9-4dce-a8c2-d01b06907208	8b007852-3c45-46ba-92e7-56f3d29ba3be	44399bb3-5017-4ac9-83a0-40c8fc57acdf	WASTAGE	5.000	100.00	500.00	b691fcc0-d2d0-4529-a740-72cecff975c4	Wastage (SPOILED): =SUM(test) Spoilage due to excessive heat	130e5a8a-4357-4577-846f-ea7669ca45b5	2026-11-24 06:57:38.435+00
b6ae1140-e17f-4ab5-8c3c-65dc4897122d	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	deaa9e75-03e6-4254-a80e-3710c4b200de	RECEIPT	15.000	80.00	1200.00	PO-20261124-2806	Receipt PO PO-20261124-2806: Received partial batch of Product 1	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:38.834+00
0fdf0b7e-6adb-4f81-946a-4736b2eacd62	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	5963ac2c-26f9-43aa-bf07-8986f61607bb	RECEIPT	15.000	80.00	1200.00	PO-20261124-2806	Receipt PO PO-20261124-2806: Received remaining goods	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:38.946+00
5f6b236d-490c-45a0-9620-58e572c41869	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	7cb429e8-5286-44fb-9909-a44bae4db4b5	RECEIPT	20.000	150.00	3000.00	PO-20261124-2806	Receipt PO PO-20261124-2806: Received remaining goods	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:38.964+00
492e80fa-111f-4889-bc2b-7eb257f1e893	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	deaa9e75-03e6-4254-a80e-3710c4b200de	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:39.184+00
2a06bdb7-0dfc-4d04-a30f-977de6e4b454	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	cf10fe46-5bcc-48f1-b280-e06c394e92e2	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:39.215+00
4bc83efe-d35a-4944-9cda-7797b623a934	0235b4b3-cf99-4745-b690-c68aeb19bb52	52bb17ec-5c65-4193-9c70-c3d5e8c18b22	SALE	2.500	90.00	225.00	SALE-20261124-2711	POS Sale SALE-20261124-2711 - Batch BATCH-P8-457847	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:39.333+00
b17e5e2b-bc1b-4391-a5d7-4d5dd6f26bed	0235b4b3-cf99-4745-b690-c68aeb19bb52	52bb17ec-5c65-4193-9c70-c3d5e8c18b22	SALE	1.250	90.00	112.50	SALE-20261124-2711	POS Sale SALE-20261124-2711 - Batch BATCH-P8-457847	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:39.356+00
0c1925b0-07c5-45d3-948b-4c19b6e0e984	0235b4b3-cf99-4745-b690-c68aeb19bb52	52bb17ec-5c65-4193-9c70-c3d5e8c18b22	SALE	1.000	90.00	90.00	SALE-20261124-3437	POS Sale SALE-20261124-3437 - Batch BATCH-P8-457847	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:39.664+00
8670a941-8100-465d-8c1e-1d8e496303a0	0235b4b3-cf99-4745-b690-c68aeb19bb52	52bb17ec-5c65-4193-9c70-c3d5e8c18b22	SALE	0.500	90.00	45.00	SALE-20261124-9222	POS Sale SALE-20261124-9222 - Batch BATCH-P8-457847	633b30fd-d1e9-4a50-8eb4-f9ec65437803	2026-11-24 06:57:39.898+00
c01098f4-3ce5-4b49-bc8f-5d6f3abe7e1b	6f145480-3e1f-474e-bf9c-226da5aa9bbe	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:17.133+00
65b79abc-d7bb-4d4d-8f33-e32d589db72e	c8b1d428-2ea1-4755-8233-63ccf030e3ab	9d6f6087-fa5f-48be-8401-e3e15086484d	WASTAGE	5.000	100.00	500.00	a0dd091f-92e8-4406-b737-9b04176d390a	Wastage (SPOILED): =SUM(test) Spoilage due to excessive heat	e5dff263-0e10-436b-9114-09d9b6d4c0f8	2026-11-24 07:07:37.954+00
1ae9e9f6-117e-4480-aae3-2d21b140c287	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	07619b43-59d8-480f-a22e-4fc084fbc2ae	RECEIPT	15.000	80.00	1200.00	PO-20261124-2796	Receipt PO PO-20261124-2796: Received partial batch of Product 1	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.305+00
f632d48b-2f4a-42aa-9f2a-25727e81a3d3	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	56f436fc-1d59-4222-b915-6f0e207562e1	RECEIPT	15.000	80.00	1200.00	PO-20261124-2796	Receipt PO PO-20261124-2796: Received remaining goods	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.425+00
1a39c05c-b9b9-4180-9bee-fdb979bbe1ce	c3ba89b1-9590-4295-87a5-e388ea0d5c62	6ea28164-d417-4ef8-af34-0a3dd1ee08bb	RECEIPT	20.000	150.00	3000.00	PO-20261124-2796	Receipt PO PO-20261124-2796: Received remaining goods	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.438+00
6c16fdc5-f237-46f8-b203-f23204a43460	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	07619b43-59d8-480f-a22e-4fc084fbc2ae	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.724+00
df41f5f3-4175-4fcb-ab8c-c22329e0da9e	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	5678427e-7ec8-48bb-9e03-611239f63cac	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.772+00
ecf22df2-55ce-4f1e-993f-389aa6d4d35b	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	6663b6aa-dfb5-4a7d-8343-a1f04beafd7a	SALE	2.500	90.00	225.00	SALE-20261124-9922	POS Sale SALE-20261124-9922 - Batch BATCH-P8-057045	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:38.821+00
e0101e83-fb93-4b85-a4df-746a930bce7b	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	6663b6aa-dfb5-4a7d-8343-a1f04beafd7a	SALE	1.250	90.00	112.50	SALE-20261124-9922	POS Sale SALE-20261124-9922 - Batch BATCH-P8-057045	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:38.836+00
904f4203-d599-4044-999f-91921d884e78	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	6663b6aa-dfb5-4a7d-8343-a1f04beafd7a	SALE	1.000	90.00	90.00	SALE-20261124-7235	POS Sale SALE-20261124-7235 - Batch BATCH-P8-057045	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:39.084+00
c2e39605-7066-43a8-9602-6a1dd7771fc8	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	6663b6aa-dfb5-4a7d-8343-a1f04beafd7a	SALE	0.500	90.00	45.00	SALE-20261124-1229	POS Sale SALE-20261124-1229 - Batch BATCH-P8-057045	51567a2d-a9e0-4185-8646-0f98a0f0b646	2026-11-24 07:07:39.317+00
adc2b198-1501-43f2-bbf6-da1ea42e2fb2	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	32d980b9-f7d7-4d6b-90df-2c1d41fa8a60	WASTAGE	5.000	100.00	500.00	7ff4bf39-025c-41ce-be30-2e416a94275a	Wastage (SPOILED): =SUM(test) Spoilage due to excessive heat	44d00831-336c-4001-b9de-e31dd81c0043	2026-11-24 07:09:10.687+00
b23b664e-167b-4a37-9a53-fcdee96be674	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	6e044bfb-19aa-4d5b-851f-ec6f6117fea2	RECEIPT	15.000	80.00	1200.00	PO-20261124-1372	Receipt PO PO-20261124-1372: Received partial batch of Product 1	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.224+00
9fc52b3f-a3a1-479b-bbcf-40a09ea34980	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	fb12a416-3e66-4c2a-8322-12e3db62e1de	RECEIPT	15.000	80.00	1200.00	PO-20261124-1372	Receipt PO PO-20261124-1372: Received remaining goods	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.365+00
3265e111-36cc-4c14-b46a-e9893b8aa6f3	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	6add80bc-8a7c-4a6c-a025-d36a03d838ce	RECEIPT	20.000	150.00	3000.00	PO-20261124-1372	Receipt PO PO-20261124-1372: Received remaining goods	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.38+00
fb823d10-9ff5-4ab9-a137-cfa707e2fdb8	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	6e044bfb-19aa-4d5b-851f-ec6f6117fea2	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.626+00
c8bc5c2d-8095-4b3d-a623-53f7f66c7e4d	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	e24b2c37-97e6-4362-9af4-5e34393254c2	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.668+00
3816629f-a55c-4a3f-b416-e2af7b3d3079	8b327643-ef88-43ee-97fb-93a2f4172324	61550d7e-20bf-428e-bccf-f9ac3b524536	SALE	2.500	90.00	225.00	SALE-20261124-5784	POS Sale SALE-20261124-5784 - Batch BATCH-P8-149938	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:11.678+00
171c43ab-5a23-4013-a45e-1a3b32266bc4	8b327643-ef88-43ee-97fb-93a2f4172324	61550d7e-20bf-428e-bccf-f9ac3b524536	SALE	1.250	90.00	112.50	SALE-20261124-5784	POS Sale SALE-20261124-5784 - Batch BATCH-P8-149938	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:11.692+00
1b681ae0-be9e-4058-97f8-a0c45707bd0a	8b327643-ef88-43ee-97fb-93a2f4172324	61550d7e-20bf-428e-bccf-f9ac3b524536	SALE	1.000	90.00	90.00	SALE-20261124-6330	POS Sale SALE-20261124-6330 - Batch BATCH-P8-149938	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:11.98+00
51caf0cf-0725-4a00-9dbd-b7091f98b90e	8b327643-ef88-43ee-97fb-93a2f4172324	61550d7e-20bf-428e-bccf-f9ac3b524536	SALE	0.500	90.00	45.00	SALE-20261124-9056	POS Sale SALE-20261124-9056 - Batch BATCH-P8-149938	f3fd9946-205c-4954-9a95-f857dcec8562	2026-11-24 07:09:12.203+00
4fcfab37-0cb8-497a-9bd1-d3f829c0fe43	fca83208-dd55-4a48-9980-5f597e991833	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:57.001+00
0167354d-3498-4796-86df-b2c405112c93	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.536+00
63bedd9b-0aa8-4e3f-85e8-90d9388df61b	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	cdbb2d33-0d93-478d-8a5f-8f30fa0a4944	WASTAGE	5.000	100.00	500.00	49c5a9b6-6b5f-4ce4-8b99-080ed37aba60	Wastage (SPOILED): =SUM(test) Spoilage due to excessive heat	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	2026-11-24 08:44:45.922+00
92236b23-ec96-4a3e-bebb-ee114cf3b7df	26249704-a83b-4314-b038-20c7748caf15	86cd617d-57d5-4841-81b2-4eae55a7d252	RECEIPT	15.000	80.00	1200.00	PO-20261124-4393	Receipt PO PO-20261124-4393: Received partial batch of Product 1	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.329+00
9838e554-110a-41e9-93ab-f02b03f7edb0	26249704-a83b-4314-b038-20c7748caf15	50bac426-b2a3-49bf-a5d7-7039f4a32138	RECEIPT	15.000	80.00	1200.00	PO-20261124-4393	Receipt PO PO-20261124-4393: Received remaining goods	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.428+00
c6a2723c-f6d6-49bd-9dfb-7c7c0bc67baf	608f70ab-eb0d-4157-ac30-23aefc21dedd	d2cb4dd0-0471-448e-8537-3a92180aae26	RECEIPT	20.000	150.00	3000.00	PO-20261124-4393	Receipt PO PO-20261124-4393: Received remaining goods	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.439+00
b4ea8004-fff4-4f44-aa16-bb350778def7	26249704-a83b-4314-b038-20c7748caf15	86cd617d-57d5-4841-81b2-4eae55a7d252	ADJUSTMENT	3.500	80.00	280.00	\N	[DECREASE] Routine physical count adjustment	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.656+00
f4f970bd-2f00-4d28-a448-0d85dac05680	26249704-a83b-4314-b038-20c7748caf15	ed2b9722-0541-4ba1-a04d-d35440d79323	ADJUSTMENT	5.000	80.00	400.00	\N	[INCREASE] Found extra unopened crates in cold room	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.691+00
46c532f5-f8fa-4987-ad92-f747f498b9ee	90045f86-ed8d-41b8-85c2-93f330968f8b	e1c9aa0c-8201-4ebb-9036-a1d8afcb02bd	SALE	2.500	90.00	225.00	SALE-20261124-3642	POS Sale SALE-20261124-3642 - Batch BATCH-P8-885033	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:46.779+00
72d0e6ac-bd71-4c85-aed5-f28ce41b5c04	90045f86-ed8d-41b8-85c2-93f330968f8b	e1c9aa0c-8201-4ebb-9036-a1d8afcb02bd	SALE	1.250	90.00	112.50	SALE-20261124-3642	POS Sale SALE-20261124-3642 - Batch BATCH-P8-885033	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:46.793+00
013cab1d-07ea-4a54-a146-a3634a137099	90045f86-ed8d-41b8-85c2-93f330968f8b	e1c9aa0c-8201-4ebb-9036-a1d8afcb02bd	SALE	1.000	90.00	90.00	SALE-20261124-2611	POS Sale SALE-20261124-2611 - Batch BATCH-P8-885033	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:47.094+00
79446c23-a8bf-4e7c-b30e-0699242dc344	90045f86-ed8d-41b8-85c2-93f330968f8b	e1c9aa0c-8201-4ebb-9036-a1d8afcb02bd	SALE	0.500	90.00	45.00	SALE-20261124-2810	POS Sale SALE-20261124-2810 - Batch BATCH-P8-885033	89460626-15b6-45e4-89c0-3c37b2d1884a	2026-11-24 08:44:47.31+00
45a094ea-e0a6-4245-928d-9ee1bcf53e48	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	\N	ADJUSTMENT	2.500	250.00	625.00	\N	\N	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.813+00
\.


--
-- Data for Name: Notification; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Notification" (id, type, title, message, "isRead", "deduplicationKey", "productId", "createdAt") FROM stdin;
913ee351-a2e5-421e-8f03-493cd4305684	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 434558 (Batch BATCH-P9-EXP-434558)	Batch "BATCH-P9-EXP-434558" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:2c97ad1b-75ef-4cc8-93f1-eb5b6a829248:2026-11-24	5c0e9964-227e-49c2-a368-512e248625a3	2026-11-24 06:57:15.193+00
c2636e25-18f1-4704-929a-5405b0974b9e	LOW_STOCK	Low Stock: Test Veg 6ee09d90	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:1a35c647-0e43-48f9-8426-efd613c41818:2026-11-24	1a35c647-0e43-48f9-8426-efd613c41818	2026-11-24 06:57:15.022+00
4cdba0c3-340f-4798-adff-050deeb4710c	LOW_STOCK	Low Stock: Test Veg 067c301e	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3:2026-11-24	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	2026-11-24 06:57:15.03+00
3ddf232f-0fc6-44ce-bdd8-2355eba4f79a	LOW_STOCK	Low Stock: Test Veg ae481b48	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:a806303a-65c2-4ac2-9949-a559fdcd5ac1:2026-11-24	a806303a-65c2-4ac2-9949-a559fdcd5ac1	2026-11-24 06:57:15.035+00
53a7ee84-0fab-4390-bf21-cd0d93b93408	LOW_STOCK	Low Stock: Test Veg d50526d5	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:81a36031-8624-4fc4-815e-4f018db192ca:2026-11-24	81a36031-8624-4fc4-815e-4f018db192ca	2026-11-24 06:57:15.04+00
91a1f54b-b793-477f-88c0-84719e794f06	LOW_STOCK	Low Stock: Gotukola	Usable stock (0.000 kg) has fallen below the minimum threshold (2.000 kg).	t	LOW_STOCK:3fd3a633-ab0f-4116-aad6-54112ebd84f6:2026-11-24	3fd3a633-ab0f-4116-aad6-54112ebd84f6	2026-11-24 06:57:15.048+00
b42a995e-bb91-4315-8fba-5f3c38807252	LOW_STOCK	Low Stock: Mukunuwenna	Usable stock (0.000 kg) has fallen below the minimum threshold (2.000 kg).	t	LOW_STOCK:4f23d5c1-e4db-461e-ac15-f7053bdd29a6:2026-11-24	4f23d5c1-e4db-461e-ac15-f7053bdd29a6	2026-11-24 06:57:15.055+00
3a9a8d4f-9c74-4255-8577-598a97682765	LOW_STOCK	Low Stock: Tomatoes	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:96ee9ab9-a069-4129-b1b1-931c24d71d6d:2026-11-24	96ee9ab9-a069-4129-b1b1-931c24d71d6d	2026-11-24 06:57:15.066+00
1b170ed2-a712-4df8-be7e-fb4bc426ab50	LOW_STOCK	Low Stock: Test Veg 147fc9ba	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:493553d9-69b8-4a81-b12d-cb024d808aee:2026-11-24	493553d9-69b8-4a81-b12d-cb024d808aee	2026-11-24 06:57:15.076+00
f0c834a8-7f80-401c-9399-ca003c695d8d	LOW_STOCK	Low Stock: Organic Tomato 86040	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:16344194-169a-4f14-95a5-63be91541230:2026-11-24	16344194-169a-4f14-95a5-63be91541230	2026-11-24 06:57:15.086+00
80b0cf2c-245d-4d1b-8942-7a3123d3a24e	LOW_STOCK	Low Stock: Carrots	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:c4341c35-12ce-40b4-81a8-f3bc0803429d:2026-11-24	c4341c35-12ce-40b4-81a8-f3bc0803429d	2026-11-24 06:57:15.12+00
4e7eb296-7fa9-48b9-af9d-fa15771cd078	LOW_STOCK	Low Stock: Organic Tomato 35652	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:72e104d5-2588-4e8b-a8f7-30104f7d21e9:2026-11-24	72e104d5-2588-4e8b-a8f7-30104f7d21e9	2026-11-24 06:57:15.098+00
bd860c33-9d4d-41fd-ae2d-76bef416cf2b	LOW_STOCK	Low Stock: Organic Tomato 61198	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:8814b556-bbac-40e8-9c7e-a33c4ffae4b7:2026-11-24	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	2026-11-24 06:57:15.108+00
00c16ac7-1e53-47ff-900e-c55facd3a390	LOW_STOCK	Low Stock: Organic Tomato 79851	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:cc070c79-33e2-45c5-871e-f6659dc8be3c:2026-11-24	cc070c79-33e2-45c5-871e-f6659dc8be3c	2026-11-24 06:57:15.125+00
9c0800e2-cbb0-4d9e-b937-e57087106414	LOW_STOCK	Low Stock: Organic Tomato 19552	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:efb9db59-9ac4-4dcc-8a79-3597e2f27e30:2026-11-24	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	2026-11-24 06:57:15.134+00
b5449152-ebd0-4fb3-bf22-2c30e23e0d9c	LOW_STOCK	Low Stock: P7 Tomato 147292	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:066fc851-150d-49ea-b17a-6935385ccf1a:2026-11-24	066fc851-150d-49ea-b17a-6935385ccf1a	2026-11-24 06:57:15.14+00
7503d721-19db-4980-9c8a-13034e0c1638	LOW_STOCK	Low Stock: Organic Tomato 46841	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:aa24db18-19b9-4ac6-acfc-e5db33401e56:2026-11-24	aa24db18-19b9-4ac6-acfc-e5db33401e56	2026-11-24 06:57:15.149+00
95d536b5-78d4-4459-a2c9-e246a2dc65cd	LOW_STOCK	Low Stock: P7 Tomato 578933	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa:2026-11-24	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	2026-11-24 06:57:15.155+00
760e7928-f19b-4f38-88b9-2e35bf0d6392	LOW_STOCK	Low Stock: Organic Tomato 78355	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:03fc7292-09b2-430f-8574-7c38040e8063:2026-11-24	03fc7292-09b2-430f-8574-7c38040e8063	2026-11-24 06:57:15.162+00
ba4b584d-6f67-43c9-9f5c-e57f8fe16f52	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 4f5d7465 (Batch BATCH-EARLY-e289e0)	Batch "BATCH-EARLY-e289e0" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:d4230cc0-149d-4bc6-bf0e-fdc40a6e0fcd:2026-11-24	80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	2026-11-24 06:57:15.174+00
d44c8040-0828-4b96-a95b-4a62727a44cd	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 0f356a78 (Batch BATCH-EARLY-250400)	Batch "BATCH-EARLY-250400" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:0752c151-4056-459a-a46d-0e523b0f3b7f:2026-11-24	147f2301-d63c-43e6-9df4-e12dec5b882d	2026-11-24 06:57:15.183+00
a76ae671-d4da-4590-824a-17bfd3c8c701	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg f6e088c1 (Batch BATCH-EARLY-059076)	Batch "BATCH-EARLY-059076" has 10.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:2aa37af2-dcad-46b9-9e8f-05dcc679004c:2026-11-24	4f9091c3-b983-463a-b5df-97b464cf521a	2026-11-24 06:57:15.188+00
ba7c08a8-7fa0-4682-b928-e534428af936	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 457708 (Batch BATCH-P9-EXP-457708)	Batch "BATCH-P9-EXP-457708" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:42d3e119-a62b-4ca6-83e1-dd19e402d3ba:2026-11-24	8b007852-3c45-46ba-92e7-56f3d29ba3be	2026-11-24 06:57:39.008+00
444deac4-2d14-46a7-85d4-211b850520c2	LOW_STOCK	Low Stock: Organic Tomato 57293	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:5e4c9496-43e1-4c57-b20d-408f668c5242:2026-11-24	5e4c9496-43e1-4c57-b20d-408f668c5242	2026-11-24 06:57:38.878+00
444975c8-06df-41db-bfde-d4daf0824216	LOW_STOCK	Low Stock: P6 Product 1 457743	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:cbf6c6f0-0301-49b7-9821-a1cbd82b9898:2026-11-24	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	2026-11-24 06:57:38.906+00
ea439f83-de0a-4e84-af30-0b98b687a625	LOW_STOCK	Low Stock: P7 Tomato 457657	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:5fa5552f-d8da-48da-86cb-c9617ca4e1ea:2026-11-24	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	2026-11-24 06:57:38.916+00
d7be8b35-0ebb-4243-8b41-d7cfe48254ef	LOW_STOCK	Low Stock: P6 Product 2 457743	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:94b7177a-1c12-4d25-8a1b-4fc7a93d479a:2026-11-24	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	2026-11-24 06:57:38.927+00
a6526d27-0663-4dd8-8904-84879c6578cd	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 275e58c1 (Batch BATCH-EARLY-17dae3)	Batch "BATCH-EARLY-17dae3" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:d764cea0-1c1d-4474-97df-4acaa4db0e99:2026-11-24	2be5f376-d6e9-4bff-b759-b5163bdbba55	2026-11-24 07:07:39.004+00
bbc3afed-3e0a-4b43-bf11-43539a224b39	LOW_STOCK	Low Stock: P7 Tomato 056896	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:1516be35-2b79-4b72-85f9-692cdf9cf7bf:2026-11-24	1516be35-2b79-4b72-85f9-692cdf9cf7bf	2026-11-24 07:07:38.435+00
7f8007c1-8f1c-49e2-a65b-8fee7b218347	LOW_STOCK	Low Stock: P6 Product 1 057207	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:9498ce3d-45c9-4c47-9cd2-d0337f1667e7:2026-11-24	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	2026-11-24 07:07:38.457+00
04c781c9-1a9e-4226-b90c-fa4727e8fce4	LOW_STOCK	Low Stock: P6 Product 2 057207	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:c3ba89b1-9590-4295-87a5-e388ea0d5c62:2026-11-24	c3ba89b1-9590-4295-87a5-e388ea0d5c62	2026-11-24 07:07:38.482+00
de830691-e73b-46ee-8ef1-472eb80332b6	LOW_STOCK	Low Stock: Organic Tomato 56548	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:3c80c1ba-3f80-4b58-9817-d712f9b588e6:2026-11-24	3c80c1ba-3f80-4b58-9817-d712f9b588e6	2026-11-24 07:07:38.507+00
2cc9ba5e-f395-48cd-be5e-b02d0f43c45e	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg d1d41f43 (Batch BATCH-EARLY-e81f2f)	Batch "BATCH-EARLY-e81f2f" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:e9d327fe-12e8-4f2a-999c-44b188e6f731:2026-11-24	5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	2026-11-24 07:07:38.596+00
3e447245-fb99-4d37-887a-1b491de5b505	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 057140 (Batch BATCH-P9-EXP-057140)	Batch "BATCH-P9-EXP-057140" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:515500cd-c761-4588-b978-6cc94dba389c:2026-11-24	c8b1d428-2ea1-4755-8233-63ccf030e3ab	2026-11-24 07:07:38.61+00
d5be10c0-0ce5-4c62-b7b5-bb3663a61e76	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 149815 (Batch BATCH-P9-EXP-149815)	Batch "BATCH-P9-EXP-149815" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:824e252b-02d6-4538-a4f3-d35ccf5de281:2026-11-24	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	2026-11-24 07:09:11.197+00
09614d20-904f-4cb7-9328-43e4aec76cf6	LOW_STOCK	Low Stock: P6 Product 1 149920	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb:2026-11-24	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	2026-11-24 07:09:11.114+00
85dddc4f-51f6-4c7a-8fe1-aea00ba20ef8	LOW_STOCK	Low Stock: P6 Product 2 149920	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79:2026-11-24	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	2026-11-24 07:09:11.126+00
69114ae0-cc28-4a8d-bfb0-69c4ba0c007e	LOW_STOCK	Low Stock: P7 Tomato 149850	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:b2738904-fa50-4000-a77d-166cf95da78c:2026-11-24	b2738904-fa50-4000-a77d-166cf95da78c	2026-11-24 07:09:11.139+00
e65129dd-ad72-4a69-a096-381e8df74ef4	LOW_STOCK	Low Stock: Organic Tomato 49413	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1:2026-11-24	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	2026-11-24 07:09:11.151+00
47d32c11-b8ab-49de-97a8-38e6acbda399	EXPIRY_WARNING	Expiring Soon: P9 Lettuce 884830 (Batch BATCH-P9-EXP-884830)	Batch "BATCH-P9-EXP-884830" has 5.000 kg remaining, expiring on 11/25/2026. Prioritize sales or consider markdown.	t	EXPIRY:0078ae10-b1c3-4f49-915c-b4de1787e336:2026-11-24	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	2026-11-24 08:44:46.312+00
082f67de-1f76-4960-99ae-dc1d2deab929	LOW_STOCK	Low Stock: P7 Tomato 884911	Usable stock (0.000 kg) has fallen below the minimum threshold (0.000 kg).	t	LOW_STOCK:08b2af15-9c96-4586-a917-4b22899c0ef2:2026-11-24	08b2af15-9c96-4586-a917-4b22899c0ef2	2026-11-24 08:44:46.218+00
9e249e73-290e-4b81-b5c3-085de74b4b55	LOW_STOCK	Low Stock: P6 Product 1 884793	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:26249704-a83b-4314-b038-20c7748caf15:2026-11-24	26249704-a83b-4314-b038-20c7748caf15	2026-11-24 08:44:46.231+00
31ec192c-c1a3-40bc-91ef-6558e7668924	LOW_STOCK	Low Stock: P6 Product 2 884793	Usable stock (0.000 kg) has fallen below the minimum threshold (5.000 kg).	t	LOW_STOCK:608f70ab-eb0d-4157-ac30-23aefc21dedd:2026-11-24	608f70ab-eb0d-4157-ac30-23aefc21dedd	2026-11-24 08:44:46.242+00
85c2e6c0-8575-48d8-ad2a-e8cc9173fcc1	LOW_STOCK	Low Stock: Organic Tomato 84301	Usable stock (0.000 kg) has fallen below the minimum threshold (10.000 kg).	t	LOW_STOCK:74d458ce-6163-4fca-a909-ffa5cb0382d1:2026-11-24	74d458ce-6163-4fca-a909-ffa5cb0382d1	2026-11-24 08:44:46.252+00
450d88dd-c772-44d2-9c1e-a460bd40bcf1	EXPIRY_WARNING	Expiring Soon: FEFO Test Veg 89e199ba (Batch BATCH-EARLY-35dfc3)	Batch "BATCH-EARLY-35dfc3" has 10.000 kg remaining, expiring on 11/26/2026. Prioritize sales or consider markdown.	t	EXPIRY:4b002093-008d-469d-adf5-77ba1c9b5082:2026-11-24	60119f57-956d-4939-a905-2a508fb67d4b	2026-11-24 08:44:46.3+00
\.


--
-- Data for Name: Payment; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Payment" (id, "saleId", amount, "paymentMethod", status, "idempotencyKey", "referenceNumber", notes, "createdAt", "updatedAt") FROM stdin;
4b3b93bc-db35-4508-b5c5-6f6fb11b66d8	f1d06917-e442-4e6a-a572-71bad359637b	700.00	CASH	PAID	IDEMP-PAY1-3224b629-8de3-4893-ba17-7733f8b5763b	\N	\N	2026-10-19 04:26:02.862+00	2026-10-19 04:26:02.862+00
0fbc297a-823d-4dc3-ab59-5c7513f1da81	2a361969-a0e0-40bc-ac88-f6f2a7759bae	400.00	CASH	FAILED	IDEMP-F1-430edb06-d701-454d-b04b-3038f0a1b083	\N	\N	2026-10-19 04:26:02.888+00	2026-10-19 04:26:02.888+00
29c420e6-1cfa-45db-980c-24b3e2c6d82e	2a361969-a0e0-40bc-ac88-f6f2a7759bae	400.00	CASH	FAILED	IDEMP-F2-9fc054f3-cf09-444a-ba9c-faadc6358e22	\N	\N	2026-10-19 04:26:02.89+00	2026-10-19 04:26:02.89+00
44c6b183-7567-4d74-a81c-91d9dd2ad078	01e2928b-c802-4ad4-8ce6-699cd86c5326	700.00	CASH	PAID	IDEMP-PAY1-b2be7e8a-3dca-444b-8059-ff040dabacac	\N	\N	2026-10-19 04:28:21.512+00	2026-10-19 04:28:21.512+00
41bb57de-5fc1-47c9-8f60-b2b2e7b15881	0f331401-a406-4872-a320-d3ba635b1fce	400.00	CASH	FAILED	IDEMP-F1-b118a7ff-32ec-42f6-88aa-fd938a703206	\N	\N	2026-10-19 04:28:21.533+00	2026-10-19 04:28:21.533+00
e41ba45c-b804-42c7-9162-08b673a2f0f0	0f331401-a406-4872-a320-d3ba635b1fce	400.00	CASH	FAILED	IDEMP-F2-64b383b7-a152-4235-9209-6cbeb355766b	\N	\N	2026-10-19 04:28:21.537+00	2026-10-19 04:28:21.537+00
124625e4-2044-46b9-bd46-7fb9de7ac7a5	d79648e5-1a43-449a-8cb9-21799be454af	700.00	CASH	PAID	IDEMP-PAY1-77934230-5452-4c20-b2ab-26640438d917	\N	\N	2026-10-20 04:01:52.584+00	2026-10-20 04:01:52.584+00
8cd2e6d6-aac9-43f2-bb2b-ef57dd422531	fbd8ec9c-53e3-45ea-b3dd-f763e38ac5fa	400.00	CASH	FAILED	IDEMP-F1-3ec4ebfa-1756-4707-921a-96f1321aea43	\N	\N	2026-10-20 04:01:52.615+00	2026-10-20 04:01:52.615+00
eb3a1b7e-92b4-4f06-83c4-9cdf936fcf1a	fbd8ec9c-53e3-45ea-b3dd-f763e38ac5fa	400.00	CASH	FAILED	IDEMP-F2-05a0e758-5dee-4b8f-a7ad-bbcbdf397968	\N	\N	2026-10-20 04:01:52.62+00	2026-10-20 04:01:52.62+00
ca20bc9d-f015-452c-9030-d9e9966a7c05	b91e3865-39fa-4127-b4b0-baf2ae719d24	700.00	CASH	PAID	IDEMP-PAY1-c4b7d681-3241-41e7-95a4-b66ddf691469	\N	\N	2026-10-20 04:03:40.477+00	2026-10-20 04:03:40.477+00
6fd9d8d5-1fe3-42db-a057-275ecbea6b60	fc3794de-d94d-4849-afcb-146e87757a6b	400.00	CASH	FAILED	IDEMP-F1-9dc7b433-b372-48da-86fb-42fdcf18c6a2	\N	\N	2026-10-20 04:03:40.5+00	2026-10-20 04:03:40.5+00
4b081882-4970-4af5-840c-621519d432e4	fc3794de-d94d-4849-afcb-146e87757a6b	400.00	CASH	FAILED	IDEMP-F2-661fda69-d714-4340-84df-495ff9d9bb76	\N	\N	2026-10-20 04:03:40.504+00	2026-10-20 04:03:40.504+00
6e4e9f8f-75a1-48d1-9c9d-db049a3ba758	f7316262-e40b-4ce3-a159-51feb610d8a9	700.00	CASH	PAID	IDEMP-PAY1-5a29abe8-514b-4e15-af21-c00a1d771a4b	\N	\N	2026-10-20 05:35:53.06+00	2026-10-20 05:35:53.06+00
98c1e490-bda8-4002-a089-f96bf17ba715	893f97f7-26c9-47b5-941a-1eef38283d2f	400.00	CASH	FAILED	IDEMP-F1-4fda73f1-2f02-4d30-8e15-94651f46d540	\N	\N	2026-10-20 05:35:53.091+00	2026-10-20 05:35:53.091+00
bcf5832d-99ea-4fba-9167-b80a9d58e473	893f97f7-26c9-47b5-941a-1eef38283d2f	400.00	CASH	FAILED	IDEMP-F2-d04c88f4-aba9-4a6f-9142-d9eaf499596b	\N	\N	2026-10-20 05:35:53.095+00	2026-10-20 05:35:53.095+00
d0c73214-e5c3-4f05-b609-ade19e72ca6a	9d307217-b2fb-4cc1-ba81-fd70a8cd9de7	700.00	CASH	PAID	IDEMP-PAY1-cd6f5fc7-a0dc-4cf5-9f46-11fdc2f33fe4	\N	\N	2026-11-23 10:12:36.228+00	2026-11-23 10:12:36.228+00
28bb7d1f-2e5b-4e45-a359-10089bc94848	91eb8cd9-208c-4af7-b96a-1d717d2e6aef	400.00	CASH	FAILED	IDEMP-F1-658689d8-1804-4445-b32c-c6a2dabf99c8	\N	\N	2026-11-23 10:12:36.252+00	2026-11-23 10:12:36.252+00
4fe8c385-40f6-4a57-84d7-45c65a72b7ed	91eb8cd9-208c-4af7-b96a-1d717d2e6aef	400.00	CASH	FAILED	IDEMP-F2-6a0fdb54-1a07-4416-86fa-c109bb653c7d	\N	\N	2026-11-23 10:12:36.255+00	2026-11-23 10:12:36.255+00
77f10a28-3ad6-4528-aa87-c138c163ac0f	bf44b9fd-c812-4433-83e3-e8899a1457de	700.00	CASH	PAID	IDEMP-PAY1-dd039647-0331-417e-bdea-dc7aa34787f6	\N	\N	2026-11-23 11:47:43.55+00	2026-11-23 11:47:43.55+00
a8546aa6-542c-47f4-a9ef-792ff35ba7af	1bc088b5-bc9f-47c5-9ce7-726180fdc89d	400.00	CASH	FAILED	IDEMP-F1-5513ac4d-3358-4e35-b7e2-8dbfd3b33760	\N	\N	2026-11-23 11:47:43.585+00	2026-11-23 11:47:43.585+00
531320a1-11e5-48b6-96ce-4615a0631dcf	1bc088b5-bc9f-47c5-9ce7-726180fdc89d	400.00	CASH	FAILED	IDEMP-F2-73538fba-6868-4200-a397-db41a85c7d16	\N	\N	2026-11-23 11:47:43.59+00	2026-11-23 11:47:43.59+00
4f7a3282-e0f3-4693-b43f-bba7ab05b76e	6a510c57-66cd-43e4-9852-01bb70da120b	700.00	CASH	PAID	IDEMP-PAY1-5716778d-476f-4766-a4f3-3309ce23098f	\N	\N	2026-11-23 12:01:42.655+00	2026-11-23 12:01:42.655+00
b8fc0312-e06b-4929-a14a-1ce3829355d4	959f341c-a394-46f4-8ef1-db6e2a54257a	400.00	CASH	FAILED	IDEMP-F1-67013b56-9b6a-4379-87ec-d3f44f244f40	\N	\N	2026-11-23 12:01:42.687+00	2026-11-23 12:01:42.687+00
e05ad793-2b77-47ac-a5b1-d9ea4ed98050	959f341c-a394-46f4-8ef1-db6e2a54257a	400.00	CASH	FAILED	IDEMP-F2-7dfeafd2-527f-4473-a7a8-458a107aeb84	\N	\N	2026-11-23 12:01:42.692+00	2026-11-23 12:01:42.692+00
bef9f685-8119-40e0-85d3-318b94a1ee86	d9c582d4-2120-4601-9399-1fec361f5156	700.00	CASH	PAID	IDEMP-PAY1-43aa52e7-6839-4a47-b988-abfce3954b67	\N	\N	2026-11-23 12:32:08.382+00	2026-11-23 12:32:08.382+00
84cf152a-ab5c-442b-a2ac-b5f87eb3337a	e3783b27-29ea-4cda-94a0-d9da33a34cc7	400.00	CASH	FAILED	IDEMP-F1-a409c489-7977-43f4-9899-6637e5a2ca5b	\N	\N	2026-11-23 12:32:08.445+00	2026-11-23 12:32:08.445+00
71242fc2-d49b-48bb-8791-2f61413c87ef	e3783b27-29ea-4cda-94a0-d9da33a34cc7	400.00	CASH	FAILED	IDEMP-F2-6097d130-1da6-451e-b639-1db46db0e72b	\N	\N	2026-11-23 12:32:08.455+00	2026-11-23 12:32:08.455+00
740e277d-d648-4500-91f2-fec1bf6d9bc6	df60aca9-4d7d-48ec-bbb1-b58b49bbde82	700.00	CASH	PAID	IDEMP-PAY1-5c386f61-630a-43ef-a429-65caf0a359cb	\N	\N	2026-11-23 12:45:51.661+00	2026-11-23 12:45:51.661+00
3c62c3bb-d570-4b9b-80ea-bff1c1ff2325	ee69d226-78a8-4cc9-a467-526e332747d7	400.00	CASH	FAILED	IDEMP-F1-2fb34e6b-eab8-4d98-87d5-6cc342baaa2e	\N	\N	2026-11-23 12:45:51.698+00	2026-11-23 12:45:51.698+00
630d127f-9517-4557-93c8-79dbf1750d7d	ee69d226-78a8-4cc9-a467-526e332747d7	400.00	CASH	FAILED	IDEMP-F2-d7a77c19-c37e-4be2-ab1b-957291f57a02	\N	\N	2026-11-23 12:45:51.702+00	2026-11-23 12:45:51.702+00
a424bf56-fd56-433f-9af2-f4940d92579f	c9ae8019-1ef2-41ba-9168-19f33c7c71b0	160.00	SIMULATED	PAID	idemp-sim-91800	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-23 13:11:31.961+00	2026-11-23 13:11:31.961+00
f0ff3800-ab29-46ec-a68f-9852fb61cc52	bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	80.00	CASH	PAID	idemp-c2-92115	\N	\N	2026-11-23 13:11:32.216+00	2026-11-23 13:11:32.216+00
b3501bb5-b7d4-43d6-902c-c0cc1eaa7ba3	3e312a27-72aa-428b-abc0-20a38073a66a	600.00	CASH	PAID	idemp-p8-1795439547560	\N	\N	2026-11-23 13:12:29.537+00	2026-11-23 13:12:29.537+00
4342a9df-593f-4934-b80b-ff6d9c761c40	ade646b3-5a3d-48be-b00d-fe376dc66062	160.00	SIMULATED	PAID	idemp-sim-49650	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-23 13:12:29.799+00	2026-11-23 13:12:29.799+00
d574062e-8079-4dc9-ad71-6e44f7473e57	4a0ea530-a769-46a8-af0f-8708301cc83c	80.00	CASH	PAID	idemp-c2-49914	\N	\N	2026-11-23 13:12:30.025+00	2026-11-23 13:12:30.025+00
9d64b0f3-5905-4e81-a686-5ea343cc107d	d37ef8b3-74f2-4692-9e64-b41f5beb3b6c	700.00	CASH	PAID	IDEMP-PAY1-e2bca5c1-1bf8-4d23-9174-4a97e24385fd	\N	\N	2026-11-23 13:12:49.564+00	2026-11-23 13:12:49.564+00
c3285e47-acd6-4d8b-9c4a-2c51f3c3f2cf	cbcba974-45bd-43e4-a058-86991ea7b577	400.00	CASH	FAILED	IDEMP-F1-22b07168-27bb-407a-a980-1d12146911cb	\N	\N	2026-11-23 13:12:49.595+00	2026-11-23 13:12:49.595+00
27e8bf9b-532b-4985-b3c2-3fc046d0a62a	cbcba974-45bd-43e4-a058-86991ea7b577	400.00	CASH	FAILED	IDEMP-F2-b78f78ec-dffb-4aeb-8217-5c0c3894c66f	\N	\N	2026-11-23 13:12:49.599+00	2026-11-23 13:12:49.599+00
9a52be9f-7247-489f-9c30-9619eda3f106	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	600.00	CASH	PAID	idemp-p8-1795439578358	\N	\N	2026-11-23 13:13:00.853+00	2026-11-23 13:13:00.853+00
ae281075-0f2e-4680-be15-1aa3d3b86078	88b06a07-c067-4695-8b91-5f71ca94d411	160.00	SIMULATED	PAID	idemp-sim-80978	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-23 13:13:01.151+00	2026-11-23 13:13:01.151+00
cce76313-6dc6-4ebc-8eff-340ee1243be8	632729b4-15c2-466c-a40f-4ea8d648e7c1	80.00	CASH	PAID	idemp-c2-81292	\N	\N	2026-11-23 13:13:01.437+00	2026-11-23 13:13:01.437+00
f6734ac2-ea9d-4168-8ec8-38792c71d533	48ac3809-92ae-47ad-93b4-ebfff1714632	600.00	CASH	PAID	idemp-p8-1795440964943	\N	\N	2026-11-23 13:36:06.117+00	2026-11-23 13:36:06.117+00
78c7551a-39f8-4b30-8caf-f8e3974edadf	f9ca66cf-adaf-4190-b08d-2ddd68121179	160.00	SIMULATED	PAID	idemp-sim-66187	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-23 13:36:06.263+00	2026-11-23 13:36:06.263+00
ad25018b-6380-4d04-aefa-e268a369df54	ecd2dd09-ccae-4466-ab36-5b37928378d3	80.00	CASH	PAID	idemp-c2-66305	\N	\N	2026-11-23 13:36:06.36+00	2026-11-23 13:36:06.36+00
aa195b02-ee79-4737-a2b3-6def855b902e	666e8056-d538-46bb-a7cf-8493a2849712	600.00	CASH	PAID	idemp-p8-1795442001486	\N	\N	2026-11-23 13:53:22.277+00	2026-11-23 13:53:22.277+00
78dc3046-7001-44b0-985f-0f4fae925e4b	2b869f05-176a-4d6e-a78c-f624f73fcb00	160.00	SIMULATED	PAID	idemp-sim-02383	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-23 13:53:22.485+00	2026-11-23 13:53:22.485+00
157c85cf-9310-41ce-8fb6-6d5fc24b0896	16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	80.00	CASH	PAID	idemp-c2-02553	\N	\N	2026-11-23 13:53:22.723+00	2026-11-23 13:53:22.723+00
93e1ce0a-0d8d-454b-a60d-e77428f27204	286a30cd-2aad-4e0d-9507-9d24f02d0e38	700.00	CASH	PAID	IDEMP-PAY1-e5af0e9c-e6fa-4bff-884a-735c27e5b335	\N	\N	2026-11-24 06:57:29.782+00	2026-11-24 06:57:29.782+00
a01c2958-0e65-449c-9c08-790fceae5658	fd38f240-c81a-4ca7-9ad6-e1f2248c37f3	400.00	CASH	FAILED	IDEMP-F1-384d8eb3-2238-4c53-a426-79aa62d5e195	\N	\N	2026-11-24 06:57:29.818+00	2026-11-24 06:57:29.818+00
06813ad7-b967-415a-b80b-9a9f14c12f08	fd38f240-c81a-4ca7-9ad6-e1f2248c37f3	400.00	CASH	FAILED	IDEMP-F2-15b66616-5977-41f0-80a5-ae0b19ef2141	\N	\N	2026-11-24 06:57:29.823+00	2026-11-24 06:57:29.823+00
39a8ba6f-101a-429c-b1ae-bd141b26a03f	1b0e1d15-34e6-4285-a002-04e7c7de03f9	600.00	CASH	PAID	idemp-p8-1795503457296	\N	\N	2026-11-24 06:57:39.298+00	2026-11-24 06:57:39.298+00
fd9a8509-0a38-4f07-a104-01abc1e8bf2f	3d7d71f5-cc6a-4c9b-b54a-932fd6975715	160.00	SIMULATED	PAID	idemp-sim-59466	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-24 06:57:39.637+00	2026-11-24 06:57:39.637+00
441c369f-8b25-41f9-8e1c-1a87677f2e2c	29c178a8-61d7-4a81-a09c-df1f951a1974	80.00	CASH	PAID	idemp-c2-59762	\N	\N	2026-11-24 06:57:39.877+00	2026-11-24 06:57:39.877+00
735d3300-933e-4376-b11b-01910329337c	aafa66d7-b8b7-432f-ab76-9cd99da64802	700.00	CASH	PAID	IDEMP-PAY1-b6118e1e-0271-4c38-ada9-ec3388e8103c	\N	\N	2026-11-24 07:07:16.972+00	2026-11-24 07:07:16.972+00
3b84ecfa-fef3-4ab6-b224-9a6661c7a6e3	ded3bdef-dad1-4a0a-b7e4-3ef237c8ba4e	400.00	CASH	FAILED	IDEMP-F1-cbd969d0-8f96-448e-a98d-8a742806bf0c	\N	\N	2026-11-24 07:07:17.017+00	2026-11-24 07:07:17.017+00
b63a8abd-5791-4057-9ecb-63e89139e7a7	ded3bdef-dad1-4a0a-b7e4-3ef237c8ba4e	400.00	CASH	FAILED	IDEMP-F2-f97af017-ba60-4964-9a86-071fba12d2d7	\N	\N	2026-11-24 07:07:17.023+00	2026-11-24 07:07:17.023+00
d3ea3b6b-68b5-4472-b4b7-af05a37582e8	b4dacabf-52f2-4381-b88d-ab61862933f6	600.00	CASH	PAID	idemp-p8-1795504056549	\N	\N	2026-11-24 07:07:38.799+00	2026-11-24 07:07:38.799+00
8562dfd3-70c7-4dbb-8ae0-d49a5272b8ae	685486b4-846c-4f9c-92ca-db517006f04c	160.00	SIMULATED	PAID	idemp-sim-58917	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-24 07:07:39.064+00	2026-11-24 07:07:39.064+00
7999bc75-47bb-4cfa-8680-4223d2baf6dc	ddcc3199-f2f8-4a39-89fe-cbfce25e1397	80.00	CASH	PAID	idemp-c2-59157	\N	\N	2026-11-24 07:07:39.296+00	2026-11-24 07:07:39.296+00
8638bcdf-e263-47c2-a3be-e58031581d34	b4c4e161-f1e3-43a8-a422-90fe82eda288	600.00	CASH	PAID	idemp-p8-1795504149413	\N	\N	2026-11-24 07:09:11.656+00	2026-11-24 07:09:11.656+00
041faa15-d55a-4fb7-bead-d34ac1590204	18260e76-2ee1-40f9-a27d-c194fe9fd7a4	160.00	SIMULATED	PAID	idemp-sim-51804	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-24 07:09:11.959+00	2026-11-24 07:09:11.959+00
37fc4c77-09d0-4695-a2bc-db2f0400d98d	42a1b3a3-f506-49cb-a74f-b99e5b69c507	80.00	CASH	PAID	idemp-c2-52065	\N	\N	2026-11-24 07:09:12.182+00	2026-11-24 07:09:12.182+00
869b6e23-53a9-47ed-93d3-8a0b965af671	004a18b7-c50a-40d6-a869-bf7c9a63c721	700.00	CASH	PAID	IDEMP-PAY1-a34726c6-9ad8-4a10-aee8-f13ada8caa0f	\N	\N	2026-11-24 08:37:56.848+00	2026-11-24 08:37:56.848+00
36df1ef5-09c5-42a6-90a7-cc1dd510e643	b3202387-9f91-474b-9c3d-3c6b4590fa91	400.00	CASH	FAILED	IDEMP-F1-e9c19d37-5bc5-41fb-b16a-661592b754bd	\N	\N	2026-11-24 08:37:56.886+00	2026-11-24 08:37:56.886+00
e69db97f-89e0-428f-9dd4-e5edc2c803d6	b3202387-9f91-474b-9c3d-3c6b4590fa91	400.00	CASH	FAILED	IDEMP-F2-985d6175-14f5-4a0b-ade2-717d2b592038	\N	\N	2026-11-24 08:37:56.892+00	2026-11-24 08:37:56.892+00
9de72192-d541-4472-a4cb-10addd1aad33	bbe82bad-1af7-4039-b2c3-79d2af604cec	700.00	CASH	PAID	IDEMP-PAY1-26c04af0-f810-4a10-bb3f-7c5d715ffd32	\N	\N	2026-11-24 08:44:25.361+00	2026-11-24 08:44:25.361+00
46461b6e-21bd-4b66-9d79-179eb56be70f	79823e4b-3f8d-4e1a-8b80-f008947d85d5	400.00	CASH	FAILED	IDEMP-F1-d9438e72-ddab-40b7-89cf-db045090482f	\N	\N	2026-11-24 08:44:25.41+00	2026-11-24 08:44:25.41+00
8a97a4c1-2940-4617-a967-d4916fd28ca0	79823e4b-3f8d-4e1a-8b80-f008947d85d5	400.00	CASH	FAILED	IDEMP-F2-eff19bcf-d8f8-48dd-b1bd-0c8d900e3a1b	\N	\N	2026-11-24 08:44:25.417+00	2026-11-24 08:44:25.417+00
8a3415f4-8db1-4c08-828a-c88639552bf4	d423e341-6032-46aa-92b7-25d553fe93cf	600.00	CASH	PAID	idemp-p8-1795509884299	\N	\N	2026-11-24 08:44:46.75+00	2026-11-24 08:44:46.75+00
0249320e-8f1a-4dc4-bc1b-24f2cc11abc9	c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	160.00	SIMULATED	PAID	idemp-sim-86893	SIM-AUTH-987654	[SIMULATED PAYMENT] Test contactless simulated tap	2026-11-24 08:44:47.069+00	2026-11-24 08:44:47.069+00
3494e0df-e0bb-4514-8d3f-83d7fa08910c	24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	80.00	CASH	PAID	idemp-c2-87163	\N	\N	2026-11-24 08:44:47.292+00	2026-11-24 08:44:47.292+00
2bc714cb-81a3-457c-ac85-4fe1c83b6cfb	c5c9024f-3d50-45b7-8ca4-8cffafed1ef8	700.00	CASH	PAID	IDEMP-PAY1-bd55f039-2dac-41b4-8752-ccd9ccfbe388	\N	\N	2026-11-24 08:58:33.652+00	2026-11-24 08:58:33.652+00
632a4874-70c6-4a1e-8fb9-75e454bebcaa	a0172136-b76d-477d-af67-7027400ed147	400.00	CASH	FAILED	IDEMP-F1-2414bfa5-73c0-41e5-855c-4f763e2bc044	\N	\N	2026-11-24 08:58:33.687+00	2026-11-24 08:58:33.687+00
f16ac997-450b-4c9e-a9c4-4897fc3ce281	a0172136-b76d-477d-af67-7027400ed147	400.00	CASH	FAILED	IDEMP-F2-1ff0de1b-c6bf-483b-8ec4-85191ea11e8a	\N	\N	2026-11-24 08:58:33.692+00	2026-11-24 08:58:33.692+00
\.


--
-- Data for Name: PriceHistory; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PriceHistory" (id, "productId", "oldSellingPrice", "newSellingPrice", "oldPurchaseCost", "newPurchaseCost", reason, "changedById", "createdAt") FROM stdin;
3ae8c2ae-ed7a-4349-98a6-5b6e8fb6e719	16344194-169a-4f14-95a5-63be91541230	0.00	400.00	0.00	280.00	Initial pricing on product creation	0d790ef0-1d91-4900-803b-5711c7d1e69b	2026-11-23 10:11:26.557+00
832cf426-77da-4787-918e-b6754afe78f8	16344194-169a-4f14-95a5-63be91541230	400.00	450.00	280.00	310.00	Wholesale market price inflation	0d790ef0-1d91-4900-803b-5711c7d1e69b	2026-11-23 10:11:26.644+00
db090f52-76e2-40d6-9511-d3f7d3a193b7	72e104d5-2588-4e8b-a8f7-30104f7d21e9	0.00	400.00	0.00	280.00	Initial pricing on product creation	6f82cbb2-5d53-4379-be6d-c18bbc06df19	2026-11-23 10:12:16.12+00
393b5d48-9cce-4551-a10f-6758148bc2bb	72e104d5-2588-4e8b-a8f7-30104f7d21e9	400.00	450.00	280.00	310.00	Wholesale market price inflation	6f82cbb2-5d53-4379-be6d-c18bbc06df19	2026-11-23 10:12:16.185+00
6a29aa08-aad3-4284-a189-6a1a31e83a7e	72e104d5-2588-4e8b-a8f7-30104f7d21e9	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	6f82cbb2-5d53-4379-be6d-c18bbc06df19	2026-11-23 10:12:16.211+00
0dda3339-bd55-4ee7-b218-d14fc6aa1f2d	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	0.00	400.00	0.00	280.00	Initial pricing on product creation	abb50762-ab04-44ce-a82f-415f64f3f996	2026-11-23 10:12:42.499+00
7f17e578-c220-4c20-b05b-86fd0e7e3458	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	400.00	450.00	280.00	310.00	Wholesale market price inflation	abb50762-ab04-44ce-a82f-415f64f3f996	2026-11-23 10:12:42.777+00
97f18b26-0a73-4503-bf69-65b349b50c8c	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	abb50762-ab04-44ce-a82f-415f64f3f996	2026-11-23 10:12:42.905+00
7e3d0500-1dbd-4a77-b888-cac8b71f28cb	cc070c79-33e2-45c5-871e-f6659dc8be3c	0.00	400.00	0.00	280.00	Initial pricing on product creation	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	2026-11-23 11:48:00.929+00
75d09739-c184-47be-ad2d-e3763ee5e64c	cc070c79-33e2-45c5-871e-f6659dc8be3c	400.00	450.00	280.00	310.00	Wholesale market price inflation	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	2026-11-23 11:48:01.093+00
5aa14f62-2213-4cc8-81e8-91f3d51c4f4a	cc070c79-33e2-45c5-871e-f6659dc8be3c	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	2026-11-23 11:48:01.162+00
3ad40778-55f9-472e-b571-b483c2fb4139	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	0.00	400.00	0.00	280.00	Initial pricing on product creation	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	2026-11-23 12:02:00.966+00
f52ac18c-8d55-4a25-930d-2a5e100a0ad3	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	400.00	450.00	280.00	310.00	Wholesale market price inflation	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	2026-11-23 12:02:01.194+00
74c99981-2ffc-49e8-a935-16aa74f66fd0	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	2026-11-23 12:02:01.283+00
c662f5b4-908b-4009-9f10-d9086d15d1de	aa24db18-19b9-4ac6-acfc-e5db33401e56	0.00	400.00	0.00	280.00	Initial pricing on product creation	08864498-e8bd-4693-acaf-211fd0406cb2	2026-11-23 12:32:28.545+00
db058fa0-a912-44e0-9fbb-10b9c0d6a63b	aa24db18-19b9-4ac6-acfc-e5db33401e56	400.00	450.00	280.00	310.00	Wholesale market price inflation	08864498-e8bd-4693-acaf-211fd0406cb2	2026-11-23 12:32:28.753+00
b599447b-e52c-4c98-9062-5f6ac804c7bf	aa24db18-19b9-4ac6-acfc-e5db33401e56	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	08864498-e8bd-4693-acaf-211fd0406cb2	2026-11-23 12:32:28.847+00
5c614272-ba26-4f5a-833b-d535d7910517	03fc7292-09b2-430f-8574-7c38040e8063	0.00	400.00	0.00	280.00	Initial pricing on product creation	9d02ef61-6852-4b4a-8184-c33ff65d0b75	2026-11-23 13:13:00.153+00
8b814542-fcf9-4f3e-ae1a-30ba889b92cd	03fc7292-09b2-430f-8574-7c38040e8063	400.00	450.00	280.00	310.00	Wholesale market price inflation	9d02ef61-6852-4b4a-8184-c33ff65d0b75	2026-11-23 13:13:00.377+00
cddce4e3-a725-4adf-88e1-f39e4648670e	03fc7292-09b2-430f-8574-7c38040e8063	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	9d02ef61-6852-4b4a-8184-c33ff65d0b75	2026-11-23 13:13:00.47+00
b22ff2ad-f00a-498f-942e-7f286f28969f	5e4c9496-43e1-4c57-b20d-408f668c5242	0.00	400.00	0.00	280.00	Initial pricing on product creation	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	2026-11-24 06:57:38.625+00
cb4411d4-31b2-4765-9721-bd5c8d457e5a	5e4c9496-43e1-4c57-b20d-408f668c5242	400.00	450.00	280.00	310.00	Wholesale market price inflation	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	2026-11-24 06:57:38.803+00
e2a5c274-bc50-49fb-a228-7b2ac6c641f2	5e4c9496-43e1-4c57-b20d-408f668c5242	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	2026-11-24 06:57:38.879+00
50ef8a30-ed83-468c-83e2-6bfb07c4a131	3c80c1ba-3f80-4b58-9817-d712f9b588e6	0.00	400.00	0.00	280.00	Initial pricing on product creation	a0293312-aa5b-4f6a-9b69-7db2986ccd68	2026-11-24 07:07:38.065+00
39ac3ad2-8a71-4a71-9dc7-a638db89c3ca	3c80c1ba-3f80-4b58-9817-d712f9b588e6	400.00	450.00	280.00	310.00	Wholesale market price inflation	a0293312-aa5b-4f6a-9b69-7db2986ccd68	2026-11-24 07:07:38.26+00
ac96eebe-fdd2-42bb-b826-32362a2045ec	3c80c1ba-3f80-4b58-9817-d712f9b588e6	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	a0293312-aa5b-4f6a-9b69-7db2986ccd68	2026-11-24 07:07:38.336+00
cc7288f8-2774-4f58-b503-2f2408755d02	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	0.00	400.00	0.00	280.00	Initial pricing on product creation	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	2026-11-24 07:09:10.927+00
8fe9e600-ba04-46d8-b5d7-f0033db1c467	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	400.00	450.00	280.00	310.00	Wholesale market price inflation	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	2026-11-24 07:09:11.139+00
f52e4e64-e20f-4f54-88bf-5f26cc93405e	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	2026-11-24 07:09:11.212+00
ca56dcbd-07a2-4c09-afd5-9d177754c9dc	74d458ce-6163-4fca-a909-ffa5cb0382d1	0.00	400.00	0.00	280.00	Initial pricing on product creation	c53f7e70-063d-4290-9420-8050ac9ce9bb	2026-11-24 08:44:46.045+00
51f45807-55ee-4ca6-b430-56cad6d104af	74d458ce-6163-4fca-a909-ffa5cb0382d1	400.00	450.00	280.00	310.00	Wholesale market price inflation	c53f7e70-063d-4290-9420-8050ac9ce9bb	2026-11-24 08:44:46.243+00
7438f59b-447b-4dc2-a715-b0ff8787dc43	74d458ce-6163-4fca-a909-ffa5cb0382d1	450.00	500.00	310.00	310.00	Subsequent weekend price adjustment	c53f7e70-063d-4290-9420-8050ac9ce9bb	2026-11-24 08:44:46.316+00
\.


--
-- Data for Name: Product; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Product" (id, name, sku, "categoryId", "sellingPrice", "purchaseCost", "shelfLifeDays", "safetyStockKg", "minStockKg", "imageUrl", "isActive", "createdAt", "updatedAt") FROM stdin;
1a35c647-0e43-48f9-8426-efd613c41818	Test Veg 6ee09d90	SKU-b0f197ad	596e2cce-f3af-45ff-b1ce-b6da15221462	350.00	250.00	5	10.000	5.000	\N	t	2026-10-19 04:26:02.674+00	2026-10-19 04:26:02.674+00
a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	Test Veg 067c301e	SKU-b2acdb98	22108f8d-6473-488c-8df2-c02817e07caa	350.00	250.00	5	10.000	5.000	\N	t	2026-10-19 04:28:21.374+00	2026-10-19 04:28:21.374+00
a806303a-65c2-4ac2-9949-a559fdcd5ac1	Test Veg ae481b48	SKU-2edae85d	eca4670c-8d44-4f45-9624-6f6e15dc9bab	350.00	250.00	5	10.000	5.000	\N	t	2026-10-20 04:01:52.396+00	2026-10-20 04:01:52.396+00
81a36031-8624-4fc4-815e-4f018db192ca	Test Veg d50526d5	SKU-ed24bd20	b7984ffe-8662-4207-8a30-53bd2b1f5106	350.00	250.00	5	10.000	5.000	\N	t	2026-10-20 04:03:40.336+00	2026-10-20 04:03:40.336+00
3fd3a633-ab0f-4116-aad6-54112ebd84f6	Gotukola	VEG-GOT-001	0c5f8485-bd52-4773-95c8-743198924a2c	120.00	80.00	3	5.000	2.000	\N	t	2026-10-19 04:25:05.044+00	2026-10-20 05:17:54.794+00
4f23d5c1-e4db-461e-ac15-f7053bdd29a6	Mukunuwenna	VEG-MUK-002	0c5f8485-bd52-4773-95c8-743198924a2c	100.00	65.00	3	5.000	2.000	\N	t	2026-10-19 04:25:05.053+00	2026-10-20 05:17:54.805+00
56870a76-fa4d-4dcb-99c5-f4c23b434ce0	Test Veg 7fa6c37d	SKU-334972e4	1dc7f9d2-7766-47ed-9b3d-4f46e99143c5	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 12:45:51.449+00	2026-11-23 12:45:51.449+00
96ee9ab9-a069-4129-b1b1-931c24d71d6d	Tomatoes	VEG-TOM-004	f8940bc9-2c9e-45a4-9326-4d0bf1f29cc9	450.00	320.00	5	15.000	5.000	\N	t	2026-10-19 04:25:05.068+00	2026-10-20 05:17:54.82+00
493553d9-69b8-4a81-b12d-cb024d808aee	Test Veg 147fc9ba	SKU-6ca57110	4d504997-3b40-444f-8558-74c0eff222ab	350.00	250.00	5	10.000	5.000	\N	t	2026-10-20 05:35:52.878+00	2026-10-20 05:35:52.878+00
16344194-169a-4f14-95a5-63be91541230	Organic Tomato 86040	SKU-TOM-6040	1a727af5-195b-47a3-8f16-56770a3a7b07	450.00	310.00	6	5.000	10.000	\N	t	2026-11-23 10:11:26.547+00	2026-11-23 10:11:26.638+00
72e104d5-2588-4e8b-a8f7-30104f7d21e9	Organic Tomato 35652	SKU-TOM-5652	9255033b-d54e-4012-ba12-03798d0f8959	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 10:12:16.112+00	2026-11-23 10:12:16.208+00
73576e5a-d68a-4d5f-b155-a46f17b5db82	Test Veg f04bfe59	SKU-2b1c6fa8	0129daed-f2d3-4b48-bd8f-145ce8feedf2	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 10:12:36.061+00	2026-11-23 10:12:36.061+00
8bda3333-4bc8-452f-829e-f8769ed80eed	P8 Cabbage 490624	SKU-P8-CABBAGE-490624	4fcc3d4f-5444-40ac-bf2d-409b6ce4c1c2	160.00	90.00	7	0.000	0.000	\N	t	2026-11-23 13:11:30.918+00	2026-11-23 13:11:30.918+00
8814b556-bbac-40e8-9c7e-a33c4ffae4b7	Organic Tomato 61198	SKU-TOM-1198	7de00cce-8722-452a-b7a8-7502ffa77267	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 10:12:42.49+00	2026-11-23 10:12:42.89+00
c4341c35-12ce-40b4-81a8-f3bc0803429d	Carrots	VEG-CAR-003	b7728d48-91ba-4643-b7c7-b48bd820bb7a	380.00	280.00	13	20.000	10.000	\N	t	2026-10-19 04:25:05.06+00	2026-11-23 11:08:58.216+00
548a97e6-a3a6-492d-bccf-310752b48feb	Test Veg fa7cd78b	SKU-b3426ce4	2af870b9-ff68-468d-9016-7842af498b61	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 11:47:43.347+00	2026-11-23 11:47:43.347+00
176b0120-49bb-4977-ab1a-4d49a8fe3db3	P8 Cabbage 548153	SKU-P8-CABBAGE-548153	989aa3c5-9b15-4c8b-b830-bd5a5899fd08	160.00	90.00	7	0.000	0.000	\N	t	2026-11-23 13:12:28.393+00	2026-11-23 13:12:28.393+00
cc070c79-33e2-45c5-871e-f6659dc8be3c	Organic Tomato 79851	SKU-TOM-9851	9345da51-c46f-4cd5-b08b-e0de57da21ab	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 11:48:00.921+00	2026-11-23 11:48:01.156+00
4b660ebd-96e7-44a5-8469-6eb39b5ae63f	Test Veg 1b991bf1	SKU-9a2bca87	2b0d0425-5a51-4325-9bc8-11241a8b48ee	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 12:01:42.468+00	2026-11-23 12:01:42.468+00
9a5f97d0-dacf-48a6-a994-ffd47d96893c	P6 Product 1 320055	SKU-P6-A-320055	48a5fef8-96c5-42ae-b52e-6fbf288566d2	120.00	80.00	5	15.000	10.000	\N	t	2026-11-23 12:02:00.431+00	2026-11-23 12:02:00.431+00
2898669f-4bfe-41f9-881b-55f5b851d907	P6 Product 2 320055	SKU-P6-B-320055	48a5fef8-96c5-42ae-b52e-6fbf288566d2	200.00	150.00	8	10.000	5.000	\N	t	2026-11-23 12:02:00.443+00	2026-11-23 12:02:00.443+00
6a315cd7-ee48-47d0-9dba-79801fb449c6	Test Veg 7fc94b29	SKU-a4a2f2a3	129f5b33-fc00-4bd9-b0ba-04d5a6fc16a5	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 13:12:49.389+00	2026-11-23 13:12:49.389+00
efb9db59-9ac4-4dcc-8a79-3597e2f27e30	Organic Tomato 19552	SKU-TOM-9552	9b61ed1c-3467-405d-ad4b-aa014e891ac5	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 12:02:00.95+00	2026-11-23 12:02:01.267+00
80b2e8e2-c423-4ffa-aa94-afc31fcf8cd4	FEFO Test Veg 4f5d7465	SKU-FEFO-6e7dc3d2	48a5fef8-96c5-42ae-b52e-6fbf288566d2	150.00	90.00	10	0.000	0.000	\N	t	2026-11-23 12:02:01.487+00	2026-11-23 12:02:01.487+00
f77c5af5-f522-4197-a739-ce8f049a4d2b	Test Veg 609224d6	SKU-6d732107	359b6742-28fc-4e7a-9446-4cf9289706f8	350.00	250.00	5	10.000	5.000	\N	t	2026-11-23 12:32:08.052+00	2026-11-23 12:32:08.052+00
066fc851-150d-49ea-b17a-6935385ccf1a	P7 Tomato 147292	SKU-P7-TOMATO-147292	bbd7ba57-3df2-43ea-97f8-ca8eba789987	150.00	95.00	5	0.000	0.000	\N	t	2026-11-23 12:32:27.831+00	2026-11-23 12:32:27.831+00
d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	P6 Product 1 147297	SKU-P6-A-147297	1d09aea3-7daf-45bd-a9fe-a1967b6afe22	120.00	80.00	5	15.000	10.000	\N	t	2026-11-23 12:32:27.855+00	2026-11-23 12:32:27.855+00
2113f82c-0af1-4663-ae16-5d5c83a9f450	P6 Product 2 147297	SKU-P6-B-147297	1d09aea3-7daf-45bd-a9fe-a1967b6afe22	200.00	150.00	8	10.000	5.000	\N	t	2026-11-23 12:32:27.868+00	2026-11-23 12:32:27.868+00
aa24db18-19b9-4ac6-acfc-e5db33401e56	Organic Tomato 46841	SKU-TOM-6841	debcaaa3-3389-43a0-b006-9babc2b07635	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 12:32:28.532+00	2026-11-23 12:32:28.831+00
147f2301-d63c-43e6-9df4-e12dec5b882d	FEFO Test Veg 0f356a78	SKU-FEFO-3c837201	1d09aea3-7daf-45bd-a9fe-a1967b6afe22	150.00	90.00	10	0.000	0.000	\N	t	2026-11-23 12:32:29.156+00	2026-11-23 12:32:29.156+00
21730971-8a3c-41d0-a5bc-beda17715bcc	P8 Cabbage 578950	SKU-P8-CABBAGE-578950	18750ae6-6148-4601-b361-dd1156be42bd	160.00	90.00	7	0.000	0.000	\N	t	2026-11-23 13:12:59.467+00	2026-11-23 13:12:59.467+00
7a92c754-f5b1-4824-b2b0-3818d46f22de	P6 Product 1 578952	SKU-P6-A-578952	90b5d1ee-25c7-47a5-98f9-9fd27f96d87f	120.00	80.00	5	15.000	10.000	\N	t	2026-11-23 13:12:59.48+00	2026-11-23 13:12:59.48+00
9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	P7 Tomato 578933	SKU-P7-TOMATO-578933	d0997464-bab6-4386-8aa9-7e2b7bf77286	150.00	95.00	5	0.000	0.000	\N	t	2026-11-23 13:12:59.482+00	2026-11-23 13:12:59.482+00
6a16be39-bcc8-4430-811f-bbb4851e563a	P6 Product 2 578952	SKU-P6-B-578952	90b5d1ee-25c7-47a5-98f9-9fd27f96d87f	200.00	150.00	8	10.000	5.000	\N	t	2026-11-23 13:12:59.492+00	2026-11-23 13:12:59.492+00
03fc7292-09b2-430f-8574-7c38040e8063	Organic Tomato 78355	SKU-TOM-8355	4d6e73bf-5178-4a45-9a30-d1cd6680f264	500.00	310.00	6	5.000	10.000	\N	t	2026-11-23 13:13:00.143+00	2026-11-23 13:13:00.46+00
4f9091c3-b983-463a-b5df-97b464cf521a	FEFO Test Veg f6e088c1	SKU-FEFO-b5e1d923	90b5d1ee-25c7-47a5-98f9-9fd27f96d87f	150.00	90.00	10	0.000	0.000	\N	t	2026-11-23 13:13:00.687+00	2026-11-23 13:13:00.687+00
5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	P8 Cabbage 965335	SKU-P8-CABBAGE-965335	a859925a-0a12-4fc7-a75f-619cf123f456	160.00	90.00	7	0.000	0.000	\N	t	2026-11-23 13:36:05.609+00	2026-11-23 13:36:05.609+00
6f0f8880-8fb7-4462-8f41-873f4377275b	P8 Cabbage 001644	SKU-P8-CABBAGE-001644	1d9f06d6-c427-4892-a6d6-e287f19cec58	160.00	90.00	7	0.000	0.000	\N	t	2026-11-23 13:53:21.787+00	2026-11-23 13:53:21.787+00
5c0e9964-227e-49c2-a368-512e248625a3	P9 Lettuce 434558	SKU-P9-LETTUCE-434558	81ef47a1-f5bd-4333-addd-692926c5a536	180.00	100.00	4	10.000	20.000	\N	t	2026-11-24 06:57:14.729+00	2026-11-24 06:57:14.729+00
22412303-c3cf-4379-8c2e-6f787b1cbc74	Test Veg c9531b47	SKU-f92797df	0829008b-5a48-45e8-8d49-a96be8f567a4	350.00	250.00	5	10.000	5.000	\N	t	2026-11-24 06:57:29.572+00	2026-11-24 06:57:29.572+00
8b007852-3c45-46ba-92e7-56f3d29ba3be	P9 Lettuce 457708	SKU-P9-LETTUCE-457708	d1693a8f-fb9c-4702-8c99-c3a9abe5fc60	180.00	100.00	4	10.000	20.000	\N	t	2026-11-24 06:57:38.09+00	2026-11-24 06:57:38.09+00
cbf6c6f0-0301-49b7-9821-a1cbd82b9898	P6 Product 1 457743	SKU-P6-A-457743	fe25d46d-e0f8-4958-870a-f69e3983fdd5	120.00	80.00	5	15.000	10.000	\N	t	2026-11-24 06:57:38.094+00	2026-11-24 06:57:38.094+00
5fa5552f-d8da-48da-86cb-c9617ca4e1ea	P7 Tomato 457657	SKU-P7-TOMATO-457657	5407141c-5d01-4a9b-bfbc-7786d8f8ddb5	150.00	95.00	5	0.000	0.000	\N	t	2026-11-24 06:57:38.095+00	2026-11-24 06:57:38.095+00
94b7177a-1c12-4d25-8a1b-4fc7a93d479a	P6 Product 2 457743	SKU-P6-B-457743	fe25d46d-e0f8-4958-870a-f69e3983fdd5	200.00	150.00	8	10.000	5.000	\N	t	2026-11-24 06:57:38.111+00	2026-11-24 06:57:38.111+00
0235b4b3-cf99-4745-b690-c68aeb19bb52	P8 Cabbage 457847	SKU-P8-CABBAGE-457847	5486c262-4491-400b-bd12-2c15e244e432	160.00	90.00	7	0.000	0.000	\N	t	2026-11-24 06:57:38.171+00	2026-11-24 06:57:38.171+00
5e4c9496-43e1-4c57-b20d-408f668c5242	Organic Tomato 57293	SKU-TOM-7293	7a621d6c-76a3-4981-9724-7c638538a711	500.00	310.00	6	5.000	10.000	\N	t	2026-11-24 06:57:38.614+00	2026-11-24 06:57:38.868+00
5a82d9c1-1183-4c6a-ac3b-74bd16a9e6d4	FEFO Test Veg d1d41f43	SKU-FEFO-d4248670	fe25d46d-e0f8-4958-870a-f69e3983fdd5	150.00	90.00	10	0.000	0.000	\N	t	2026-11-24 06:57:39.079+00	2026-11-24 06:57:39.079+00
6f145480-3e1f-474e-bf9c-226da5aa9bbe	Test Veg 89b59242	SKU-e2e5e4d8	d5e53083-4bcb-46cb-a85e-901fd9f98caa	350.00	250.00	5	10.000	5.000	\N	t	2026-11-24 07:07:16.761+00	2026-11-24 07:07:16.761+00
1516be35-2b79-4b72-85f9-692cdf9cf7bf	P7 Tomato 056896	SKU-P7-TOMATO-056896	4da93ed9-ef0b-4bf0-b1ee-98c7ece1be36	150.00	95.00	5	0.000	0.000	\N	t	2026-11-24 07:07:37.483+00	2026-11-24 07:07:37.483+00
64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	P8 Cabbage 057045	SKU-P8-CABBAGE-057045	ec36aa2b-0613-40d6-b715-0ad83b4b1dbb	160.00	90.00	7	0.000	0.000	\N	t	2026-11-24 07:07:37.54+00	2026-11-24 07:07:37.54+00
c8b1d428-2ea1-4755-8233-63ccf030e3ab	P9 Lettuce 057140	SKU-P9-LETTUCE-057140	38ed95e7-1928-41f2-ad13-206dc292bf45	180.00	100.00	4	10.000	20.000	\N	t	2026-11-24 07:07:37.563+00	2026-11-24 07:07:37.563+00
9498ce3d-45c9-4c47-9cd2-d0337f1667e7	P6 Product 1 057207	SKU-P6-A-057207	b6db444c-02d2-40e7-a2e3-0bad9656b735	120.00	80.00	5	15.000	10.000	\N	t	2026-11-24 07:07:37.574+00	2026-11-24 07:07:37.574+00
c3ba89b1-9590-4295-87a5-e388ea0d5c62	P6 Product 2 057207	SKU-P6-B-057207	b6db444c-02d2-40e7-a2e3-0bad9656b735	200.00	150.00	8	10.000	5.000	\N	t	2026-11-24 07:07:37.589+00	2026-11-24 07:07:37.589+00
3c80c1ba-3f80-4b58-9817-d712f9b588e6	Organic Tomato 56548	SKU-TOM-6548	988e0c6f-326a-4054-8032-67a560cb7d3b	500.00	310.00	6	5.000	10.000	\N	t	2026-11-24 07:07:38.052+00	2026-11-24 07:07:38.324+00
2be5f376-d6e9-4bff-b759-b5163bdbba55	FEFO Test Veg 275e58c1	SKU-FEFO-ed8003fa	b6db444c-02d2-40e7-a2e3-0bad9656b735	150.00	90.00	10	0.000	0.000	\N	t	2026-11-24 07:07:38.575+00	2026-11-24 07:07:38.575+00
576addd4-e18f-4d8c-bc14-ccf7c0e56e15	P9 Lettuce 149815	SKU-P9-LETTUCE-149815	749b73b8-dede-4de6-acd7-8e3d22fdda32	180.00	100.00	4	10.000	20.000	\N	t	2026-11-24 07:09:10.279+00	2026-11-24 07:09:10.279+00
73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	P6 Product 1 149920	SKU-P6-A-149920	8494b130-c3c0-465f-aa3b-5cfd0c2edd65	120.00	80.00	5	15.000	10.000	\N	t	2026-11-24 07:09:10.317+00	2026-11-24 07:09:10.317+00
7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	P6 Product 2 149920	SKU-P6-B-149920	8494b130-c3c0-465f-aa3b-5cfd0c2edd65	200.00	150.00	8	10.000	5.000	\N	t	2026-11-24 07:09:10.327+00	2026-11-24 07:09:10.327+00
b2738904-fa50-4000-a77d-166cf95da78c	P7 Tomato 149850	SKU-P7-TOMATO-149850	ed34fc9d-74ad-4fee-b75c-ed167a00c5a9	150.00	95.00	5	0.000	0.000	\N	t	2026-11-24 07:09:10.332+00	2026-11-24 07:09:10.332+00
8b327643-ef88-43ee-97fb-93a2f4172324	P8 Cabbage 149938	SKU-P8-CABBAGE-149938	e7e5c200-908c-4341-a628-c57c69187bef	160.00	90.00	7	0.000	0.000	\N	t	2026-11-24 07:09:10.332+00	2026-11-24 07:09:10.332+00
99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	Organic Tomato 49413	SKU-TOM-9413	e5ea6d9a-8719-4054-9ddc-888c81219f55	500.00	310.00	6	5.000	10.000	\N	t	2026-11-24 07:09:10.915+00	2026-11-24 07:09:11.201+00
60119f57-956d-4939-a905-2a508fb67d4b	FEFO Test Veg 89e199ba	SKU-FEFO-bae861f1	8494b130-c3c0-465f-aa3b-5cfd0c2edd65	150.00	90.00	10	0.000	0.000	\N	t	2026-11-24 07:09:11.503+00	2026-11-24 07:09:11.503+00
fca83208-dd55-4a48-9980-5f597e991833	Test Veg 55d00557	SKU-5daacef5	da0c29c4-cfa4-4c1d-a7b4-689b174552fc	350.00	250.00	5	10.000	5.000	\N	t	2026-11-24 08:37:56.583+00	2026-11-24 08:37:56.583+00
e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	Test Veg e5c531a9	SKU-9a772867	d07435c6-c39c-462b-b63a-373a25f82423	350.00	250.00	5	10.000	5.000	\N	t	2026-11-24 08:44:25.061+00	2026-11-24 08:44:25.061+00
08b2af15-9c96-4586-a917-4b22899c0ef2	P7 Tomato 884911	SKU-P7-TOMATO-884911	7c59286a-7fa7-4c93-8ed7-de04337c7a30	150.00	95.00	5	0.000	0.000	\N	t	2026-11-24 08:44:45.461+00	2026-11-24 08:44:45.461+00
26249704-a83b-4314-b038-20c7748caf15	P6 Product 1 884793	SKU-P6-A-884793	84de9b9b-3869-427f-9645-5884adbcde8e	120.00	80.00	5	15.000	10.000	\N	t	2026-11-24 08:44:45.461+00	2026-11-24 08:44:45.461+00
b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	P9 Lettuce 884830	SKU-P9-LETTUCE-884830	4abdaede-2da3-4caf-90a1-096fc5752d33	180.00	100.00	4	10.000	20.000	\N	t	2026-11-24 08:44:45.472+00	2026-11-24 08:44:45.472+00
608f70ab-eb0d-4157-ac30-23aefc21dedd	P6 Product 2 884793	SKU-P6-B-884793	84de9b9b-3869-427f-9645-5884adbcde8e	200.00	150.00	8	10.000	5.000	\N	t	2026-11-24 08:44:45.474+00	2026-11-24 08:44:45.474+00
90045f86-ed8d-41b8-85c2-93f330968f8b	P8 Cabbage 885033	SKU-P8-CABBAGE-885033	297ebd53-05dc-4369-bcae-5987d791346f	160.00	90.00	7	0.000	0.000	\N	t	2026-11-24 08:44:45.484+00	2026-11-24 08:44:45.484+00
74d458ce-6163-4fca-a909-ffa5cb0382d1	Organic Tomato 84301	SKU-TOM-4301	c434a792-3aa1-4dc4-808e-833ca7b6f358	500.00	310.00	6	5.000	10.000	\N	t	2026-11-24 08:44:46.033+00	2026-11-24 08:44:46.306+00
5ec124ef-b169-43f4-8b32-9b9f5d284c2e	FEFO Test Veg d9623afc	SKU-FEFO-ebedb5b1	84de9b9b-3869-427f-9645-5884adbcde8e	150.00	90.00	10	0.000	0.000	\N	t	2026-11-24 08:44:46.54+00	2026-11-24 08:44:46.54+00
02815f17-2cf1-4d1e-8e9a-73ef78f058ea	Test Veg b0044490	SKU-202f6ed0	f8fe1561-6c59-41c1-b448-638ed2c16885	350.00	250.00	5	10.000	5.000	\N	t	2026-11-24 08:58:33.447+00	2026-11-24 08:58:33.447+00
\.


--
-- Data for Name: PurchaseOrder; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PurchaseOrder" (id, "poNumber", "supplierId", status, "totalCost", notes, "createdById", "orderedAt", "expectedAt", "receivedAt", "createdAt", "updatedAt") FROM stdin;
12112f29-7b82-4ca4-a391-23bbf77c7cb4	PO-20261123-6887	7b2f438b-b66c-443a-9dc3-75fcaf18e38b	ORDERED	3540.00	Sent to supplier	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:00.967+00	\N	\N	2026-11-23 12:02:00.774+00	2026-11-23 12:02:00.973+00
1cc320fb-e697-41a0-9e14-cc200022413c	PO-20261123-3642	7b2f438b-b66c-443a-9dc3-75fcaf18e38b	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	6c6fb566-0179-48fa-9063-d13358189a35	2026-11-23 12:02:01.116+00	\N	2026-11-23 12:02:01.341+00	2026-11-23 12:02:01.037+00	2026-11-23 12:02:01.37+00
78a6399d-0b15-4f99-a740-8f639a94cbfa	PO-20261123-8251	ed47f187-3294-45a1-b1d7-3cce3e18f122	ORDERED	3540.00	Sent to supplier	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:28.606+00	\N	\N	2026-11-23 12:32:28.37+00	2026-11-23 12:32:28.611+00
1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	PO-20261123-5444	ed47f187-3294-45a1-b1d7-3cce3e18f122	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	565f9746-013a-41c5-9bb9-eff9253dbb11	2026-11-23 12:32:28.755+00	\N	2026-11-23 12:32:28.988+00	2026-11-23 12:32:28.694+00	2026-11-23 12:32:29.025+00
032540ac-d46b-468f-ab7e-f29ba3480e4b	PO-20261123-5524	ad7f1acd-6d1d-4d6a-8adf-04d201609e51	ORDERED	3540.00	Sent to supplier	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.158+00	\N	\N	2026-11-23 13:12:59.914+00	2026-11-23 13:13:00.165+00
4e81b3af-5275-492c-8b09-6ca6f2be652f	PO-20261123-8772	ad7f1acd-6d1d-4d6a-8adf-04d201609e51	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	724ba465-5566-4a0c-af19-8164e35da971	2026-11-23 13:13:00.311+00	\N	2026-11-23 13:13:00.539+00	2026-11-23 13:13:00.25+00	2026-11-23 13:13:00.575+00
7a6595de-2392-4f99-b664-4f971fff303e	PO-20261124-4125	f8aaa2b0-8e94-471d-870d-31331a4aa6a0	ORDERED	3540.00	Sent to supplier	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:38.62+00	\N	\N	2026-11-24 06:57:38.401+00	2026-11-24 06:57:38.626+00
bf55606d-7c85-4a16-b350-10e1215fdbe0	PO-20261124-2806	f8aaa2b0-8e94-471d-870d-31331a4aa6a0	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	c48dc42b-5c32-458b-bbb3-7785e1db127f	2026-11-24 06:57:38.755+00	\N	2026-11-24 06:57:38.933+00	2026-11-24 06:57:38.697+00	2026-11-24 06:57:38.976+00
56deca52-ac7c-4ee0-8cba-4621866a9ef4	PO-20261124-7599	e6fd0824-570a-44c1-a72a-e2deac2b726d	ORDERED	3540.00	Sent to supplier	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.095+00	\N	\N	2026-11-24 07:07:37.89+00	2026-11-24 07:07:38.101+00
8333b2bd-3c78-4773-8124-c985c4f5ec28	PO-20261124-2796	e6fd0824-570a-44c1-a72a-e2deac2b726d	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	30dce753-59a9-46eb-83fa-2c2d617be503	2026-11-24 07:07:38.208+00	\N	2026-11-24 07:07:38.416+00	2026-11-24 07:07:38.16+00	2026-11-24 07:07:38.45+00
f7b46a9e-bb3b-479f-85e1-38b51e25c508	PO-20261124-6186	d426cfeb-65d3-416a-96ff-2672efcb4df7	ORDERED	3540.00	Sent to supplier	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:10.957+00	\N	\N	2026-11-24 07:09:10.65+00	2026-11-24 07:09:10.962+00
a1987082-2cfa-440f-a6d3-b9d804b7acaf	PO-20261124-1372	d426cfeb-65d3-416a-96ff-2672efcb4df7	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	cfda598f-d411-4430-97a4-0fa198343927	2026-11-24 07:09:11.147+00	\N	2026-11-24 07:09:11.356+00	2026-11-24 07:09:11.059+00	2026-11-24 07:09:11.389+00
3d10644c-945d-4cc7-ad55-bfaedcbcadfe	PO-20261124-8586	22035f63-7df1-4e25-863c-e6f99337e141	ORDERED	3540.00	Sent to supplier	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.124+00	\N	\N	2026-11-24 08:44:45.861+00	2026-11-24 08:44:46.13+00
a19d3742-f1fd-4d50-a33c-d766572746a4	PO-20261124-4393	22035f63-7df1-4e25-863c-e6f99337e141	RECEIVED	5400.00	Received partial batch of Product 1\nDelivery note: Received remaining goods	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	2026-11-24 08:44:46.248+00	\N	2026-11-24 08:44:46.422+00	2026-11-24 08:44:46.192+00	2026-11-24 08:44:46.448+00
\.


--
-- Data for Name: PurchaseOrderItem; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."PurchaseOrderItem" (id, "purchaseOrderId", "productId", "orderedQtyKg", "receivedQtyKg", "unitCost", "lineTotal", "createdAt", "updatedAt") FROM stdin;
146678dd-9ad6-4712-b83c-8c891612e62d	12112f29-7b82-4ca4-a391-23bbf77c7cb4	9a5f97d0-dacf-48a6-a994-ffd47d96893c	25.500	0.000	80.00	2040.00	2026-11-23 12:02:00.774+00	2026-11-23 12:02:00.774+00
81f59631-0e46-4066-bd81-4090588f8c14	12112f29-7b82-4ca4-a391-23bbf77c7cb4	2898669f-4bfe-41f9-881b-55f5b851d907	10.000	0.000	150.00	1500.00	2026-11-23 12:02:00.774+00	2026-11-23 12:02:00.774+00
8eea777c-7b55-4adc-98e3-2f899d8bcab3	1cc320fb-e697-41a0-9e14-cc200022413c	9a5f97d0-dacf-48a6-a994-ffd47d96893c	30.000	30.000	80.00	2400.00	2026-11-23 12:02:01.037+00	2026-11-23 12:02:01.353+00
f26b81fb-7bb1-4efa-8848-c39b342e91de	1cc320fb-e697-41a0-9e14-cc200022413c	2898669f-4bfe-41f9-881b-55f5b851d907	20.000	20.000	150.00	3000.00	2026-11-23 12:02:01.037+00	2026-11-23 12:02:01.366+00
5a6510d6-acdb-46da-b79d-750e0fa01c78	78a6399d-0b15-4f99-a740-8f639a94cbfa	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	25.500	0.000	80.00	2040.00	2026-11-23 12:32:28.37+00	2026-11-23 12:32:28.37+00
77079952-790a-47c5-9cdc-ca0f8a3435f0	78a6399d-0b15-4f99-a740-8f639a94cbfa	2113f82c-0af1-4663-ae16-5d5c83a9f450	10.000	0.000	150.00	1500.00	2026-11-23 12:32:28.37+00	2026-11-23 12:32:28.37+00
b7c67854-3161-4344-b3cf-982178b6a1b6	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	d031d3ed-e44b-4ce1-b61e-7b3d4e59876e	30.000	30.000	80.00	2400.00	2026-11-23 12:32:28.694+00	2026-11-23 12:32:29.004+00
a81ad685-1c3a-4494-96c3-aa30f59528f5	1d91e1e0-d6f5-4d85-ba1a-7c0e0eead94f	2113f82c-0af1-4663-ae16-5d5c83a9f450	20.000	20.000	150.00	3000.00	2026-11-23 12:32:28.694+00	2026-11-23 12:32:29.017+00
77351449-70da-4041-aa10-8e5c69ac2c8e	032540ac-d46b-468f-ab7e-f29ba3480e4b	7a92c754-f5b1-4824-b2b0-3818d46f22de	25.500	0.000	80.00	2040.00	2026-11-23 13:12:59.914+00	2026-11-23 13:12:59.914+00
4cd8aa65-5aed-4e13-aa0f-ca259d6edd39	032540ac-d46b-468f-ab7e-f29ba3480e4b	6a16be39-bcc8-4430-811f-bbb4851e563a	10.000	0.000	150.00	1500.00	2026-11-23 13:12:59.914+00	2026-11-23 13:12:59.914+00
21128973-c2a5-4b9b-87a5-3d91c61615ed	4e81b3af-5275-492c-8b09-6ca6f2be652f	7a92c754-f5b1-4824-b2b0-3818d46f22de	30.000	30.000	80.00	2400.00	2026-11-23 13:13:00.25+00	2026-11-23 13:13:00.554+00
964485a2-204d-4e0a-872b-ef759cf4c6a3	4e81b3af-5275-492c-8b09-6ca6f2be652f	6a16be39-bcc8-4430-811f-bbb4851e563a	20.000	20.000	150.00	3000.00	2026-11-23 13:13:00.25+00	2026-11-23 13:13:00.566+00
daaefbf1-6aec-4947-9e7b-3744f9f2662b	7a6595de-2392-4f99-b664-4f971fff303e	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	25.500	0.000	80.00	2040.00	2026-11-24 06:57:38.401+00	2026-11-24 06:57:38.401+00
18497280-be60-48dc-9924-1c023d9d5495	7a6595de-2392-4f99-b664-4f971fff303e	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	10.000	0.000	150.00	1500.00	2026-11-24 06:57:38.401+00	2026-11-24 06:57:38.401+00
4ec4d2ce-d01f-442a-98c9-ac98fe37905c	bf55606d-7c85-4a16-b350-10e1215fdbe0	cbf6c6f0-0301-49b7-9821-a1cbd82b9898	30.000	30.000	80.00	2400.00	2026-11-24 06:57:38.697+00	2026-11-24 06:57:38.952+00
3dff5d3d-89cc-46bc-b06a-8c0808c3daa4	bf55606d-7c85-4a16-b350-10e1215fdbe0	94b7177a-1c12-4d25-8a1b-4fc7a93d479a	20.000	20.000	150.00	3000.00	2026-11-24 06:57:38.697+00	2026-11-24 06:57:38.968+00
ab10eff4-d9bb-4699-85b4-4210179e1bdf	56deca52-ac7c-4ee0-8cba-4621866a9ef4	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	25.500	0.000	80.00	2040.00	2026-11-24 07:07:37.89+00	2026-11-24 07:07:37.89+00
623f6a6d-e344-48a8-ac69-d38972296c83	56deca52-ac7c-4ee0-8cba-4621866a9ef4	c3ba89b1-9590-4295-87a5-e388ea0d5c62	10.000	0.000	150.00	1500.00	2026-11-24 07:07:37.89+00	2026-11-24 07:07:37.89+00
807f09e8-15a7-4efd-a1c0-610729eec1b8	8333b2bd-3c78-4773-8124-c985c4f5ec28	9498ce3d-45c9-4c47-9cd2-d0337f1667e7	30.000	30.000	80.00	2400.00	2026-11-24 07:07:38.16+00	2026-11-24 07:07:38.429+00
90938a68-7131-4f72-b578-ea73bbc12f3a	8333b2bd-3c78-4773-8124-c985c4f5ec28	c3ba89b1-9590-4295-87a5-e388ea0d5c62	20.000	20.000	150.00	3000.00	2026-11-24 07:07:38.16+00	2026-11-24 07:07:38.443+00
a4877449-379d-444e-b651-f07967545528	f7b46a9e-bb3b-479f-85e1-38b51e25c508	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	25.500	0.000	80.00	2040.00	2026-11-24 07:09:10.65+00	2026-11-24 07:09:10.65+00
8d522d3b-d128-42cf-8883-39a108bad6a0	f7b46a9e-bb3b-479f-85e1-38b51e25c508	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	10.000	0.000	150.00	1500.00	2026-11-24 07:09:10.65+00	2026-11-24 07:09:10.65+00
d93131c2-cd51-4838-86ff-5e4566a3f812	a1987082-2cfa-440f-a6d3-b9d804b7acaf	73b9df19-fff7-4b0b-a8f2-49ce1a04d7fb	30.000	30.000	80.00	2400.00	2026-11-24 07:09:11.059+00	2026-11-24 07:09:11.37+00
5306b62e-2feb-4980-81d9-8cf7e5d7debc	a1987082-2cfa-440f-a6d3-b9d804b7acaf	7bb12ff5-9c39-4c6c-ac1f-eb61acb4bc79	20.000	20.000	150.00	3000.00	2026-11-24 07:09:11.059+00	2026-11-24 07:09:11.383+00
72489412-70c9-4603-82c1-f8c5f9c2d7b7	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	26249704-a83b-4314-b038-20c7748caf15	25.500	0.000	80.00	2040.00	2026-11-24 08:44:45.861+00	2026-11-24 08:44:45.861+00
1da94e74-4788-4d43-baca-6598d4ec6a57	3d10644c-945d-4cc7-ad55-bfaedcbcadfe	608f70ab-eb0d-4157-ac30-23aefc21dedd	10.000	0.000	150.00	1500.00	2026-11-24 08:44:45.861+00	2026-11-24 08:44:45.861+00
521fef45-0cc3-4790-9735-395404edc608	a19d3742-f1fd-4d50-a33c-d766572746a4	26249704-a83b-4314-b038-20c7748caf15	30.000	30.000	80.00	2400.00	2026-11-24 08:44:46.192+00	2026-11-24 08:44:46.431+00
c1965cd8-cdc7-4286-8bb5-8f465c716fcf	a19d3742-f1fd-4d50-a33c-d766572746a4	608f70ab-eb0d-4157-ac30-23aefc21dedd	20.000	20.000	150.00	3000.00	2026-11-24 08:44:46.192+00	2026-11-24 08:44:46.443+00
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
7a818286-d3e6-44f2-863f-eabe0cbe4d18	SALE-A-72053537	COMPLETED	0.00	0.00	0.00	525.00	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.814+00	\N	\N	2026-10-19 04:26:02.814+00	2026-10-19 04:26:02.814+00
c5839d59-db3d-48dc-b1f4-af589179cd98	SALE-B-20804e91	COMPLETED	0.00	0.00	0.00	525.00	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.825+00	\N	\N	2026-10-19 04:26:02.825+00	2026-10-19 04:26:02.825+00
f1d06917-e442-4e6a-a572-71bad359637b	SALE-PAY-8beecb27	COMPLETED	0.00	0.00	0.00	700.00	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.84+00	\N	\N	2026-10-19 04:26:02.84+00	2026-10-19 04:26:02.84+00
2a361969-a0e0-40bc-ac88-f6f2a7759bae	SALE-FAIL-80c23be1	OPEN	0.00	0.00	0.00	400.00	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.871+00	\N	\N	2026-10-19 04:26:02.871+00	2026-10-19 04:26:02.871+00
435fd2d6-e178-4b21-8ae8-2d0a6a01d5d2	SALE-A-c9dff66c	COMPLETED	0.00	0.00	0.00	525.00	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.471+00	\N	\N	2026-10-19 04:28:21.471+00	2026-10-19 04:28:21.471+00
cf23e02a-9b58-4173-bdbf-366db7f613b6	SALE-B-7f0280da	COMPLETED	0.00	0.00	0.00	525.00	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.483+00	\N	\N	2026-10-19 04:28:21.483+00	2026-10-19 04:28:21.483+00
01e2928b-c802-4ad4-8ce6-699cd86c5326	SALE-PAY-3d4dc745	COMPLETED	0.00	0.00	0.00	700.00	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.495+00	\N	\N	2026-10-19 04:28:21.495+00	2026-10-19 04:28:21.495+00
0f331401-a406-4872-a320-d3ba635b1fce	SALE-FAIL-8bc26164	OPEN	0.00	0.00	0.00	400.00	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.519+00	\N	\N	2026-10-19 04:28:21.519+00	2026-10-19 04:28:21.519+00
f1239ff1-10ca-476d-ab9b-ca3c6b4db826	SALE-A-5983a416	COMPLETED	0.00	0.00	0.00	525.00	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.539+00	\N	\N	2026-10-20 04:01:52.539+00	2026-10-20 04:01:52.539+00
88fbf08b-f2b3-493c-93ac-fa548d02d8f4	SALE-B-99ae026c	COMPLETED	0.00	0.00	0.00	525.00	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.552+00	\N	\N	2026-10-20 04:01:52.552+00	2026-10-20 04:01:52.552+00
d79648e5-1a43-449a-8cb9-21799be454af	SALE-PAY-6f69a04b	COMPLETED	0.00	0.00	0.00	700.00	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.563+00	\N	\N	2026-10-20 04:01:52.563+00	2026-10-20 04:01:52.563+00
fbd8ec9c-53e3-45ea-b3dd-f763e38ac5fa	SALE-FAIL-0d8206e7	OPEN	0.00	0.00	0.00	400.00	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.592+00	\N	\N	2026-10-20 04:01:52.592+00	2026-10-20 04:01:52.592+00
452777c6-76a8-4094-9996-daae58acf524	SALE-A-323bd31b	COMPLETED	0.00	0.00	0.00	525.00	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.437+00	\N	\N	2026-10-20 04:03:40.437+00	2026-10-20 04:03:40.437+00
4502681c-27c7-4570-9b28-265b216b8b30	SALE-B-8805d0cd	COMPLETED	0.00	0.00	0.00	525.00	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.449+00	\N	\N	2026-10-20 04:03:40.449+00	2026-10-20 04:03:40.449+00
b91e3865-39fa-4127-b4b0-baf2ae719d24	SALE-PAY-6c3873a9	COMPLETED	0.00	0.00	0.00	700.00	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.46+00	\N	\N	2026-10-20 04:03:40.46+00	2026-10-20 04:03:40.46+00
fc3794de-d94d-4849-afcb-146e87757a6b	SALE-FAIL-0ef5b9e5	OPEN	0.00	0.00	0.00	400.00	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.484+00	\N	\N	2026-10-20 04:03:40.484+00	2026-10-20 04:03:40.484+00
50d93391-f411-4dec-a629-f521277217e2	SALE-A-dfb2841e	COMPLETED	0.00	0.00	0.00	525.00	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.011+00	\N	\N	2026-10-20 05:35:53.011+00	2026-10-20 05:35:53.011+00
5814f98d-fec7-4fcf-83a4-4a13d91a1b9d	SALE-B-458a337b	COMPLETED	0.00	0.00	0.00	525.00	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.028+00	\N	\N	2026-10-20 05:35:53.028+00	2026-10-20 05:35:53.028+00
f7316262-e40b-4ce3-a159-51feb610d8a9	SALE-PAY-1d1e9564	COMPLETED	0.00	0.00	0.00	700.00	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.038+00	\N	\N	2026-10-20 05:35:53.038+00	2026-10-20 05:35:53.038+00
893f97f7-26c9-47b5-941a-1eef38283d2f	SALE-FAIL-5cac60de	OPEN	0.00	0.00	0.00	400.00	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.068+00	\N	\N	2026-10-20 05:35:53.068+00	2026-10-20 05:35:53.068+00
5fb671b0-d61f-45f6-9a0a-4bd7686b87b1	SALE-A-7a71d7b5	COMPLETED	0.00	0.00	0.00	525.00	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.181+00	\N	\N	2026-11-23 10:12:36.181+00	2026-11-23 10:12:36.181+00
1a6b873e-012e-4e06-9193-650f0f51d6e8	SALE-B-1eb20cb0	COMPLETED	0.00	0.00	0.00	525.00	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.199+00	\N	\N	2026-11-23 10:12:36.199+00	2026-11-23 10:12:36.199+00
9d307217-b2fb-4cc1-ba81-fd70a8cd9de7	SALE-PAY-b761da63	COMPLETED	0.00	0.00	0.00	700.00	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.212+00	\N	\N	2026-11-23 10:12:36.212+00	2026-11-23 10:12:36.212+00
91eb8cd9-208c-4af7-b96a-1d717d2e6aef	SALE-FAIL-5909beb2	OPEN	0.00	0.00	0.00	400.00	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.237+00	\N	\N	2026-11-23 10:12:36.237+00	2026-11-23 10:12:36.237+00
3e4e4c1b-6345-4ab6-84fd-84be6b0214a3	SALE-A-6f8725a3	COMPLETED	0.00	0.00	0.00	525.00	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.49+00	\N	\N	2026-11-23 11:47:43.49+00	2026-11-23 11:47:43.49+00
359ebfa6-fab5-49dc-9a57-d9ab8a085e7e	SALE-B-72cb9242	COMPLETED	0.00	0.00	0.00	525.00	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.508+00	\N	\N	2026-11-23 11:47:43.508+00	2026-11-23 11:47:43.508+00
bf44b9fd-c812-4433-83e3-e8899a1457de	SALE-PAY-ef07bd3a	COMPLETED	0.00	0.00	0.00	700.00	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.524+00	\N	\N	2026-11-23 11:47:43.524+00	2026-11-23 11:47:43.524+00
1bc088b5-bc9f-47c5-9ce7-726180fdc89d	SALE-FAIL-fae77e55	OPEN	0.00	0.00	0.00	400.00	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.563+00	\N	\N	2026-11-23 11:47:43.563+00	2026-11-23 11:47:43.563+00
50a11ce0-11d2-4573-bed7-e1994f318359	SALE-A-70305f45	COMPLETED	0.00	0.00	0.00	525.00	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.607+00	\N	\N	2026-11-23 12:01:42.607+00	2026-11-23 12:01:42.607+00
81d59340-b498-4e50-bfae-e11abb4ed3af	SALE-B-e5787566	COMPLETED	0.00	0.00	0.00	525.00	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.623+00	\N	\N	2026-11-23 12:01:42.623+00	2026-11-23 12:01:42.623+00
6a510c57-66cd-43e4-9852-01bb70da120b	SALE-PAY-6abe2bfe	COMPLETED	0.00	0.00	0.00	700.00	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.634+00	\N	\N	2026-11-23 12:01:42.634+00	2026-11-23 12:01:42.634+00
959f341c-a394-46f4-8ef1-db6e2a54257a	SALE-FAIL-69b901c8	OPEN	0.00	0.00	0.00	400.00	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.666+00	\N	\N	2026-11-23 12:01:42.666+00	2026-11-23 12:01:42.666+00
481ef55f-c387-447e-9c33-a69ba23e38b7	SALE-A-cc2b8c8a	COMPLETED	0.00	0.00	0.00	525.00	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.3+00	\N	\N	2026-11-23 12:32:08.3+00	2026-11-23 12:32:08.3+00
95cd9ca1-bd21-4873-a532-a229fe0b6f4c	SALE-B-d4b0e8d8	COMPLETED	0.00	0.00	0.00	525.00	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.327+00	\N	\N	2026-11-23 12:32:08.327+00	2026-11-23 12:32:08.327+00
d9c582d4-2120-4601-9399-1fec361f5156	SALE-PAY-11bc7648	COMPLETED	0.00	0.00	0.00	700.00	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.343+00	\N	\N	2026-11-23 12:32:08.343+00	2026-11-23 12:32:08.343+00
e3783b27-29ea-4cda-94a0-d9da33a34cc7	SALE-FAIL-ea8aea9a	OPEN	0.00	0.00	0.00	400.00	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.404+00	\N	\N	2026-11-23 12:32:08.404+00	2026-11-23 12:32:08.404+00
5791503f-405f-424e-a852-d9c506dab02e	SALE-A-30b231ef	COMPLETED	0.00	0.00	0.00	525.00	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.604+00	\N	\N	2026-11-23 12:45:51.604+00	2026-11-23 12:45:51.604+00
393ee495-4fa0-4aa5-8f7a-ee828e5cccec	SALE-B-f8d76c9d	COMPLETED	0.00	0.00	0.00	525.00	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.621+00	\N	\N	2026-11-23 12:45:51.621+00	2026-11-23 12:45:51.621+00
df60aca9-4d7d-48ec-bbb1-b58b49bbde82	SALE-PAY-6dee118b	COMPLETED	0.00	0.00	0.00	700.00	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.633+00	\N	\N	2026-11-23 12:45:51.633+00	2026-11-23 12:45:51.633+00
ee69d226-78a8-4cc9-a467-526e332747d7	SALE-FAIL-b7fccbaa	OPEN	0.00	0.00	0.00	400.00	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.674+00	\N	\N	2026-11-23 12:45:51.674+00	2026-11-23 12:45:51.674+00
cbcba974-45bd-43e4-a058-86991ea7b577	SALE-FAIL-5fa7ec1d	OPEN	0.00	0.00	0.00	400.00	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.576+00	\N	\N	2026-11-23 13:12:49.576+00	2026-11-23 13:12:49.576+00
3e312a27-72aa-428b-abc0-20a38073a66a	SALE-20261123-8049	COMPLETED	600.00	0.00	0.00	600.00	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:29.275+00	2026-11-23 13:12:29.536+00	\N	2026-11-23 13:12:29.275+00	2026-11-23 13:12:29.541+00
e304b074-47a2-4e1d-802b-cc19ccc29650	\N	CANCELLED	400.00	0.00	0.00	400.00	d1a59729-d218-42bd-ba1e-823e1b8b45be	2026-11-23 13:11:31.25+00	\N	2026-11-23 13:11:31.708+00	2026-11-23 13:11:31.25+00	2026-11-23 13:11:31.711+00
c9ae8019-1ef2-41ba-9168-19f33c7c71b0	SALE-20261123-2072	COMPLETED	160.00	0.00	0.00	160.00	d1a59729-d218-42bd-ba1e-823e1b8b45be	2026-11-23 13:11:31.764+00	2026-11-23 13:11:31.96+00	\N	2026-11-23 13:11:31.764+00	2026-11-23 13:11:31.965+00
bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	SALE-20261123-4910	COMPLETED	80.00	0.00	0.00	80.00	083a7129-dd02-46bc-8be2-41e9abf11726	2026-11-23 13:11:31.522+00	2026-11-23 13:11:32.214+00	\N	2026-11-23 13:11:31.522+00	2026-11-23 13:11:32.221+00
ade646b3-5a3d-48be-b00d-fe376dc66062	SALE-20261123-4409	COMPLETED	160.00	0.00	0.00	160.00	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:29.692+00	2026-11-23 13:12:29.797+00	\N	2026-11-23 13:12:29.692+00	2026-11-23 13:12:29.803+00
4a0ea530-a769-46a8-af0f-8708301cc83c	SALE-20261123-3472	COMPLETED	80.00	0.00	0.00	80.00	9645a255-cba6-4219-a9d8-18dda14dd916	2026-11-23 13:12:29+00	2026-11-23 13:12:30.024+00	\N	2026-11-23 13:12:29+00	2026-11-23 13:12:30.028+00
827e7f6a-ee96-4e91-b95b-23c1b55caff8	\N	CANCELLED	0.00	0.00	0.00	0.00	9f388838-25df-48fc-beea-ab1b1a7cf6b0	2026-11-23 13:12:28.744+00	\N	2026-11-23 13:12:29.234+00	2026-11-23 13:12:28.744+00	2026-11-23 13:12:29.238+00
4f0fa438-e216-4a7e-8d68-65a2011689c7	SALE-A-8422f676	COMPLETED	0.00	0.00	0.00	525.00	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.519+00	\N	\N	2026-11-23 13:12:49.519+00	2026-11-23 13:12:49.519+00
1762e6a2-ca49-4694-afa3-497504f32e8e	SALE-B-81381efe	COMPLETED	0.00	0.00	0.00	525.00	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.53+00	\N	\N	2026-11-23 13:12:49.53+00	2026-11-23 13:12:49.53+00
d37ef8b3-74f2-4692-9e64-b41f5beb3b6c	SALE-PAY-ac81ec2b	COMPLETED	0.00	0.00	0.00	700.00	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.543+00	\N	\N	2026-11-23 13:12:49.543+00	2026-11-23 13:12:49.543+00
2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	SALE-20261123-8919	COMPLETED	600.00	0.00	0.00	600.00	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:13:00.609+00	2026-11-23 13:13:00.851+00	\N	2026-11-23 13:13:00.609+00	2026-11-23 13:13:00.858+00
b47a58f8-06d5-4415-a6ff-763dd25bb2f2	\N	CANCELLED	0.00	0.00	0.00	0.00	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:12:59.881+00	\N	2026-11-23 13:13:00.528+00	2026-11-23 13:12:59.881+00	2026-11-23 13:13:00.532+00
88b06a07-c067-4695-8b91-5f71ca94d411	SALE-20261123-7731	COMPLETED	160.00	0.00	0.00	160.00	46e8c575-502d-44bf-a4b8-f4a5ad30a630	2026-11-23 13:13:01.018+00	2026-11-23 13:13:01.148+00	\N	2026-11-23 13:13:01.018+00	2026-11-23 13:13:01.156+00
632729b4-15c2-466c-a40f-4ea8d648e7c1	SALE-20261123-2810	COMPLETED	80.00	0.00	0.00	80.00	46756714-1765-46ed-a539-9b24dc65f0a3	2026-11-23 13:13:00.169+00	2026-11-23 13:13:01.436+00	\N	2026-11-23 13:13:00.169+00	2026-11-23 13:13:01.441+00
37e92799-4f96-4755-b364-908dc5e3432e	\N	OPEN	0.00	0.00	0.00	0.00	ba1810b8-54f1-409f-a6e1-2078f71fa5be	2026-11-23 13:35:36.815+00	\N	\N	2026-11-23 13:35:36.815+00	2026-11-23 13:35:36.815+00
fe964ef9-7d7a-409f-8a83-51993a68f256	\N	CANCELLED	0.00	0.00	0.00	0.00	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:05.741+00	\N	2026-11-23 13:36:05.981+00	2026-11-23 13:36:05.741+00	2026-11-23 13:36:05.983+00
48ac3809-92ae-47ad-93b4-ebfff1714632	SALE-20261123-5799	COMPLETED	600.00	0.00	0.00	600.00	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:06.013+00	2026-11-23 13:36:06.116+00	\N	2026-11-23 13:36:06.013+00	2026-11-23 13:36:06.119+00
acf77eb1-e8b8-406b-a55f-147cdcb96cb1	\N	OPEN	120.00	0.00	0.00	120.00	ba1810b8-54f1-409f-a6e1-2078f71fa5be	2026-11-23 13:35:36.81+00	\N	\N	2026-11-23 13:35:36.81+00	2026-11-23 13:54:49.027+00
ecd2dd09-ccae-4466-ab36-5b37928378d3	SALE-20261123-3103	COMPLETED	80.00	0.00	0.00	80.00	ffa9dec5-5cf8-43fc-a65d-6c62a17bbe84	2026-11-23 13:36:05.861+00	2026-11-23 13:36:06.36+00	\N	2026-11-23 13:36:05.861+00	2026-11-23 13:36:06.362+00
f9ca66cf-adaf-4190-b08d-2ddd68121179	SALE-20261123-9775	COMPLETED	160.00	0.00	0.00	160.00	3dc217aa-6232-46e8-9681-5ec0d13b3598	2026-11-23 13:36:06.204+00	2026-11-23 13:36:06.262+00	\N	2026-11-23 13:36:06.204+00	2026-11-23 13:36:06.264+00
a0172136-b76d-477d-af67-7027400ed147	SALE-FAIL-53063776	OPEN	0.00	0.00	0.00	400.00	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.666+00	\N	\N	2026-11-24 08:58:33.666+00	2026-11-24 08:58:33.666+00
b4c4e161-f1e3-43a8-a422-90fe82eda288	SALE-20261124-5784	COMPLETED	600.00	0.00	0.00	600.00	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:11.4+00	2026-11-24 07:09:11.655+00	\N	2026-11-24 07:09:11.4+00	2026-11-24 07:09:11.661+00
3c8032c6-4232-4969-ad90-8df6ce192b25	\N	CANCELLED	0.00	0.00	0.00	0.00	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:21.929+00	\N	2026-11-23 13:53:22.133+00	2026-11-23 13:53:21.929+00	2026-11-23 13:53:22.134+00
18260e76-2ee1-40f9-a27d-c194fe9fd7a4	SALE-20261124-6330	COMPLETED	160.00	0.00	0.00	160.00	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:11.84+00	2026-11-24 07:09:11.957+00	\N	2026-11-24 07:09:11.84+00	2026-11-24 07:09:11.962+00
666e8056-d538-46bb-a7cf-8493a2849712	SALE-20261123-5117	COMPLETED	600.00	0.00	0.00	600.00	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:22.162+00	2026-11-23 13:53:22.276+00	\N	2026-11-23 13:53:22.162+00	2026-11-23 13:53:22.283+00
2b869f05-176a-4d6e-a78c-f624f73fcb00	SALE-20261123-9967	COMPLETED	160.00	0.00	0.00	160.00	53246500-cb8c-42d2-aa12-fe68648390a1	2026-11-23 13:53:22.407+00	2026-11-23 13:53:22.484+00	\N	2026-11-23 13:53:22.407+00	2026-11-23 13:53:22.488+00
42a1b3a3-f506-49cb-a74f-b99e5b69c507	SALE-20261124-9056	COMPLETED	80.00	0.00	0.00	80.00	f3fd9946-205c-4954-9a95-f857dcec8562	2026-11-24 07:09:11.041+00	2026-11-24 07:09:12.181+00	\N	2026-11-24 07:09:11.041+00	2026-11-24 07:09:12.186+00
16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	SALE-20261123-6647	COMPLETED	80.00	0.00	0.00	80.00	316c9862-5afe-4999-ab6a-e62c9a2738da	2026-11-23 13:53:22.037+00	2026-11-23 13:53:22.722+00	\N	2026-11-23 13:53:22.037+00	2026-11-23 13:53:22.728+00
371a1f30-b39f-4f63-99c4-9e23f90f901b	SALE-A-9445c3fb	COMPLETED	0.00	0.00	0.00	525.00	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.728+00	\N	\N	2026-11-24 06:57:29.728+00	2026-11-24 06:57:29.728+00
41527e83-d716-4dc0-b028-413d0011cdd4	SALE-B-c39eebed	COMPLETED	0.00	0.00	0.00	525.00	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.745+00	\N	\N	2026-11-24 06:57:29.745+00	2026-11-24 06:57:29.745+00
286a30cd-2aad-4e0d-9507-9d24f02d0e38	SALE-PAY-1d62f6c7	COMPLETED	0.00	0.00	0.00	700.00	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.758+00	\N	\N	2026-11-24 06:57:29.758+00	2026-11-24 06:57:29.758+00
fd38f240-c81a-4ca7-9ad6-e1f2248c37f3	SALE-FAIL-440d3464	OPEN	0.00	0.00	0.00	400.00	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.797+00	\N	\N	2026-11-24 06:57:29.797+00	2026-11-24 06:57:29.797+00
65de233e-0311-4f54-8058-457cc9fd3053	SALE-A-ea16c2e1	COMPLETED	0.00	0.00	0.00	525.00	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.79+00	\N	\N	2026-11-24 08:37:56.79+00	2026-11-24 08:37:56.79+00
951cefcf-ce95-49a4-9e5d-9283bfed2e10	SALE-B-c1d22625	COMPLETED	0.00	0.00	0.00	525.00	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.809+00	\N	\N	2026-11-24 08:37:56.809+00	2026-11-24 08:37:56.809+00
004a18b7-c50a-40d6-a869-bf7c9a63c721	SALE-PAY-534bc319	COMPLETED	0.00	0.00	0.00	700.00	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.821+00	\N	\N	2026-11-24 08:37:56.821+00	2026-11-24 08:37:56.821+00
2bd5f08f-1ac1-483f-aa1f-1360a216eab5	\N	CANCELLED	0.00	0.00	0.00	0.00	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:38.469+00	\N	2026-11-24 06:57:39.023+00	2026-11-24 06:57:38.469+00	2026-11-24 06:57:39.027+00
b3202387-9f91-474b-9c3d-3c6b4590fa91	SALE-FAIL-d0f98a0b	OPEN	0.00	0.00	0.00	400.00	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.862+00	\N	\N	2026-11-24 08:37:56.862+00	2026-11-24 08:37:56.862+00
afc5fda2-8f73-4d20-bf2b-9481026936e1	SALE-A-f476c624	COMPLETED	0.00	0.00	0.00	525.00	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.283+00	\N	\N	2026-11-24 08:44:25.283+00	2026-11-24 08:44:25.283+00
1b0e1d15-34e6-4285-a002-04e7c7de03f9	SALE-20261124-2711	COMPLETED	600.00	0.00	0.00	600.00	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:39.084+00	2026-11-24 06:57:39.295+00	\N	2026-11-24 06:57:39.084+00	2026-11-24 06:57:39.306+00
474dc404-ee9a-4418-89a6-45dbd9fdf150	SALE-B-2f58a49f	COMPLETED	0.00	0.00	0.00	525.00	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.304+00	\N	\N	2026-11-24 08:44:25.304+00	2026-11-24 08:44:25.304+00
3d7d71f5-cc6a-4c9b-b54a-932fd6975715	SALE-20261124-3437	COMPLETED	160.00	0.00	0.00	160.00	08dc7991-2e2c-4618-9fa9-3782cdc1e258	2026-11-24 06:57:39.503+00	2026-11-24 06:57:39.634+00	\N	2026-11-24 06:57:39.503+00	2026-11-24 06:57:39.642+00
bbe82bad-1af7-4039-b2c3-79d2af604cec	SALE-PAY-3b498b34	COMPLETED	0.00	0.00	0.00	700.00	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.32+00	\N	\N	2026-11-24 08:44:25.32+00	2026-11-24 08:44:25.32+00
29c178a8-61d7-4a81-a09c-df1f951a1974	SALE-20261124-9222	COMPLETED	80.00	0.00	0.00	80.00	633b30fd-d1e9-4a50-8eb4-f9ec65437803	2026-11-24 06:57:38.754+00	2026-11-24 06:57:39.876+00	\N	2026-11-24 06:57:38.754+00	2026-11-24 06:57:39.881+00
fa45fc94-bac6-4a5c-bf3c-a58d73651030	SALE-A-d89f9fbb	COMPLETED	0.00	0.00	0.00	525.00	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:16.908+00	\N	\N	2026-11-24 07:07:16.908+00	2026-11-24 07:07:16.908+00
e2419f88-2eb4-46c1-9214-48f30e00f0de	SALE-B-58bf79bc	COMPLETED	0.00	0.00	0.00	525.00	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:16.931+00	\N	\N	2026-11-24 07:07:16.931+00	2026-11-24 07:07:16.931+00
aafa66d7-b8b7-432f-ab76-9cd99da64802	SALE-PAY-6daabafc	COMPLETED	0.00	0.00	0.00	700.00	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:16.945+00	\N	\N	2026-11-24 07:07:16.945+00	2026-11-24 07:07:16.945+00
ded3bdef-dad1-4a0a-b7e4-3ef237c8ba4e	SALE-FAIL-0bfd9b9c	OPEN	0.00	0.00	0.00	400.00	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:16.988+00	\N	\N	2026-11-24 07:07:16.988+00	2026-11-24 07:07:16.988+00
79823e4b-3f8d-4e1a-8b80-f008947d85d5	SALE-FAIL-2a3e011d	OPEN	0.00	0.00	0.00	400.00	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.378+00	\N	\N	2026-11-24 08:44:25.378+00	2026-11-24 08:44:25.378+00
e412485e-f956-4834-984c-380e420488a3	\N	CANCELLED	0.00	0.00	0.00	0.00	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:37.908+00	\N	2026-11-24 07:07:38.435+00	2026-11-24 07:07:37.908+00	2026-11-24 07:07:38.438+00
b4dacabf-52f2-4381-b88d-ab61862933f6	SALE-20261124-9922	COMPLETED	600.00	0.00	0.00	600.00	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:38.53+00	2026-11-24 07:07:38.797+00	\N	2026-11-24 07:07:38.53+00	2026-11-24 07:07:38.804+00
685486b4-846c-4f9c-92ca-db517006f04c	SALE-20261124-7235	COMPLETED	160.00	0.00	0.00	160.00	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	2026-11-24 07:07:38.948+00	2026-11-24 07:07:39.062+00	\N	2026-11-24 07:07:38.948+00	2026-11-24 07:07:39.068+00
bf763d6c-1014-4aca-bcb8-8757a75175e2	\N	CANCELLED	0.00	0.00	0.00	0.00	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:45.927+00	\N	2026-11-24 08:44:46.465+00	2026-11-24 08:44:45.927+00	2026-11-24 08:44:46.469+00
ddcc3199-f2f8-4a39-89fe-cbfce25e1397	SALE-20261124-1229	COMPLETED	80.00	0.00	0.00	80.00	51567a2d-a9e0-4185-8646-0f98a0f0b646	2026-11-24 07:07:38.17+00	2026-11-24 07:07:39.295+00	\N	2026-11-24 07:07:38.17+00	2026-11-24 07:07:39.299+00
fb9894c8-a47c-438c-99bc-e1dbc5c726d9	\N	CANCELLED	0.00	0.00	0.00	0.00	55566226-a152-49f0-92f8-f502f0b584a2	2026-11-24 07:09:10.663+00	\N	2026-11-24 07:09:11.33+00	2026-11-24 07:09:10.663+00	2026-11-24 07:09:11.333+00
d423e341-6032-46aa-92b7-25d553fe93cf	SALE-20261124-3642	COMPLETED	600.00	0.00	0.00	600.00	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:46.529+00	2026-11-24 08:44:46.748+00	\N	2026-11-24 08:44:46.529+00	2026-11-24 08:44:46.758+00
c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	SALE-20261124-2611	COMPLETED	160.00	0.00	0.00	160.00	77763a3e-2c73-4084-b5fe-98f85a7518f8	2026-11-24 08:44:46.923+00	2026-11-24 08:44:47.068+00	\N	2026-11-24 08:44:46.923+00	2026-11-24 08:44:47.075+00
24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	SALE-20261124-2810	COMPLETED	80.00	0.00	0.00	80.00	89460626-15b6-45e4-89c0-3c37b2d1884a	2026-11-24 08:44:46.22+00	2026-11-24 08:44:47.292+00	\N	2026-11-24 08:44:46.22+00	2026-11-24 08:44:47.296+00
2ac928b6-5f63-4cdb-8b44-2ad378a41347	SALE-A-1dcb6a59	COMPLETED	0.00	0.00	0.00	525.00	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.6+00	\N	\N	2026-11-24 08:58:33.6+00	2026-11-24 08:58:33.6+00
3fe202dd-5590-4471-b6d7-55540f883c16	SALE-B-61189c52	COMPLETED	0.00	0.00	0.00	525.00	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.616+00	\N	\N	2026-11-24 08:58:33.616+00	2026-11-24 08:58:33.616+00
c5c9024f-3d50-45b7-8ca4-8cffafed1ef8	SALE-PAY-93aaa69b	COMPLETED	0.00	0.00	0.00	700.00	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.628+00	\N	\N	2026-11-24 08:58:33.628+00	2026-11-24 08:58:33.628+00
\.


--
-- Data for Name: SaleItem; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."SaleItem" (id, "saleId", "labelId", "productId", "weightKg", "unitPrice", "lineAmount", "createdAt") FROM stdin;
ea289c7e-bbb7-480b-8bd2-c70b4c5761ed	7a818286-d3e6-44f2-863f-eabe0cbe4d18	62b80802-4ccf-4209-8469-41fc136200e6	1a35c647-0e43-48f9-8426-efd613c41818	1.500	350.00	525.00	2026-10-19 04:26:02.82+00
352d4655-7f55-402a-904e-d193c2a75788	435fd2d6-e178-4b21-8ae8-2d0a6a01d5d2	f948ecce-da0c-46e3-b7fa-639214112a8a	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	1.500	350.00	525.00	2026-10-19 04:28:21.477+00
105098b5-d4b6-4bc8-a477-3bfc1cdbddb3	f1239ff1-10ca-476d-ab9b-ca3c6b4db826	6af6771f-24bf-4bf8-b8e0-ee01a94be19a	a806303a-65c2-4ac2-9949-a559fdcd5ac1	1.500	350.00	525.00	2026-10-20 04:01:52.546+00
ac784022-73e7-495e-a1b1-7a82deadef62	452777c6-76a8-4094-9996-daae58acf524	114b5a62-c3d0-4c8d-9568-03ed151884b6	81a36031-8624-4fc4-815e-4f018db192ca	1.500	350.00	525.00	2026-10-20 04:03:40.444+00
78421f7f-4803-47c2-90bb-e05519ffd75a	50d93391-f411-4dec-a629-f521277217e2	e6a36d07-81a1-46cb-9d95-681d7ce42167	493553d9-69b8-4a81-b12d-cb024d808aee	1.500	350.00	525.00	2026-10-20 05:35:53.018+00
c1bf8c54-ff08-4f2c-acdd-e026a8668d0c	5fb671b0-d61f-45f6-9a0a-4bd7686b87b1	6527eea1-fe81-48d9-8925-478c2ebcef38	73576e5a-d68a-4d5f-b155-a46f17b5db82	1.500	350.00	525.00	2026-11-23 10:12:36.189+00
b8fa9e30-6e00-4b91-94cf-25ee66d1d205	3e4e4c1b-6345-4ab6-84fd-84be6b0214a3	7afcdda0-512a-4f56-8a33-5070d693627c	548a97e6-a3a6-492d-bccf-310752b48feb	1.500	350.00	525.00	2026-11-23 11:47:43.497+00
eb773d36-263c-4327-a75a-05140a7ab2d9	50a11ce0-11d2-4573-bed7-e1994f318359	f758023a-03f0-4b22-890d-ac8c6d31c2de	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	1.500	350.00	525.00	2026-11-23 12:01:42.615+00
aae5231d-3c3e-4721-984d-ebdc96049c6b	481ef55f-c387-447e-9c33-a69ba23e38b7	be1cd24e-abc0-4e24-add9-17eea77c4f0a	f77c5af5-f522-4197-a739-ce8f049a4d2b	1.500	350.00	525.00	2026-11-23 12:32:08.314+00
e4420295-dcd9-486e-8012-77415892df81	5791503f-405f-424e-a852-d9c506dab02e	3cc119fb-d9c5-48dc-ac08-eff5006c5be2	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	1.500	350.00	525.00	2026-11-23 12:45:51.612+00
55af8d1d-60e3-41e4-ad61-201fd7f99dca	e304b074-47a2-4e1d-802b-cc19ccc29650	a09bb9b6-764f-4e69-9b2c-2befc642f7e6	8bda3333-4bc8-452f-829e-f8769ed80eed	2.500	160.00	400.00	2026-11-23 13:11:31.64+00
7582dfe0-7445-4864-a3d7-41126354a518	c9ae8019-1ef2-41ba-9168-19f33c7c71b0	0eeb00cd-d993-40c8-84b0-29ddd22fa07a	8bda3333-4bc8-452f-829e-f8769ed80eed	1.000	160.00	160.00	2026-11-23 13:11:31.888+00
46fe40f1-583d-4f1a-8b90-bc35570ad202	bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	6a6989e8-7553-4c88-909f-d0246c66fba7	8bda3333-4bc8-452f-829e-f8769ed80eed	0.500	160.00	80.00	2026-11-23 13:11:32.176+00
14d24603-38ef-4ef1-9dc6-5ea066a8d185	3e312a27-72aa-428b-abc0-20a38073a66a	c3be89b3-60e4-4a29-81c1-0ae112465b66	176b0120-49bb-4977-ab1a-4d49a8fe3db3	2.500	160.00	400.00	2026-11-23 13:12:29.314+00
bf6b0993-a4b9-4731-a4e2-628394f8263e	3e312a27-72aa-428b-abc0-20a38073a66a	2df69bfb-1deb-4456-9614-65b493e064fc	176b0120-49bb-4977-ab1a-4d49a8fe3db3	1.250	160.00	200.00	2026-11-23 13:12:29.387+00
cb296112-c6e6-42df-9c2c-9a0a7c10f6f1	ade646b3-5a3d-48be-b00d-fe376dc66062	6eb53d6b-3699-4bd4-ae41-ad51798aaf3c	176b0120-49bb-4977-ab1a-4d49a8fe3db3	1.000	160.00	160.00	2026-11-23 13:12:29.747+00
193bae3e-145b-4022-b9fa-400f9ee44d3a	4a0ea530-a769-46a8-af0f-8708301cc83c	a629f39a-aeb1-41d5-935d-98c3c273018c	176b0120-49bb-4977-ab1a-4d49a8fe3db3	0.500	160.00	80.00	2026-11-23 13:12:29.974+00
71b96788-2068-4c5b-88cd-1bb31d04a6a0	4f0fa438-e216-4a7e-8d68-65a2011689c7	b603d626-c5f1-4dea-92b4-4c4679354a93	6a315cd7-ee48-47d0-9dba-79801fb449c6	1.500	350.00	525.00	2026-11-23 13:12:49.525+00
f4ef16ec-dc25-439b-a5ca-7f1acb3eb3b5	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	dad7cb7d-88dc-49f6-8b97-3948259682bf	21730971-8a3c-41d0-a5bc-beda17715bcc	2.500	160.00	400.00	2026-11-23 13:13:00.675+00
80f98b1f-780e-416e-9b22-05a5145dabb6	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	ea96e049-65c0-4ea6-8431-f9a932cd3846	21730971-8a3c-41d0-a5bc-beda17715bcc	1.250	160.00	200.00	2026-11-23 13:13:00.741+00
d8013d09-4063-4c20-929e-b96731256675	88b06a07-c067-4695-8b91-5f71ca94d411	d3d00ac7-54bd-44bd-b8a5-ebf438dce897	21730971-8a3c-41d0-a5bc-beda17715bcc	1.000	160.00	160.00	2026-11-23 13:13:01.079+00
6ee5a7a6-8107-4c96-8cf0-7c810a067b3e	632729b4-15c2-466c-a40f-4ea8d648e7c1	236a229a-0a34-4906-a2fb-3a5f4ca6d8a5	21730971-8a3c-41d0-a5bc-beda17715bcc	0.500	160.00	80.00	2026-11-23 13:13:01.366+00
63484fbd-e957-4831-941c-22c7087d9a5f	48ac3809-92ae-47ad-93b4-ebfff1714632	870816b5-42a8-441f-810a-1f7f618e05eb	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	2.500	160.00	400.00	2026-11-23 13:36:06.034+00
7217b272-8304-4229-8fcc-8f9186030db2	48ac3809-92ae-47ad-93b4-ebfff1714632	bd0ecb9f-a272-418b-a6fe-b112bbd0953d	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	1.250	160.00	200.00	2026-11-23 13:36:06.059+00
cb8781c3-600d-4f25-96eb-f47f231ac074	f9ca66cf-adaf-4190-b08d-2ddd68121179	0d71e744-83eb-4246-bd22-8a7206ced975	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	1.000	160.00	160.00	2026-11-23 13:36:06.236+00
71d6c56f-cddd-43ba-a638-7932c2846ba7	ecd2dd09-ccae-4466-ab36-5b37928378d3	34ca0e43-7a72-4ccb-9972-dfffd99acad5	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0.500	160.00	80.00	2026-11-23 13:36:06.336+00
902d432e-9eaa-44de-97ed-cc7c465ff506	666e8056-d538-46bb-a7cf-8493a2849712	b11e1c6d-e71b-4155-9e25-fb4037f6a1e7	6f0f8880-8fb7-4462-8f41-873f4377275b	2.500	160.00	400.00	2026-11-23 13:53:22.186+00
e2314b8a-bd50-4916-a635-7891f4fa012a	666e8056-d538-46bb-a7cf-8493a2849712	3dd4bd11-e637-433b-afeb-70195f362599	6f0f8880-8fb7-4462-8f41-873f4377275b	1.250	160.00	200.00	2026-11-23 13:53:22.208+00
b12148df-d300-49f3-9051-adac9ca75801	2b869f05-176a-4d6e-a78c-f624f73fcb00	f635dca3-1b80-41a2-b77d-ff4d8cc1e3be	6f0f8880-8fb7-4462-8f41-873f4377275b	1.000	160.00	160.00	2026-11-23 13:53:22.445+00
ca712ddb-5aae-4693-a7ee-31ab5d70c42b	16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	47b0f643-06df-492b-9600-d56ef0e20c3f	6f0f8880-8fb7-4462-8f41-873f4377275b	0.500	160.00	80.00	2026-11-23 13:53:22.615+00
0d2e2b99-3aee-4ffb-9394-b8f780cdd16b	acf77eb1-e8b8-406b-a55f-147cdcb96cb1	20198d31-2e96-4be5-a6d3-be8096c23089	3fd3a633-ab0f-4116-aad6-54112ebd84f6	1.000	120.00	120.00	2026-11-23 13:54:49.009+00
037481e0-7458-4e05-9dfc-95b9e10b00cd	371a1f30-b39f-4f63-99c4-9e23f90f901b	85d51948-46a4-40bf-ac2b-86bc4a9f4a70	22412303-c3cf-4379-8c2e-6f787b1cbc74	1.500	350.00	525.00	2026-11-24 06:57:29.737+00
d9d15206-2737-4792-a1f7-b371eb3c054c	1b0e1d15-34e6-4285-a002-04e7c7de03f9	254ffbce-1652-4faa-8bfb-188828ec5aaf	0235b4b3-cf99-4745-b690-c68aeb19bb52	2.500	160.00	400.00	2026-11-24 06:57:39.132+00
ab7c30ab-f04d-42e0-bdc8-a1535c76be2a	1b0e1d15-34e6-4285-a002-04e7c7de03f9	19ba1526-6e17-4190-af0f-02ef406f844b	0235b4b3-cf99-4745-b690-c68aeb19bb52	1.250	160.00	200.00	2026-11-24 06:57:39.179+00
85e9edd2-9218-4461-a69e-d8a7d800e71f	3d7d71f5-cc6a-4c9b-b54a-932fd6975715	e19dce94-3d27-48ca-be90-d5e5577f4f2e	0235b4b3-cf99-4745-b690-c68aeb19bb52	1.000	160.00	160.00	2026-11-24 06:57:39.567+00
eba2288b-c895-4aec-b85d-e9ed584e07c3	29c178a8-61d7-4a81-a09c-df1f951a1974	f3182022-f91c-44ec-bc4c-417cdfebaf61	0235b4b3-cf99-4745-b690-c68aeb19bb52	0.500	160.00	80.00	2026-11-24 06:57:39.828+00
f43fd5ce-9b47-4e72-a3a5-0bde05df16d4	fa45fc94-bac6-4a5c-bf3c-a58d73651030	0be4db61-1eaa-47b5-9f90-794e8cf55495	6f145480-3e1f-474e-bf9c-226da5aa9bbe	1.500	350.00	525.00	2026-11-24 07:07:16.92+00
f2a15fec-c855-45e7-aaad-264986fd9914	b4dacabf-52f2-4381-b88d-ab61862933f6	6b41e92c-3657-4a68-9439-ff9d243667a8	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	2.500	160.00	400.00	2026-11-24 07:07:38.591+00
60577812-b4d3-40a2-9f03-a7c9ea1cc304	b4dacabf-52f2-4381-b88d-ab61862933f6	74ca6292-cce9-47bd-b046-fc9dd780a8f8	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	1.250	160.00	200.00	2026-11-24 07:07:38.662+00
55752312-6267-4614-8683-e9521dc362b6	685486b4-846c-4f9c-92ca-db517006f04c	d76d69e8-e5bf-402b-a11d-91a138ec7338	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	1.000	160.00	160.00	2026-11-24 07:07:39.01+00
d23cb05e-863b-47df-b429-38247dc5e45b	ddcc3199-f2f8-4a39-89fe-cbfce25e1397	2e02fb31-f94b-4032-9dc7-133a9d85094c	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	0.500	160.00	80.00	2026-11-24 07:07:39.233+00
3a5005d6-3a16-480e-bb33-47cfdcd1676e	b4c4e161-f1e3-43a8-a422-90fe82eda288	ee21f7d2-1506-4320-9a37-e04443c44e07	8b327643-ef88-43ee-97fb-93a2f4172324	2.500	160.00	400.00	2026-11-24 07:09:11.473+00
024523c0-9b29-4206-af38-bad57c45b126	b4c4e161-f1e3-43a8-a422-90fe82eda288	80c94cfc-43b8-465a-9c5b-ba0a260ae0b1	8b327643-ef88-43ee-97fb-93a2f4172324	1.250	160.00	200.00	2026-11-24 07:09:11.548+00
4175f576-0d89-483d-9714-f43e320ff825	18260e76-2ee1-40f9-a27d-c194fe9fd7a4	58cb0772-661f-4e43-a516-448960abf2de	8b327643-ef88-43ee-97fb-93a2f4172324	1.000	160.00	160.00	2026-11-24 07:09:11.889+00
4c490ff3-a24a-4ff3-9ece-4716173199f8	42a1b3a3-f506-49cb-a74f-b99e5b69c507	d52b2a33-9da9-4b69-8177-51652899b0c6	8b327643-ef88-43ee-97fb-93a2f4172324	0.500	160.00	80.00	2026-11-24 07:09:12.131+00
59fa0098-acf9-46d9-80ed-99c3c7f79877	65de233e-0311-4f54-8058-457cc9fd3053	651c6a41-206a-4943-8095-915a38cbfe09	fca83208-dd55-4a48-9980-5f597e991833	1.500	350.00	525.00	2026-11-24 08:37:56.798+00
1f993560-2409-4d1c-a274-5bf953b23b23	afc5fda2-8f73-4d20-bf2b-9481026936e1	efb7441e-e835-4fc2-b3d4-9c6b6a588d31	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	1.500	350.00	525.00	2026-11-24 08:44:25.295+00
118ff728-8874-44f4-8d45-70ba85a69744	d423e341-6032-46aa-92b7-25d553fe93cf	85e74964-6ba2-46a0-b075-302faf297af2	90045f86-ed8d-41b8-85c2-93f330968f8b	2.500	160.00	400.00	2026-11-24 08:44:46.583+00
e515061f-339e-4fba-8256-717c81583a8e	d423e341-6032-46aa-92b7-25d553fe93cf	a1d7e736-a5d4-4b22-8116-633b1c5e3d11	90045f86-ed8d-41b8-85c2-93f330968f8b	1.250	160.00	200.00	2026-11-24 08:44:46.643+00
91e034cc-5496-4f69-9607-5ba3c9a1a69b	c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	3d99730f-eed8-4492-b0aa-a0e285f4c3e8	90045f86-ed8d-41b8-85c2-93f330968f8b	1.000	160.00	160.00	2026-11-24 08:44:46.994+00
4c8958ce-d59d-46eb-a04f-3098b9336a23	24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	f5451fe0-5f70-4f49-a27d-6e8453d31f22	90045f86-ed8d-41b8-85c2-93f330968f8b	0.500	160.00	80.00	2026-11-24 08:44:47.225+00
26477f1b-a393-4c0b-97bd-bb5b69c06f1a	2ac928b6-5f63-4cdb-8b44-2ad378a41347	e92238c2-fb31-44ab-adb8-485f8a843535	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	1.500	350.00	525.00	2026-11-24 08:58:33.609+00
\.


--
-- Data for Name: Session; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."Session" (id, "userId", "tokenHash", "ipAddress", "userAgent", "expiresAt", "lastActivityAt", "createdAt", "updatedAt") FROM stdin;
935cdb3d-733c-43ea-84ec-307f6eb59dbf	bb6c2a34-d0b3-4dda-9f31-b9c894fb80a0	fc4e6bf461af7caeceb738f7fd66fa5f52a447818277ac5ede2c8211d725d17c	\N	\N	2026-11-24 11:48:00.484+00	2026-11-23 11:48:00.989+00	2026-11-23 11:48:00.485+00	2026-11-23 11:48:00.989+00
1300d525-9ea4-4266-bf7e-2ee33b72f2e5	fec94d5e-ae30-4e63-af76-656728aab719	0ba660d5e4c9601b80122762492263b7cf0fac509d912313634068c11c953b7c	\N	\N	2026-11-24 10:11:26.335+00	2026-11-23 10:11:26.595+00	2026-11-23 10:11:26.335+00	2026-11-23 10:11:26.595+00
2e6bdba6-8a3b-4a3f-9ad0-bdfe0f94c6b8	dff2b6f0-977a-48a5-8b33-97ce70ca89d8	5697145b74621a74e1315301720cbd294ffc63cd43c334f56dc14b181f0995a1	127.0.0.1	vitest-test-agent	2026-11-24 12:02:00.367+00	2026-11-23 12:02:00.637+00	2026-11-23 12:02:00.368+00	2026-11-23 12:02:00.642+00
847570ac-be25-4b58-a666-95150f42a801	2bf54473-535a-4d43-bd1c-a5dba8fac5c1	c27a4777f2a45ea436f41bd19dca65d0118ca360f700b454a4a68a7852b03bf3	\N	\N	2026-11-24 10:11:26.339+00	2026-11-23 10:11:26.618+00	2026-11-23 10:11:26.339+00	2026-11-23 10:11:26.618+00
3e43c28d-9566-4d8b-8821-b9deb5f92dac	0d790ef0-1d91-4900-803b-5711c7d1e69b	0642715ff49c9cfdccd36927af418a9900854c0f65959440010dc7e0dee736c6	\N	\N	2026-11-24 10:11:26.328+00	2026-11-23 10:11:26.716+00	2026-11-23 10:11:26.331+00	2026-11-23 10:11:26.717+00
7e6cce18-ad47-45eb-b471-b6a279e86a61	e05d1e06-cc2b-4439-bd79-e345de2ead45	a3be90e7dd1670ecf5bd2e04d181152828ab95c2f92bca0486ec36663ed22fcd	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36	2026-10-20 17:55:32.088+00	2026-10-20 05:55:32.088+00	2026-10-20 05:55:32.177+00	2026-10-20 05:55:32.177+00
726bc6b1-fd83-4ea0-9602-71f9e2c8d24e	9a6e79d6-c4c0-4c69-a513-06d6d8afb395	9ea4e7b19826d4eb09b823ba863c512151f643d366f3979e15b2235dc4b650cf	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.769+00	2026-11-23 12:32:28.833+00	2026-11-23 12:32:27.77+00	2026-11-23 12:32:28.834+00
982b923e-b362-48b8-9a66-be1f0a239ff1	d2000ccd-1611-4927-a464-bee8d623e8fc	8b1141f0267b43d032a7780c518dc5e6aab5474344f576c12591142a1f9c4d65	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 18:47:39.82+00	2026-11-24 06:47:42.306+00	2026-11-24 06:47:39.982+00	2026-11-24 06:47:42.313+00
a0636791-77aa-4a59-a33c-9c1601be71e3	ded7e527-1ed2-4579-8c51-1eb2bcc7dbd8	a91699da7e6cba479657aa7436063beab94a5ee4899a39d0862a242ed4945305	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.775+00	2026-11-23 12:32:28.07+00	2026-11-23 12:32:27.776+00	2026-11-23 12:32:28.084+00
9757fa4a-82f4-471a-98e5-17b0fe52b8ee	183eb3e8-8b86-45e6-9cbb-ef489fdefd80	0df114fd0d4ab061e7e452dec2593cd546ae1e1cbd5a1554b51aff99bd453443	\N	\N	2026-11-24 12:32:27.769+00	2026-11-23 12:32:28.68+00	2026-11-23 12:32:27.77+00	2026-11-23 12:32:28.681+00
fb0b01ce-ac06-4171-b842-4ed94a3af167	08864498-e8bd-4693-acaf-211fd0406cb2	309c2003d58c5b793ce700d5254e9e3c76c3dc5464784cf68b6fd9d37cd3f5cf	\N	\N	2026-11-24 12:32:27.7+00	2026-11-23 12:32:28.888+00	2026-11-23 12:32:27.706+00	2026-11-23 12:32:28.888+00
738140cc-65d6-487b-bfd1-02e294fe7745	01b5b1fb-e402-43fc-8323-6dcc0afe1788	7b1a4e479a24bfef89506f462683a1c8dfda96d3491384fa6246ac71e4a484bf	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.799+00	2026-11-23 12:32:28.257+00	2026-11-23 12:32:27.8+00	2026-11-23 12:32:28.257+00
bf5f1b2c-2754-47a1-898c-324f03d3e967	a78ffaaf-3f98-456d-89c7-19d1cf502d48	94b97d249092b9f267f584e74b01d7d9e475e07493ef34839ba5119435657707	\N	\N	2026-11-24 12:32:27.741+00	2026-11-23 12:32:28.621+00	2026-11-23 12:32:27.741+00	2026-11-23 12:32:28.622+00
a7e92cf5-e8a6-4b5e-b4ad-f23a43781ef7	0531457b-1d1e-4a53-a5fd-322d6695fc3a	398aab39434e93fd535915cb9ed48a76f5db561f5ae4b59c29fcb0e64d00959c	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.712+00	2026-11-23 12:32:29.07+00	2026-11-23 12:32:27.718+00	2026-11-23 12:32:29.071+00
25153971-5cf2-4041-a728-ee74a836dd36	96ed3681-17e7-4ed1-a15e-0df67508c291	79bb35e726ac6f9f27588483fbb4e9fbec19535c712db7c1a6a2a98bfa6d1c1c	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.794+00	2026-11-23 12:32:28.725+00	2026-11-23 12:32:27.794+00	2026-11-23 12:32:28.725+00
26e3b395-b371-40fc-a090-8f10603f21b9	162ff66f-f5f2-40a9-a1bc-cf5ac6094488	713170d3faca61f1ead5921168d1b21a9d78bb2e6d1a4020c6a6def8e71d7e94	\N	\N	2026-11-24 11:48:00.497+00	2026-11-23 11:48:01.04+00	2026-11-23 11:48:00.498+00	2026-11-23 11:48:01.04+00
f31b81ec-d04e-4eb8-beaf-12f7d1bc59a0	8dabdfcb-d84b-44dc-930b-b62023b8206d	140bc0e3f84e273b129d68662d1caf64d07e9dde972d2c40b8dcd907f70c0fcd	\N	\N	2026-11-24 10:12:42.008+00	2026-11-23 10:12:42.603+00	2026-11-23 10:12:42.009+00	2026-11-23 10:12:42.604+00
60ebc622-e53d-4162-9d10-d90285d897c8	565f9746-013a-41c5-9bb9-eff9253dbb11	4f39efbc8b3975d552445eab7d1f4f8c50fc9bdd7c5fa7da1e278529d9b1922c	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.757+00	2026-11-23 12:32:29.372+00	2026-11-23 12:32:27.764+00	2026-11-23 12:32:29.372+00
5b239198-2a18-4411-9e0b-a8219ef3443a	7b45b5e7-994f-49b2-84f1-7423d05e298f	ad4227e2f3dc6ebd43749929af207be5ed71cd0f398d9c47794836045d395bcb	\N	\N	2026-11-24 10:12:42.016+00	2026-11-23 10:12:42.682+00	2026-11-23 10:12:42.017+00	2026-11-23 10:12:42.683+00
0d6b11ba-7136-47e5-a3b0-6957eaeb7e37	44b7614e-4bd0-4479-baa6-57a3f56a147b	dc03171d44aa7c15d351875d695d36101ee142d37aa3aaf4719e8c149ba593c4	127.0.0.1	vitest-test-agent	2026-11-24 12:32:27.74+00	2026-11-23 12:32:29.098+00	2026-11-23 12:32:27.741+00	2026-11-23 12:32:29.099+00
df87b8f8-2be9-4f06-a8fc-276f00897da1	567f7131-c267-4b53-a854-79630f123894	135d663f14fe2264a5bd4f520ddb782c753fd2cf8948eaf487577c6766350e36	127.0.0.1	vitest-test-agent	2026-11-24 12:02:00.384+00	2026-11-23 12:02:00.669+00	2026-11-23 12:02:00.385+00	2026-11-23 12:02:00.67+00
fbeefc4c-850d-4265-af57-b32e654df2ed	abb50762-ab04-44ce-a82f-415f64f3f996	91023ecd4a5e67e4555d1be186b009ffb5e3bb2ef999e78e68460252b55bc733	\N	\N	2026-11-24 10:12:41.994+00	2026-11-23 10:12:42.951+00	2026-11-23 10:12:42+00	2026-11-23 10:12:42.951+00
369563cb-b14a-465a-8acd-17baf78c0fe7	5ffe36ce-4853-41c8-90fe-c98f1138e7fb	4fbf9ef379a8735c8ce479beecafd06fbbe5936bb7de5a8acb112631b10a9e84	\N	\N	2026-11-24 12:02:00.365+00	2026-11-23 12:02:01.124+00	2026-11-23 12:02:00.366+00	2026-11-23 12:02:01.125+00
0d66c414-01d4-4517-b048-d1a3f11aafe3	6fbfde11-522f-4660-b47b-dfa793f87ee4	4cdaa310c185f9ecff6730763d64afe7ad14399b0edaed3412047c26e91e37ff	\N	\N	2026-11-24 10:12:15.92+00	2026-11-23 10:12:16.146+00	2026-11-23 10:12:15.92+00	2026-11-23 10:12:16.146+00
57d2bfbc-8957-43d2-929a-5b5d23fb043a	5d2c672e-ae22-498c-9335-35d2aeba12de	7db3c0e2c13231feb5bfcb7bad637586fca5b2f972076eee1369742699086a80	\N	\N	2026-11-24 10:12:15.923+00	2026-11-23 10:12:16.164+00	2026-11-23 10:12:15.923+00	2026-11-23 10:12:16.164+00
cd243960-b327-43f6-ad1a-270a40b30524	6f82cbb2-5d53-4379-be6d-c18bbc06df19	a446020608d1cda57d0a520a627624a420d958850a78c4cac16fa8fa80e00b74	\N	\N	2026-11-24 10:12:15.913+00	2026-11-23 10:12:16.227+00	2026-11-23 10:12:15.916+00	2026-11-23 10:12:16.227+00
9d9e458d-5d54-4288-b72e-bee6be922711	37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	957f845f36445a09e86d3325d1cd26069bd75796f89835b105f107242e14c885	\N	\N	2026-11-24 11:48:00.467+00	2026-11-23 11:48:01.184+00	2026-11-23 11:48:00.474+00	2026-11-23 11:48:01.185+00
d3e932c4-ce24-4500-a59b-a8005a35719c	083a7129-dd02-46bc-8be2-41e9abf11726	41aee5bd91728e7f8bbae6d23419c72edbe5b86717277b143b234ac76bf9600b	127.0.0.1	vitest-test-agent	2026-11-24 13:11:30.893+00	2026-11-23 13:11:32.2+00	2026-11-23 13:11:30.893+00	2026-11-23 13:11:32.2+00
4df1f27e-fc13-4577-9412-ae64a22375a2	73777f75-3d09-4be3-8f2d-d9328f05ae89	7937d72daa27992c2327c0873767a36eb37f7c9c11349b289fde576be0cd9f11	127.0.0.1	vitest-test-agent	2026-11-24 13:11:30.898+00	2026-11-23 13:11:31.117+00	2026-11-23 13:11:30.899+00	2026-11-23 13:11:31.124+00
2072d5b0-f81b-4257-96a9-22004b537359	c58dcb13-dc93-4957-a4a6-5b6b77af72e2	30d1ec3fe448905b0f9ccca4d997ac19a2b19d9c038211497323af43cd63f14d	127.0.0.1	vitest-test-agent	2026-11-24 13:12:28.379+00	2026-11-23 13:12:28.614+00	2026-11-23 13:12:28.379+00	2026-11-23 13:12:28.623+00
ce930e2e-0aae-400d-b7a1-e43d2713917e	4610d070-9a38-4e25-8a70-3960025bcaa8	8c231161036b8b98dcaa949324f5fd5b9458541debaacb65771aeaf0ac98ffb3	127.0.0.1	vitest-test-agent	2026-11-24 13:11:30.876+00	2026-11-23 13:11:32.267+00	2026-11-23 13:11:30.881+00	2026-11-23 13:11:32.268+00
3b16e69e-2be5-4ce3-bd0f-7aea5bd83b73	9645a255-cba6-4219-a9d8-18dda14dd916	8ddb6c192d143b06bb02e1f1e64f01df7a972403c70c0e158e83d16573e70649	127.0.0.1	vitest-test-agent	2026-11-24 13:12:28.376+00	2026-11-23 13:12:30.003+00	2026-11-23 13:12:28.376+00	2026-11-23 13:12:30.003+00
bbb69ee4-e7b2-4f33-8370-8a6ac408ea84	d1a59729-d218-42bd-ba1e-823e1b8b45be	e4cc0deee072fc4d765eb177bd49976f07002689d91e356540c7af24ddf2ebd6	127.0.0.1	vitest-test-agent	2026-11-24 13:11:30.887+00	2026-11-23 13:11:32.289+00	2026-11-23 13:11:30.888+00	2026-11-23 13:11:32.289+00
695a7e89-0664-4737-9813-1c739ccc2892	6c6fb566-0179-48fa-9063-d13358189a35	b9c91722b4ad265befd111e5a6bfba833e5f25424be6fe52e891d76539383e96	127.0.0.1	vitest-test-agent	2026-11-24 12:02:00.35+00	2026-11-23 12:02:01.698+00	2026-11-23 12:02:00.356+00	2026-11-23 12:02:01.698+00
6aafff3a-be86-4371-a36b-4e4ca5242364	7fde3c18-1ffd-45b3-96da-37072a0e3303	a693777c5fb305091458caf888ca69d566a7e9a683f47ae077616a52baa26f7c	127.0.0.1	vitest-test-agent	2026-11-24 13:12:28.362+00	2026-11-23 13:12:30.105+00	2026-11-23 13:12:28.368+00	2026-11-23 13:12:30.105+00
e193ed6c-0fbc-48ed-b160-9fceafc5592b	ccc139e8-2622-40e4-948a-ebed8a5212ac	3a05584b2516aea679f4ac5d3b41e4345d7d52051ab666b765dee5aa7852e31b	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.412+00	2026-11-23 13:13:00.651+00	2026-11-23 13:12:59.42+00	2026-11-23 13:13:00.652+00
ba7e83df-a596-464c-b1ba-e1843033534f	9f388838-25df-48fc-beea-ab1b1a7cf6b0	68436efec09ef18e19893b63990aa29793dd497d6ee56d18c574c5f80d4086b8	127.0.0.1	vitest-test-agent	2026-11-24 13:12:28.372+00	2026-11-23 13:12:30.123+00	2026-11-23 13:12:28.373+00	2026-11-23 13:12:30.123+00
6dbf3702-ef39-4707-b414-5bce37359619	cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	57bbe03c22c454a48cd46b85346528b24f90e202287f497b87e471a90ac3f763	\N	\N	2026-11-24 12:02:00.333+00	2026-11-23 12:02:01.332+00	2026-11-23 12:02:00.339+00	2026-11-23 12:02:01.332+00
decd6f57-c5b8-4d11-b54b-da3ea7e4cd3f	9d02ef61-6852-4b4a-8184-c33ff65d0b75	c79a8edf695f8e296ca0a7adc689bd8fc6a7ae89ca30a9a1c1c3f1d63637d2bc	\N	\N	2026-11-24 13:12:59.403+00	2026-11-23 13:13:00.513+00	2026-11-23 13:12:59.412+00	2026-11-23 13:13:00.513+00
a095ab2a-780e-4491-b34e-edd25c72c204	9f453480-1265-432c-8a89-e28c52f6a72d	6dcb317f714f37075c94cd9a40c4b9200930c6e7d4f2969392aca2267094afa8	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.407+00	2026-11-23 13:13:01.536+00	2026-11-23 13:12:59.416+00	2026-11-23 13:13:01.537+00
cccda03f-c204-4a17-a6c9-b4841b5f687b	16500c47-5d21-43b6-aa5e-26ad69f81bb6	6a446b3016e81217292ae4c3e42a1c338a677a66081a11eff4a8316c9f971f2f	\N	\N	2026-11-24 12:02:00.353+00	2026-11-23 12:02:01.044+00	2026-11-23 12:02:00.354+00	2026-11-23 12:02:01.044+00
32c26ffe-c540-4738-8862-d0dbcface03b	fe7b49cf-55f3-4809-a213-8d7ecab88e19	410e746aff56b170b8507a37377b5a92923b3baf5203ae466969b6bd9dbdc4a8	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.436+00	2026-11-23 13:12:59.749+00	2026-11-23 13:12:59.437+00	2026-11-23 13:12:59.759+00
d2c7b022-8d83-4eba-83d3-2a36df0e7ed5	cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	0ebb29dd7ca8b17d878cb4cc3aa15cd44111a8addd1a717723636174eefaf67f	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.438+00	2026-11-23 13:12:59.77+00	2026-11-23 13:12:59.439+00	2026-11-23 13:12:59.778+00
bce8dec7-52b4-4277-95aa-fd34a0df3d69	0860d8e9-49b1-421e-8b64-53b8292d8648	72f797edc0ee5e9f29911adba34af1df012fad3a42345f8f34616e673042374b	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.443+00	2026-11-23 13:12:59.791+00	2026-11-23 13:12:59.445+00	2026-11-23 13:12:59.791+00
8c6d2bb1-049c-4e9a-a3cc-c1e3f5c0999a	724ba465-5566-4a0c-af19-8164e35da971	f04895837d373463a9e03cf31c5663036361f31e5c8ad2e0598149155fa9389e	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.413+00	2026-11-23 13:13:00.881+00	2026-11-23 13:12:59.422+00	2026-11-23 13:13:00.882+00
2a192274-8d14-4ee4-a017-0dcb0c824315	f3fd9946-205c-4954-9a95-f857dcec8562	c830011ff827793d8f498b564bc84942a7522dd0f494e5d24c635147aaa6affd	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.296+00	2026-11-24 07:09:12.161+00	2026-11-24 07:09:10.297+00	2026-11-24 07:09:12.161+00
167a7f53-923e-48ce-a674-196003df9a5b	130e5a8a-4357-4577-846f-ea7669ca45b5	d65f4ddf29652a61ae3290b001f3983320511fedc1f00173228db2a5e3b8a446	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.031+00	2026-11-24 06:57:39.628+00	2026-11-24 06:57:38.036+00	2026-11-24 06:57:39.628+00
7fc597a6-0d25-4492-ac50-c4c868b7d16d	ba1810b8-54f1-409f-a6e1-2078f71fa5be	2dbaf5f4255896f4c85110ef64ec2ff23df2a21f68dd3dd382f87ae915f25c9e	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 01:32:33.878+00	2026-11-23 13:55:06.139+00	2026-11-23 13:32:34.014+00	2026-11-23 13:55:06.14+00
497abc23-a091-4db2-90f9-c3fc2ca314f7	46756714-1765-46ed-a539-9b24dc65f0a3	ba7dfb348d5eedb7d3dead0b2c9e552666f2c5da50fd5ceb5ab6eca572346654	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.432+00	2026-11-23 13:13:01.411+00	2026-11-23 13:12:59.433+00	2026-11-23 13:13:01.412+00
83cacf14-9ecd-4dd9-91fe-6e854daf3a5b	46e8c575-502d-44bf-a4b8-f4a5ad30a630	aa6bae3fab8aef7443d31664d46ed7db8ae92c93a808ce47412f1570e2d493ab	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.424+00	2026-11-23 13:13:01.572+00	2026-11-23 13:12:59.424+00	2026-11-23 13:13:01.573+00
dc2523ea-de56-4941-9831-8a52ac9dd8fa	a0293312-aa5b-4f6a-9b69-7db2986ccd68	fc13dac19e50666935b1c1793db9277cf38310e269a7e98b3395847b022f113d	\N	\N	2026-11-25 07:07:37.408+00	2026-11-24 07:07:38.378+00	2026-11-24 07:07:37.414+00	2026-11-24 07:07:38.378+00
97002a07-e617-4022-9082-706e7da2e74c	633b30fd-d1e9-4a50-8eb4-f9ec65437803	39d93495508c49df7ea7716c0b3e58fbdf15cbe3f46213a284284398ca701503	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.138+00	2026-11-24 06:57:39.856+00	2026-11-24 06:57:38.139+00	2026-11-24 06:57:39.857+00
23432f04-7b43-4fcd-9468-0c30f38001b5	37b479c3-9547-4458-80cc-70ed317546a5	cdec8b7ca4ee0a8b1ebef0ed7d6eb17c728e315831afc122574c0256fac9235f	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.059+00	2026-11-24 06:57:38.324+00	2026-11-24 06:57:38.06+00	2026-11-24 06:57:38.324+00
07d1984e-5939-4d20-ac4d-c8a3d2aee29a	e5fb502e-b3fe-4c25-96e2-49fcdac77ca3	e53bcf050da982f26750d003c389e4ab2b5d15846a69f2a61ef5dcf6a3ec6fa3	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.047+00	2026-11-24 06:57:38.348+00	2026-11-24 06:57:38.048+00	2026-11-24 06:57:38.349+00
daa762ee-2bce-4e9b-b418-f13382e5627a	b341cec9-d6d6-4b2b-be5e-0adbb446f010	431fedcc822bec1da73fbd2e8dfb73a69e59c8cc02899583c45949cbba53d6ef	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.148+00	2026-11-24 06:57:38.384+00	2026-11-24 06:57:38.149+00	2026-11-24 06:57:38.389+00
1f17b584-78e4-41c4-9bfa-76d20be38a79	8f0bb0ab-f95e-4344-a7ff-cc695c0bdc94	19e67132e2808a6276d71310906b1fbd71ec555317f3edb090c5227283a28cac	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.114+00	2026-11-24 06:57:39.961+00	2026-11-24 06:57:38.119+00	2026-11-24 06:57:39.962+00
2a1d7f9a-e081-48f8-b106-b2481b60a3bb	08dc7991-2e2c-4618-9fa9-3782cdc1e258	faa50c7d47badfc737bf54c959dea69dde8fb310827f3d4ccf28fa98ebdebb14	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.129+00	2026-11-24 06:57:39.991+00	2026-11-24 06:57:38.13+00	2026-11-24 06:57:39.992+00
7a082caf-4a95-49a0-a55f-580087e4e0c0	7297a476-a568-4211-8019-708577737eea	09cc9693d8dbee20a844e10983114bccfc1a2852fb166fb49161764fda40a78b	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.298+00	2026-11-24 08:44:45.498+00	2026-11-24 08:44:45.298+00	2026-11-24 08:44:45.502+00
49b66acd-b3fd-4ab1-a93e-642a783d23a5	d63a7bf3-9d8e-4242-b0fe-46787c05bba2	f48156b4b5cf6ead8fbdf9bd2953fe4d52e0fb99290ebb6393190ea30f8b1f8d	\N	\N	2026-11-25 07:09:10.268+00	2026-11-24 07:09:11.008+00	2026-11-24 07:09:10.269+00	2026-11-24 07:09:11.008+00
2dfdec13-877b-4f51-a75b-2751a4f740b7	e05d1e06-cc2b-4439-bd79-e345de2ead45	7ba06a18f7bb4ec4a4df5a2be63577816e7a079083e5b3a0cb57d47ddcc9e72a	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36	2026-11-24 21:03:26.613+00	2026-11-24 09:08:38.851+00	2026-11-24 09:03:26.793+00	2026-11-24 09:08:38.852+00
0bb5cf7b-b238-41bb-9a99-b7c1ab74a3ab	14207f7e-8e98-4731-a548-eaf9911e16ab	9bb069f6f0ae3a9dba970d0805ebc9cbaa1b5e120bc45489b63aefaa3829c321	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.306+00	2026-11-24 07:09:10.545+00	2026-11-24 07:09:10.307+00	2026-11-24 07:09:10.55+00
82d95ed4-24d6-4485-a311-f13a0c69dee2	ee17a894-b149-47db-af5a-d6067e68c1fc	d7f82712e687e9af2471b67920828695ae14ead55398beff6206dcfb8831f2c3	\N	\N	2026-11-25 07:09:10.285+00	2026-11-24 07:09:11.065+00	2026-11-24 07:09:10.286+00	2026-11-24 07:09:11.065+00
30a44dde-668d-4cbf-8174-340597d9cadf	2c2fde9b-e34a-4fcd-9b1c-0459868d9755	8ce391edd25a32c62c1ec9dc01cf4eb24505a27342a52c489ecaec5fa36c2fb4	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.525+00	2026-11-24 07:07:37.748+00	2026-11-24 07:07:37.526+00	2026-11-24 07:07:37.755+00
d6751dde-f28c-462b-bf9e-7e58d7081e9d	40eb137a-e980-4682-a5ba-f2a7cb3d358d	37fba15da4ae1ffd0b3e7508d4a6c63e3f8de00c3ea3ec41237e56e27df39f1c	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.533+00	2026-11-24 07:07:37.78+00	2026-11-24 07:07:37.534+00	2026-11-24 07:07:37.78+00
6b445857-ce6c-4880-b7dd-56e03a046d76	30dce753-59a9-46eb-83fa-2c2d617be503	20481d3298dd9078e25b41248c56098c024107ea4549b1c4697f6a2e297cc52b	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.502+00	2026-11-24 07:07:38.801+00	2026-11-24 07:07:37.508+00	2026-11-24 07:07:38.802+00
4250be15-be51-4cce-a6cd-f952c8a0f358	38a83a87-dac4-4d2e-afae-ea9526cdeb93	b27756d2a261de4f96e94350a17a8a5bb64bf5fbfb2b619ab82fb81a0d4a033f	\N	\N	2026-11-25 07:07:37.422+00	2026-11-24 07:07:38.146+00	2026-11-24 07:07:37.424+00	2026-11-24 07:07:38.146+00
02bcd9b7-e22f-41ce-b940-2f2e199cb42b	1a571206-e0d8-42ab-921e-7926f023142b	61437bdd35488c95409d59a289d032ce3776fdadcc1c127187885128cff6610e	\N	\N	2026-11-25 07:07:37.436+00	2026-11-24 07:07:38.194+00	2026-11-24 07:07:37.437+00	2026-11-24 07:07:38.194+00
4d6322fd-860b-4107-8d2a-08201c79dd9f	e86f091b-0cd9-4106-9e07-73b5a32bc4dd	6782f663018e6fe2cd32f71a0f063605f44028b68eadf78fd29001811a0f8c43	\N	\N	2026-11-25 07:09:10.247+00	2026-11-24 07:09:11.25+00	2026-11-24 07:09:10.253+00	2026-11-24 07:09:11.251+00
6b7cdbee-00ca-48b9-afa3-61133f47c865	93899d17-988b-436d-8ef1-b991ef3e4287	218396be1ee1a83d0ccaae14533922bb3741108402c0fa5c636bb4733c564927	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.319+00	2026-11-24 08:44:45.573+00	2026-11-24 08:44:45.32+00	2026-11-24 08:44:45.573+00
54e4e96e-5081-4779-826c-efd6b33de86d	76d880af-84c1-40cb-b8c1-85845afa0dfa	db3c1e6ed9c2cca688c3cec91a2cce6ca4b4756d5d7ecbc5fe80e9aeec8865ea	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.446+00	2026-11-24 08:44:45.731+00	2026-11-24 08:44:45.446+00	2026-11-24 08:44:45.732+00
270b122a-86ee-4d78-94af-b579100022b4	57fd6586-2629-4c0b-9ce7-d7bec3fe7419	cb836a086cd1dd67cf18270ebc1294396ab8aea4f6430c8bc0abb4944c5284e3	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.329+00	2026-11-24 08:44:46.479+00	2026-11-24 08:44:45.334+00	2026-11-24 08:44:46.479+00
5614ee35-510c-443a-ba19-4e0fd98db9bf	4cf0c9e0-9957-416e-89b6-56559bd4c446	1d61e22977bf46b1d8daf363cb29db5ec9ac7211d5c7aa39c2b38b9c7f1af2b1	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.254+00	2026-11-24 08:44:46.195+00	2026-11-24 08:44:45.261+00	2026-11-24 08:44:46.195+00
351a8de4-e071-4398-9fc3-38bc588d0571	5dd1852b-3c5c-4747-af0f-cc88273151c9	a50778f6ad8bdffa8c20cb7d893732a59592cfdc147da3621892521d6804e17a	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.429+00	2026-11-24 08:44:46.212+00	2026-11-24 08:44:45.43+00	2026-11-24 08:44:46.213+00
b7a2e8ed-3407-4070-b34a-78f4e385a05b	e9d2884c-cd1c-4793-960f-353cec060341	df4f67661c511d9ab5051e4ddb07ab0c1ab4c0734f5f7277d36a9c9da3eae314	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.433+00	2026-11-24 08:44:45.765+00	2026-11-24 08:44:45.434+00	2026-11-24 08:44:45.766+00
84937dcb-cc40-4e36-adb5-154706a8e260	e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	17028ec83afb35e9826a901c4f7a8390d074847ae3f88cb0251e35e42637af87	127.0.0.1	vitest-test-agent	2026-11-24 13:36:05.592+00	2026-11-23 13:36:05.698+00	2026-11-23 13:36:05.592+00	2026-11-23 13:36:05.701+00
0f1cc323-24db-4550-b005-0e955a787dd9	6eff5080-2eb5-4b93-8715-f071edf0d560	e840701877899b3a5e1d49ccefe25edf10ac49b2e5c55a61e3cf8a4a94e7c2c9	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.449+00	2026-11-23 13:13:00.309+00	2026-11-23 13:12:59.45+00	2026-11-23 13:13:00.31+00
8d06bfec-765f-4ec1-9822-935f47269c42	0685a006-07f5-4df2-b82f-01f1e2be7c31	82b3490e421824857b62c25eea8f7df223130585db97a97b91f277d317a54e64	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.44+00	2026-11-23 13:13:00.398+00	2026-11-23 13:12:59.441+00	2026-11-23 13:13:00.398+00
03234c1c-39c4-472c-82e7-d960bfc5a398	d3ad4404-30e5-463c-95e8-b4df8168636b	4c9c90f90abe2c52d7614b5b292f0fe2efef1f2ca46b945d6bb2ba11eda4acea	127.0.0.1	vitest-test-agent	2026-11-25 06:57:14.71+00	2026-11-24 06:57:14.823+00	2026-11-24 06:57:14.71+00	2026-11-24 06:57:14.824+00
8ac0d612-4ec1-45f3-b248-1e2ca0541788	fc9c81c0-4e65-440b-b72f-7c2c5998712e	ed42fcc4b783fb70a9acd311b481984f8ce845f9d0585c98fed4ce3020409cc4	127.0.0.1	vitest-test-agent	2026-11-25 06:57:14.704+00	2026-11-24 06:57:14.834+00	2026-11-24 06:57:14.704+00	2026-11-24 06:57:14.834+00
61bcf515-2bd1-4997-ac38-8d271b2f0d8a	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	15ce81ea3f890d0865f10ead200a9fd43cddee053c1608c6dbf54129b9630df6	127.0.0.1	vitest-test-agent	2026-11-24 13:12:59.431+00	2026-11-23 13:13:00.675+00	2026-11-23 13:12:59.432+00	2026-11-23 13:13:00.676+00
a7a320a6-0a91-4f2b-a1a5-d24ccb805d1c	25da83f4-c106-4940-acd9-23a1f209e67f	26bff4351b62be5b2c568fbf643bb3eb92a3ad1bb0e7f79de3b1799e9f2fa76f	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.446+00	2026-11-24 07:07:39.395+00	2026-11-24 07:07:37.452+00	2026-11-24 07:07:39.396+00
96ba9f5a-7f5f-4471-9cb7-049335bc4fcc	cfb38b2d-02f4-439d-b49e-c50ea5a75af7	bb030c81bc71a4c8eae3d8136a909884cff30b01ac45af3ac1ece7f731ef76c6	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.479+00	2026-11-24 07:07:39.421+00	2026-11-24 07:07:37.48+00	2026-11-24 07:07:39.421+00
498de8a6-a2e7-4f36-9063-78b681174f63	e21d7100-4add-415d-beb8-93e7e6682485	6cba8983789e216ba58794c619d60b1dc63899ed5b281beaa225cdf3c000f696	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.235+00	2026-11-24 07:09:10.52+00	2026-11-24 07:09:10.236+00	2026-11-24 07:09:10.521+00
67e64dcd-1658-4624-ba7d-27fce90659b5	2b9282a5-bee9-42c4-9274-67b75680df3f	1a16877c72e2938940feaa14788cadcf0de26df8efd0967e87da189fd1c8a31f	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.294+00	2026-11-24 07:09:11.164+00	2026-11-24 07:09:10.295+00	2026-11-24 07:09:11.164+00
7ee4e98b-9ae5-43a0-993c-8960d2ae76f1	8798dffd-0d7a-4337-880c-98bd436de0a0	4fca3f1feeb2fd1771e8a46e1cf3150d11fc3e3e1f58a0fc7f27dc44451dfa6d	127.0.0.1	vitest-test-agent	2026-11-25 08:41:35.386+00	2026-11-24 08:41:35.443+00	2026-11-24 08:41:35.386+00	2026-11-24 08:41:35.445+00
9b1d78bc-3d55-434e-80d2-d7a2ea1540c8	ae8275e1-fe44-49cd-80dc-21b057f22a17	2cc0037a326b5a4641c324a33c820d2be6553e3086c727366495af6191b88487	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.501+00	2026-11-24 07:07:37.77+00	2026-11-24 07:07:37.502+00	2026-11-24 07:07:37.776+00
060fae49-0a9a-462d-8967-6cb80f5dd342	79b7560e-ff3a-447a-a200-914d033f1321	db09e96850c3c680cfb9390772a023dfbb32ecd8747d97ccbf1a4886dfb56a60	127.0.0.1	vitest-test-agent	2026-11-25 06:57:14.692+00	2026-11-24 06:57:15.556+00	2026-11-24 06:57:14.696+00	2026-11-24 06:57:15.556+00
d9a8263d-6ec6-4576-9954-e3fc6d2aa38b	ffa9dec5-5cf8-43fc-a65d-6c62a17bbe84	aeb6cd786a8fca7f92a43aa073dce46ed032d77aa7c49796951f8337209811ac	127.0.0.1	vitest-test-agent	2026-11-24 13:36:05.585+00	2026-11-23 13:36:06.352+00	2026-11-23 13:36:05.585+00	2026-11-23 13:36:06.352+00
0a35abca-2910-4220-82cf-979817bcd340	2a06cb89-7740-4aa8-bee8-0bec855a070a	9c242d55db65d22b6f374864cc6d9e36e6a58b58e3dbb02599e2729d287dbba4	127.0.0.1	vitest-test-agent	2026-11-24 13:36:05.566+00	2026-11-23 13:36:06.398+00	2026-11-23 13:36:05.571+00	2026-11-23 13:36:06.398+00
f2d9c33a-250d-4afe-b8ac-28f6fe611e8f	3dc217aa-6232-46e8-9681-5ec0d13b3598	615ff4e841b7a12bdd7250f49094b32504e780384d7c5fbe50e964f9726420e7	127.0.0.1	vitest-test-agent	2026-11-24 13:36:05.58+00	2026-11-23 13:36:06.409+00	2026-11-23 13:36:05.581+00	2026-11-23 13:36:06.41+00
2b2ace93-86ae-4389-af0c-23f7eed143a9	d62cff9d-8994-4696-9160-3c1eebf92f60	2593af01138beee77a6e5e457a1cde56af9d59ce0b734e10db38b308a3c91182	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.042+00	2026-11-24 06:57:38.272+00	2026-11-24 06:57:38.044+00	2026-11-24 06:57:38.278+00
4a729eaa-e888-4e06-b6aa-9055fff15d04	330b3053-5d0c-4685-ad9a-694420250661	8b0489dc9ff6019c1639ab1044493b865aa3cd79bc5d46aa83efff6b967e45de	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.051+00	2026-11-24 06:57:38.302+00	2026-11-24 06:57:38.051+00	2026-11-24 06:57:38.303+00
1a2b9bf8-bbe3-49cb-879c-9d4579c5a788	3937f9a6-9e74-4bb0-8461-9d9110ad0062	3854673e407857744480b064f885c6fc64541988762367d00f7379088099d79c	127.0.0.1	vitest-test-agent	2026-11-25 08:41:35.389+00	2026-11-24 08:41:35.458+00	2026-11-24 08:41:35.39+00	2026-11-24 08:41:35.459+00
b180a7ff-085d-4c55-b6a8-037677b00e5e	80f3179e-3122-47e6-a081-e2eff63a93de	26f1066fb29bc500517629d205b5441625c17077f2c7ba8409dd6096e36f8b9b	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.342+00	2026-11-24 08:44:45.647+00	2026-11-24 08:44:45.342+00	2026-11-24 08:44:45.652+00
17eacfc0-7780-47d5-bd9b-d6b1050b23ff	47bfcadc-14f5-491e-b663-6115996d525e	753d993bff82de75a9d7e7a39dd9c3c2ceb2292774f2bcccc965a0489a46c336	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.26+00	2026-11-24 07:09:11.367+00	2026-11-24 07:09:10.266+00	2026-11-24 07:09:11.368+00
13a04387-5dba-4f4b-b667-ebc0c16d7f34	51567a2d-a9e0-4185-8646-0f98a0f0b646	1d10d20e98151f22cf165369cf9cf6a616e9b259e2d9e89d9d97a27966f84d9e	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.493+00	2026-11-24 07:07:39.272+00	2026-11-24 07:07:37.494+00	2026-11-24 07:07:39.272+00
86c0372c-0738-40d0-8de1-1e0bdfde0061	aa5646ea-def9-4915-9171-40f7ddf432a8	c446c7adbacf49a396144f2803e467559894608608f1d20d49b9b6d5a615a2be	127.0.0.1	vitest-test-agent	2026-11-25 08:41:35.379+00	2026-11-24 08:41:35.672+00	2026-11-24 08:41:35.382+00	2026-11-24 08:41:35.673+00
9c5f5fd3-5460-4277-a7b6-b96a9e0fac87	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	d283311301c4b01a9fbc8cbe666263531c1957916f7910ada6f3faccfe94d86d	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.28+00	2026-11-24 07:09:11.387+00	2026-11-24 07:09:10.281+00	2026-11-24 07:09:11.388+00
0b14ec73-49bf-4d8c-850d-6c8a3de4d0d1	9dd2d42f-f5da-460c-ac87-d978cd1c643e	5023f83409d805d729ae1162f04669b922e85455bdf7e173d5b935ab95137f91	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.247+00	2026-11-24 07:09:10.498+00	2026-11-24 07:09:10.247+00	2026-11-24 07:09:10.499+00
b59d051f-a5de-475d-bf42-b24c5da3c664	44d00831-336c-4001-b9de-e31dd81c0043	e9a15e000129add28b46b4fbd2b4ffb6c02625ae169724215c218214d99701fe	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.22+00	2026-11-24 07:09:11.68+00	2026-11-24 07:09:10.226+00	2026-11-24 07:09:11.68+00
6d5b2701-e344-4a20-be01-26c103caf8a4	bfef8ca6-e90f-459f-b26a-9558e4d542f9	af1015605c6f3acbe03ade2bdac914c28678d4e3c7f11c47be72bc9513c095ee	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.307+00	2026-11-24 07:09:11.06+00	2026-11-24 07:09:10.308+00	2026-11-24 07:09:11.06+00
fea16ac0-5b8a-4e7e-b29c-088785310ce2	eb5151f0-401b-4943-a525-bc4fd79cd112	6df088bc8bcc069b09f38f0af1f3cda1111c0245e8e67c0cc112c78c866a4423	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.412+00	2026-11-24 08:44:45.731+00	2026-11-24 08:44:45.412+00	2026-11-24 08:44:45.731+00
4d4222bb-6b74-4c41-988b-bab2b2f2b92e	b479c404-005d-4c76-9f3e-8892a5ab577e	d6f96aa1958e3dff40b722d4785b532c79a3f7321d42ec2040856925a02bd868	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.462+00	2026-11-24 08:44:45.772+00	2026-11-24 08:44:45.462+00	2026-11-24 08:44:45.777+00
75b7041f-810e-4354-9434-fbecbc0648f5	89460626-15b6-45e4-89c0-3c37b2d1884a	774aea25cc3a3a6c9b85a69ae39ddbf45d834d80aaf2704492e16e78173c9577	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.451+00	2026-11-24 08:44:47.269+00	2026-11-24 08:44:45.452+00	2026-11-24 08:44:47.27+00
0bd1dd62-4a9f-4b94-9cc7-e7681b066e2d	5ae8d757-b3ed-4d2d-bccd-8f47a8e39870	0495ac3d5135eb7fc25fd8880487d8e96e50a16fbb2d39fd1da359893c34bb12	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.42+00	2026-11-24 08:44:47.37+00	2026-11-24 08:44:45.425+00	2026-11-24 08:44:47.371+00
1c67f5ea-ab50-4711-8ec9-4d963682e455	c938f915-2090-43e8-8954-d6522f9651ab	3f18f91d5c3ab0f87f5e5641f580cc38f40bde29be870d7cd2386d41db601082	\N	\N	2026-11-24 13:12:59.42+00	2026-11-23 13:13:00.255+00	2026-11-23 13:12:59.421+00	2026-11-23 13:13:00.256+00
2bdc817e-29e5-4f98-93b5-7a5d0946a647	0f0bccd5-f86c-4441-98a9-65d0d9188ad1	bd91f09e3ae1763a661e9db439b2e6e0561931d2ee73680bcd2ab2d160c826ce	\N	\N	2026-11-24 13:12:59.431+00	2026-11-23 13:13:00.314+00	2026-11-23 13:12:59.434+00	2026-11-23 13:13:00.315+00
fca25632-1361-4632-8c29-58084ac2d2cd	302d6068-a05d-4084-a776-fbaad3d36318	319b56f06152d6a7d935c1551b4eba8a4f6beac2a05073a107184c28eb369819	127.0.0.1	vitest-test-agent	2026-11-24 13:53:21.78+00	2026-11-23 13:53:21.892+00	2026-11-23 13:53:21.78+00	2026-11-23 13:53:21.894+00
3ca17f38-585f-4379-acb1-577eeed1fd84	f1aa576e-0a04-4abf-bba3-8d27e74ca083	a9684838311a29e425e4f399338a4a9f70d44d9b8c110d2a618f060d817bf60a	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.254+00	2026-11-24 07:09:10.488+00	2026-11-24 07:09:10.255+00	2026-11-24 07:09:10.494+00
cc4a2910-7164-4b53-98a1-b53ed76502c0	2b86ac49-0ae9-4007-a893-65a4ff64fc4d	a662905a53a4dd61b7732feb6a2458eb7443c7bbc84f366285a79412056121b0	\N	\N	2026-11-25 06:57:38.05+00	2026-11-24 06:57:38.913+00	2026-11-24 06:57:38.056+00	2026-11-24 06:57:38.913+00
307e3374-d7bc-459f-af7d-8dbba1b43618	75eabc3c-6452-4274-a031-0d299534d5d5	032b7b57ec4a58ffb10d3f268f4c253964986ef060bc5594a5856e34ccf39370	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.266+00	2026-11-24 07:09:10.555+00	2026-11-24 07:09:10.267+00	2026-11-24 07:09:10.556+00
c8ea69e8-7f7d-4708-b176-bc2af31c3bab	55566226-a152-49f0-92f8-f502f0b584a2	f77cc2644b8178f8bd82e99e4aff696b0058fc2fbe4b394b2352335a498dad67	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.287+00	2026-11-24 07:09:12.297+00	2026-11-24 07:09:10.288+00	2026-11-24 07:09:12.297+00
cac69214-2f8b-432b-87ff-cfb6f8513acc	aced0585-f5ee-40d0-9630-6d5caa42b481	cd4f38b027f5c0bfb6a2a9b315ec22378ae1b27ccf98a010d0d30c89051ff44f	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.018+00	2026-11-24 06:57:39.054+00	2026-11-24 06:57:38.025+00	2026-11-24 06:57:39.054+00
e7c06c15-a2ef-48af-ac25-e85d92171871	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	bafbfd642b5048e171f0a11ddc509340e45c97dfb1c132f0ffe539f9f8e9dcb0	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.042+00	2026-11-24 06:57:39.071+00	2026-11-24 06:57:38.043+00	2026-11-24 06:57:39.072+00
23551cc6-6e0c-4d64-89f7-7fd338fd44ee	c48dc42b-5c32-458b-bbb3-7785e1db127f	785f2338749863f27785815bc73471b5a429775576650900774d196a8fddea36	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.018+00	2026-11-24 06:57:39.243+00	2026-11-24 06:57:38.025+00	2026-11-24 06:57:39.244+00
e815376a-af3e-4c8d-8bb6-4f99090160ca	316c9862-5afe-4999-ab6a-e62c9a2738da	2e0dc655118ad7d4b7d48b10e9978c0e96b1d178d06e63fa3abdca9b14d1d1ca	127.0.0.1	vitest-test-agent	2026-11-24 13:53:21.777+00	2026-11-23 13:53:22.701+00	2026-11-23 13:53:21.778+00	2026-11-23 13:53:22.702+00
b1c613d0-7408-45f2-9ae5-b06571795e90	128b7601-601e-4eec-bafc-8ef1d16fbfab	092c687411941ddb4b7272b9c33bcfa42c6b68c0b85723df25a38c2ba9e560bd	127.0.0.1	vitest-test-agent	2026-11-24 13:53:21.757+00	2026-11-23 13:53:22.818+00	2026-11-23 13:53:21.76+00	2026-11-23 13:53:22.818+00
7b561173-ead9-47c1-9b43-8b56c120672b	53246500-cb8c-42d2-aa12-fe68648390a1	cae7dc80846e7d99a00e28a5abb1caba7a3e63f879b3c228dfc59fac55297601	127.0.0.1	vitest-test-agent	2026-11-24 13:53:21.774+00	2026-11-23 13:53:22.835+00	2026-11-23 13:53:21.774+00	2026-11-23 13:53:22.835+00
f9d3d295-6b63-4d50-8de0-02266c6074ce	36e0162b-0a9a-405f-95bd-5717f9c39a08	b9ce249b300ae07b412e710f8d2806f74de9b9ddb4e06165847fc8ab7313d2b0	\N	\N	2026-11-25 06:57:38.064+00	2026-11-24 06:57:38.7+00	2026-11-24 06:57:38.065+00	2026-11-24 06:57:38.701+00
181c7501-ebaf-4dc7-9f16-087e3d5cf42c	cfda598f-d411-4430-97a4-0fa198343927	29535aa24b810bb606af8f1cd7dcd8adfc9e166438e0a6b30927b2934786b05e	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.235+00	2026-11-24 07:09:11.691+00	2026-11-24 07:09:10.241+00	2026-11-24 07:09:11.692+00
3e7ca9da-8e2c-4a6a-a1de-f3f66e270bc3	a4c9dfae-e3bf-4abd-9846-a7ea67d0354a	306c55fa4c9a56f63660b3cf9f06cf2c3d617bd3fa4e13a6b15360565a53ef76	\N	\N	2026-11-25 06:57:38.073+00	2026-11-24 06:57:38.751+00	2026-11-24 06:57:38.074+00	2026-11-24 06:57:38.752+00
7d5ec99e-fe8e-49fe-8923-5f602b5d46b4	fcdd9824-d6aa-402a-b966-8565e4da1d57	5dcc6fcf978904cbf1cd0aee061de565400e697d6c75a1ff75c6c91ac50fc983	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.06+00	2026-11-24 06:57:38.768+00	2026-11-24 06:57:38.061+00	2026-11-24 06:57:38.769+00
49c0bfd4-ace3-45f1-9a9c-bfc14a32c756	3975759e-de69-4ea2-86b9-00ef7342e205	91f5e7d645e09c836ff56af28f7099e47280dea509b7b34281178df797ffaa73	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.432+00	2026-11-24 07:07:38.18+00	2026-11-24 07:07:37.433+00	2026-11-24 07:07:38.18+00
0b1cfa58-ee54-4dad-bb0b-da0f90ae76eb	044ab63c-46ea-4d6b-a0ec-2c61ed5f2ee7	54d4e8b6eee95163639c84e261a16a320f07f25669d3c24a5342a1e87ac1fcba	127.0.0.1	vitest-test-agent	2026-11-25 06:57:38.051+00	2026-11-24 06:57:38.85+00	2026-11-24 06:57:38.051+00	2026-11-24 06:57:38.851+00
c59a5bd2-1c94-4970-8115-1090374bb5dc	e5dff263-0e10-436b-9114-09d9b6d4c0f8	d52ea25356a284c348f9a747934927d5a8abe5b7af0eb1229aba05eea9885f80	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.488+00	2026-11-24 07:07:39.286+00	2026-11-24 07:07:37.494+00	2026-11-24 07:07:39.286+00
aa0c5186-e0ec-4615-8c39-46df3838715e	7c3d088a-4244-4f5a-9392-c1fd7402880b	9c859c06e36b2e672889be150313ffb769ba049de7cd6152d11af7bdb69a84f2	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.417+00	2026-11-24 07:07:38.273+00	2026-11-24 07:07:37.418+00	2026-11-24 07:07:38.274+00
5b5286a6-64c3-4a48-b4d8-7b3a99098f98	c020889e-cc94-4880-8bdb-b605dba6966f	0e86d9aa2937ab31b96603126e1a475d8690c260c92064e1b266603b7e419ddd	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.53+00	2026-11-24 07:07:37.795+00	2026-11-24 07:07:37.531+00	2026-11-24 07:07:37.796+00
3bac4f92-a869-42d4-b5be-b07a8a1d7640	4c542eb4-6f36-423b-845c-76ce50515004	ea9cda037c57e785dbc0ce9938cf2db943588637a25ce3e9f6aaf8bb36504c15	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.517+00	2026-11-24 07:07:37.819+00	2026-11-24 07:07:37.519+00	2026-11-24 07:07:37.82+00
04f17f66-7816-47df-b460-3ea8883936f5	2a68c2d9-818d-4369-8b64-88b58869ab93	8fb280923334d1c2e81d56f9fd34bfac017c66616c846f402ddd3b07868e704d	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.372+00	2026-11-24 07:07:38.476+00	2026-11-24 07:07:37.378+00	2026-11-24 07:07:38.476+00
16f09f7f-72c9-47eb-a97b-bce6a1823869	24ec3daa-8686-433a-b910-49ba154a5e40	b2f8ec2f458b24dee064d576a4decefe3e9d4832f84fa07dc26977a7f5e89f21	127.0.0.1	vitest-test-agent	2026-11-25 07:07:37.401+00	2026-11-24 07:07:38.503+00	2026-11-24 07:07:37.402+00	2026-11-24 07:07:38.504+00
3e14012d-e605-45ca-8665-d3d3984de773	6aec43d2-fa03-4e9f-8059-b311ea06c274	9eb7c091d3f424b95f2b7400b7e52c9e5f47302a32d050bc013476f75c55ef50	127.0.0.1	vitest-test-agent	2026-11-25 07:09:10.268+00	2026-11-24 07:09:12.267+00	2026-11-24 07:09:10.274+00	2026-11-24 07:09:12.268+00
cb15ba47-50e5-4fb0-b743-6bcb1a363240	7e338ea8-8e4f-49dd-8cae-6da9144a1306	61433f905d08646036b35ac4106329b1bc2c1f259d52c5b4071fd88134877f09	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.384+00	2026-11-24 08:44:46.501+00	2026-11-24 08:44:45.385+00	2026-11-24 08:44:46.502+00
8ae537b6-8483-495d-b4e8-255e0ec09322	2cb68727-f4a8-4db6-910e-6bafe2338255	2c4a12deb73649219f2f601642e8917283864d1871baa483f0929631c975ee62	\N	\N	2026-11-25 08:44:45.41+00	2026-11-24 08:44:46.139+00	2026-11-24 08:44:45.412+00	2026-11-24 08:44:46.139+00
345a9b1f-b8b0-4f84-b992-7e857dc84b7a	c53f7e70-063d-4290-9420-8050ac9ce9bb	faf246183d672d9f385ef7880ed1c04abfcbbe13788f9bc77d9789f9cc8edcb6	\N	\N	2026-11-25 08:44:45.329+00	2026-11-24 08:44:46.354+00	2026-11-24 08:44:45.334+00	2026-11-24 08:44:46.355+00
39f21335-a70b-4ec4-b20c-3fecad712ff9	77763a3e-2c73-4084-b5fe-98f85a7518f8	4236c9115181d4e938cd0e69ec201db562fed963bbf03b0138f65d38eec078af	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.439+00	2026-11-24 08:44:47.391+00	2026-11-24 08:44:45.44+00	2026-11-24 08:44:47.392+00
0ed81695-258d-4dfd-9469-f1acb6469283	b48f6d46-8362-4313-99eb-4bacac98d818	32679c5c243cc16bf129bb41b2a71a4b003cc17292154d4ecb0e7d81698c9312	\N	\N	2026-11-25 08:44:45.42+00	2026-11-24 08:44:46.184+00	2026-11-24 08:44:45.421+00	2026-11-24 08:44:46.185+00
087c9f1e-fe3b-44c1-b865-b9a085227bbd	396650fa-02c9-45b5-afc7-47b13b03362d	25e376886f00e44a1314a1aa95edb29d59b6a22ee5f77764f03218d9fd16df62	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.416+00	2026-11-24 08:44:46.294+00	2026-11-24 08:44:45.417+00	2026-11-24 08:44:46.295+00
8d0cd0ca-9335-4fc8-872b-7c5d035c5681	9b136d0a-62f5-40b9-bad8-a1fb1d3057be	a23a3f99f451dc1448ca0da55636b994d8e2e8a0032ee4472a05772061874e5e	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.309+00	2026-11-24 08:44:46.719+00	2026-11-24 08:44:45.314+00	2026-11-24 08:44:46.719+00
ee9bbbe8-89ff-4ac9-ae00-770cea29bb98	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	2511d06e42067c72c544a2e047a5caf73cbab75829332079212a0b028a7996fc	127.0.0.1	vitest-test-agent	2026-11-25 08:44:45.416+00	2026-11-24 08:44:46.727+00	2026-11-24 08:44:45.421+00	2026-11-24 08:44:46.727+00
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
667dab85-e471-40b7-963b-ca9b9f69d959	Wholesale Farm 86040	SUP_6040	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 10:11:26.478+00	2026-11-23 10:11:26.478+00
9bd6d112-f9dc-49e5-a6e6-3921ea587251	Wholesale Farm 35652	SUP_5652	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 10:12:16.056+00	2026-11-23 10:12:16.056+00
1787d763-a976-4ad5-af22-7436569e4c9d	Wholesale Farm 61198	SUP_1198	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 10:12:42.273+00	2026-11-23 10:12:42.273+00
21f75fe3-48af-49aa-a785-d5870e389cd0	Wholesale Farm 79851	SUP_9851	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 11:48:00.779+00	2026-11-23 11:48:00.779+00
7b2f438b-b66c-443a-9dc3-75fcaf18e38b	P6 Supplier 320055	SUP-P6-320055	\N	\N	\N	2	t	2026-11-23 12:02:00.411+00	2026-11-23 12:02:00.411+00
059e37ec-ce18-4525-85dd-20e62290b384	Wholesale Farm 19551	SUP_9551	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 12:02:00.774+00	2026-11-23 12:02:00.774+00
ed47f187-3294-45a1-b1d7-3cce3e18f122	P6 Supplier 147297	SUP-P6-147297	\N	\N	\N	2	t	2026-11-23 12:32:27.835+00	2026-11-23 12:32:27.835+00
99b26dd7-5e84-4d24-9397-c5a162e66a23	Wholesale Farm 46841	SUP_6841	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 12:32:28.354+00	2026-11-23 12:32:28.354+00
ad7f1acd-6d1d-4d6a-8adf-04d201609e51	P6 Supplier 578952	SUP-P6-578952	\N	\N	\N	2	t	2026-11-23 13:12:59.463+00	2026-11-23 13:12:59.463+00
800eb2e7-5888-4812-9a1a-e03f04b60dd6	Wholesale Farm 78354	SUP_8354	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-23 13:12:59.953+00	2026-11-23 13:12:59.953+00
f8aaa2b0-8e94-471d-870d-31331a4aa6a0	P6 Supplier 457743	SUP-P6-457743	\N	\N	\N	2	t	2026-11-24 06:57:38.076+00	2026-11-24 06:57:38.076+00
402926f0-3ed9-4195-8528-1bbccd794718	Wholesale Farm 57292	SUP_7292	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-24 06:57:38.451+00	2026-11-24 06:57:38.451+00
e6fd0824-570a-44c1-a72a-e2deac2b726d	P6 Supplier 057207	SUP-P6-057207	\N	\N	\N	2	t	2026-11-24 07:07:37.562+00	2026-11-24 07:07:37.562+00
21edcbca-2ef0-497c-82d7-7a76d95dcda3	Wholesale Farm 56548	SUP_6547	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-24 07:07:37.861+00	2026-11-24 07:07:37.861+00
d426cfeb-65d3-416a-96ff-2672efcb4df7	P6 Supplier 149920	SUP-P6-149920	\N	\N	\N	2	t	2026-11-24 07:09:10.299+00	2026-11-24 07:09:10.299+00
4b6fb98a-70c3-4ecd-85d5-0a882af2e00e	Wholesale Farm 49413	SUP_9413	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-24 07:09:10.694+00	2026-11-24 07:09:10.694+00
22035f63-7df1-4e25-863c-e6f99337e141	P6 Supplier 884793	SUP-P6-884793	\N	\N	\N	2	t	2026-11-24 08:44:45.441+00	2026-11-24 08:44:45.441+00
476486fc-f531-4b3b-8474-6dcb1d67a58c	Wholesale Farm 84300	SUP_4300	Sunil Silva	sunil@farm.lk	+94771234567	2	t	2026-11-24 08:44:45.875+00	2026-11-24 08:44:45.875+00
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."User" (id, username, "passwordHash", role, "fullName", "isActive", "mustChangePassword", "failedLoginAttempts", "lockedUntil", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
3ba6cc37-9915-4640-a007-c68ff4857d90	test_user_beeb9e64	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-10-19 04:26:02.589+00	2026-10-19 04:26:02.589+00
d6eaff7f-eefa-4144-b048-5bf65d0e39e8	test_user_18bc6b44	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-10-19 04:28:21.318+00	2026-10-19 04:28:21.318+00
dc988276-3f92-4ee0-826c-00bc1c8bdea7	weigher_test_803786	$argon2id$v=19$m=65536,p=4,t=3$Wu9f80IlrPjdGQh+D1Cesw$nYlQGNUTvTwf90CKUv0a8fzK1Pvxedda6B43WEL09C8	WEIGHER	Test Weigher User	t	f	0	\N	2026-10-20 04:00:07.256+00	2026-10-20 04:00:04.162+00	2026-10-20 04:00:07.333+00
27c9cdad-0559-4e23-a934-b0eb75dd41a2	cashier_test_692528	$argon2id$v=19$m=65536,p=4,t=3$pXXD6mgQK5alcQuKEMa3Wg$zI/5h8JLomv4gwiROt4dKhbvRW1tTJuHPYhwrcV/6S4	CASHIER	Test Cashier User	t	f	0	\N	2026-10-20 03:58:13.202+00	2026-10-20 03:58:12.94+00	2026-10-20 03:58:13.287+00
9f65b5d9-9d85-41dc-ba61-78adb50d5aff	admin_test_692528	$argon2id$v=19$m=65536,p=4,t=3$0cISsk4QJyBVP9tBnAouvg$EKd9kiYOv7Gi88/eOgTtuUxEbkYXlPSahREagm3ty0g	ADMIN	Test Admin User	t	f	1	\N	2026-10-20 03:58:13.399+00	2026-10-20 03:58:12.896+00	2026-10-20 03:58:13.755+00
6cc205cb-b46f-4175-9732-1677b3ccc68e	admin_test_022961	$argon2id$v=19$m=65536,p=4,t=3$lXgUA0fzYz93p1k4rcsp1g$MUIk/mhYwL4ekJSn9XcgaVkhDjQAMMbWlVrw3ebNP6Y	ADMIN	Test Admin User	t	f	0	\N	2026-10-20 04:03:45.832+00	2026-10-20 04:03:43.239+00	2026-10-20 04:03:45.914+00
a3fdac2f-3409-4019-97a1-d5eefac3184c	lock_test_1792468693768	$argon2id$v=19$m=65536,t=3,p=4$dummy$dummy	CASHIER	\N	t	f	3	\N	\N	2026-10-20 03:58:13.769+00	2026-10-20 03:58:13.813+00
8bcf2919-6801-421a-acfc-dfc53e85db81	weigher_test_692528	$argon2id$v=19$m=65536,p=4,t=3$hzgFM94CqADAAOikYIBcBg$jgBN55Pf9spJ2xrVp38joHkHICMPBxoQmm27c59ELFU	WEIGHER	Test Weigher User	t	f	0	\N	2026-10-20 03:58:13.099+00	2026-10-20 03:58:12.935+00	2026-10-20 03:58:14.316+00
c4d5e40a-1ac8-449f-a2d9-92319886c803	test_user_09ab7047	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-10-20 05:35:52.813+00	2026-10-20 05:35:52.813+00
cdedeabe-a476-42d7-8f2a-c42f08c100d5	cashier_test_889296	$argon2id$v=19$m=65536,p=4,t=3$KIooLZvPHaP9tCALP5MnvA$BvOtQr2XkdeYaxVphA0E7YdrLXAhz+d/aIjj4lTV38Q	CASHIER	Test Cashier User	t	f	0	\N	2026-10-20 04:01:29.916+00	2026-10-20 04:01:29.694+00	2026-10-20 04:01:29.991+00
31c15b2d-860c-46e0-82e2-29cbbd913f3f	cashier_test_803786	$argon2id$v=19$m=65536,p=4,t=3$MLwurRGB6d5uMkhse1KsHg$T5oLUNDGyUX4siVP96T/QcbviDwwUxTLHHl9ovonoOQ	CASHIER	Test Cashier User	t	f	0	\N	2026-10-20 04:00:04.413+00	2026-10-20 04:00:04.167+00	2026-10-20 04:00:04.49+00
99b02142-5887-48fb-9bac-79111fd086a5	cashier_test_022961	$argon2id$v=19$m=65536,p=4,t=3$LZ+8U0g1DasBLId+C7Na0A$eeOPBcUMrvUsczxZOwFqti0nHOLWkaWbb3W+vT4iV6s	CASHIER	Test Cashier User	t	f	0	\N	2026-10-20 04:03:43.57+00	2026-10-20 04:03:43.277+00	2026-10-20 04:03:43.649+00
e0756222-0746-4904-8484-a94a8ebe21b2	weigher_test_022961	$argon2id$v=19$m=65536,p=4,t=3$CoST/+kXyC57wCsymJE8nQ$qJpAhIng6A1940RB7ojdE3p5Ia/lD3c0VNBTct/ENjA	WEIGHER	Test Weigher User	t	f	0	\N	2026-10-20 04:03:46.277+00	2026-10-20 04:03:43.272+00	2026-10-20 04:03:46.374+00
afa7c5fc-47b3-4dfc-a2d4-ef0025ae8f6c	lock_test_1792468804892	$argon2id$v=19$m=65536,p=4,t=3$8bcaunhcEozC/FnPXPGVXw$vhJ14Znt3qDTBCWlcYNzZ/Za/Iipeh9vnJOBTOC54LM	CASHIER	\N	t	f	5	2026-10-20 04:15:05.403+00	\N	2026-10-20 04:00:04.972+00	2026-10-20 04:00:05.489+00
fe0abf60-cebf-49d3-a80a-9f571925ce3b	admin_test_803786	$argon2id$v=19$m=65536,p=4,t=3$cNMRdCWlsRaPXDvaZ+Ffhg$J29YEoHOshcEOSsFZzWbALBurc8Wt9kHrm2rmNPCp48	ADMIN	Test Admin User	t	f	0	\N	2026-10-20 04:00:06.85+00	2026-10-20 04:00:04.129+00	2026-10-20 04:00:06.928+00
2759cb95-edf5-41f6-a3d0-8e04183343fd	lock_test_1792468890366	$argon2id$v=19$m=65536,p=4,t=3$xI1bDEa+/gGteqngsDewWg$TEZbu3hDpNZ9G4OP9st8y0OjlPCNZfcvVlmz6hWTshs	CASHIER	\N	t	f	5	2026-10-20 04:16:30.789+00	\N	2026-10-20 04:01:30.441+00	2026-10-20 04:01:30.861+00
3afbe6e7-e961-4c18-87bf-5526e8c01a40	victim_1792468891970	$argon2id$v=19$m=65536,p=4,t=3$eV8NIWH0ZPdJOqAfYE5SxQ$EAp3GyOc3cqObGVymMto/1gNJjlpN5YpgZl1sGme59Y	WEIGHER	\N	f	f	0	\N	\N	2026-10-20 04:01:32.066+00	2026-10-20 04:01:32.096+00
34efd4ad-dd1c-4072-9e58-49be2a7733b7	admin_test_889296	$argon2id$v=19$m=65536,p=4,t=3$w8+UHPROfYxbfyfinGP05g$hEEttB/RwQVfFt+iegLvm9ssl+IseyGwydPvYKoVtSU	ADMIN	Test Admin User	t	f	0	\N	2026-10-20 04:01:32.133+00	2026-10-20 04:01:29.649+00	2026-10-20 04:01:32.221+00
3bcae394-bf21-47e1-951a-1b0673c78de4	lock_test_1792469024026	$argon2id$v=19$m=65536,p=4,t=3$kD51KXl3vZWivytJKdoSXA$X1DHMQ5PyrmP0VHrtu/z9YHMcAEL1BbBq2U9qVNdKhA	CASHIER	\N	t	f	5	2026-10-20 04:18:44.477+00	\N	2026-10-20 04:03:44.11+00	2026-10-20 04:03:44.554+00
721e89f5-67f9-427d-b9f3-4558277a767d	weigher_test_889296	$argon2id$v=19$m=65536,p=4,t=3$fLh5ZBjvk+pXhzzBIGEKzg$mFuzc1SQIqfGJyeFA3+w8V1kwbFgob6k18BFqh2lHiE	WEIGHER	Test Weigher User	t	f	0	\N	2026-10-20 04:01:32.633+00	2026-10-20 04:01:29.689+00	2026-10-20 04:01:32.724+00
070d9d26-3ea8-4bae-8101-588485fc5601	test_user_3b4775b2	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-10-20 04:01:52.324+00	2026-10-20 04:01:52.324+00
500d784a-49fd-43dc-a4b2-c905f7e79459	test_user_799c6326	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-10-20 04:03:40.258+00	2026-10-20 04:03:40.258+00
61236352-1055-4936-a34a-793d65b0778e	weigher_test_569504	$argon2id$v=19$m=65536,p=4,t=3$iMWDNttMt2idfJ/HlLSsjg$UiSMd7vmIOUMMdfnMOxZsqZh2YSZwKx9rzPJxyRVVL0	WEIGHER	Test Weigher User	t	f	0	\N	2026-10-20 05:36:12.879+00	2026-10-20 05:36:09.884+00	2026-10-20 05:36:12.969+00
66f3d77e-a805-4664-922c-c0ae362e9c6f	victim_1792469025698	$argon2id$v=19$m=65536,p=4,t=3$td+QnsFEnBa8PoIXceEvkA$FrTmmhmLMQHkP1lUZprFOmkofeAV3rjNNPBGciSMLFY	WEIGHER	\N	f	f	0	\N	\N	2026-10-20 04:03:45.782+00	2026-10-20 04:03:45.803+00
6f82cbb2-5d53-4379-be6d-c18bbc06df19	admin_p5_735806	$argon2id$v=19$m=19456,p=1,t=2$0xYxVXLpB+k5u7siDV6FMA$MvrUkQ2iZ3YZOuLtQZ+QKGGklwypr0i0WtWE0+KdIAI	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 10:12:15.868+00	2026-11-23 10:12:15.868+00
df9d6e55-03ca-4c82-8b60-cac714fe6aee	cashier_test_569504	$argon2id$v=19$m=65536,p=4,t=3$kqLZE8gqFynkAsLhzpzSSQ$ozpgg1jho9erv2w3Fxa+p2To8aKFMQn6Ae7C0M55C4o	CASHIER	Test Cashier User	t	f	0	\N	2026-10-20 05:36:10.143+00	2026-10-20 05:36:09.892+00	2026-10-20 05:36:10.226+00
ba1810b8-54f1-409f-a6e1-2078f71fa5be	cashier1	$argon2id$v=19$m=65536,p=4,t=3$HuMftzHsBdX/FQkCcCjRug$d/2ElfiKI/KYtWieuKEw2OTJFbhbsU1YsCp22wCGdwc	CASHIER	Nimali Silva (Cashier)	t	f	0	\N	2026-11-23 13:32:33.878+00	2026-10-20 05:17:54.734+00	2026-11-23 13:32:34.008+00
0d790ef0-1d91-4900-803b-5711c7d1e69b	admin_p5_686219	$argon2id$v=19$m=19456,p=1,t=2$OSktFZs2r6B/yR753HFymw$8lThthNsA4mn2+qS2dtdVDZ+EC/VPYDttS8UzzbprDc	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 10:11:26.283+00	2026-11-23 10:11:26.283+00
d2000ccd-1611-4927-a464-bee8d623e8fc	weigher1	$argon2id$v=19$m=65536,p=4,t=3$HjLKfWWFxhPlXAE80VwzKA$1lnM8OsEDkg1GrTGBQypO5fbBwz6xgZ+vEvKprrpeBI	WEIGHER	Kamal Perera (Weigher)	t	f	0	\N	2026-11-24 06:47:39.82+00	2026-10-20 05:17:54.622+00	2026-11-24 06:47:39.964+00
f835b00c-876f-47e5-be72-ddf5ff5f16b8	victim_1792474572283	$argon2id$v=19$m=65536,p=4,t=3$kmPjpipJheoyyVBA95Zpdg$Gqm96772Oz0PMWPccSFaUILl/hlQox4w1e66aXUcOjs	WEIGHER	\N	f	f	0	\N	\N	2026-10-20 05:36:12.38+00	2026-10-20 05:36:12.402+00
7b46c4a2-91c1-4982-89e9-6e993720e9fa	admin_test_569504	$argon2id$v=19$m=65536,p=4,t=3$re2h+Xe6T3ojngOWIudVhQ$sIE+aECMXZP4KnWovWV6xiapS1BRRgH6Yy0X4sUsTnI	ADMIN	Test Admin User	t	f	0	\N	2026-10-20 05:36:12.425+00	2026-10-20 05:36:09.845+00	2026-10-20 05:36:12.505+00
86188826-a32f-4118-98cb-b7b857c2c64d	lock_test_1792474570628	$argon2id$v=19$m=65536,p=4,t=3$n3YYkNzBD7xfa9PHzAUbHw$djgGEwQREHEQFBSVX7Z1hZDwtC4m5OHLQ0aPUCgBpqY	CASHIER	\N	t	f	5	2026-10-20 05:51:11.097+00	\N	2026-10-20 05:36:10.708+00	2026-10-20 05:36:11.18+00
fec94d5e-ae30-4e63-af76-656728aab719	weigher_p5_686219	$argon2id$v=19$m=19456,p=1,t=2$OSktFZs2r6B/yR753HFymw$8lThthNsA4mn2+qS2dtdVDZ+EC/VPYDttS8UzzbprDc	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 10:11:26.321+00	2026-11-23 10:11:26.321+00
6fbfde11-522f-4660-b47b-dfa793f87ee4	weigher_p5_735806	$argon2id$v=19$m=19456,p=1,t=2$0xYxVXLpB+k5u7siDV6FMA$MvrUkQ2iZ3YZOuLtQZ+QKGGklwypr0i0WtWE0+KdIAI	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 10:12:15.905+00	2026-11-23 10:12:15.905+00
2bf54473-535a-4d43-bd1c-a5dba8fac5c1	cashier_p5_686219	$argon2id$v=19$m=19456,p=1,t=2$OSktFZs2r6B/yR753HFymw$8lThthNsA4mn2+qS2dtdVDZ+EC/VPYDttS8UzzbprDc	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 10:11:26.326+00	2026-11-23 10:11:26.326+00
5d2c672e-ae22-498c-9335-35d2aeba12de	cashier_p5_735806	$argon2id$v=19$m=19456,p=1,t=2$0xYxVXLpB+k5u7siDV6FMA$MvrUkQ2iZ3YZOuLtQZ+QKGGklwypr0i0WtWE0+KdIAI	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 10:12:15.91+00	2026-11-23 10:12:15.91+00
e2a97ba9-ef90-48cf-b962-328d401327d6	test_user_b29fa845	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 10:12:36.001+00	2026-11-23 10:12:36.001+00
abb50762-ab04-44ce-a82f-415f64f3f996	admin_p5_761700	$argon2id$v=19$m=19456,p=1,t=2$GqLKTlB6s4+Lhg0FxApa0A$iqo1yRhfMWlhWFDmpBOCz+nEo/2T0wy1DWicYW5DVUg	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 10:12:41.884+00	2026-11-23 10:12:41.884+00
8dabdfcb-d84b-44dc-930b-b62023b8206d	weigher_p5_761700	$argon2id$v=19$m=19456,p=1,t=2$GqLKTlB6s4+Lhg0FxApa0A$iqo1yRhfMWlhWFDmpBOCz+nEo/2T0wy1DWicYW5DVUg	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 10:12:41.977+00	2026-11-23 10:12:41.977+00
7b45b5e7-994f-49b2-84f1-7423d05e298f	cashier_p5_761700	$argon2id$v=19$m=19456,p=1,t=2$GqLKTlB6s4+Lhg0FxApa0A$iqo1yRhfMWlhWFDmpBOCz+nEo/2T0wy1DWicYW5DVUg	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 10:12:41.987+00	2026-11-23 10:12:41.987+00
71d71a38-a157-4f5b-8058-118dbdd53268	cashier_test_761701	$argon2id$v=19$m=65536,p=4,t=3$1m3qt5Z+20OVaerzg02DRg$QmzApAiOQECMiBw/51ASYPGzRIGYKw9Ug24+QfIfJdQ	CASHIER	Test Cashier User	t	f	0	\N	2026-11-23 10:12:42.723+00	2026-11-23 10:12:42.201+00	2026-11-23 10:12:42.91+00
def3643b-7453-43ed-81ff-af8be10656e7	victim_1795435324015	$argon2id$v=19$m=65536,p=4,t=3$ETADWfySSTSr6jOnDiivaQ$NTjaZqlk3GtPugqUwA+b6Fe8P45qU0KDttFxoRpCRuU	WEIGHER	\N	f	f	0	\N	\N	2026-11-23 12:02:04.105+00	2026-11-23 12:02:04.15+00
15eee4e9-657b-4fb1-9dd6-c2488c6d6f18	admin_test_320052	$argon2id$v=19$m=65536,p=4,t=3$IlK+M2KiEU+PHb/4kRyPHg$GPRwnjjp0/lQJbKjN279ux3fwPEscsp3Zdgo8iXYnXw	ADMIN	Test Admin User	t	f	0	\N	2026-11-23 12:02:04.195+00	2026-11-23 12:02:00.686+00	2026-11-23 12:02:04.309+00
ac0518d4-eb54-4f0f-a541-f3551b8faf45	lock_test_1795434481553	$argon2id$v=19$m=65536,p=4,t=3$0GjN9tMR6ke8NACjNvftjA$9UGK3jeNV4T/pu1C2iYhCI/BjxmcJh8HMM9pZPel6wI	CASHIER	\N	t	f	5	2026-11-23 12:03:02.022+00	\N	2026-11-23 11:48:01.627+00	2026-11-23 11:48:02.099+00
b92338dd-bf6e-4e37-93a8-df3bf4aa9d3a	cashier_test_320052	$argon2id$v=19$m=65536,p=4,t=3$8EDB5959KFRYSt6EmddVUQ$r6d6w/gqgULJZGyOhzMdLNWFZEAkcWyNr+KgZbIhX7s	CASHIER	Test Cashier User	t	f	0	\N	2026-11-23 12:02:01.201+00	2026-11-23 12:02:00.766+00	2026-11-23 12:02:01.317+00
32f6d3c7-1734-4b4f-bed6-25a6e87c7ff9	lock_test_1795428763720	$argon2id$v=19$m=65536,p=4,t=3$ZKmSi5ywnOrK7VEX1LA+5Q$PtetR6sE0RO/edV0Pl4kPWoTTx+NRKWij0ufUP59z80	CASHIER	\N	t	f	5	2026-11-23 10:27:44.484+00	\N	2026-11-23 10:12:43.825+00	2026-11-23 10:12:44.637+00
fed2fa6a-496a-4136-a5a3-6b672cfa95ed	victim_1795428766535	$argon2id$v=19$m=65536,p=4,t=3$XXfIBCfN6GZiqcW82plIgw$jfDOea3jIigZY2QBuP/o0YFT1vi55aQO761nnM+6kRs	WEIGHER	\N	f	f	0	\N	\N	2026-11-23 10:12:46.696+00	2026-11-23 10:12:46.75+00
9d50af21-7cd1-4924-b3dd-10a05e4fff45	admin_test_761701	$argon2id$v=19$m=65536,p=4,t=3$EQSsERrLrCZgsMiNOy25zw$8Ar43uPKpS1MqZFdh6m1cKxC10t3cAEJE2G/f82H2p8	ADMIN	Test Admin User	t	f	0	\N	2026-11-23 10:12:46.807+00	2026-11-23 10:12:42.155+00	2026-11-23 10:12:46.976+00
900d1e83-6536-407f-9cbe-cf7771dc4ab0	victim_1795434483114	$argon2id$v=19$m=65536,p=4,t=3$PkaC0GyLF760oCqhp5PKpw$u71Ns4Ye6sPXxpwCpLRMSsVsjE4+j6Ur9RzU7cJdWEE	WEIGHER	\N	f	f	0	\N	\N	2026-11-23 11:48:03.195+00	2026-11-23 11:48:03.223+00
b6813a44-63ac-42e2-9ec3-ce35b76a99f0	weigher_test_761701	$argon2id$v=19$m=65536,p=4,t=3$9fQn3lfI3LCqXpRkKt18ng$BZpKZ0d3P45mZnwgzr5inc1As4qyYfw8oBlF14MPxy8	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-23 10:12:47.639+00	2026-11-23 10:12:42.196+00	2026-11-23 10:12:47.776+00
3e28ee08-b644-448f-b656-230e0d998308	test_user_03d27e4f	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 11:47:43.288+00	2026-11-23 11:47:43.288+00
37a74329-ac8a-40b8-bc88-a7ca6d4f7d73	admin_p5_480191	$argon2id$v=19$m=19456,p=1,t=2$miEupPbN0CaGzcj/ngsH+w$MXi4iqKbpmR3nNL0Wzv50LHTR5IKiGKAYIgr6O/zPEU	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 11:48:00.342+00	2026-11-23 11:48:00.342+00
bb6c2a34-d0b3-4dda-9f31-b9c894fb80a0	weigher_p5_480191	$argon2id$v=19$m=19456,p=1,t=2$miEupPbN0CaGzcj/ngsH+w$MXi4iqKbpmR3nNL0Wzv50LHTR5IKiGKAYIgr6O/zPEU	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 11:48:00.444+00	2026-11-23 11:48:00.444+00
162ff66f-f5f2-40a9-a1bc-cf5ac6094488	cashier_p5_480191	$argon2id$v=19$m=19456,p=1,t=2$miEupPbN0CaGzcj/ngsH+w$MXi4iqKbpmR3nNL0Wzv50LHTR5IKiGKAYIgr6O/zPEU	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 11:48:00.456+00	2026-11-23 11:48:00.456+00
76ce3dfa-7864-467e-b583-ece8f5a5413c	admin_test_480195	$argon2id$v=19$m=65536,p=4,t=3$aLcdKVh4xWoJYE09ZyeOrQ$os8fV497ZFosaOBJ7wA/dsmL7N8SyK7/mGVpD0okcso	ADMIN	Test Admin User	t	f	0	\N	2026-11-23 11:48:03.254+00	2026-11-23 11:48:00.666+00	2026-11-23 11:48:03.334+00
0531457b-1d1e-4a53-a5fd-322d6695fc3a	admin_p7_147292	$argon2id$v=19$m=19456,p=1,t=2$H/0JZZAnZ4piy9EpNd9o8w$tA8ikeQHT+atiQrCiIEIQUJnd0fJu3KN/BP4Yp6cO+s	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-23 12:32:27.495+00	2026-11-23 12:32:27.495+00
b47d1edc-a93b-4bfd-91a8-0d9daaa6e23e	cashier_test_480195	$argon2id$v=19$m=65536,p=4,t=3$jTAdpQ/ab65mlclciBDvHg$M+GyymtCMZoQI5f0AFNP0UxON1P5G/jJn940j7fBSwk	CASHIER	Test Cashier User	t	f	0	\N	2026-11-23 11:48:01.048+00	2026-11-23 11:48:00.715+00	2026-11-23 11:48:01.139+00
08864498-e8bd-4693-acaf-211fd0406cb2	admin_p5_147343	$argon2id$v=19$m=19456,p=1,t=2$ZvkQmmouk1kpS2dGKCFD1A$SU3bAFVObDB9rZ0PYYpxj1TKqwZdDv9RBxc6KVRRuwQ	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 12:32:27.537+00	2026-11-23 12:32:27.537+00
a0f881a1-7cd4-4de8-8334-0db1539ccc79	weigher_test_480195	$argon2id$v=19$m=65536,p=4,t=3$M9frHWyXcSbbhrqwm+moxQ$jeaH2vcInvFkk1wVms4/AIIkv12L2kVGGZlNWbt1T3o	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-23 11:48:03.692+00	2026-11-23 11:48:00.709+00	2026-11-23 11:48:03.789+00
38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	test_user_8e449fc2	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 12:01:42.371+00	2026-11-23 12:01:42.371+00
cf0cfa0b-dbfa-41c1-9c80-390fb7f378a5	admin_p5_320043	$argon2id$v=19$m=19456,p=1,t=2$DHCsKE9uj5E/ZwZ459lrtQ$zrrVpzB+au8v/9UtmpDnZTxgdPO218NT3anc0FY+HS0	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 12:02:00.212+00	2026-11-23 12:02:00.212+00
6c6fb566-0179-48fa-9063-d13358189a35	admin_p6_320055	$argon2id$v=19$m=19456,p=1,t=2$sgXVHU/zWQf80ltDp981jw$KtE5nlPBOiv00y7pccb6KWWtGF3jj95L94q7tyss4yE	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-23 12:02:00.236+00	2026-11-23 12:02:00.236+00
16500c47-5d21-43b6-aa5e-26ad69f81bb6	weigher_p5_320043	$argon2id$v=19$m=19456,p=1,t=2$DHCsKE9uj5E/ZwZ459lrtQ$zrrVpzB+au8v/9UtmpDnZTxgdPO218NT3anc0FY+HS0	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 12:02:00.312+00	2026-11-23 12:02:00.312+00
5ffe36ce-4853-41c8-90fe-c98f1138e7fb	cashier_p5_320043	$argon2id$v=19$m=19456,p=1,t=2$DHCsKE9uj5E/ZwZ459lrtQ$zrrVpzB+au8v/9UtmpDnZTxgdPO218NT3anc0FY+HS0	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 12:02:00.322+00	2026-11-23 12:02:00.322+00
dff2b6f0-977a-48a5-8b33-97ce70ca89d8	weigher_p6_320055	$argon2id$v=19$m=19456,p=1,t=2$sgXVHU/zWQf80ltDp981jw$KtE5nlPBOiv00y7pccb6KWWtGF3jj95L94q7tyss4yE	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-23 12:02:00.325+00	2026-11-23 12:02:00.325+00
567f7131-c267-4b53-a854-79630f123894	cashier_p6_320055	$argon2id$v=19$m=19456,p=1,t=2$sgXVHU/zWQf80ltDp981jw$KtE5nlPBOiv00y7pccb6KWWtGF3jj95L94q7tyss4yE	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-23 12:02:00.339+00	2026-11-23 12:02:00.339+00
f3a57bb4-c7eb-46cc-a121-e32d8dd4f920	weigher_test_320052	$argon2id$v=19$m=65536,p=4,t=3$c4/i5R1ng1EeKOKehc8NEQ$5fAzgNq+xlSgtGxv6DKsYIOqhN680oqUqPy6gW/iOMg	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-23 12:02:04.648+00	2026-11-23 12:02:00.758+00	2026-11-23 12:02:04.723+00
f507b2af-7799-4d64-8c08-8d7dbad913d9	test_user_7b02e6ef	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 12:32:07.909+00	2026-11-23 12:32:07.909+00
caf55579-c5e7-4dca-9b00-9ba59b804a6c	lock_test_1795435321943	$argon2id$v=19$m=65536,p=4,t=3$j57LDGXJsgWbYFDA6Dk6uw$c92Ag/O38oQPfAyM1RIo0OuaMAic2oAThxY+BSoAxGA	CASHIER	\N	t	f	5	2026-11-23 12:17:02.622+00	\N	2026-11-23 12:02:02.05+00	2026-11-23 12:02:02.722+00
44b7614e-4bd0-4479-baa6-57a3f56a147b	weigher1_p7_147292	$argon2id$v=19$m=19456,p=1,t=2$H/0JZZAnZ4piy9EpNd9o8w$tA8ikeQHT+atiQrCiIEIQUJnd0fJu3KN/BP4Yp6cO+s	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-23 12:32:27.641+00	2026-11-23 12:32:27.641+00
a78ffaaf-3f98-456d-89c7-19d1cf502d48	weigher_p5_147343	$argon2id$v=19$m=19456,p=1,t=2$ZvkQmmouk1kpS2dGKCFD1A$SU3bAFVObDB9rZ0PYYpxj1TKqwZdDv9RBxc6KVRRuwQ	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 12:32:27.652+00	2026-11-23 12:32:27.652+00
9a6e79d6-c4c0-4c69-a513-06d6d8afb395	weigher2_p7_147292	$argon2id$v=19$m=19456,p=1,t=2$H/0JZZAnZ4piy9EpNd9o8w$tA8ikeQHT+atiQrCiIEIQUJnd0fJu3KN/BP4Yp6cO+s	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-23 12:32:27.659+00	2026-11-23 12:32:27.659+00
565f9746-013a-41c5-9bb9-eff9253dbb11	admin_p6_147297	$argon2id$v=19$m=19456,p=1,t=2$csNNQZkyBevZGF8M5ePhGQ$Ht6U7wn6XeEFtvxpfYCXH/QnSle9doeG3P2vo1QwddI	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-23 12:32:27.57+00	2026-11-23 12:32:27.57+00
183eb3e8-8b86-45e6-9cbb-ef489fdefd80	cashier_p5_147343	$argon2id$v=19$m=19456,p=1,t=2$ZvkQmmouk1kpS2dGKCFD1A$SU3bAFVObDB9rZ0PYYpxj1TKqwZdDv9RBxc6KVRRuwQ	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 12:32:27.684+00	2026-11-23 12:32:27.684+00
96ed3681-17e7-4ed1-a15e-0df67508c291	cashier_p7_147292	$argon2id$v=19$m=19456,p=1,t=2$H/0JZZAnZ4piy9EpNd9o8w$tA8ikeQHT+atiQrCiIEIQUJnd0fJu3KN/BP4Yp6cO+s	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-23 12:32:27.692+00	2026-11-23 12:32:27.692+00
ded7e527-1ed2-4579-8c51-1eb2bcc7dbd8	weigher_p6_147297	$argon2id$v=19$m=19456,p=1,t=2$csNNQZkyBevZGF8M5ePhGQ$Ht6U7wn6XeEFtvxpfYCXH/QnSle9doeG3P2vo1QwddI	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-23 12:32:27.696+00	2026-11-23 12:32:27.696+00
01b5b1fb-e402-43fc-8323-6dcc0afe1788	cashier_p6_147297	$argon2id$v=19$m=19456,p=1,t=2$csNNQZkyBevZGF8M5ePhGQ$Ht6U7wn6XeEFtvxpfYCXH/QnSle9doeG3P2vo1QwddI	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-23 12:32:27.731+00	2026-11-23 12:32:27.731+00
d37e261d-56e4-4d63-97e4-6bb48916e7db	cashier_test_147434	$argon2id$v=19$m=65536,p=4,t=3$hQOuuqMDz+chZzpdP/OGfA$kO2RI5Lq5NW3gs4nON84gfJw2znzZ6kSRw5FPrM+tYc	CASHIER	Test Cashier User	t	f	0	\N	2026-11-23 12:32:29.085+00	2026-11-23 12:32:28.554+00	2026-11-23 12:32:29.194+00
e468ff7c-0f3f-449a-9d67-5c66ad073f17	lock_test_1795437149923	$argon2id$v=19$m=65536,p=4,t=3$IkeMIbeEDKFlLSA6G1h8TQ$YV/35lh12VAuXlgj8GTEYH8rzZ3Yu71Q2l8Apui8OO8	CASHIER	\N	t	f	5	2026-11-23 12:47:30.712+00	\N	2026-11-23 12:32:30.069+00	2026-11-23 12:32:30.825+00
8a6b0800-73a2-4d11-812d-706a7240c7a6	victim_1795437152279	$argon2id$v=19$m=65536,p=4,t=3$NdICJwYZVg39KHhbNXXXuQ$N1wc35UQNrqPxXMn04JqhEJqX5/tk8xZkclhuYnciwA	WEIGHER	\N	f	f	0	\N	\N	2026-11-23 12:32:32.381+00	2026-11-23 12:32:32.406+00
7c5b041b-49ad-4b0a-97ff-78bdcd295714	admin_test_147434	$argon2id$v=19$m=65536,p=4,t=3$rRYQKYW3KbbN6SGL/mE4iw$SY8y2HbiAjojm15XSFrWchLIoFmqkSB2c3JoYfuwJbg	ADMIN	Test Admin User	t	f	0	\N	2026-11-23 12:32:32.435+00	2026-11-23 12:32:28.451+00	2026-11-23 12:32:32.538+00
38056c82-2a3a-4b35-80e7-4da9ec26035c	weigher_test_147434	$argon2id$v=19$m=65536,p=4,t=3$7IBftuXzGnhc95JgAwJ8qw$xPEJoCZTWg1eKQy3oIkVj8yr06uigqpFR3/98BGXr+g	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-23 12:32:33.077+00	2026-11-23 12:32:28.546+00	2026-11-23 12:32:33.296+00
fe92a566-f81e-4f79-a944-2363a85b5a5b	test_user_69482d10	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 12:45:51.365+00	2026-11-23 12:45:51.365+00
4610d070-9a38-4e25-8a70-3960025bcaa8	admin_p8_490624	$argon2id$v=19$m=19456,p=1,t=2$xLUeUhJr5FxoHhhN5VccAQ$1SDaXHJBPiKWjQS9FiAM1qDs0lqnFVNc41pkO6gcoIo	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-23 13:11:30.788+00	2026-11-23 13:11:30.788+00
d1a59729-d218-42bd-ba1e-823e1b8b45be	cashier1_p8_490624	$argon2id$v=19$m=19456,p=1,t=2$xLUeUhJr5FxoHhhN5VccAQ$1SDaXHJBPiKWjQS9FiAM1qDs0lqnFVNc41pkO6gcoIo	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-23 13:11:30.857+00	2026-11-23 13:11:30.857+00
083a7129-dd02-46bc-8be2-41e9abf11726	cashier2_p8_490624	$argon2id$v=19$m=19456,p=1,t=2$xLUeUhJr5FxoHhhN5VccAQ$1SDaXHJBPiKWjQS9FiAM1qDs0lqnFVNc41pkO6gcoIo	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-23 13:11:30.865+00	2026-11-23 13:11:30.865+00
73777f75-3d09-4be3-8f2d-d9328f05ae89	weigher_p8_490624	$argon2id$v=19$m=19456,p=1,t=2$xLUeUhJr5FxoHhhN5VccAQ$1SDaXHJBPiKWjQS9FiAM1qDs0lqnFVNc41pkO6gcoIo	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-23 13:11:30.871+00	2026-11-23 13:11:30.871+00
7fde3c18-1ffd-45b3-96da-37072a0e3303	admin_p8_548153	$argon2id$v=19$m=19456,p=1,t=2$TU1hli+zcCsFmF4kFW3x5g$s4G5LbJBQlvJixlthphnk+WqzJTmwBniHtbrxdnbq/g	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-23 13:12:28.293+00	2026-11-23 13:12:28.293+00
9f388838-25df-48fc-beea-ab1b1a7cf6b0	cashier1_p8_548153	$argon2id$v=19$m=19456,p=1,t=2$TU1hli+zcCsFmF4kFW3x5g$s4G5LbJBQlvJixlthphnk+WqzJTmwBniHtbrxdnbq/g	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-23 13:12:28.348+00	2026-11-23 13:12:28.348+00
9645a255-cba6-4219-a9d8-18dda14dd916	cashier2_p8_548153	$argon2id$v=19$m=19456,p=1,t=2$TU1hli+zcCsFmF4kFW3x5g$s4G5LbJBQlvJixlthphnk+WqzJTmwBniHtbrxdnbq/g	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-23 13:12:28.353+00	2026-11-23 13:12:28.353+00
c58dcb13-dc93-4957-a4a6-5b6b77af72e2	weigher_p8_548153	$argon2id$v=19$m=19456,p=1,t=2$TU1hli+zcCsFmF4kFW3x5g$s4G5LbJBQlvJixlthphnk+WqzJTmwBniHtbrxdnbq/g	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-23 13:12:28.358+00	2026-11-23 13:12:28.358+00
bb2c0141-e0d0-4605-b431-cf1d8767586a	test_user_f7e29a2d	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-23 13:12:49.332+00	2026-11-23 13:12:49.332+00
9d02ef61-6852-4b4a-8184-c33ff65d0b75	admin_p5_578909	$argon2id$v=19$m=19456,p=1,t=2$XBGrOYiXUoFFk0qQT9KByg$Nessv1UxYXfQDdMRZ9FT43y4oSutzDzBIboSLDy5ugY	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-23 13:12:59.229+00	2026-11-23 13:12:59.229+00
724ba465-5566-4a0c-af19-8164e35da971	admin_p6_578952	$argon2id$v=19$m=19456,p=1,t=2$aMdFonVJVP7QykYvG4OwJg$6/Q6t8jS0BG2jOe+3iLkMDEYBviZrNZd+9SEfg+xGDM	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-23 13:12:59.241+00	2026-11-23 13:12:59.241+00
ccc139e8-2622-40e4-948a-ebed8a5212ac	admin_p7_578933	$argon2id$v=19$m=19456,p=1,t=2$RJ2pHnB6nc3SiUHKpBYruQ$mk9fSnhiRzUhsMrwwDdZPb4gw93/y7QiH3iguNv9j+s	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-23 13:12:59.245+00	2026-11-23 13:12:59.245+00
9f453480-1265-432c-8a89-e28c52f6a72d	admin_p8_578950	$argon2id$v=19$m=19456,p=1,t=2$SHdxLdWqL41saQOIn+Yccg$16aKAP6o3FUcfOGYCKhi2dtX+D2Qy8bMh8V0Eqcptjc	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-23 13:12:59.255+00	2026-11-23 13:12:59.255+00
c938f915-2090-43e8-8954-d6522f9651ab	weigher_p5_578909	$argon2id$v=19$m=19456,p=1,t=2$XBGrOYiXUoFFk0qQT9KByg$Nessv1UxYXfQDdMRZ9FT43y4oSutzDzBIboSLDy5ugY	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-23 13:12:59.38+00	2026-11-23 13:12:59.38+00
112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	weigher1_p7_578933	$argon2id$v=19$m=19456,p=1,t=2$RJ2pHnB6nc3SiUHKpBYruQ$mk9fSnhiRzUhsMrwwDdZPb4gw93/y7QiH3iguNv9j+s	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-23 13:12:59.386+00	2026-11-23 13:12:59.386+00
46e8c575-502d-44bf-a4b8-f4a5ad30a630	cashier1_p8_578950	$argon2id$v=19$m=19456,p=1,t=2$SHdxLdWqL41saQOIn+Yccg$16aKAP6o3FUcfOGYCKhi2dtX+D2Qy8bMh8V0Eqcptjc	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-23 13:12:59.384+00	2026-11-23 13:12:59.384+00
46756714-1765-46ed-a539-9b24dc65f0a3	cashier2_p8_578950	$argon2id$v=19$m=19456,p=1,t=2$SHdxLdWqL41saQOIn+Yccg$16aKAP6o3FUcfOGYCKhi2dtX+D2Qy8bMh8V0Eqcptjc	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-23 13:12:59.394+00	2026-11-23 13:12:59.394+00
cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	weigher_p8_578950	$argon2id$v=19$m=19456,p=1,t=2$SHdxLdWqL41saQOIn+Yccg$16aKAP6o3FUcfOGYCKhi2dtX+D2Qy8bMh8V0Eqcptjc	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-23 13:12:59.401+00	2026-11-23 13:12:59.401+00
fe7b49cf-55f3-4809-a213-8d7ecab88e19	weigher_p6_578952	$argon2id$v=19$m=19456,p=1,t=2$aMdFonVJVP7QykYvG4OwJg$6/Q6t8jS0BG2jOe+3iLkMDEYBviZrNZd+9SEfg+xGDM	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-23 13:12:59.388+00	2026-11-23 13:12:59.388+00
0860d8e9-49b1-421e-8b64-53b8292d8648	cashier_p6_578952	$argon2id$v=19$m=19456,p=1,t=2$aMdFonVJVP7QykYvG4OwJg$6/Q6t8jS0BG2jOe+3iLkMDEYBviZrNZd+9SEfg+xGDM	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-23 13:12:59.402+00	2026-11-23 13:12:59.402+00
0685a006-07f5-4df2-b82f-01f1e2be7c31	weigher2_p7_578933	$argon2id$v=19$m=19456,p=1,t=2$RJ2pHnB6nc3SiUHKpBYruQ$mk9fSnhiRzUhsMrwwDdZPb4gw93/y7QiH3iguNv9j+s	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-23 13:12:59.394+00	2026-11-23 13:12:59.394+00
6eff5080-2eb5-4b93-8715-f071edf0d560	cashier_p7_578933	$argon2id$v=19$m=19456,p=1,t=2$RJ2pHnB6nc3SiUHKpBYruQ$mk9fSnhiRzUhsMrwwDdZPb4gw93/y7QiH3iguNv9j+s	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-23 13:12:59.402+00	2026-11-23 13:12:59.402+00
0f0bccd5-f86c-4441-98a9-65d0d9188ad1	cashier_p5_578909	$argon2id$v=19$m=19456,p=1,t=2$XBGrOYiXUoFFk0qQT9KByg$Nessv1UxYXfQDdMRZ9FT43y4oSutzDzBIboSLDy5ugY	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-23 13:12:59.396+00	2026-11-23 13:12:59.396+00
e05d1e06-cc2b-4439-bd79-e345de2ead45	admin	$argon2id$v=19$m=65536,p=4,t=3$trzy+x9jSjMhTCWTUX2uOg$BTscz0MHWP/udiGeHfx6EH3B8XbxehaPIcAH1bpW1j4	ADMIN	System Administrator	t	f	0	\N	2026-11-24 09:03:26.613+00	2026-10-19 04:25:04.962+00	2026-11-24 09:03:26.776+00
e180a158-610e-4d45-be30-47e587a5fd51	cashier_test_578911	$argon2id$v=19$m=65536,p=4,t=3$bo1ulpAn18gKBCf7Ps3fdA$IQ0c4xUecHUXdMAkV3o7xzJi7P52FT47yJzSKzfpXVU	CASHIER	Test Cashier User	t	f	0	\N	2026-11-23 13:13:00.612+00	2026-11-23 13:13:00.002+00	2026-11-23 13:13:00.72+00
a7e9cc8f-8d5e-409f-8ec6-2de90d87ae20	lock_test_1795439581361	$argon2id$v=19$m=65536,p=4,t=3$gEdK3XPT0ySHi2QUeNCSrQ$IBeQ/YB5qIveVzz1Qm/5L3vmDfbatWRWtLh38yUlO00	CASHIER	\N	t	f	5	2026-11-23 13:28:02.022+00	\N	2026-11-23 13:13:01.46+00	2026-11-23 13:13:02.146+00
c6edc8f6-e93a-4b12-b1c0-6f5520f0e377	victim_1795439583849	$argon2id$v=19$m=65536,p=4,t=3$RYmGboPgXnfnHSD6crvvMQ$n2Qy8D5WLQE7FOFBzEJaUvxd9wFPw8gJERDLR5/PLdc	WEIGHER	\N	f	f	0	\N	\N	2026-11-23 13:13:03.984+00	2026-11-23 13:13:04.026+00
910576dd-056e-4a34-a676-ef17c2e670f9	admin_test_578911	$argon2id$v=19$m=65536,p=4,t=3$0J87xl9M6/3nq8heMvezpQ$57hJaYvqHxybBwpLEEBabcBJ6+6J2Sp0ruU1ZxMXPuY	ADMIN	Test Admin User	t	f	0	\N	2026-11-23 13:13:04.075+00	2026-11-23 13:12:59.902+00	2026-11-23 13:13:04.182+00
06d5d275-ac26-4b9f-a363-382e3a0a830e	weigher_test_578911	$argon2id$v=19$m=65536,p=4,t=3$ze+oAkMptEvmH4s7iMChHA$+YahOiogmFQ8fjo3C4YX+RBF/DRnvBOA0dCetWljz64	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-23 13:13:05.047+00	2026-11-23 13:12:59.987+00	2026-11-23 13:13:05.197+00
2a06cb89-7740-4aa8-bee8-0bec855a070a	admin_p8_965335	$argon2id$v=19$m=19456,p=1,t=2$dOnTiKVx3Fn/YfIbQ27SjQ$u52F3Ez43PicroeqrNElrtNm60j1XPK4L4TUUy83+AE	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-23 13:36:05.456+00	2026-11-23 13:36:05.456+00
3dc217aa-6232-46e8-9681-5ec0d13b3598	cashier1_p8_965335	$argon2id$v=19$m=19456,p=1,t=2$dOnTiKVx3Fn/YfIbQ27SjQ$u52F3Ez43PicroeqrNElrtNm60j1XPK4L4TUUy83+AE	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-23 13:36:05.536+00	2026-11-23 13:36:05.536+00
ffa9dec5-5cf8-43fc-a65d-6c62a17bbe84	cashier2_p8_965335	$argon2id$v=19$m=19456,p=1,t=2$dOnTiKVx3Fn/YfIbQ27SjQ$u52F3Ez43PicroeqrNElrtNm60j1XPK4L4TUUy83+AE	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-23 13:36:05.544+00	2026-11-23 13:36:05.544+00
e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	weigher_p8_965335	$argon2id$v=19$m=19456,p=1,t=2$dOnTiKVx3Fn/YfIbQ27SjQ$u52F3Ez43PicroeqrNElrtNm60j1XPK4L4TUUy83+AE	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-23 13:36:05.556+00	2026-11-23 13:36:05.556+00
128b7601-601e-4eec-bafc-8ef1d16fbfab	admin_p8_001644	$argon2id$v=19$m=19456,p=1,t=2$oQHsBx9rcg4xO3uVmzGNJQ$ACju1+O4Xr4p0aDkPSgTtnvogM7jNz3lhxSAf6I4bNY	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-23 13:53:21.698+00	2026-11-23 13:53:21.698+00
53246500-cb8c-42d2-aa12-fe68648390a1	cashier1_p8_001644	$argon2id$v=19$m=19456,p=1,t=2$oQHsBx9rcg4xO3uVmzGNJQ$ACju1+O4Xr4p0aDkPSgTtnvogM7jNz3lhxSAf6I4bNY	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-23 13:53:21.746+00	2026-11-23 13:53:21.746+00
316c9862-5afe-4999-ab6a-e62c9a2738da	cashier2_p8_001644	$argon2id$v=19$m=19456,p=1,t=2$oQHsBx9rcg4xO3uVmzGNJQ$ACju1+O4Xr4p0aDkPSgTtnvogM7jNz3lhxSAf6I4bNY	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-23 13:53:21.75+00	2026-11-23 13:53:21.75+00
302d6068-a05d-4084-a776-fbaad3d36318	weigher_p8_001644	$argon2id$v=19$m=19456,p=1,t=2$oQHsBx9rcg4xO3uVmzGNJQ$ACju1+O4Xr4p0aDkPSgTtnvogM7jNz3lhxSAf6I4bNY	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-23 13:53:21.754+00	2026-11-23 13:53:21.754+00
79b7560e-ff3a-447a-a200-914d033f1321	admin_p9_434558	$argon2id$v=19$m=19456,p=1,t=2$wLgYbfvIDeB2ci449T65Tg$KjIOG/dWK2+z1YE/4pogjuPXacmcXChPAxC6n3QZogM	ADMIN	Phase 9 Admin	t	f	0	\N	\N	2026-11-24 06:57:14.62+00	2026-11-24 06:57:14.62+00
fc9c81c0-4e65-440b-b72f-7c2c5998712e	weigher_p9_434558	$argon2id$v=19$m=19456,p=1,t=2$wLgYbfvIDeB2ci449T65Tg$KjIOG/dWK2+z1YE/4pogjuPXacmcXChPAxC6n3QZogM	WEIGHER	Phase 9 Weigher	t	f	0	\N	\N	2026-11-24 06:57:14.682+00	2026-11-24 06:57:14.682+00
d3ad4404-30e5-463c-95e8-b4df8168636b	cashier_p9_434558	$argon2id$v=19$m=19456,p=1,t=2$wLgYbfvIDeB2ci449T65Tg$KjIOG/dWK2+z1YE/4pogjuPXacmcXChPAxC6n3QZogM	CASHIER	Phase 9 Cashier	t	f	0	\N	\N	2026-11-24 06:57:14.687+00	2026-11-24 06:57:14.687+00
b792c33b-cfd6-4452-b2bf-2309c033576b	test_user_d10b958e	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-24 06:57:29.496+00	2026-11-24 06:57:29.496+00
aced0585-f5ee-40d0-9630-6d5caa42b481	admin_p7_457657	$argon2id$v=19$m=19456,p=1,t=2$13K8k7OS0L3fEtvCpTMdUQ$W/AhqJt5gUchFXp4U6pGqrariAP8FTDthYz49W6dqZ4	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-24 06:57:37.872+00	2026-11-24 06:57:37.872+00
c48dc42b-5c32-458b-bbb3-7785e1db127f	admin_p6_457743	$argon2id$v=19$m=19456,p=1,t=2$nIdTwDg4UniZDqUFI62jDw$TsgscJzW0b05OIQR/2T8IRWlnOgNxax5zrKtbETtn+Y	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-24 06:57:37.895+00	2026-11-24 06:57:37.895+00
b9a3361b-8b20-4ad4-87b1-b4321fb828ae	weigher1_p7_457657	$argon2id$v=19$m=19456,p=1,t=2$13K8k7OS0L3fEtvCpTMdUQ$W/AhqJt5gUchFXp4U6pGqrariAP8FTDthYz49W6dqZ4	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-24 06:57:37.979+00	2026-11-24 06:57:37.979+00
130e5a8a-4357-4577-846f-ea7669ca45b5	admin_p9_457708	$argon2id$v=19$m=19456,p=1,t=2$LRbxd7FLOVuKdit/0iorJw$2gp6Bb/Jf5mZjGzcKwQPfuC0/dUAxRzB+5y2nRnOH1U	ADMIN	Phase 9 Admin	t	f	0	\N	\N	2026-11-24 06:57:37.876+00	2026-11-24 06:57:37.876+00
d62cff9d-8994-4696-9160-3c1eebf92f60	weigher_p6_457743	$argon2id$v=19$m=19456,p=1,t=2$nIdTwDg4UniZDqUFI62jDw$TsgscJzW0b05OIQR/2T8IRWlnOgNxax5zrKtbETtn+Y	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-24 06:57:37.985+00	2026-11-24 06:57:37.985+00
330b3053-5d0c-4685-ad9a-694420250661	cashier_p6_457743	$argon2id$v=19$m=19456,p=1,t=2$nIdTwDg4UniZDqUFI62jDw$TsgscJzW0b05OIQR/2T8IRWlnOgNxax5zrKtbETtn+Y	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-24 06:57:38.009+00	2026-11-24 06:57:38.009+00
044ab63c-46ea-4d6b-a0ec-2c61ed5f2ee7	weigher2_p7_457657	$argon2id$v=19$m=19456,p=1,t=2$13K8k7OS0L3fEtvCpTMdUQ$W/AhqJt5gUchFXp4U6pGqrariAP8FTDthYz49W6dqZ4	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-24 06:57:37.99+00	2026-11-24 06:57:37.99+00
2b86ac49-0ae9-4007-a893-65a4ff64fc4d	admin_p5_457710	$argon2id$v=19$m=19456,p=1,t=2$AZEDG0gt5pMSfnansmuIPw$AXMxqDE7ollzzH8zMQ6IweSPNXBOF8n/nhkc9u+/nTo	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-24 06:57:37.915+00	2026-11-24 06:57:37.915+00
fcdd9824-d6aa-402a-b966-8565e4da1d57	cashier_p7_457657	$argon2id$v=19$m=19456,p=1,t=2$13K8k7OS0L3fEtvCpTMdUQ$W/AhqJt5gUchFXp4U6pGqrariAP8FTDthYz49W6dqZ4	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-24 06:57:38.008+00	2026-11-24 06:57:38.008+00
36e0162b-0a9a-405f-95bd-5717f9c39a08	weigher_p5_457710	$argon2id$v=19$m=19456,p=1,t=2$AZEDG0gt5pMSfnansmuIPw$AXMxqDE7ollzzH8zMQ6IweSPNXBOF8n/nhkc9u+/nTo	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-24 06:57:38.019+00	2026-11-24 06:57:38.019+00
a4c9dfae-e3bf-4abd-9846-a7ea67d0354a	cashier_p5_457710	$argon2id$v=19$m=19456,p=1,t=2$AZEDG0gt5pMSfnansmuIPw$AXMxqDE7ollzzH8zMQ6IweSPNXBOF8n/nhkc9u+/nTo	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-24 06:57:38.039+00	2026-11-24 06:57:38.039+00
e5fb502e-b3fe-4c25-96e2-49fcdac77ca3	weigher_p9_457708	$argon2id$v=19$m=19456,p=1,t=2$LRbxd7FLOVuKdit/0iorJw$2gp6Bb/Jf5mZjGzcKwQPfuC0/dUAxRzB+5y2nRnOH1U	WEIGHER	Phase 9 Weigher	t	f	0	\N	\N	2026-11-24 06:57:38.006+00	2026-11-24 06:57:38.006+00
37b479c3-9547-4458-80cc-70ed317546a5	cashier_p9_457708	$argon2id$v=19$m=19456,p=1,t=2$LRbxd7FLOVuKdit/0iorJw$2gp6Bb/Jf5mZjGzcKwQPfuC0/dUAxRzB+5y2nRnOH1U	CASHIER	Phase 9 Cashier	t	f	0	\N	\N	2026-11-24 06:57:38.02+00	2026-11-24 06:57:38.02+00
8f0bb0ab-f95e-4344-a7ff-cc695c0bdc94	admin_p8_457847	$argon2id$v=19$m=19456,p=1,t=2$o7uUm1f+C18ouYQ77ZmIQA$2MK+WHDdC5EibtqmbwBwvD01OpoDHE4CUUGavORf03k	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-24 06:57:37.996+00	2026-11-24 06:57:37.996+00
08dc7991-2e2c-4618-9fa9-3782cdc1e258	cashier1_p8_457847	$argon2id$v=19$m=19456,p=1,t=2$o7uUm1f+C18ouYQ77ZmIQA$2MK+WHDdC5EibtqmbwBwvD01OpoDHE4CUUGavORf03k	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-24 06:57:38.087+00	2026-11-24 06:57:38.087+00
633b30fd-d1e9-4a50-8eb4-f9ec65437803	cashier2_p8_457847	$argon2id$v=19$m=19456,p=1,t=2$o7uUm1f+C18ouYQ77ZmIQA$2MK+WHDdC5EibtqmbwBwvD01OpoDHE4CUUGavORf03k	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-24 06:57:38.094+00	2026-11-24 06:57:38.094+00
b341cec9-d6d6-4b2b-be5e-0adbb446f010	weigher_p8_457847	$argon2id$v=19$m=19456,p=1,t=2$o7uUm1f+C18ouYQ77ZmIQA$2MK+WHDdC5EibtqmbwBwvD01OpoDHE4CUUGavORf03k	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-24 06:57:38.103+00	2026-11-24 06:57:38.103+00
51567a2d-a9e0-4185-8646-0f98a0f0b646	cashier2_p8_057045	$argon2id$v=19$m=19456,p=1,t=2$toUIPtsvUkD7mlfiuMcdYw$PaddLdl6ME0TuojjXe4teFg4NuvE7sU2yu3aliMwe9Q	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-24 07:07:37.419+00	2026-11-24 07:07:37.419+00
e5dff263-0e10-436b-9114-09d9b6d4c0f8	admin_p9_057140	$argon2id$v=19$m=19456,p=1,t=2$fUGsT1JHYDnHiOb6qVRzaw$mnoT9xtU8gEc5URurJhoweukGo5XCAc0W6C4ZPYdc+M	ADMIN	Phase 9 Admin	t	f	0	\N	\N	2026-11-24 07:07:37.36+00	2026-11-24 07:07:37.36+00
8eaa58a2-594e-4268-94a5-03fb8d7bbac3	cashier_test_457743	$argon2id$v=19$m=65536,p=4,t=3$torqwr/mNyazoCZz0PVYbw$KNQ7a6oBeN5C15OZI30XLmOXzQHoQv4Wm1HcvoH+Hro	CASHIER	Test Cashier User	t	f	0	\N	2026-11-24 06:57:38.943+00	2026-11-24 06:57:38.477+00	2026-11-24 06:57:39.055+00
ae8275e1-fe44-49cd-80dc-21b057f22a17	weigher_p8_057045	$argon2id$v=19$m=19456,p=1,t=2$toUIPtsvUkD7mlfiuMcdYw$PaddLdl6ME0TuojjXe4teFg4NuvE7sU2yu3aliMwe9Q	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-24 07:07:37.428+00	2026-11-24 07:07:37.428+00
4c542eb4-6f36-423b-845c-76ce50515004	weigher_p9_057140	$argon2id$v=19$m=19456,p=1,t=2$fUGsT1JHYDnHiOb6qVRzaw$mnoT9xtU8gEc5URurJhoweukGo5XCAc0W6C4ZPYdc+M	WEIGHER	Phase 9 Weigher	t	f	0	\N	\N	2026-11-24 07:07:37.447+00	2026-11-24 07:07:37.447+00
30dce753-59a9-46eb-83fa-2c2d617be503	admin_p6_057207	$argon2id$v=19$m=19456,p=1,t=2$Qkas6T7t/bC5qwd/N89/ig$jp60Zr3jpJ2FZa4/QgRZr81ayPvVorszReBjb95AT9w	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-24 07:07:37.375+00	2026-11-24 07:07:37.375+00
c020889e-cc94-4880-8bdb-b605dba6966f	cashier_p9_057140	$argon2id$v=19$m=19456,p=1,t=2$fUGsT1JHYDnHiOb6qVRzaw$mnoT9xtU8gEc5URurJhoweukGo5XCAc0W6C4ZPYdc+M	CASHIER	Phase 9 Cashier	t	f	0	\N	\N	2026-11-24 07:07:37.461+00	2026-11-24 07:07:37.461+00
2c2fde9b-e34a-4fcd-9b1c-0459868d9755	weigher_p6_057207	$argon2id$v=19$m=19456,p=1,t=2$Qkas6T7t/bC5qwd/N89/ig$jp60Zr3jpJ2FZa4/QgRZr81ayPvVorszReBjb95AT9w	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-24 07:07:37.472+00	2026-11-24 07:07:37.472+00
40eb137a-e980-4682-a5ba-f2a7cb3d358d	cashier_p6_057207	$argon2id$v=19$m=19456,p=1,t=2$Qkas6T7t/bC5qwd/N89/ig$jp60Zr3jpJ2FZa4/QgRZr81ayPvVorszReBjb95AT9w	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-24 07:07:37.489+00	2026-11-24 07:07:37.489+00
4a2b2e75-a229-4ad2-8b18-01b07934f221	lock_test_1795503459623	$argon2id$v=19$m=65536,p=4,t=3$4vLoTRhVrrZiwsA3Q40wug$s1n4KBSvRQKxpOB47xkMofwDJAq9XlhFo327U2jgUq0	CASHIER	\N	t	f	5	2026-11-24 07:12:40.177+00	\N	2026-11-24 06:57:39.727+00	2026-11-24 06:57:40.259+00
fd6f1b12-d875-4fe7-8cd8-f2c2f0eb91dc	victim_1795503461292	$argon2id$v=19$m=65536,p=4,t=3$E8EUaspDTtiQ0ikalmUWdQ$xcfmdi/SeV07mGJHd2+ezfg+qGBEPK3aK8+q2tyEjmM	WEIGHER	\N	f	f	0	\N	\N	2026-11-24 06:57:41.378+00	2026-11-24 06:57:41.401+00
116f8cee-df48-475d-b897-5bc9a039760e	admin_test_457743	$argon2id$v=19$m=65536,p=4,t=3$EAYOzg7wwoJSUUXR/fVh3A$eOx9D4Zc8MdaUqJ7x+hz0rlAqbqEzIXMjZdCI2CaY4I	ADMIN	Test Admin User	t	f	0	\N	2026-11-24 06:57:41.426+00	2026-11-24 06:57:38.407+00	2026-11-24 06:57:41.509+00
0f50a8cb-3ed9-4971-b1f3-bcef36cb08fc	weigher_test_457743	$argon2id$v=19$m=65536,p=4,t=3$ibdKHZydrJ7PJf6IA5LgqQ$G3+95Oo94T7vXZ7A8VTU03zaGiXD8giee5VrCpLykeA	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-24 06:57:41.864+00	2026-11-24 06:57:38.47+00	2026-11-24 06:57:41.943+00
9c6f883d-0451-4dff-9ae3-1ed678c09513	test_user_0d0f2b1b	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-24 07:07:16.698+00	2026-11-24 07:07:16.698+00
2a68c2d9-818d-4369-8b64-88b58869ab93	admin_p7_056896	$argon2id$v=19$m=19456,p=1,t=2$ZNDv691yDsh0KoQ72LekNg$XkKgao/DBLt0XzR6PSHJpZNGd+KlyfvId8+3gLu6uzE	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-24 07:07:37.106+00	2026-11-24 07:07:37.106+00
24ec3daa-8686-433a-b910-49ba154a5e40	weigher1_p7_056896	$argon2id$v=19$m=19456,p=1,t=2$ZNDv691yDsh0KoQ72LekNg$XkKgao/DBLt0XzR6PSHJpZNGd+KlyfvId8+3gLu6uzE	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-24 07:07:37.3+00	2026-11-24 07:07:37.3+00
7c3d088a-4244-4f5a-9392-c1fd7402880b	weigher2_p7_056896	$argon2id$v=19$m=19456,p=1,t=2$ZNDv691yDsh0KoQ72LekNg$XkKgao/DBLt0XzR6PSHJpZNGd+KlyfvId8+3gLu6uzE	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-24 07:07:37.337+00	2026-11-24 07:07:37.337+00
a0293312-aa5b-4f6a-9b69-7db2986ccd68	admin_p5_056988	$argon2id$v=19$m=19456,p=1,t=2$AJl1MAKiI1QtJEoajVC1BA$KQnq0smGZ/E7PFywq7pRBoAWcWrqdntM03GwPxDv/08	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-24 07:07:37.186+00	2026-11-24 07:07:37.186+00
3975759e-de69-4ea2-86b9-00ef7342e205	cashier_p7_056896	$argon2id$v=19$m=19456,p=1,t=2$ZNDv691yDsh0KoQ72LekNg$XkKgao/DBLt0XzR6PSHJpZNGd+KlyfvId8+3gLu6uzE	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-24 07:07:37.355+00	2026-11-24 07:07:37.355+00
38a83a87-dac4-4d2e-afae-ea9526cdeb93	weigher_p5_056988	$argon2id$v=19$m=19456,p=1,t=2$AJl1MAKiI1QtJEoajVC1BA$KQnq0smGZ/E7PFywq7pRBoAWcWrqdntM03GwPxDv/08	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-24 07:07:37.367+00	2026-11-24 07:07:37.367+00
25da83f4-c106-4940-acd9-23a1f209e67f	admin_p8_057045	$argon2id$v=19$m=19456,p=1,t=2$toUIPtsvUkD7mlfiuMcdYw$PaddLdl6ME0TuojjXe4teFg4NuvE7sU2yu3aliMwe9Q	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-24 07:07:37.279+00	2026-11-24 07:07:37.279+00
1a571206-e0d8-42ab-921e-7926f023142b	cashier_p5_056988	$argon2id$v=19$m=19456,p=1,t=2$AJl1MAKiI1QtJEoajVC1BA$KQnq0smGZ/E7PFywq7pRBoAWcWrqdntM03GwPxDv/08	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-24 07:07:37.385+00	2026-11-24 07:07:37.385+00
cfb38b2d-02f4-439d-b49e-c50ea5a75af7	cashier1_p8_057045	$argon2id$v=19$m=19456,p=1,t=2$toUIPtsvUkD7mlfiuMcdYw$PaddLdl6ME0TuojjXe4teFg4NuvE7sU2yu3aliMwe9Q	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-24 07:07:37.396+00	2026-11-24 07:07:37.396+00
e933221c-5f0a-43af-9f66-ee60452d0755	victim_1795504060845	$argon2id$v=19$m=65536,p=4,t=3$ciMLyT5JMj9lX9aGdkHtpQ$wC0a0TofvSDo3l9tUuBnizjYqWIol5yPHfsd5s7ZMqI	WEIGHER	\N	f	f	0	\N	\N	2026-11-24 07:07:40.912+00	2026-11-24 07:07:40.934+00
53e18425-f840-4079-b2f5-90273ac93655	cashier_test_057121	$argon2id$v=19$m=65536,p=4,t=3$wJFVotF96Ylmul+qehA/kw$q0zPneNaKXSwxKK/24Wz14m/ehJ2HTMAEI3KvWL/FAo	CASHIER	Test Cashier User	t	f	0	\N	2026-11-24 07:07:38.599+00	2026-11-24 07:07:38.071+00	2026-11-24 07:07:38.716+00
3e5aeabd-accc-4674-bf53-bea471e8a12f	weigher_test_057121	$argon2id$v=19$m=65536,p=4,t=3$uXmejy37j04t7aaOQDls0Q$a85loXZBYVObKg4rPIdC30GY6TFYPgtDSS6rLLRwe2Q	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-24 07:07:41.308+00	2026-11-24 07:07:38.054+00	2026-11-24 07:07:41.375+00
44d00831-336c-4001-b9de-e31dd81c0043	admin_p9_149815	$argon2id$v=19$m=19456,p=1,t=2$QMXTAVhlNJf4Q7Ag6YpGPA$KZyYzfALTGZNudOmlNYf1p0vlQ1qHBRq30qy0MlMG18	ADMIN	Phase 9 Admin	t	f	0	\N	\N	2026-11-24 07:09:10.054+00	2026-11-24 07:09:10.054+00
e4fb6afe-3522-432a-a698-d848a67f8f04	lock_test_1795504059250	$argon2id$v=19$m=65536,p=4,t=3$vP6eD6NX5F1yVdo9aKrkkA$U+RrDXI7RDHsEDll51Aq66E+Cn9Zt66a9Wt+DkKw+c0	CASHIER	\N	t	f	5	2026-11-24 07:22:39.717+00	\N	2026-11-24 07:07:39.344+00	2026-11-24 07:07:39.786+00
4831fdc5-84e0-43b0-a914-a9e62db66e19	admin_test_057121	$argon2id$v=19$m=65536,p=4,t=3$36UgYDb0s8cX3CkGMZ4CrA$T3xV2xtitsZGV/mETV66BsU+WcIJk4Jw6LnhleREiuA	ADMIN	Test Admin User	t	f	0	\N	2026-11-24 07:07:40.957+00	2026-11-24 07:07:37.965+00	2026-11-24 07:07:41.026+00
cfda598f-d411-4430-97a4-0fa198343927	admin_p6_149920	$argon2id$v=19$m=19456,p=1,t=2$vCKiNUdYmILLgwRun8xg5g$OEHCoU3cXlYNTH9NAadgLKC6cBgol6mQgqQH+F/lwb0	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-24 07:09:10.1+00	2026-11-24 07:09:10.1+00
e21d7100-4add-415d-beb8-93e7e6682485	weigher_p9_149815	$argon2id$v=19$m=19456,p=1,t=2$QMXTAVhlNJf4Q7Ag6YpGPA$KZyYzfALTGZNudOmlNYf1p0vlQ1qHBRq30qy0MlMG18	WEIGHER	Phase 9 Weigher	t	f	0	\N	\N	2026-11-24 07:09:10.169+00	2026-11-24 07:09:10.169+00
f1aa576e-0a04-4abf-bba3-8d27e74ca083	weigher_p6_149920	$argon2id$v=19$m=19456,p=1,t=2$vCKiNUdYmILLgwRun8xg5g$OEHCoU3cXlYNTH9NAadgLKC6cBgol6mQgqQH+F/lwb0	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-24 07:09:10.192+00	2026-11-24 07:09:10.192+00
47bfcadc-14f5-491e-b663-6115996d525e	admin_p7_149850	$argon2id$v=19$m=19456,p=1,t=2$L1+Rlpwr/C79HKAyB2ajHg$ntZthkXYhWLQEBQrWaMMXN9+JhxUW3CBAP1xtEyvARo	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-24 07:09:10.089+00	2026-11-24 07:09:10.089+00
e86f091b-0cd9-4106-9e07-73b5a32bc4dd	admin_p5_149890	$argon2id$v=19$m=19456,p=1,t=2$+N1DdNHo5SnI1DhYFQG4oA$i75wNTz0yZ1r/o0dPloP2GNhupgRPiETML26I1Njno8	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-24 07:09:10.106+00	2026-11-24 07:09:10.106+00
d63a7bf3-9d8e-4242-b0fe-46787c05bba2	weigher_p5_149890	$argon2id$v=19$m=19456,p=1,t=2$+N1DdNHo5SnI1DhYFQG4oA$i75wNTz0yZ1r/o0dPloP2GNhupgRPiETML26I1Njno8	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-24 07:09:10.226+00	2026-11-24 07:09:10.226+00
f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	weigher1_p7_149850	$argon2id$v=19$m=19456,p=1,t=2$L1+Rlpwr/C79HKAyB2ajHg$ntZthkXYhWLQEBQrWaMMXN9+JhxUW3CBAP1xtEyvARo	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-24 07:09:10.22+00	2026-11-24 07:09:10.22+00
2b9282a5-bee9-42c4-9274-67b75680df3f	weigher2_p7_149850	$argon2id$v=19$m=19456,p=1,t=2$L1+Rlpwr/C79HKAyB2ajHg$ntZthkXYhWLQEBQrWaMMXN9+JhxUW3CBAP1xtEyvARo	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-24 07:09:10.236+00	2026-11-24 07:09:10.236+00
ee17a894-b149-47db-af5a-d6067e68c1fc	cashier_p5_149890	$argon2id$v=19$m=19456,p=1,t=2$+N1DdNHo5SnI1DhYFQG4oA$i75wNTz0yZ1r/o0dPloP2GNhupgRPiETML26I1Njno8	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-24 07:09:10.24+00	2026-11-24 07:09:10.24+00
bfef8ca6-e90f-459f-b26a-9558e4d542f9	cashier_p7_149850	$argon2id$v=19$m=19456,p=1,t=2$L1+Rlpwr/C79HKAyB2ajHg$ntZthkXYhWLQEBQrWaMMXN9+JhxUW3CBAP1xtEyvARo	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-24 07:09:10.249+00	2026-11-24 07:09:10.249+00
9dd2d42f-f5da-460c-ac87-d978cd1c643e	cashier_p9_149815	$argon2id$v=19$m=19456,p=1,t=2$QMXTAVhlNJf4Q7Ag6YpGPA$KZyYzfALTGZNudOmlNYf1p0vlQ1qHBRq30qy0MlMG18	CASHIER	Phase 9 Cashier	t	f	0	\N	\N	2026-11-24 07:09:10.202+00	2026-11-24 07:09:10.202+00
6aec43d2-fa03-4e9f-8059-b311ea06c274	admin_p8_149938	$argon2id$v=19$m=19456,p=1,t=2$ebjyUGtjBsqdD4pKkwDpVQ$k1omqrwLIt3qn9Z5fkIJqmQvvGlgQi1Jh1suSaiy5nE	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-24 07:09:10.142+00	2026-11-24 07:09:10.142+00
55566226-a152-49f0-92f8-f502f0b584a2	cashier1_p8_149938	$argon2id$v=19$m=19456,p=1,t=2$ebjyUGtjBsqdD4pKkwDpVQ$k1omqrwLIt3qn9Z5fkIJqmQvvGlgQi1Jh1suSaiy5nE	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-24 07:09:10.23+00	2026-11-24 07:09:10.23+00
f3fd9946-205c-4954-9a95-f857dcec8562	cashier2_p8_149938	$argon2id$v=19$m=19456,p=1,t=2$ebjyUGtjBsqdD4pKkwDpVQ$k1omqrwLIt3qn9Z5fkIJqmQvvGlgQi1Jh1suSaiy5nE	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-24 07:09:10.245+00	2026-11-24 07:09:10.245+00
14207f7e-8e98-4731-a548-eaf9911e16ab	weigher_p8_149938	$argon2id$v=19$m=19456,p=1,t=2$ebjyUGtjBsqdD4pKkwDpVQ$k1omqrwLIt3qn9Z5fkIJqmQvvGlgQi1Jh1suSaiy5nE	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-24 07:09:10.261+00	2026-11-24 07:09:10.261+00
75eabc3c-6452-4274-a031-0d299534d5d5	cashier_p6_149920	$argon2id$v=19$m=19456,p=1,t=2$vCKiNUdYmILLgwRun8xg5g$OEHCoU3cXlYNTH9NAadgLKC6cBgol6mQgqQH+F/lwb0	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-24 07:09:10.214+00	2026-11-24 07:09:10.214+00
4cf0c9e0-9957-416e-89b6-56559bd4c446	admin_p10_884718	$argon2id$v=19$m=19456,p=1,t=2$x0ddFoYxHLlrxjSL7f/3xA$07GrBGJrrZ1ahJZYmZldgqNbXzyKYA+8yGlpguANs1Y	ADMIN	Admin P10	t	f	0	\N	\N	2026-11-24 08:44:44.936+00	2026-11-24 08:44:44.936+00
7297a476-a568-4211-8019-708577737eea	weigher_p10_884718	$argon2id$v=19$m=19456,p=1,t=2$x0ddFoYxHLlrxjSL7f/3xA$07GrBGJrrZ1ahJZYmZldgqNbXzyKYA+8yGlpguANs1Y	WEIGHER	Weigher P10	t	f	0	\N	\N	2026-11-24 08:44:45.195+00	2026-11-24 08:44:45.195+00
fa636aa4-cfd9-47f4-a65a-0bef67d44d1c	cashier_test_149815	$argon2id$v=19$m=65536,p=4,t=3$yDiahjFbeToABiWvpfDkNA$gwThhZr1o66i5uJl3y03BerrNCLS4NU5ur75ytsSezY	CASHIER	Test Cashier User	t	f	0	\N	2026-11-24 07:09:11.418+00	2026-11-24 07:09:10.93+00	2026-11-24 07:09:11.539+00
57fd6586-2629-4c0b-9ce7-d7bec3fe7419	admin_p7_884911	$argon2id$v=19$m=19456,p=1,t=2$xuz3pt6RPSph5raiGdgYpQ$k9rHS377El68+rBgrt/FqIepnWRnP+OWOZfbNBhomGk	ADMIN	Phase 7 Admin	t	f	0	\N	\N	2026-11-24 08:44:45.159+00	2026-11-24 08:44:45.159+00
9b136d0a-62f5-40b9-bad8-a1fb1d3057be	admin_p6_884793	$argon2id$v=19$m=19456,p=1,t=2$irAGNuJRNEKsVdsG7YMLfA$efoftDwP5r9cwvKgqsn6qq82Z8g54+CrZj548BVnFk0	ADMIN	Phase 6 Admin	t	f	0	\N	\N	2026-11-24 08:44:45.076+00	2026-11-24 08:44:45.076+00
93899d17-988b-436d-8ef1-b991ef3e4287	cashier_p10_884718	$argon2id$v=19$m=19456,p=1,t=2$x0ddFoYxHLlrxjSL7f/3xA$07GrBGJrrZ1ahJZYmZldgqNbXzyKYA+8yGlpguANs1Y	CASHIER	Cashier P10	t	f	0	\N	\N	2026-11-24 08:44:45.231+00	2026-11-24 08:44:45.231+00
c53f7e70-063d-4290-9420-8050ac9ce9bb	admin_p5_884787	$argon2id$v=19$m=19456,p=1,t=2$rJTGqIt23CnyhKpa6IB3aQ$T1gBBQMWTfrr8oMrKl6dpgUiXgfwY4YPqBfi5895IRA	ADMIN	Phase 5 Admin	t	f	0	\N	\N	2026-11-24 08:44:45.001+00	2026-11-24 08:44:45.001+00
7e338ea8-8e4f-49dd-8cae-6da9144a1306	weigher1_p7_884911	$argon2id$v=19$m=19456,p=1,t=2$xuz3pt6RPSph5raiGdgYpQ$k9rHS377El68+rBgrt/FqIepnWRnP+OWOZfbNBhomGk	WEIGHER	Weigher One	t	f	0	\N	\N	2026-11-24 08:44:45.244+00	2026-11-24 08:44:45.244+00
80f3179e-3122-47e6-a081-e2eff63a93de	weigher_p6_884793	$argon2id$v=19$m=19456,p=1,t=2$irAGNuJRNEKsVdsG7YMLfA$efoftDwP5r9cwvKgqsn6qq82Z8g54+CrZj548BVnFk0	WEIGHER	Phase 6 Weigher	t	f	0	\N	\N	2026-11-24 08:44:45.244+00	2026-11-24 08:44:45.244+00
d3d62579-0158-4165-a267-e6b72673cbaf	lock_test_1795504152069	$argon2id$v=19$m=65536,p=4,t=3$GufMI9A9zcPyNDJnPC/USg$4sxn9r7YG+uZQEoGX4pm1iEpJn6OG1NeBR/XrXtHV8A	CASHIER	\N	t	f	5	2026-11-24 07:24:12.61+00	\N	2026-11-24 07:09:12.153+00	2026-11-24 07:09:12.711+00
396650fa-02c9-45b5-afc7-47b13b03362d	weigher2_p7_884911	$argon2id$v=19$m=19456,p=1,t=2$xuz3pt6RPSph5raiGdgYpQ$k9rHS377El68+rBgrt/FqIepnWRnP+OWOZfbNBhomGk	WEIGHER	Weigher Two	t	f	0	\N	\N	2026-11-24 08:44:45.281+00	2026-11-24 08:44:45.281+00
6bfb7780-dafa-412c-b1b8-1865c42d1f88	victim_1795504153766	$argon2id$v=19$m=65536,p=4,t=3$/kcp/ojemme7aXX5zuPAPA$kQypp0X6vW0BXD55PJxyQLKlP+/x0/pnX3U7o0K8qyg	WEIGHER	\N	f	f	0	\N	\N	2026-11-24 07:09:13.855+00	2026-11-24 07:09:13.879+00
f44283d1-734e-4ec3-a3bb-8e64ab6a2a7d	admin_test_149815	$argon2id$v=19$m=65536,p=4,t=3$qpQ1XpwRdIqtOQ9KO84WjQ$oQI4utuzp4h1n6/kBz3sxz+XexQBfQz6UbgKy5hdTXE	ADMIN	Test Admin User	t	f	0	\N	2026-11-24 07:09:13.908+00	2026-11-24 07:09:10.741+00	2026-11-24 07:09:13.997+00
eb5151f0-401b-4943-a525-bc4fd79cd112	cashier_p6_884793	$argon2id$v=19$m=19456,p=1,t=2$irAGNuJRNEKsVdsG7YMLfA$efoftDwP5r9cwvKgqsn6qq82Z8g54+CrZj548BVnFk0	CASHIER	Phase 6 Cashier	t	f	0	\N	\N	2026-11-24 08:44:45.282+00	2026-11-24 08:44:45.282+00
538fde9a-b548-4cf1-bbbc-b74be4c4dabf	weigher_test_149815	$argon2id$v=19$m=65536,p=4,t=3$v8Gzk6E99DybxzvbE/3SPw$g/voQftUZzdPHcp0U/eMUU0QHf51lEjJJjvVnE9rSE8	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-24 07:09:14.329+00	2026-11-24 07:09:10.915+00	2026-11-24 07:09:14.411+00
6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	test_user_e0bef52b	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-24 08:37:56.475+00	2026-11-24 08:37:56.475+00
026350b5-fe27-4607-a7d8-a8afc51ed7c8	admin_p10_623066	$argon2id$v=19$m=19456,p=1,t=2$MQFpTIOE9q55AWe16FRuRg$1C3MVxze27AtnusQLUiChL7x3Y3wtZK4jbpubWeGKuQ	ADMIN	Admin P10	t	f	0	\N	\N	2026-11-24 08:40:23.212+00	2026-11-24 08:40:23.212+00
11ee425b-e77b-4253-a0ae-e75272743975	weigher_p10_623066	$argon2id$v=19$m=19456,p=1,t=2$MQFpTIOE9q55AWe16FRuRg$1C3MVxze27AtnusQLUiChL7x3Y3wtZK4jbpubWeGKuQ	WEIGHER	Weigher P10	t	f	0	\N	\N	2026-11-24 08:40:23.283+00	2026-11-24 08:40:23.283+00
5694953e-4399-4f6c-8899-7db552eb31ba	cashier_p10_623066	$argon2id$v=19$m=19456,p=1,t=2$MQFpTIOE9q55AWe16FRuRg$1C3MVxze27AtnusQLUiChL7x3Y3wtZK4jbpubWeGKuQ	CASHIER	Cashier P10	t	f	0	\N	\N	2026-11-24 08:40:23.293+00	2026-11-24 08:40:23.293+00
aa5646ea-def9-4915-9171-40f7ddf432a8	admin_p10_695263	$argon2id$v=19$m=19456,p=1,t=2$MOVtf+xbeJ6hIMPvJH6FGg$TfvsJWkl/BTz5EOI/mv/WNty+i97w3Z/tofcKop2BVU	ADMIN	Admin P10	t	f	0	\N	\N	2026-11-24 08:41:35.328+00	2026-11-24 08:41:35.328+00
8798dffd-0d7a-4337-880c-98bd436de0a0	weigher_p10_695263	$argon2id$v=19$m=19456,p=1,t=2$MOVtf+xbeJ6hIMPvJH6FGg$TfvsJWkl/BTz5EOI/mv/WNty+i97w3Z/tofcKop2BVU	WEIGHER	Weigher P10	t	f	0	\N	\N	2026-11-24 08:41:35.372+00	2026-11-24 08:41:35.372+00
3937f9a6-9e74-4bb0-8461-9d9110ad0062	cashier_p10_695263	$argon2id$v=19$m=19456,p=1,t=2$MOVtf+xbeJ6hIMPvJH6FGg$TfvsJWkl/BTz5EOI/mv/WNty+i97w3Z/tofcKop2BVU	CASHIER	Cashier P10	t	f	0	\N	\N	2026-11-24 08:41:35.376+00	2026-11-24 08:41:35.376+00
608a78aa-fb09-47d8-b70b-78efbfcb389a	test_user_fdd6e652	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-24 08:44:24.939+00	2026-11-24 08:44:24.939+00
2cb68727-f4a8-4db6-910e-6bafe2338255	weigher_p5_884787	$argon2id$v=19$m=19456,p=1,t=2$rJTGqIt23CnyhKpa6IB3aQ$T1gBBQMWTfrr8oMrKl6dpgUiXgfwY4YPqBfi5895IRA	WEIGHER	Phase 5 Weigher	t	f	0	\N	\N	2026-11-24 08:44:45.285+00	2026-11-24 08:44:45.285+00
5ae8d757-b3ed-4d2d-bccd-8f47a8e39870	admin_p8_885033	$argon2id$v=19$m=19456,p=1,t=2$xiKPNkhr5hkJtP+8g4NyIQ$1TfZOGdZ1qOxuQCVt6FsqJEwsmpkDrfXgSszA3wnzlk	ADMIN	Phase 8 Admin	t	f	0	\N	\N	2026-11-24 08:44:45.224+00	2026-11-24 08:44:45.224+00
4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	admin_p9_884830	$argon2id$v=19$m=19456,p=1,t=2$kwa1HCd5Xr7Xp94Y+ew4pg$pQXXJTTRMsqWxsbsvfMxsY0RLWK939idjPpZx7rkFlg	ADMIN	Phase 9 Admin	t	f	0	\N	\N	2026-11-24 08:44:45.186+00	2026-11-24 08:44:45.186+00
b48f6d46-8362-4313-99eb-4bacac98d818	cashier_p5_884787	$argon2id$v=19$m=19456,p=1,t=2$rJTGqIt23CnyhKpa6IB3aQ$T1gBBQMWTfrr8oMrKl6dpgUiXgfwY4YPqBfi5895IRA	CASHIER	Phase 5 Cashier	t	f	0	\N	\N	2026-11-24 08:44:45.312+00	2026-11-24 08:44:45.312+00
5dd1852b-3c5c-4747-af0f-cc88273151c9	cashier_p7_884911	$argon2id$v=19$m=19456,p=1,t=2$xuz3pt6RPSph5raiGdgYpQ$k9rHS377El68+rBgrt/FqIepnWRnP+OWOZfbNBhomGk	CASHIER	Phase 7 Cashier	t	f	0	\N	\N	2026-11-24 08:44:45.311+00	2026-11-24 08:44:45.311+00
77763a3e-2c73-4084-b5fe-98f85a7518f8	cashier1_p8_885033	$argon2id$v=19$m=19456,p=1,t=2$xiKPNkhr5hkJtP+8g4NyIQ$1TfZOGdZ1qOxuQCVt6FsqJEwsmpkDrfXgSszA3wnzlk	CASHIER	Cashier One	t	f	0	\N	\N	2026-11-24 08:44:45.317+00	2026-11-24 08:44:45.317+00
e9d2884c-cd1c-4793-960f-353cec060341	weigher_p9_884830	$argon2id$v=19$m=19456,p=1,t=2$kwa1HCd5Xr7Xp94Y+ew4pg$pQXXJTTRMsqWxsbsvfMxsY0RLWK939idjPpZx7rkFlg	WEIGHER	Phase 9 Weigher	t	f	0	\N	\N	2026-11-24 08:44:45.326+00	2026-11-24 08:44:45.326+00
89460626-15b6-45e4-89c0-3c37b2d1884a	cashier2_p8_885033	$argon2id$v=19$m=19456,p=1,t=2$xiKPNkhr5hkJtP+8g4NyIQ$1TfZOGdZ1qOxuQCVt6FsqJEwsmpkDrfXgSszA3wnzlk	CASHIER	Cashier Two	t	f	0	\N	\N	2026-11-24 08:44:45.344+00	2026-11-24 08:44:45.344+00
76d880af-84c1-40cb-b8c1-85845afa0dfa	cashier_p9_884830	$argon2id$v=19$m=19456,p=1,t=2$kwa1HCd5Xr7Xp94Y+ew4pg$pQXXJTTRMsqWxsbsvfMxsY0RLWK939idjPpZx7rkFlg	CASHIER	Phase 9 Cashier	t	f	0	\N	\N	2026-11-24 08:44:45.385+00	2026-11-24 08:44:45.385+00
b479c404-005d-4c76-9f3e-8892a5ab577e	weigher_p8_885033	$argon2id$v=19$m=19456,p=1,t=2$xiKPNkhr5hkJtP+8g4NyIQ$1TfZOGdZ1qOxuQCVt6FsqJEwsmpkDrfXgSszA3wnzlk	WEIGHER	Station Weigher	t	f	0	\N	\N	2026-11-24 08:44:45.412+00	2026-11-24 08:44:45.412+00
28f48706-92a3-4c64-9702-4ee33ffe0c21	admin_test_884818	$argon2id$v=19$m=65536,p=4,t=3$cQP225cxPSNVEb8Qhn2DAA$vAwTIVW1cjTYcaGCpNm4Y/pNvbmUl5UiIVM7GYmM/lA	ADMIN	Test Admin User	t	f	0	\N	2026-11-24 08:44:48.742+00	2026-11-24 08:44:45.941+00	2026-11-24 08:44:48.814+00
1eedfd1f-c438-4e62-bffe-17af97c0d8ea	cashier_test_884818	$argon2id$v=19$m=65536,p=4,t=3$MceMeQjgYNeO78+w+Hx7Hw$Ig1XlBerzv6MsFYcxsUzwKFCG4CLT85UX6Rn290jw+A	CASHIER	Test Cashier User	t	f	0	\N	2026-11-24 08:44:46.54+00	2026-11-24 08:44:46.05+00	2026-11-24 08:44:46.628+00
4724ea18-b15c-4c16-8ae5-24f8fe27731a	weigher_test_884818	$argon2id$v=19$m=65536,p=4,t=3$6AtFPrAx1C22K9LpZS9dsQ$uMIJBdUurCpzU9tOc715FVAn1V71HNnSDlMnS0oEtx8	WEIGHER	Test Weigher User	t	f	0	\N	2026-11-24 08:44:49.136+00	2026-11-24 08:44:46.038+00	2026-11-24 08:44:49.215+00
94513707-d429-4f59-a8c6-500b35981aae	lock_test_1795509887135	$argon2id$v=19$m=65536,p=4,t=3$Q8xvO8Lx2ixqk8mmD6e06w$VS9KB/GwXtkjsazvhse/d6iRC6AzublZsZRhGgDyIFQ	CASHIER	\N	t	f	5	2026-11-24 08:59:47.65+00	\N	2026-11-24 08:44:47.216+00	2026-11-24 08:44:47.744+00
65983ce4-14fa-49f3-a42e-0519b532e589	victim_1795509888622	$argon2id$v=19$m=65536,p=4,t=3$t5QP9dIMCfVijWA9+r99UQ$h7cxADlY29nt2/WZDZe2A4kVfysoZzwPtywZ3IX7H80	WEIGHER	\N	f	f	0	\N	\N	2026-11-24 08:44:48.696+00	2026-11-24 08:44:48.718+00
636364c2-8fdb-47cb-a19f-331d0320e7a0	test_user_12d653c4	$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummyhashdummyhash	ADMIN	DB Test Admin	t	f	0	\N	\N	2026-11-24 08:58:33.352+00	2026-11-24 08:58:33.352+00
\.


--
-- Data for Name: WastageRecord; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."WastageRecord" (id, "productId", "batchId", "quantityKg", "unitCost", "totalCost", reason, notes, "recordedById", "recordedAt", "createdAt") FROM stdin;
27fd4cd9-4418-4997-889a-4ca7a7b147bc	5c0e9964-227e-49c2-a368-512e248625a3	1f3b614b-fc27-4506-b786-246accf030ca	5.000	100.00	500.00	SPOILED	=SUM(test) Spoilage due to excessive heat	79b7560e-ff3a-447a-a200-914d033f1321	2026-11-24 06:57:14.89+00	2026-11-24 06:57:14.89+00
b691fcc0-d2d0-4529-a740-72cecff975c4	8b007852-3c45-46ba-92e7-56f3d29ba3be	44399bb3-5017-4ac9-83a0-40c8fc57acdf	5.000	100.00	500.00	SPOILED	=SUM(test) Spoilage due to excessive heat	130e5a8a-4357-4577-846f-ea7669ca45b5	2026-11-24 06:57:38.418+00	2026-11-24 06:57:38.418+00
a0dd091f-92e8-4406-b737-9b04176d390a	c8b1d428-2ea1-4755-8233-63ccf030e3ab	9d6f6087-fa5f-48be-8401-e3e15086484d	5.000	100.00	500.00	SPOILED	=SUM(test) Spoilage due to excessive heat	e5dff263-0e10-436b-9114-09d9b6d4c0f8	2026-11-24 07:07:37.937+00	2026-11-24 07:07:37.937+00
7ff4bf39-025c-41ce-be30-2e416a94275a	576addd4-e18f-4d8c-bc14-ccf7c0e56e15	32d980b9-f7d7-4d6b-90df-2c1d41fa8a60	5.000	100.00	500.00	SPOILED	=SUM(test) Spoilage due to excessive heat	44d00831-336c-4001-b9de-e31dd81c0043	2026-11-24 07:09:10.671+00	2026-11-24 07:09:10.671+00
49c5a9b6-6b5f-4ce4-8b99-080ed37aba60	b5f7285c-5fbb-4234-9f20-4afd8ce2b3db	cdbb2d33-0d93-478d-8a5f-8f30fa0a4944	5.000	100.00	500.00	SPOILED	=SUM(test) Spoilage due to excessive heat	4fddb80a-7a1a-4d23-8ed1-9d1f6aacd041	2026-11-24 08:44:45.894+00	2026-11-24 08:44:45.894+00
\.


--
-- Data for Name: WeighingLabel; Type: TABLE DATA; Schema: public; Owner: aifreshstock_user
--

COPY public."WeighingLabel" (id, "labelCode", "productId", "weightKg", "unitPrice", "totalAmount", status, "printCount", "printedAt", "expiresAt", "reservedBySaleId", "saleId", "createdById", "createdAt", "updatedAt") FROM stdin;
62b80802-4ccf-4209-8469-41fc136200e6	LBL-c07235cb	1a35c647-0e43-48f9-8426-efd613c41818	1.500	350.00	525.00	ACTIVE	1	2026-10-19 04:26:02.786+00	2026-10-20 04:26:02.784+00	\N	\N	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.786+00	2026-10-19 04:26:02.786+00
5a21866c-e14e-41f8-a1c8-fdc4d613f27d	LBL-FK-8139e37b	1a35c647-0e43-48f9-8426-efd613c41818	1.000	350.00	350.00	ACTIVE	1	2026-10-19 04:26:02.9+00	2026-10-20 04:26:02.9+00	\N	\N	3ba6cc37-9915-4640-a007-c68ff4857d90	2026-10-19 04:26:02.9+00	2026-10-19 04:26:02.9+00
f948ecce-da0c-46e3-b7fa-639214112a8a	LBL-547d02f9	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	1.500	350.00	525.00	ACTIVE	1	2026-10-19 04:28:21.452+00	2026-10-20 04:28:21.45+00	\N	\N	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.452+00	2026-10-19 04:28:21.452+00
760d10ef-d5f9-475e-80a6-88107c2e8117	LBL-FK-9f0a56a7	a06bc13b-dd15-4c5c-bdc1-6bc3c4f0c9a3	1.000	350.00	350.00	ACTIVE	1	2026-10-19 04:28:21.544+00	2026-10-20 04:28:21.543+00	\N	\N	d6eaff7f-eefa-4144-b048-5bf65d0e39e8	2026-10-19 04:28:21.544+00	2026-10-19 04:28:21.544+00
6af6771f-24bf-4bf8-b8e0-ee01a94be19a	LBL-b6453aa9	a806303a-65c2-4ac2-9949-a559fdcd5ac1	1.500	350.00	525.00	ACTIVE	1	2026-10-20 04:01:52.501+00	2026-10-21 04:01:52.495+00	\N	\N	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.501+00	2026-10-20 04:01:52.501+00
fed0594f-ced5-40aa-a28a-541b7c81b331	LBL-FK-2bcd2a78	a806303a-65c2-4ac2-9949-a559fdcd5ac1	1.000	350.00	350.00	ACTIVE	1	2026-10-20 04:01:52.631+00	2026-10-21 04:01:52.629+00	\N	\N	070d9d26-3ea8-4bae-8101-588485fc5601	2026-10-20 04:01:52.631+00	2026-10-20 04:01:52.631+00
114b5a62-c3d0-4c8d-9568-03ed151884b6	LBL-236b36a5	81a36031-8624-4fc4-815e-4f018db192ca	1.500	350.00	525.00	ACTIVE	1	2026-10-20 04:03:40.419+00	2026-10-21 04:03:40.416+00	\N	\N	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.419+00	2026-10-20 04:03:40.419+00
a8eeb04a-13d4-4e36-a6da-42ad55d48963	LBL-FK-b8a48109	81a36031-8624-4fc4-815e-4f018db192ca	1.000	350.00	350.00	ACTIVE	1	2026-10-20 04:03:40.512+00	2026-10-21 04:03:40.511+00	\N	\N	500d784a-49fd-43dc-a4b2-c905f7e79459	2026-10-20 04:03:40.512+00	2026-10-20 04:03:40.512+00
e6a36d07-81a1-46cb-9d95-681d7ce42167	LBL-9637cfcc	493553d9-69b8-4a81-b12d-cb024d808aee	1.500	350.00	525.00	ACTIVE	1	2026-10-20 05:35:52.983+00	2026-10-21 05:35:52.98+00	\N	\N	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:52.983+00	2026-10-20 05:35:52.983+00
4a06cfc1-bd13-41e5-9178-0c95e084b766	LBL-FK-6ba4908e	493553d9-69b8-4a81-b12d-cb024d808aee	1.000	350.00	350.00	ACTIVE	1	2026-10-20 05:35:53.104+00	2026-10-21 05:35:53.103+00	\N	\N	c4d5e40a-1ac8-449f-a2d9-92319886c803	2026-10-20 05:35:53.104+00	2026-10-20 05:35:53.104+00
53cc77d4-eb56-4d5d-89f7-626056b5d3eb	LBL-6195	72e104d5-2588-4e8b-a8f7-30104f7d21e9	1.500	450.00	675.00	ACTIVE	1	2026-11-23 10:12:16.195+00	2026-11-24 10:12:16.195+00	\N	\N	6fbfde11-522f-4660-b47b-dfa793f87ee4	2026-11-23 10:12:16.195+00	2026-11-23 10:12:16.195+00
6527eea1-fe81-48d9-8925-478c2ebcef38	LBL-60df5a32	73576e5a-d68a-4d5f-b155-a46f17b5db82	1.500	350.00	525.00	ACTIVE	1	2026-11-23 10:12:36.16+00	2026-11-24 10:12:36.157+00	\N	\N	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.16+00	2026-11-23 10:12:36.16+00
f4bc7117-54da-47ba-bf73-2aba442ca7c2	LBL-FK-d381028f	73576e5a-d68a-4d5f-b155-a46f17b5db82	1.000	350.00	350.00	ACTIVE	1	2026-11-23 10:12:36.265+00	2026-11-24 10:12:36.264+00	\N	\N	e2a97ba9-ef90-48cf-b962-328d401327d6	2026-11-23 10:12:36.265+00	2026-11-23 10:12:36.265+00
f51c9886-21db-44a1-a180-3b8ce09a4f12	LBL-2836	8814b556-bbac-40e8-9c7e-a33c4ffae4b7	1.500	450.00	675.00	ACTIVE	1	2026-11-23 10:12:42.842+00	2026-11-24 10:12:42.836+00	\N	\N	8dabdfcb-d84b-44dc-930b-b62023b8206d	2026-11-23 10:12:42.842+00	2026-11-23 10:12:42.842+00
7afcdda0-512a-4f56-8a33-5070d693627c	LBL-ca5f1086	548a97e6-a3a6-492d-bccf-310752b48feb	1.500	350.00	525.00	ACTIVE	1	2026-11-23 11:47:43.457+00	2026-11-24 11:47:43.452+00	\N	\N	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.457+00	2026-11-23 11:47:43.457+00
8225d34a-2f35-48f1-aa7b-c0d3fcc8e1c9	LBL-FK-14611c46	548a97e6-a3a6-492d-bccf-310752b48feb	1.000	350.00	350.00	ACTIVE	1	2026-11-23 11:47:43.603+00	2026-11-24 11:47:43.602+00	\N	\N	3e28ee08-b644-448f-b656-230e0d998308	2026-11-23 11:47:43.603+00	2026-11-23 11:47:43.603+00
c609bcca-e946-4f2b-a22a-6f2b5a35adba	LBL-1137	cc070c79-33e2-45c5-871e-f6659dc8be3c	1.500	450.00	675.00	ACTIVE	1	2026-11-23 11:48:01.14+00	2026-11-24 11:48:01.137+00	\N	\N	bb6c2a34-d0b3-4dda-9f31-b9c894fb80a0	2026-11-23 11:48:01.14+00	2026-11-23 11:48:01.14+00
f758023a-03f0-4b22-890d-ac8c6d31c2de	LBL-e2911c75	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	1.500	350.00	525.00	ACTIVE	1	2026-11-23 12:01:42.581+00	2026-11-24 12:01:42.578+00	\N	\N	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.581+00	2026-11-23 12:01:42.581+00
cc28309d-9363-4c97-93d3-33997ff15f24	LBL-FK-e6e1247d	4b660ebd-96e7-44a5-8469-6eb39b5ae63f	1.000	350.00	350.00	ACTIVE	1	2026-11-23 12:01:42.705+00	2026-11-24 12:01:42.703+00	\N	\N	38dcb3b5-cadd-49fa-a54a-2a5bdcda0284	2026-11-23 12:01:42.705+00	2026-11-23 12:01:42.705+00
f056eeb2-4bb2-4fdf-822a-71d9745ab67d	LBL-1231	efb9db59-9ac4-4dcc-8a79-3597e2f27e30	1.500	450.00	675.00	ACTIVE	1	2026-11-23 12:02:01.233+00	2026-11-24 12:02:01.231+00	\N	\N	16500c47-5d21-43b6-aa5e-26ad69f81bb6	2026-11-23 12:02:01.233+00	2026-11-23 12:02:01.233+00
be1cd24e-abc0-4e24-add9-17eea77c4f0a	LBL-7b6e6b5b	f77c5af5-f522-4197-a739-ce8f049a4d2b	1.500	350.00	525.00	ACTIVE	1	2026-11-23 12:32:08.25+00	2026-11-24 12:32:08.244+00	\N	\N	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.25+00	2026-11-23 12:32:08.25+00
69976e84-31ed-4a93-adc1-eac89556ccf2	LBL-FK-5c81865e	f77c5af5-f522-4197-a739-ce8f049a4d2b	1.000	350.00	350.00	ACTIVE	1	2026-11-23 12:32:08.476+00	2026-11-24 12:32:08.474+00	\N	\N	f507b2af-7799-4d64-8c08-8d7dbad913d9	2026-11-23 12:32:08.476+00	2026-11-23 12:32:08.476+00
0ec2f73f-5a83-4d0e-afa2-226dfaac6922	LBL-20261123-200054	066fc851-150d-49ea-b17a-6935385ccf1a	1.250	150.00	187.50	ACTIVE	1	2026-11-23 12:32:28.3+00	2026-11-25 12:32:28.3+00	\N	\N	44b7614e-4bd0-4479-baa6-57a3f56a147b	2026-11-23 12:32:28.317+00	2026-11-23 12:32:28.317+00
46c43830-15da-481f-867b-a53680735c8c	LBL-20261123-150044	066fc851-150d-49ea-b17a-6935385ccf1a	2.000	150.00	300.00	ACTIVE	1	2026-11-23 12:32:28.416+00	2026-11-25 12:32:28.416+00	\N	\N	44b7614e-4bd0-4479-baa6-57a3f56a147b	2026-11-23 12:32:28.421+00	2026-11-23 12:32:28.421+00
6f5dd5c1-113f-4b26-b60c-19aeaf8f8a53	LBL-20261123-241651	066fc851-150d-49ea-b17a-6935385ccf1a	3.000	150.00	450.00	ACTIVE	1	2026-11-23 12:32:28.486+00	2026-11-25 12:32:28.486+00	\N	\N	9a6e79d6-c4c0-4c69-a513-06d6d8afb395	2026-11-23 12:32:28.488+00	2026-11-23 12:32:28.488+00
a54197f7-68b6-4983-a5c5-5d322e1ff144	LBL-8794	aa24db18-19b9-4ac6-acfc-e5db33401e56	1.500	450.00	675.00	ACTIVE	1	2026-11-23 12:32:28.796+00	2026-11-24 12:32:28.794+00	\N	\N	a78ffaaf-3f98-456d-89c7-19d1cf502d48	2026-11-23 12:32:28.796+00	2026-11-23 12:32:28.796+00
6c9ba4c3-08b5-4f25-80a2-e2eae1a00506	LBL-20261123-993657	066fc851-150d-49ea-b17a-6935385ccf1a	1.000	150.00	150.00	ACTIVE	2	2026-11-23 12:32:28.772+00	2026-11-25 12:32:28.772+00	\N	\N	44b7614e-4bd0-4479-baa6-57a3f56a147b	2026-11-23 12:32:28.78+00	2026-11-23 12:32:28.873+00
85d51948-46a4-40bf-ac2b-86bc4a9f4a70	LBL-8404c86e	22412303-c3cf-4379-8c2e-6f787b1cbc74	1.500	350.00	525.00	ACTIVE	1	2026-11-24 06:57:29.693+00	2026-11-25 06:57:29.689+00	\N	\N	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.693+00	2026-11-24 06:57:29.693+00
bb01ded8-4b66-4dc4-90d3-1129da303531	LBL-20261123-146005	066fc851-150d-49ea-b17a-6935385ccf1a	0.750	150.00	112.50	VOID	1	2026-11-23 12:32:28.927+00	2026-11-25 12:32:28.927+00	\N	\N	44b7614e-4bd0-4479-baa6-57a3f56a147b	2026-11-23 12:32:28.93+00	2026-11-23 12:32:29.022+00
24c13763-517f-486a-9d53-227b40370d88	LBL-20261123-207255	c4341c35-12ce-40b4-81a8-f3bc0803429d	1.000	380.00	380.00	ACTIVE	2	2026-11-23 12:40:52.158+00	2026-11-25 12:40:52.158+00	\N	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 12:40:52.173+00	2026-11-23 12:41:25.676+00
3cc119fb-d9c5-48dc-ac08-eff5006c5be2	LBL-94254c98	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	1.500	350.00	525.00	ACTIVE	1	2026-11-23 12:45:51.576+00	2026-11-24 12:45:51.572+00	\N	\N	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.576+00	2026-11-23 12:45:51.576+00
a301c914-e7a1-4c2e-803b-8cbf94ce1e60	LBL-FK-11756f9e	56870a76-fa4d-4dcb-99c5-f4c23b434ce0	1.000	350.00	350.00	ACTIVE	1	2026-11-23 12:45:51.719+00	2026-11-24 12:45:51.717+00	\N	\N	fe92a566-f81e-4f79-a944-2363a85b5a5b	2026-11-23 12:45:51.719+00	2026-11-23 12:45:51.719+00
185fe489-045e-406a-9dd7-4731130af485	LBL-20261123-134225	c4341c35-12ce-40b4-81a8-f3bc0803429d	1.000	380.00	380.00	ACTIVE	1	2026-11-23 13:02:08.905+00	2026-11-25 13:02:08.905+00	\N	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 13:02:08.911+00	2026-11-23 13:02:08.911+00
9bf33c71-cdf5-4ed1-8cd2-ef5163dcd0a2	LBL-P8-2-490624	8bda3333-4bc8-452f-829e-f8769ed80eed	1.250	160.00	200.00	ACTIVE	1	2026-11-23 13:11:30.945+00	2026-11-24 13:11:30.942+00	\N	\N	73777f75-3d09-4be3-8f2d-d9328f05ae89	2026-11-23 13:11:30.945+00	2026-11-23 13:11:30.945+00
a09bb9b6-764f-4e69-9b2c-2befc642f7e6	LBL-P8-1-490624	8bda3333-4bc8-452f-829e-f8769ed80eed	2.500	160.00	400.00	ACTIVE	1	2026-11-23 13:11:30.937+00	2026-11-24 13:11:30.933+00	\N	\N	73777f75-3d09-4be3-8f2d-d9328f05ae89	2026-11-23 13:11:30.937+00	2026-11-23 13:11:31.705+00
0eeb00cd-d993-40c8-84b0-29ddd22fa07a	LBL-SIM-91800	8bda3333-4bc8-452f-829e-f8769ed80eed	1.000	160.00	160.00	SOLD	1	2026-11-23 13:11:31.802+00	2026-11-24 13:11:31.8+00	\N	c9ae8019-1ef2-41ba-9168-19f33c7c71b0	73777f75-3d09-4be3-8f2d-d9328f05ae89	2026-11-23 13:11:31.802+00	2026-11-23 13:11:31.97+00
6a6989e8-7553-4c88-909f-d0246c66fba7	LBL-C2-92115	8bda3333-4bc8-452f-829e-f8769ed80eed	0.500	160.00	80.00	SOLD	1	2026-11-23 13:11:32.116+00	2026-11-24 13:11:32.115+00	\N	bf4e9ac8-e119-4fdd-a36e-6c1ecc1977c7	73777f75-3d09-4be3-8f2d-d9328f05ae89	2026-11-23 13:11:32.116+00	2026-11-23 13:11:32.223+00
c3be89b3-60e4-4a29-81c1-0ae112465b66	LBL-P8-1-548153	176b0120-49bb-4977-ab1a-4d49a8fe3db3	2.500	160.00	400.00	SOLD	1	2026-11-23 13:12:28.41+00	2026-11-24 13:12:28.406+00	\N	3e312a27-72aa-428b-abc0-20a38073a66a	c58dcb13-dc93-4957-a4a6-5b6b77af72e2	2026-11-23 13:12:28.41+00	2026-11-23 13:12:29.544+00
2df69bfb-1deb-4456-9614-65b493e064fc	LBL-P8-2-548153	176b0120-49bb-4977-ab1a-4d49a8fe3db3	1.250	160.00	200.00	SOLD	1	2026-11-23 13:12:28.423+00	2026-11-24 13:12:28.419+00	\N	3e312a27-72aa-428b-abc0-20a38073a66a	c58dcb13-dc93-4957-a4a6-5b6b77af72e2	2026-11-23 13:12:28.423+00	2026-11-23 13:12:29.56+00
6eb53d6b-3699-4bd4-ae41-ad51798aaf3c	LBL-SIM-49650	176b0120-49bb-4977-ab1a-4d49a8fe3db3	1.000	160.00	160.00	SOLD	1	2026-11-23 13:12:29.653+00	2026-11-24 13:12:29.65+00	\N	ade646b3-5a3d-48be-b00d-fe376dc66062	c58dcb13-dc93-4957-a4a6-5b6b77af72e2	2026-11-23 13:12:29.653+00	2026-11-23 13:12:29.809+00
a629f39a-aeb1-41d5-935d-98c3c273018c	LBL-C2-49914	176b0120-49bb-4977-ab1a-4d49a8fe3db3	0.500	160.00	80.00	SOLD	1	2026-11-23 13:12:29.916+00	2026-11-24 13:12:29.914+00	\N	4a0ea530-a769-46a8-af0f-8708301cc83c	c58dcb13-dc93-4957-a4a6-5b6b77af72e2	2026-11-23 13:12:29.916+00	2026-11-23 13:12:30.029+00
b603d626-c5f1-4dea-92b4-4c4679354a93	LBL-e9f80700	6a315cd7-ee48-47d0-9dba-79801fb449c6	1.500	350.00	525.00	ACTIVE	1	2026-11-23 13:12:49.491+00	2026-11-24 13:12:49.488+00	\N	\N	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.491+00	2026-11-23 13:12:49.491+00
dcb7639f-7a5d-4494-beb6-8eb1cf4b29e9	LBL-FK-606c9a98	6a315cd7-ee48-47d0-9dba-79801fb449c6	1.000	350.00	350.00	ACTIVE	1	2026-11-23 13:12:49.611+00	2026-11-24 13:12:49.609+00	\N	\N	bb2c0141-e0d0-4605-b431-cf1d8767586a	2026-11-23 13:12:49.611+00	2026-11-23 13:12:49.611+00
6a6ae762-58a7-4a58-910c-4ecb4c93f253	LBL-20261123-912231	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	1.250	150.00	187.50	ACTIVE	1	2026-11-23 13:12:59.894+00	2026-11-25 13:12:59.894+00	\N	\N	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	2026-11-23 13:12:59.905+00	2026-11-23 13:12:59.905+00
88ffdb9d-3a09-4809-86f8-4076d803f938	LBL-20261123-944605	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	2.000	150.00	300.00	ACTIVE	1	2026-11-23 13:12:59.979+00	2026-11-25 13:12:59.979+00	\N	\N	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	2026-11-23 13:12:59.982+00	2026-11-23 13:12:59.982+00
5f2879f1-a1ac-40f6-b89d-70e1077f4a6f	LBL-20261123-475319	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	3.000	150.00	450.00	ACTIVE	1	2026-11-23 13:13:00.044+00	2026-11-25 13:13:00.044+00	\N	\N	0685a006-07f5-4df2-b82f-01f1e2be7c31	2026-11-23 13:13:00.047+00	2026-11-23 13:13:00.047+00
8ef61c1a-5172-478a-9c87-a730ceb3dcf6	LBL-0416	03fc7292-09b2-430f-8574-7c38040e8063	1.500	450.00	675.00	ACTIVE	1	2026-11-23 13:13:00.42+00	2026-11-24 13:13:00.416+00	\N	\N	c938f915-2090-43e8-8954-d6522f9651ab	2026-11-23 13:13:00.42+00	2026-11-23 13:13:00.42+00
dad7cb7d-88dc-49f6-8b97-3948259682bf	LBL-P8-1-578950	21730971-8a3c-41d0-a5bc-beda17715bcc	2.500	160.00	400.00	SOLD	1	2026-11-23 13:12:59.492+00	2026-11-24 13:12:59.484+00	\N	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	2026-11-23 13:12:59.492+00	2026-11-23 13:13:00.862+00
d3d00ac7-54bd-44bd-b8a5-ebf438dce897	LBL-SIM-80978	21730971-8a3c-41d0-a5bc-beda17715bcc	1.000	160.00	160.00	SOLD	1	2026-11-23 13:13:00.98+00	2026-11-24 13:13:00.978+00	\N	88b06a07-c067-4695-8b91-5f71ca94d411	cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	2026-11-23 13:13:00.98+00	2026-11-23 13:13:01.16+00
dea190d5-5e48-4927-aee2-8ef682d3dd19	LBL-20261123-618281	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	1.000	150.00	150.00	ACTIVE	2	2026-11-23 13:13:00.345+00	2026-11-25 13:13:00.345+00	\N	\N	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	2026-11-23 13:13:00.349+00	2026-11-23 13:13:00.467+00
5eb341d8-417d-4521-87f6-e1652719dd2d	LBL-FK-c74dd770	22412303-c3cf-4379-8c2e-6f787b1cbc74	1.000	350.00	350.00	ACTIVE	1	2026-11-24 06:57:29.839+00	2026-11-25 06:57:29.837+00	\N	\N	b792c33b-cfd6-4452-b2bf-2309c033576b	2026-11-24 06:57:29.839+00	2026-11-24 06:57:29.839+00
a65bcbc1-a22d-45c6-bcb3-142b8bb3f874	LBL-20261123-959455	9f1bd12e-fa10-40b4-a9f2-7eb8c99430aa	0.750	150.00	112.50	VOID	1	2026-11-23 13:13:00.524+00	2026-11-25 13:13:00.524+00	\N	\N	112c2ad3-cddf-4eb1-bd1f-bee4bfa8f84e	2026-11-23 13:13:00.53+00	2026-11-23 13:13:00.611+00
ea96e049-65c0-4ea6-8431-f9a932cd3846	LBL-P8-2-578950	21730971-8a3c-41d0-a5bc-beda17715bcc	1.250	160.00	200.00	SOLD	1	2026-11-23 13:12:59.502+00	2026-11-24 13:12:59.5+00	\N	2938fd69-55bc-4d4d-ae29-1e80d04a0bd5	cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	2026-11-23 13:12:59.502+00	2026-11-23 13:13:00.881+00
236a229a-0a34-4906-a2fb-3a5f4ca6d8a5	LBL-C2-81292	21730971-8a3c-41d0-a5bc-beda17715bcc	0.500	160.00	80.00	SOLD	1	2026-11-23 13:13:01.295+00	2026-11-24 13:13:01.292+00	\N	632729b4-15c2-466c-a40f-4ea8d648e7c1	cc7a5a15-2dd7-4d43-81e0-0e4f6f58f333	2026-11-23 13:13:01.295+00	2026-11-23 13:13:01.446+00
bfe36029-0c0b-46de-86c1-63b17af63e69	LBL-20261124-236320	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	1.250	150.00	187.50	ACTIVE	1	2026-11-24 06:57:38.4+00	2026-11-26 06:57:38.4+00	\N	\N	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	2026-11-24 06:57:38.409+00	2026-11-24 06:57:38.409+00
ebb8d439-d89c-4874-98df-8a7626fca9d5	LBL-20261124-541204	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	2.000	150.00	300.00	ACTIVE	1	2026-11-24 06:57:38.474+00	2026-11-26 06:57:38.474+00	\N	\N	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	2026-11-24 06:57:38.476+00	2026-11-24 06:57:38.476+00
ae295028-fa4d-4cb7-adad-b3fc0a967d8c	LBL-20261124-975807	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	3.000	150.00	450.00	ACTIVE	1	2026-11-24 06:57:38.526+00	2026-11-26 06:57:38.526+00	\N	\N	044ab63c-46ea-4d6b-a0ec-2c61ed5f2ee7	2026-11-24 06:57:38.53+00	2026-11-24 06:57:38.53+00
bf6a19ad-067e-40d7-84c8-dd273bc0f046	LBL-8838	5e4c9496-43e1-4c57-b20d-408f668c5242	1.500	450.00	675.00	ACTIVE	1	2026-11-24 06:57:38.84+00	2026-11-25 06:57:38.838+00	\N	\N	36e0162b-0a9a-405f-95bd-5717f9c39a08	2026-11-24 06:57:38.84+00	2026-11-24 06:57:38.84+00
614a1b63-9eb7-4f1e-ac50-ca72d88452f6	LBL-20261124-689653	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	1.000	150.00	150.00	ACTIVE	2	2026-11-24 06:57:38.801+00	2026-11-26 06:57:38.801+00	\N	\N	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	2026-11-24 06:57:38.807+00	2026-11-24 06:57:38.89+00
870816b5-42a8-441f-810a-1f7f618e05eb	LBL-P8-1-965335	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	2.500	160.00	400.00	SOLD	1	2026-11-23 13:36:05.622+00	2026-11-24 13:36:05.62+00	\N	48ac3809-92ae-47ad-93b4-ebfff1714632	e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	2026-11-23 13:36:05.622+00	2026-11-23 13:36:06.121+00
bd0ecb9f-a272-418b-a6fe-b112bbd0953d	LBL-P8-2-965335	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	1.250	160.00	200.00	SOLD	1	2026-11-23 13:36:05.63+00	2026-11-24 13:36:05.629+00	\N	48ac3809-92ae-47ad-93b4-ebfff1714632	e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	2026-11-23 13:36:05.63+00	2026-11-23 13:36:06.131+00
ef50904f-f9d1-4c05-8b3c-4e4ce9f18e60	LBL-20261124-262295	5fa5552f-d8da-48da-86cb-c9617ca4e1ea	0.750	150.00	112.50	VOID	1	2026-11-24 06:57:38.928+00	2026-11-26 06:57:38.928+00	\N	\N	b9a3361b-8b20-4ad4-87b1-b4321fb828ae	2026-11-24 06:57:38.93+00	2026-11-24 06:57:39.012+00
0d71e744-83eb-4246-bd22-8a7206ced975	LBL-SIM-66187	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	1.000	160.00	160.00	SOLD	1	2026-11-23 13:36:06.188+00	2026-11-24 13:36:06.187+00	\N	f9ca66cf-adaf-4190-b08d-2ddd68121179	e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	2026-11-23 13:36:06.188+00	2026-11-23 13:36:06.266+00
34ca0e43-7a72-4ccb-9972-dfffd99acad5	LBL-C2-66305	5083fd2c-2cc1-4bcf-bf6a-3e361a4481e2	0.500	160.00	80.00	SOLD	1	2026-11-23 13:36:06.306+00	2026-11-24 13:36:06.305+00	\N	ecd2dd09-ccae-4466-ab36-5b37928378d3	e728b6e0-4193-4ad3-ae85-9fc2b16ed05b	2026-11-23 13:36:06.306+00	2026-11-23 13:36:06.363+00
254ffbce-1652-4faa-8bfb-188828ec5aaf	LBL-P8-1-457847	0235b4b3-cf99-4745-b690-c68aeb19bb52	2.500	160.00	400.00	SOLD	1	2026-11-24 06:57:38.197+00	2026-11-25 06:57:38.191+00	\N	1b0e1d15-34e6-4285-a002-04e7c7de03f9	b341cec9-d6d6-4b2b-be5e-0adbb446f010	2026-11-24 06:57:38.197+00	2026-11-24 06:57:39.312+00
19ba1526-6e17-4190-af0f-02ef406f844b	LBL-P8-2-457847	0235b4b3-cf99-4745-b690-c68aeb19bb52	1.250	160.00	200.00	SOLD	1	2026-11-24 06:57:38.208+00	2026-11-25 06:57:38.205+00	\N	1b0e1d15-34e6-4285-a002-04e7c7de03f9	b341cec9-d6d6-4b2b-be5e-0adbb446f010	2026-11-24 06:57:38.208+00	2026-11-24 06:57:39.347+00
e19dce94-3d27-48ca-be90-d5e5577f4f2e	LBL-SIM-59466	0235b4b3-cf99-4745-b690-c68aeb19bb52	1.000	160.00	160.00	SOLD	1	2026-11-24 06:57:39.468+00	2026-11-25 06:57:39.466+00	\N	3d7d71f5-cc6a-4c9b-b54a-932fd6975715	b341cec9-d6d6-4b2b-be5e-0adbb446f010	2026-11-24 06:57:39.468+00	2026-11-24 06:57:39.646+00
b11e1c6d-e71b-4155-9e25-fb4037f6a1e7	LBL-P8-1-001644	6f0f8880-8fb7-4462-8f41-873f4377275b	2.500	160.00	400.00	SOLD	1	2026-11-23 13:53:21.798+00	2026-11-24 13:53:21.796+00	\N	666e8056-d538-46bb-a7cf-8493a2849712	302d6068-a05d-4084-a776-fbaad3d36318	2026-11-23 13:53:21.798+00	2026-11-23 13:53:22.285+00
3dd4bd11-e637-433b-afeb-70195f362599	LBL-P8-2-001644	6f0f8880-8fb7-4462-8f41-873f4377275b	1.250	160.00	200.00	SOLD	1	2026-11-23 13:53:21.803+00	2026-11-24 13:53:21.802+00	\N	666e8056-d538-46bb-a7cf-8493a2849712	302d6068-a05d-4084-a776-fbaad3d36318	2026-11-23 13:53:21.803+00	2026-11-23 13:53:22.301+00
f3182022-f91c-44ec-bc4c-417cdfebaf61	LBL-C2-59762	0235b4b3-cf99-4745-b690-c68aeb19bb52	0.500	160.00	80.00	SOLD	1	2026-11-24 06:57:39.763+00	2026-11-25 06:57:39.762+00	\N	29c178a8-61d7-4a81-a09c-df1f951a1974	b341cec9-d6d6-4b2b-be5e-0adbb446f010	2026-11-24 06:57:39.763+00	2026-11-24 06:57:39.885+00
0be4db61-1eaa-47b5-9f90-794e8cf55495	LBL-bdbba261	6f145480-3e1f-474e-bf9c-226da5aa9bbe	1.500	350.00	525.00	ACTIVE	1	2026-11-24 07:07:16.882+00	2026-11-25 07:07:16.878+00	\N	\N	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:16.882+00	2026-11-24 07:07:16.882+00
f635dca3-1b80-41a2-b77d-ff4d8cc1e3be	LBL-SIM-02383	6f0f8880-8fb7-4462-8f41-873f4377275b	1.000	160.00	160.00	SOLD	1	2026-11-23 13:53:22.385+00	2026-11-24 13:53:22.383+00	\N	2b869f05-176a-4d6e-a78c-f624f73fcb00	302d6068-a05d-4084-a776-fbaad3d36318	2026-11-23 13:53:22.385+00	2026-11-23 13:53:22.491+00
2861a09b-6a59-447a-ad2c-0075b7c3033b	LBL-FK-fd0a24ab	6f145480-3e1f-474e-bf9c-226da5aa9bbe	1.000	350.00	350.00	ACTIVE	1	2026-11-24 07:07:17.039+00	2026-11-25 07:07:17.037+00	\N	\N	9c6f883d-0451-4dff-9ae3-1ed678c09513	2026-11-24 07:07:17.039+00	2026-11-24 07:07:17.039+00
47b0f643-06df-492b-9600-d56ef0e20c3f	LBL-C2-02553	6f0f8880-8fb7-4462-8f41-873f4377275b	0.500	160.00	80.00	SOLD	1	2026-11-23 13:53:22.555+00	2026-11-24 13:53:22.553+00	\N	16cea7e0-78fd-4fe3-aa85-fb9b2557c63e	302d6068-a05d-4084-a776-fbaad3d36318	2026-11-23 13:53:22.555+00	2026-11-23 13:53:22.732+00
20198d31-2e96-4be5-a6d3-be8096c23089	LBL-20261123-373517	3fd3a633-ab0f-4116-aad6-54112ebd84f6	1.000	120.00	120.00	ACTIVE	1	2026-11-23 13:32:21.311+00	2026-11-25 13:32:21.311+00	acf77eb1-e8b8-406b-a55f-147cdcb96cb1	\N	d2000ccd-1611-4927-a464-bee8d623e8fc	2026-11-23 13:32:21.34+00	2026-11-23 13:54:48.998+00
33baf91f-5209-4feb-bd23-f8d0979e07d9	LBL-20261124-282125	1516be35-2b79-4b72-85f9-692cdf9cf7bf	1.250	150.00	187.50	ACTIVE	1	2026-11-24 07:07:37.796+00	2026-11-26 07:07:37.796+00	\N	\N	24ec3daa-8686-433a-b910-49ba154a5e40	2026-11-24 07:07:37.809+00	2026-11-24 07:07:37.809+00
ce30fa5b-c24b-4373-b19f-819f90ab7ec0	LBL-20261124-290747	1516be35-2b79-4b72-85f9-692cdf9cf7bf	2.000	150.00	300.00	ACTIVE	1	2026-11-24 07:07:37.895+00	2026-11-26 07:07:37.895+00	\N	\N	24ec3daa-8686-433a-b910-49ba154a5e40	2026-11-24 07:07:37.899+00	2026-11-24 07:07:37.899+00
ca964a7a-0d70-41c9-b192-79169ad92164	LBL-20261124-210561	1516be35-2b79-4b72-85f9-692cdf9cf7bf	3.000	150.00	450.00	ACTIVE	1	2026-11-24 07:07:37.959+00	2026-11-26 07:07:37.959+00	\N	\N	7c3d088a-4244-4f5a-9392-c1fd7402880b	2026-11-24 07:07:37.962+00	2026-11-24 07:07:37.962+00
1968dd43-79f8-4b9a-9fa9-b5c04491ac86	LBL-8296	3c80c1ba-3f80-4b58-9817-d712f9b588e6	1.500	450.00	675.00	ACTIVE	1	2026-11-24 07:07:38.299+00	2026-11-25 07:07:38.296+00	\N	\N	38a83a87-dac4-4d2e-afae-ea9526cdeb93	2026-11-24 07:07:38.299+00	2026-11-24 07:07:38.299+00
4d14645e-10e0-4920-b3fa-19da39702914	LBL-20261124-800006	1516be35-2b79-4b72-85f9-692cdf9cf7bf	1.000	150.00	150.00	ACTIVE	2	2026-11-24 07:07:38.217+00	2026-11-26 07:07:38.217+00	\N	\N	24ec3daa-8686-433a-b910-49ba154a5e40	2026-11-24 07:07:38.222+00	2026-11-24 07:07:38.313+00
510c99c6-fed0-4b23-b83e-b54d2b7cfd6f	LBL-20261124-100976	1516be35-2b79-4b72-85f9-692cdf9cf7bf	0.750	150.00	112.50	VOID	1	2026-11-24 07:07:38.361+00	2026-11-26 07:07:38.361+00	\N	\N	24ec3daa-8686-433a-b910-49ba154a5e40	2026-11-24 07:07:38.363+00	2026-11-24 07:07:38.427+00
6b41e92c-3657-4a68-9439-ff9d243667a8	LBL-P8-1-057045	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	2.500	160.00	400.00	SOLD	1	2026-11-24 07:07:37.573+00	2026-11-25 07:07:37.569+00	\N	b4dacabf-52f2-4381-b88d-ab61862933f6	ae8275e1-fe44-49cd-80dc-21b057f22a17	2026-11-24 07:07:37.573+00	2026-11-24 07:07:38.808+00
74ca6292-cce9-47bd-b046-fc9dd780a8f8	LBL-P8-2-057045	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	1.250	160.00	200.00	SOLD	1	2026-11-24 07:07:37.586+00	2026-11-25 07:07:37.582+00	\N	b4dacabf-52f2-4381-b88d-ab61862933f6	ae8275e1-fe44-49cd-80dc-21b057f22a17	2026-11-24 07:07:37.586+00	2026-11-24 07:07:38.826+00
d76d69e8-e5bf-402b-a11d-91a138ec7338	LBL-SIM-58917	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	1.000	160.00	160.00	SOLD	1	2026-11-24 07:07:38.918+00	2026-11-25 07:07:38.917+00	\N	685486b4-846c-4f9c-92ca-db517006f04c	ae8275e1-fe44-49cd-80dc-21b057f22a17	2026-11-24 07:07:38.918+00	2026-11-24 07:07:39.072+00
2e02fb31-f94b-4032-9dc7-133a9d85094c	LBL-C2-59157	64f9bc70-ac4a-4222-a5d5-91ce7a3787ad	0.500	160.00	80.00	SOLD	1	2026-11-24 07:07:39.159+00	2026-11-25 07:07:39.157+00	\N	ddcc3199-f2f8-4a39-89fe-cbfce25e1397	ae8275e1-fe44-49cd-80dc-21b057f22a17	2026-11-24 07:07:39.159+00	2026-11-24 07:07:39.304+00
19af9504-4ab9-4c14-9e63-f45c79a82653	LBL-20261124-818640	b2738904-fa50-4000-a77d-166cf95da78c	1.250	150.00	187.50	ACTIVE	1	2026-11-24 07:09:10.653+00	2026-11-26 07:09:10.653+00	\N	\N	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	2026-11-24 07:09:10.663+00	2026-11-24 07:09:10.663+00
130ccc93-ef4d-4020-a0c4-e1c302131b50	LBL-20261124-831966	b2738904-fa50-4000-a77d-166cf95da78c	2.000	150.00	300.00	ACTIVE	1	2026-11-24 07:09:10.734+00	2026-11-26 07:09:10.734+00	\N	\N	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	2026-11-24 07:09:10.737+00	2026-11-24 07:09:10.737+00
4a9999b5-c9bb-41bf-a170-3d4ecad41c9e	LBL-20261124-495950	b2738904-fa50-4000-a77d-166cf95da78c	3.000	150.00	450.00	ACTIVE	1	2026-11-24 07:09:10.826+00	2026-11-26 07:09:10.826+00	\N	\N	2b9282a5-bee9-42c4-9274-67b75680df3f	2026-11-24 07:09:10.831+00	2026-11-24 07:09:10.831+00
08bbde0a-245d-4409-bb51-2075b3a3f0db	LBL-1176	99b0fca0-a07d-4ae4-9a62-0dc16d1c1fb1	1.500	450.00	675.00	ACTIVE	1	2026-11-24 07:09:11.177+00	2026-11-25 07:09:11.176+00	\N	\N	d63a7bf3-9d8e-4242-b0fe-46787c05bba2	2026-11-24 07:09:11.177+00	2026-11-24 07:09:11.177+00
1537b5fe-8651-47fc-b074-a5bbe427972a	LBL-20261124-259286	b2738904-fa50-4000-a77d-166cf95da78c	1.000	150.00	150.00	ACTIVE	2	2026-11-24 07:09:11.112+00	2026-11-26 07:09:11.112+00	\N	\N	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	2026-11-24 07:09:11.117+00	2026-11-24 07:09:11.199+00
75e4ab35-f1f0-4eae-946c-1d38e5876e28	LBL-20261124-209377	b2738904-fa50-4000-a77d-166cf95da78c	0.750	150.00	112.50	VOID	1	2026-11-24 07:09:11.242+00	2026-11-26 07:09:11.242+00	\N	\N	f6c34c7a-5f1a-49da-933b-4a3b754d3c4a	2026-11-24 07:09:11.244+00	2026-11-24 07:09:11.322+00
ee21f7d2-1506-4320-9a37-e04443c44e07	LBL-P8-1-149938	8b327643-ef88-43ee-97fb-93a2f4172324	2.500	160.00	400.00	SOLD	1	2026-11-24 07:09:10.36+00	2026-11-25 07:09:10.352+00	\N	b4c4e161-f1e3-43a8-a422-90fe82eda288	14207f7e-8e98-4731-a548-eaf9911e16ab	2026-11-24 07:09:10.36+00	2026-11-24 07:09:11.664+00
80c94cfc-43b8-465a-9c5b-ba0a260ae0b1	LBL-P8-2-149938	8b327643-ef88-43ee-97fb-93a2f4172324	1.250	160.00	200.00	SOLD	1	2026-11-24 07:09:10.373+00	2026-11-25 07:09:10.371+00	\N	b4c4e161-f1e3-43a8-a422-90fe82eda288	14207f7e-8e98-4731-a548-eaf9911e16ab	2026-11-24 07:09:10.373+00	2026-11-24 07:09:11.68+00
58cb0772-661f-4e43-a516-448960abf2de	LBL-SIM-51804	8b327643-ef88-43ee-97fb-93a2f4172324	1.000	160.00	160.00	SOLD	1	2026-11-24 07:09:11.806+00	2026-11-25 07:09:11.804+00	\N	18260e76-2ee1-40f9-a27d-c194fe9fd7a4	14207f7e-8e98-4731-a548-eaf9911e16ab	2026-11-24 07:09:11.806+00	2026-11-24 07:09:11.965+00
d52b2a33-9da9-4b69-8177-51652899b0c6	LBL-C2-52065	8b327643-ef88-43ee-97fb-93a2f4172324	0.500	160.00	80.00	SOLD	1	2026-11-24 07:09:12.066+00	2026-11-25 07:09:12.065+00	\N	42a1b3a3-f506-49cb-a74f-b99e5b69c507	14207f7e-8e98-4731-a548-eaf9911e16ab	2026-11-24 07:09:12.066+00	2026-11-24 07:09:12.19+00
651c6a41-206a-4943-8095-915a38cbfe09	LBL-2210a070	fca83208-dd55-4a48-9980-5f597e991833	1.500	350.00	525.00	ACTIVE	1	2026-11-24 08:37:56.748+00	2026-11-25 08:37:56.745+00	\N	\N	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.748+00	2026-11-24 08:37:56.748+00
de47d0fe-0a20-49e7-a223-bcd89bee7b9f	LBL-FK-7845afc8	fca83208-dd55-4a48-9980-5f597e991833	1.000	350.00	350.00	ACTIVE	1	2026-11-24 08:37:56.905+00	2026-11-25 08:37:56.904+00	\N	\N	6b78a94d-ef24-4c51-9a07-dd7a0cdbfccd	2026-11-24 08:37:56.905+00	2026-11-24 08:37:56.905+00
efb7441e-e835-4fc2-b3d4-9c6b6a588d31	LBL-535ac570	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	1.500	350.00	525.00	ACTIVE	1	2026-11-24 08:44:25.231+00	2026-11-25 08:44:25.226+00	\N	\N	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.231+00	2026-11-24 08:44:25.231+00
a4a440a6-4a5e-44b7-b194-3b757ce18522	LBL-FK-95ff1a82	e1e5aa9d-9a64-4c39-9896-585ebd1dbcbc	1.000	350.00	350.00	ACTIVE	1	2026-11-24 08:44:25.435+00	2026-11-25 08:44:25.433+00	\N	\N	608a78aa-fb09-47d8-b70b-78efbfcb389a	2026-11-24 08:44:25.435+00	2026-11-24 08:44:25.435+00
df004cfc-70f1-4a80-b29e-8acb136392b3	LBL-20261124-396835	08b2af15-9c96-4586-a917-4b22899c0ef2	1.250	150.00	187.50	ACTIVE	1	2026-11-24 08:44:45.802+00	2026-11-26 08:44:45.802+00	\N	\N	7e338ea8-8e4f-49dd-8cae-6da9144a1306	2026-11-24 08:44:45.813+00	2026-11-24 08:44:45.813+00
84cae3e5-2431-438f-a5ac-cd1a74ce5d44	LBL-20261124-252745	08b2af15-9c96-4586-a917-4b22899c0ef2	2.000	150.00	300.00	ACTIVE	1	2026-11-24 08:44:45.923+00	2026-11-26 08:44:45.923+00	\N	\N	7e338ea8-8e4f-49dd-8cae-6da9144a1306	2026-11-24 08:44:45.926+00	2026-11-24 08:44:45.926+00
ac68ddc7-eefc-4539-bf64-010026d786bf	LBL-20261124-779044	08b2af15-9c96-4586-a917-4b22899c0ef2	3.000	150.00	450.00	ACTIVE	1	2026-11-24 08:44:45.975+00	2026-11-26 08:44:45.975+00	\N	\N	396650fa-02c9-45b5-afc7-47b13b03362d	2026-11-24 08:44:45.977+00	2026-11-24 08:44:45.977+00
e40fcadd-ef1c-4144-9c2a-fe39ac4b15e9	LBL-6279	74d458ce-6163-4fca-a909-ffa5cb0382d1	1.500	450.00	675.00	ACTIVE	1	2026-11-24 08:44:46.281+00	2026-11-25 08:44:46.279+00	\N	\N	2cb68727-f4a8-4db6-910e-6bafe2338255	2026-11-24 08:44:46.281+00	2026-11-24 08:44:46.281+00
b5db7411-0120-4cc5-9583-9ed6dfdac562	LBL-20261124-766489	08b2af15-9c96-4586-a917-4b22899c0ef2	1.000	150.00	150.00	ACTIVE	2	2026-11-24 08:44:46.246+00	2026-11-26 08:44:46.246+00	\N	\N	7e338ea8-8e4f-49dd-8cae-6da9144a1306	2026-11-24 08:44:46.25+00	2026-11-24 08:44:46.332+00
4242b3e6-b49a-4646-b8f1-30f987e327d2	LBL-20261124-807682	08b2af15-9c96-4586-a917-4b22899c0ef2	0.750	150.00	112.50	VOID	1	2026-11-24 08:44:46.379+00	2026-11-26 08:44:46.379+00	\N	\N	7e338ea8-8e4f-49dd-8cae-6da9144a1306	2026-11-24 08:44:46.381+00	2026-11-24 08:44:46.443+00
85e74964-6ba2-46a0-b075-302faf297af2	LBL-P8-1-885033	90045f86-ed8d-41b8-85c2-93f330968f8b	2.500	160.00	400.00	SOLD	1	2026-11-24 08:44:45.529+00	2026-11-25 08:44:45.525+00	\N	d423e341-6032-46aa-92b7-25d553fe93cf	b479c404-005d-4c76-9f3e-8892a5ab577e	2026-11-24 08:44:45.529+00	2026-11-24 08:44:46.763+00
a1d7e736-a5d4-4b22-8116-633b1c5e3d11	LBL-P8-2-885033	90045f86-ed8d-41b8-85c2-93f330968f8b	1.250	160.00	200.00	SOLD	1	2026-11-24 08:44:45.563+00	2026-11-25 08:44:45.56+00	\N	d423e341-6032-46aa-92b7-25d553fe93cf	b479c404-005d-4c76-9f3e-8892a5ab577e	2026-11-24 08:44:45.563+00	2026-11-24 08:44:46.783+00
3d99730f-eed8-4492-b0aa-a0e285f4c3e8	LBL-SIM-86893	90045f86-ed8d-41b8-85c2-93f330968f8b	1.000	160.00	160.00	SOLD	1	2026-11-24 08:44:46.894+00	2026-11-25 08:44:46.893+00	\N	c863e5c5-4afb-44d6-8c4c-c1ebb3863c6e	b479c404-005d-4c76-9f3e-8892a5ab577e	2026-11-24 08:44:46.894+00	2026-11-24 08:44:47.079+00
f5451fe0-5f70-4f49-a27d-6e8453d31f22	LBL-C2-87163	90045f86-ed8d-41b8-85c2-93f330968f8b	0.500	160.00	80.00	SOLD	1	2026-11-24 08:44:47.164+00	2026-11-25 08:44:47.163+00	\N	24e5a0d6-0da1-4e3a-99a6-7a857aefe07f	b479c404-005d-4c76-9f3e-8892a5ab577e	2026-11-24 08:44:47.164+00	2026-11-24 08:44:47.3+00
e92238c2-fb31-44ab-adb8-485f8a843535	LBL-ac0e70bd	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	1.500	350.00	525.00	ACTIVE	1	2026-11-24 08:58:33.571+00	2026-11-25 08:58:33.567+00	\N	\N	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.571+00	2026-11-24 08:58:33.571+00
038fe4e3-7b24-4cff-ab21-e95aff5f5aac	LBL-FK-dea303fc	02815f17-2cf1-4d1e-8e9a-73ef78f058ea	1.000	350.00	350.00	ACTIVE	1	2026-11-24 08:58:33.704+00	2026-11-25 08:58:33.703+00	\N	\N	636364c2-8fdb-47cb-a19f-331d0320e7a0	2026-11-24 08:58:33.704+00	2026-11-24 08:58:33.704+00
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

\unrestrict Zjfm0BFeAMzGkRbmkpC7I1k4zTg3M5Qtbs3Yp39lDqgQqD5CMX6iKZCL7cNGVpc

