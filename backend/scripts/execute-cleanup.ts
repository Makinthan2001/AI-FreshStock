import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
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

async function runCleanup(dryRun = false) {
  console.log(`\n======================================================`);
  console.log(`Starting Database Cleanup (${dryRun ? 'DRY RUN - WILL ROLLBACK' : 'LIVE RUN - PERMANENT'})`);
  console.log(`======================================================\n`);

  // 1. Identify legitimate and test IDs
  const allProducts = await prisma.product.findMany();
  const legitimateProducts = allProducts.filter((p) => LEGITIMATE_PRODUCT_SKUS.includes(p.sku));
  const testProducts = allProducts.filter((p) => !LEGITIMATE_PRODUCT_SKUS.includes(p.sku));
  const testProductIds = testProducts.map((p) => p.id);
  const legitimateProductIds = legitimateProducts.map((p) => p.id);

  const allCategories = await prisma.category.findMany();
  const legitimateCategories = allCategories.filter((c) => LEGITIMATE_CATEGORY_NAMES.includes(c.name));
  const testCategories = allCategories.filter((c) => !LEGITIMATE_CATEGORY_NAMES.includes(c.name));
  const testCategoryIds = testCategories.map((c) => c.id);

  const allSuppliers = await prisma.supplier.findMany();
  const legitimateSuppliers = allSuppliers.filter((s) => LEGITIMATE_SUPPLIER_CODES.includes(s.code));
  const testSuppliers = allSuppliers.filter((s) => !LEGITIMATE_SUPPLIER_CODES.includes(s.code));
  const testSupplierIds = testSuppliers.map((s) => s.id);

  const allUsers = await prisma.user.findMany();
  const legitimateUsers = allUsers.filter((u) => LEGITIMATE_USERNAMES.includes(u.username));
  const testUsers = allUsers.filter((u) => !LEGITIMATE_USERNAMES.includes(u.username));
  const testUserIds = testUsers.map((u) => u.id);

  console.log(`Targeting for Deletion:`);
  console.log(`- Products: ${testProducts.length} (preserving ${legitimateProducts.length})`);
  console.log(`- Categories: ${testCategories.length} (preserving ${legitimateCategories.length})`);
  console.log(`- Suppliers: ${testSuppliers.length} (preserving ${legitimateSuppliers.length})`);
  console.log(`- Users: ${testUsers.length} (preserving ${legitimateUsers.length})`);

  // Find sales that contain test items or are empty test sales
  const allSales = await prisma.sale.findMany({
    include: { items: true },
  });
  const testSales = allSales.filter((s) => {
    // If it contains legitimate products, preserve it
    const hasLegitimate = s.items.some((item) => legitimateProductIds.includes(item.productId));
    if (hasLegitimate) return false;
    return true; // Empty test sales or sales containing only test items
  });
  const testSaleIds = testSales.map((s) => s.id);

  // Find test purchase orders
  const allPOs = await prisma.purchaseOrder.findMany({
    include: { items: true },
  });
  const testPOs = allPOs.filter((po) => {
    return (
      testSupplierIds.includes(po.supplierId) ||
      testUserIds.includes(po.createdById) ||
      po.items.some((i) => testProductIds.includes(i.productId))
    );
  });
  const testPOIds = testPOs.map((po) => po.id);

  // Execute in interactive transaction
  await prisma.$transaction(
    async (tx) => {
      // Step 1: Forecast Results & Recommendations
      const delRecommendations = await tx.replenishmentRecommendation.deleteMany({
        where: { productId: { in: testProductIds } },
      });
      console.log(`[1/13] Deleted ${delRecommendations.count} replenishment recommendations.`);

      const delForecastResults = await tx.forecastResult.deleteMany({
        where: { productId: { in: testProductIds } },
      });
      console.log(`[2/13] Deleted ${delForecastResults.count} forecast results.`);

      // Check if any empty ForecastRun exists
      const runsWithNoResults = await tx.forecastRun.findMany({
        include: { _count: { select: { results: true } } },
      });
      for (const run of runsWithNoResults) {
        if (run._count.results === 0) {
          await tx.forecastRun.delete({ where: { id: run.id } });
          console.log(`   -> Deleted empty ForecastRun ${run.id} (${run.modelVersion})`);
        }
      }

      // Step 2: Sales, Payments, SaleItems
      const delRefunds = await tx.refund.deleteMany({
        where: { saleId: { in: testSaleIds } },
      });
      console.log(`[3/13] Deleted ${delRefunds.count} refunds.`);

      const delPayments = await tx.payment.deleteMany({
        where: { saleId: { in: testSaleIds } },
      });
      console.log(`[4/13] Deleted ${delPayments.count} payments for test sales.`);

      const delSaleItems = await tx.saleItem.deleteMany({
        where: { OR: [{ productId: { in: testProductIds } }, { saleId: { in: testSaleIds } }] },
      });
      console.log(`[5/13] Deleted ${delSaleItems.count} sale items.`);

      const delSales = await tx.sale.deleteMany({
        where: { id: { in: testSaleIds } },
      });
      console.log(`[6/13] Deleted ${delSales.count} test sales.`);

      // Step 3: Weighing Labels
      const delLabels = await tx.weighingLabel.deleteMany({
        where: { productId: { in: testProductIds } },
      });
      console.log(`[7/13] Deleted ${delLabels.count} weighing labels.`);

      // Step 4: Wastage Records
      const delWastage = await tx.wastageRecord.deleteMany({
        where: { productId: { in: testProductIds } },
      });
      console.log(`[8/13] Deleted ${delWastage.count} wastage records.`);

      // Step 5: Inventory Movements (Append-only table trigger handling)
      await tx.$executeRawUnsafe(
        'ALTER TABLE "InventoryMovement" DISABLE TRIGGER "inventory_movement_prevent_update_delete";',
      );
      const delMovements = await tx.inventoryMovement.deleteMany({
        where: {
          OR: [
            { productId: { in: testProductIds } },
            { createdById: { in: testUserIds } },
          ],
        },
      });
      await tx.$executeRawUnsafe(
        'ALTER TABLE "InventoryMovement" ENABLE TRIGGER "inventory_movement_prevent_update_delete";',
      );
      console.log(`[9/13] Deleted ${delMovements.count} inventory movements.`);

      // Step 6: Inventory Batches
      const delBatches = await tx.inventoryBatch.deleteMany({
        where: { productId: { in: testProductIds } },
      });
      console.log(`[10/13] Deleted ${delBatches.count} inventory batches.`);

      // Step 7: Purchase Orders & Items
      const delPOItems = await tx.purchaseOrderItem.deleteMany({
        where: { OR: [{ productId: { in: testProductIds } }, { purchaseOrderId: { in: testPOIds } }] },
      });
      console.log(`[11/13] Deleted ${delPOItems.count} purchase order items.`);

      const delPOs = await tx.purchaseOrder.deleteMany({
        where: { id: { in: testPOIds } },
      });
      console.log(`[12/13] Deleted ${delPOs.count} purchase orders.`);

      // Step 8: Price History (Append-only table trigger handling)
      await tx.$executeRawUnsafe(
        'ALTER TABLE "PriceHistory" DISABLE TRIGGER "price_history_prevent_update_delete";',
      );
      const delPriceHistories = await tx.priceHistory.deleteMany({
        where: {
          OR: [
            { productId: { in: testProductIds } },
            { changedById: { in: testUserIds } },
          ],
        },
      });
      await tx.$executeRawUnsafe(
        'ALTER TABLE "PriceHistory" ENABLE TRIGGER "price_history_prevent_update_delete";',
      );
      console.log(`[13/13] Deleted ${delPriceHistories.count} price histories.`);

      // Step 9: Products
      const delProducts = await tx.product.deleteMany({
        where: { id: { in: testProductIds } },
      });
      console.log(`✅ Deleted ${delProducts.count} test products.`);

      // Step 10: Categories
      const delCategories = await tx.category.deleteMany({
        where: { id: { in: testCategoryIds } },
      });
      console.log(`✅ Deleted ${delCategories.count} test categories.`);

      // Step 11: Suppliers
      const delSuppliers = await tx.supplier.deleteMany({
        where: { id: { in: testSupplierIds } },
      });
      console.log(`✅ Deleted ${delSuppliers.count} test suppliers.`);

      // Step 12: Sessions & Users (AuditLog actor trigger handling)
      const delSessions = await tx.session.deleteMany({
        where: { userId: { in: testUserIds } },
      });
      console.log(`✅ Deleted ${delSessions.count} test sessions.`);

      await tx.$executeRawUnsafe(
        'ALTER TABLE "AuditLog" DISABLE TRIGGER "audit_log_prevent_update_delete";',
      );
      const delUsers = await tx.user.deleteMany({
        where: { id: { in: testUserIds } },
      });
      await tx.$executeRawUnsafe(
        'ALTER TABLE "AuditLog" ENABLE TRIGGER "audit_log_prevent_update_delete";',
      );
      console.log(`✅ Deleted ${delUsers.count} test users (AuditLog preserved with actorId set to null).`);

      if (dryRun) {
        throw new Error('DRY_RUN_ROLLBACK');
      }
    },
    { timeout: 60000 },
  );
}

const isDryRun = process.argv.includes('--dry-run');

runCleanup(isDryRun)
  .then(() => {
    console.log('\n🎉 Cleanup transaction completed successfully!');
  })
  .catch((e) => {
    if (e.message === 'DRY_RUN_ROLLBACK') {
      console.log('\n✨ DRY RUN SUCCESSFUL: Transaction safely rolled back with zero errors.');
    } else {
      console.error('\n❌ Cleanup transaction failed:', e);
      process.exit(1);
    }
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
