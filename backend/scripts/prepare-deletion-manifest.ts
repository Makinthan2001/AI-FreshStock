import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const LEGITIMATE_PRODUCT_SKUS = ['VEG-GOT-001', 'VEG-MUK-002', 'VEG-CAR-003', 'VEG-TOM-004'];
const LEGITIMATE_CATEGORY_NAMES = ['Leafy Greens', 'Root Vegetables', 'Nightshades', 'Cruciferous'];
const LEGITIMATE_SUPPLIER_CODES = ['SUP-001'];
const LEGITIMATE_USERNAMES = ['admin', 'weigher1', 'cashier1'];

async function main() {
  console.log('--- GENERATING DELETION MANIFEST ---');

  // Products
  const allProducts = await prisma.product.findMany({
    include: {
      category: true,
      _count: {
        select: {
          inventoryBatches: true,
          weighingLabels: true,
          purchaseOrderItems: true,
          saleItems: true,
          wastageRecords: true,
          forecastResults: true,
          replenishmentRecommendations: true,
          priceHistories: true,
          inventoryMovements: true,
        },
      },
    },
  });

  const legitimateProducts = allProducts.filter((p) => LEGITIMATE_PRODUCT_SKUS.includes(p.sku));
  const testProducts = allProducts.filter((p) => !LEGITIMATE_PRODUCT_SKUS.includes(p.sku));

  // Categories
  const allCategories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
  });
  const legitimateCategories = allCategories.filter((c) => LEGITIMATE_CATEGORY_NAMES.includes(c.name));
  const testCategories = allCategories.filter((c) => !LEGITIMATE_CATEGORY_NAMES.includes(c.name));

  // Suppliers
  const allSuppliers = await prisma.supplier.findMany({
    include: { _count: { select: { purchaseOrders: true } } },
  });
  const legitimateSuppliers = allSuppliers.filter((s) => LEGITIMATE_SUPPLIER_CODES.includes(s.code));
  const testSuppliers = allSuppliers.filter((s) => !LEGITIMATE_SUPPLIER_CODES.includes(s.code));

  // Users
  const allUsers = await prisma.user.findMany({
    include: {
      _count: {
        select: {
          sessions: true,
          purchaseOrders: true,
          weighingLabels: true,
          sales: true,
          wastageRecords: true,
          forecastRuns: true,
          auditLogs: true,
        },
      },
    },
  });
  const legitimateUsers = allUsers.filter((u) => LEGITIMATE_USERNAMES.includes(u.username));
  const testUsers = allUsers.filter((u) => !LEGITIMATE_USERNAMES.includes(u.username));

  // Dependent records for test products
  const testProductIds = testProducts.map((p) => p.id);
  const legitimateProductIds = legitimateProducts.map((p) => p.id);

  const testBatches = await prisma.inventoryBatch.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateBatches = await prisma.inventoryBatch.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testLabels = await prisma.weighingLabel.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateLabels = await prisma.weighingLabel.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testSaleItems = await prisma.saleItem.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateSaleItems = await prisma.saleItem.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testPOItems = await prisma.purchaseOrderItem.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimatePOItems = await prisma.purchaseOrderItem.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testWastage = await prisma.wastageRecord.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateWastage = await prisma.wastageRecord.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testMovements = await prisma.inventoryMovement.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateMovements = await prisma.inventoryMovement.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testPriceHistories = await prisma.priceHistory.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimatePriceHistories = await prisma.priceHistory.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testForecastResults = await prisma.forecastResult.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateForecastResults = await prisma.forecastResult.count({
    where: { productId: { in: legitimateProductIds } },
  });

  const testRecommendations = await prisma.replenishmentRecommendation.count({
    where: { productId: { in: testProductIds } },
  });
  const legitimateRecommendations = await prisma.replenishmentRecommendation.count({
    where: { productId: { in: legitimateProductIds } },
  });

  // Check sales that have only test items vs sales with legitimate items
  const allSales = await prisma.sale.findMany({
    include: {
      items: true,
      payments: true,
    },
  });

  let testSalesCount = 0;
  let legitimateSalesCount = 0;
  let mixedSalesCount = 0;
  let emptySalesCount = 0;

  for (const s of allSales) {
    if (s.items.length === 0) {
      emptySalesCount++;
    } else {
      const hasLegit = s.items.some((i) => legitimateProductIds.includes(i.productId));
      const hasTest = s.items.some((i) => testProductIds.includes(i.productId));
      if (hasLegit && hasTest) mixedSalesCount++;
      else if (hasLegit) legitimateSalesCount++;
      else testSalesCount++;
    }
  }

  // Check Purchase Orders
  const testSupplierIds = testSuppliers.map((s) => s.id);
  const allPOs = await prisma.purchaseOrder.findMany({
    include: { items: true },
  });

  let testPOsCount = 0;
  let legitimatePOsCount = 0;
  for (const po of allPOs) {
    if (testSupplierIds.includes(po.supplierId) || po.items.some((i) => testProductIds.includes(i.productId))) {
      testPOsCount++;
    } else {
      legitimatePOsCount++;
    }
  }

  // Check Sessions
  const testUserIds = testUsers.map((u) => u.id);
  const testSessionsCount = await prisma.session.count({
    where: { userId: { in: testUserIds } },
  });
  const legitimateSessionsCount = await prisma.session.count({
    where: { userId: { notIn: testUserIds } },
  });

  // Audit logs check
  const auditLogsCount = await prisma.auditLog.count();
  const testUserAuditLogs = await prisma.auditLog.count({
    where: { actorId: { in: testUserIds } },
  });

  const summary = {
    legitimate: {
      products: legitimateProducts.map((p) => ({ id: p.id, sku: p.sku, name: p.name })),
      categories: legitimateCategories.map((c) => ({ id: c.id, name: c.name })),
      suppliers: legitimateSuppliers.map((s) => ({ id: s.id, code: s.code, name: s.name })),
      users: legitimateUsers.map((u) => ({ id: u.id, username: u.username, role: u.role })),
      batchesCount: legitimateBatches,
      labelsCount: legitimateLabels,
      saleItemsCount: legitimateSaleItems,
      salesCount: legitimateSalesCount,
      poItemsCount: legitimatePOItems,
      posCount: legitimatePOsCount,
      wastageCount: legitimateWastage,
      movementsCount: legitimateMovements,
      priceHistoriesCount: legitimatePriceHistories,
      forecastResultsCount: legitimateForecastResults,
      recommendationsCount: legitimateRecommendations,
      sessionsCount: legitimateSessionsCount,
    },
    toDelete: {
      productsCount: testProducts.length,
      categoriesCount: testCategories.length,
      suppliersCount: testSuppliers.length,
      usersCount: testUsers.length,
      batchesCount: testBatches,
      labelsCount: testLabels,
      saleItemsCount: testSaleItems,
      testSalesCount: testSalesCount,
      emptySalesCount: emptySalesCount,
      mixedSalesCount: mixedSalesCount,
      poItemsCount: testPOItems,
      posCount: testPOsCount,
      wastageCount: testWastage,
      movementsCount: testMovements,
      priceHistoriesCount: testPriceHistories,
      forecastResultsCount: testForecastResults,
      recommendationsCount: testRecommendations,
      sessionsCount: testSessionsCount,
      totalAuditLogsUntouched: auditLogsCount,
      auditLogsWithTestUserActor: testUserAuditLogs,
    },
    testProductsList: testProducts.map((p) => ({ id: p.id, sku: p.sku, name: p.name })),
    testCategoriesList: testCategories.map((c) => ({ id: c.id, name: c.name })),
    testSuppliersList: testSuppliers.map((s) => ({ id: s.id, code: s.code, name: s.name })),
    testUsersList: testUsers.map((u) => ({ id: u.id, username: u.username, role: u.role })),
  };

  fs.writeFileSync('backend/deletion_manifest.json', JSON.stringify(summary, null, 2));
  console.log('✅ Deletion manifest generated successfully at backend/deletion_manifest.json');
}

main()
  .catch((e) => {
    console.error('Error generating manifest:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
