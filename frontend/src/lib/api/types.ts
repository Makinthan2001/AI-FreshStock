export type Role = 'ADMIN' | 'WEIGHER' | 'CASHIER';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  mustChangePassword?: boolean;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  requestId?: string;
  timestamp?: string;
  fieldErrors?: Record<string, string>;
}

export class ApiError extends Error {
  public readonly details?: string | string[];
  public readonly fieldErrors: Record<string, string>;

  constructor(
    public readonly statusCode: number,
    public readonly error: string,
    message: string | string[],
    public readonly requestId?: string,
  ) {
    super(Array.isArray(message) ? message.join(', ') : message);
    this.name = 'ApiError';
    this.details = message;
    this.fieldErrors = {};

    // Parse class-validator style field errors if present
    if (Array.isArray(message)) {
      message.forEach((msg) => {
        // e.g., "username must be longer than 3 characters" or "username: is required"
        const match = msg.match(/^([a-zA-Z0-9_]+)\s*(?::|\s)(.+)$/);
        if (match) {
          const field = match[1].toLowerCase();
          if (!this.fieldErrors[field]) {
            this.fieldErrors[field] = msg;
          }
        }
      });
    }
  }
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  service: string;
  checks?: Record<string, string>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
  };
}

export interface Supplier {
  id: string;
  name: string;
  code: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  leadTimeDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    purchaseOrders: number;
  };
}

export interface PriceHistory {
  id: string;
  productId: string;
  oldSellingPrice: string | number;
  newSellingPrice: string | number;
  oldPurchaseCost: string | number;
  newPurchaseCost: string | number;
  reason: string;
  changedById: string;
  changedBy?: {
    id: string;
    fullName: string | null;
    username: string;
    role: Role;
  };
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    description?: string | null;
  };
  sellingPrice: string | number;
  purchaseCost: string | number;
  shelfLifeDays: number;
  safetyStockKg: string | number;
  minStockKg: string | number;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  priceHistories?: PriceHistory[];
}

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'ORDERED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CANCELLED';

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  productId: string;
  orderedQtyKg: string | number;
  receivedQtyKg: string | number;
  unitCost: string | number;
  lineTotal: string | number;
  product?: {
    id: string;
    name: string;
    sku: string;
    shelfLifeDays: number;
  };
  inventoryBatches?: InventoryBatchItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplier: {
    id: string;
    name: string;
    code: string;
  };
  status: PurchaseOrderStatus;
  totalCost: string | number;
  notes: string | null;
  createdById: string;
  createdBy?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  };
  orderedAt: string | null;
  expectedAt: string | null;
  receivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: PurchaseOrderItem[];
}

export interface CreatePurchaseOrderItemInput {
  productId: string;
  orderedQtyKg: number;
  unitCost: number;
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  notes?: string;
  expectedAt?: string;
  items: CreatePurchaseOrderItemInput[];
}

export interface ReceiveDeliveryItemInput {
  purchaseOrderItemId: string;
  receivedQtyKg: number;
  unitCost?: number;
  expiryDate?: string;
  batchNumber?: string;
}

export interface ReceiveDeliveryInput {
  receiveKey?: string;
  notes?: string;
  items: ReceiveDeliveryItemInput[];
}

export interface StockOnHandItem {
  productId: string;
  productName: string;
  sku: string;
  categoryName: string;
  categoryId: string;
  sellingPrice: string | number;
  purchaseCost: string | number;
  shelfLifeDays: number;
  safetyStockKg: string | number;
  minStockKg: string | number;
  usableStockKg: string | number;
  expiredStockKg: string | number;
  totalStockKg: string | number;
  activeBatchesCount: number;
  expiringSoonBatchesCount: number;
  stockStatus: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'EXPIRING_SOON' | 'OPTIMAL';
  isLowStock: boolean;
}

export interface InventoryBatchItem {
  id: string;
  batchNumber: string;
  productId: string;
  purchaseOrderItemId?: string | null;
  receivedQtyKg: string | number;
  remainingQtyKg: string | number;
  unitCost: string | number;
  receivedAt: string;
  expiryDate: string;
  batchStatus?: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED';
  hoursUntilExpiry?: number;
  daysUntilExpiry?: number;
  product?: {
    id: string;
    name: string;
    sku: string;
    shelfLifeDays: number;
  };
  purchaseOrderItem?: {
    id: string;
    purchaseOrderId: string;
    orderedQtyKg: string | number;
    receivedQtyKg: string | number;
    purchaseOrder?: {
      id: string;
      poNumber: string;
      supplier?: {
        name: string;
      };
    };
  };
}

export interface StockAdjustmentInput {
  productId: string;
  batchId?: string;
  quantityKg: number;
  reason: string;
  notes?: string;
}

export interface FefoPreviewInput {
  productId: string;
  quantityKg: number;
}

export interface FefoAllocation {
  batchId: string;
  batchNumber: string;
  allocatedQtyKg: string | number;
  unitCost: string | number;
  expiryDate: string;
}

export interface FefoPreviewResult {
  allocations: FefoAllocation[];
  totalAllocatedKg: string | number;
  totalCost: string | number;
  averageUnitCost: string | number;
}

export interface StockReconciliationDetail {
  productId: string;
  productName: string;
  sku: string;
  batchStockKg: string | number;
  movementStockKg: string | number;
  discrepancyKg: string | number;
  status: 'MATCH' | 'MISMATCH';
}

export interface StockReconciliationResult {
  summary: {
    totalProducts: number;
    matchedCount: number;
    mismatchCount: number;
    overallStatus: 'HEALTHY' | 'DISCREPANCY_DETECTED';
  };
  details: StockReconciliationDetail[];
}

export interface InventoryMovementItem {
  id: string;
  productId: string;
  batchId?: string | null;
  movementType: 'RECEIPT' | 'SALE' | 'WASTAGE' | 'ADJUSTMENT' | 'REFUND_RETURN';
  quantityKg: string | number;
  unitCost?: string | number | null;
  totalCost?: string | number | null;
  referenceId?: string | null;
  notes?: string | null;
  createdById?: string | null;
  createdAt: string;
  product?: {
    name: string;
    sku: string;
  };
  batch?: {
    batchNumber: string;
    expiryDate: string;
  };
  createdBy?: {
    fullName: string | null;
    username: string;
  };
}

export type LabelStatus = 'ACTIVE' | 'SOLD' | 'VOID' | 'EXPIRED';

export interface WeighingLabel {
  id: string;
  labelCode: string;
  productId: string;
  weightKg: string | number;
  unitPrice: string | number;
  totalAmount: string | number;
  status: LabelStatus;
  printCount: number;
  printedAt: string;
  expiresAt: string;
  createdById: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    imageUrl?: string | null;
    sellingPrice?: string | number;
    category?: {
      name: string;
    };
  };
  createdBy?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  };
}

export interface GenerateLabelInput {
  productId: string;
  weightKg: number;
}

export interface VoidLabelInput {
  reason: string;
}

export interface ReprintLabelInput {
  reason?: string;
}

export interface WeigherActivitySummary {
  totalLabelsCount: number;
  totalWeightKg: string | number;
  totalAmount: string | number;
  totalReprints: number;
  activeCount: number;
  soldCount: number;
  voidCount: number;
  expiredCount: number;
}

export type SaleStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'SIMULATED';

export interface SaleItem {
  id: string;
  saleId: string;
  labelId: string;
  productId: string;
  weightKg: string | number;
  unitPrice: string | number;
  lineAmount: string | number;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    imageUrl?: string | null;
    sellingPrice?: string | number;
    category?: {
      name: string;
    };
  };
  label?: WeighingLabel;
}

export interface Payment {
  id: string;
  saleId: string;
  amount: string | number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  idempotencyKey?: string | null;
  referenceNumber?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaleRefundSummary {
  id: string;
  refundNumber: string;
  amount: string | number;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'REFUNDED';
  reason: string;
  refundMethod?: PaymentMethod | null;
  refundedAt?: string | null;
  createdAt: string;
  refundedBy?: {
    id: string;
    username: string;
    fullName?: string | null;
  } | null;
}

export interface Sale {
  id: string;
  saleNumber?: string | null;
  status: SaleStatus;
  subtotalAmount: string | number;
  taxAmount: string | number;
  discountAmount: string | number;
  totalAmount: string | number;
  cashierId: string;
  openedAt: string;
  completedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: SaleItem[];
  payments?: Payment[];
  refunds?: SaleRefundSummary[];
  cashier?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  };
}

export interface CompletePaymentInput {
  paymentMethod: PaymentMethod;
  amount: number;
  idempotencyKey: string;
  referenceNumber?: string;
  notes?: string;
}

export interface ShiftSummary {
  shiftDate: string;
  cashier?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  } | null;
  totalSalesCount: number;
  completedRefundsCount?: number;
  totalSalesAmount: string | number;
  completedRefundsAmount?: string | number;
  netSalesAmount?: string | number;
  totalCashAmount: string | number;
  cashRefundsAmount?: string | number;
  netCashCollections?: string | number;
  totalSimulatedCardAmount: string | number;
  simulatedCardRefundsAmount?: string | number;
  netSimulatedCardAmount?: string | number;
  unknownMethodRefundsAmount?: string | number;
  totalItemsSold: number;
  totalWeightSoldKg: string | number;
  cancelledSalesCount: number;
}

export type WastageReason = 'SPOILED' | 'DAMAGED' | 'EXPIRED';

export interface WastageRecord {
  id: string;
  productId: string;
  batchId?: string | null;
  quantityKg: string | number;
  unitCost: string | number;
  totalCost: string | number;
  reason: WastageReason;
  notes?: string | null;
  recordedById: string;
  recordedAt: string;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    category?: { name: string };
  };
  batch?: {
    id: string;
    batchNumber: string;
    expiryDate: string;
  };
  recordedBy?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  };
}

export interface RecordWastageInput {
  productId: string;
  batchId?: string;
  quantityKg: number;
  reason: WastageReason;
  notes?: string;
}

export interface WastageSummary {
  totalRecords: number;
  totalCost: string | number;
  totalQuantityKg: string | number;
  reasonBreakdown: {
    SPOILED: { count: number; cost: string | number; quantityKg: string | number };
    DAMAGED: { count: number; cost: string | number; quantityKg: string | number };
    EXPIRED: { count: number; cost: string | number; quantityKg: string | number };
  };
  topProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    cost: string | number;
    quantityKg: string | number;
  }>;
}

export type NotificationType = 'LOW_STOCK' | 'EXPIRY_WARNING' | 'SYSTEM';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  deduplicationKey: string;
  productId?: string | null;
  product?: {
    id: string;
    name: string;
    sku: string;
  };
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId?: string | null;
  actor?: {
    id: string;
    username: string;
    fullName: string | null;
    role?: Role;
  } | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldValuesJson?: any;
  newValuesJson?: any;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface ForecastResult {
  id: string;
  forecastRunId: string;
  productId: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    sellingPrice?: string | number;
    category?: { name: string };
  };
  targetDate: string;
  forecastedQtyKg: string | number;
  lowerBoundKg?: string | number | null;
  upperBoundKg?: string | number | null;
  actualQtyKg?: string | number | null;
  createdAt: string;
}

export interface ForecastRun {
  id: string;
  runDate: string;
  modelVersion: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  metricsJson?: {
    mae: number;
    rmse: number;
    wape: number;
  } | null;
  startedAt: string;
  completedAt?: string | null;
  triggeredById?: string | null;
  triggeredBy?: {
    id: string;
    username: string;
    fullName?: string | null;
  } | null;
  results?: ForecastResult[];
  _count?: {
    results: number;
  };
  createdAt: string;
}

export interface ModelEvaluationMetrics {
  modelVersion: string;
  trainDates: { start: string; end: string; rows: number };
  testDates: { start: string; end: string; rows: number };
  testMetrics: {
    mae: number;
    rmse: number;
    wape: number;
  };
  baselineComparison: {
    seasonalNaive7: { mae: number; rmse: number; wape: number };
    movingAverage7: { mae: number; rmse: number; wape: number };
  };
  featureCount: number;
  features: string[];
}






