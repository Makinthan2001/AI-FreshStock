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

async function inspect() {
  console.log('=== DATABASE INSPECTION REPORT ===\n');

  // 1. Products
  const products = await prisma.product.findMany({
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
    orderBy: { createdAt: 'asc' },
  });

  console.log(`TOTAL PRODUCTS IN DB: ${products.length}`);
  console.log('---------------------------------------------------------');
  for (const p of products) {
    console.log(
      `ID: ${p.id} | SKU: ${p.sku} | Name: "${p.name}" | Active: ${p.isActive} | Category: ${p.category?.name} | Created: ${p.createdAt.toISOString()}`,
    );
    console.log(
      `   Counts -> Batches: ${p._count.inventoryBatches}, Labels: ${p._count.weighingLabels}, POItems: ${p._count.purchaseOrderItems}, SaleItems: ${p._count.saleItems}, Wastage: ${p._count.wastageRecords}, ForecastResults: ${p._count.forecastResults}, Movements: ${p._count.inventoryMovements}`,
    );
  }
  console.log('\n');

  // 2. Categories
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`TOTAL CATEGORIES IN DB: ${categories.length}`);
  console.log('---------------------------------------------------------');
  for (const c of categories) {
    console.log(`ID: ${c.id} | Name: "${c.name}" | Products: ${c._count.products}`);
  }
  console.log('\n');

  // 3. Suppliers
  const suppliers = await prisma.supplier.findMany({
    include: { _count: { select: { purchaseOrders: true } } },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`TOTAL SUPPLIERS IN DB: ${suppliers.length}`);
  console.log('---------------------------------------------------------');
  for (const s of suppliers) {
    console.log(`ID: ${s.id} | Code: ${s.code} | Name: "${s.name}" | POs: ${s._count.purchaseOrders}`);
  }
  console.log('\n');

  // 4. Users
  const users = await prisma.user.findMany({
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
    orderBy: { createdAt: 'asc' },
  });
  console.log(`TOTAL USERS IN DB: ${users.length}`);
  console.log('---------------------------------------------------------');
  for (const u of users) {
    console.log(
      `ID: ${u.id} | Username: "${u.username}" | Role: ${u.role} | FullName: "${u.fullName}" | Created: ${u.createdAt.toISOString()}`,
    );
    console.log(
      `   Counts -> Sessions: ${u._count.sessions}, Weighed: ${u._count.weighingLabels}, Sales: ${u._count.sales}, ForecastRuns: ${u._count.forecastRuns}, AuditLogs: ${u._count.auditLogs}`,
    );
  }
  console.log('\n');

  // 5. Forecast Runs
  const forecastRuns = await prisma.forecastRun.findMany({
    include: {
      _count: { select: { results: true, recommendations: true } },
      triggeredBy: { select: { username: true } },
    },
    orderBy: { runDate: 'desc' },
  });
  console.log(`TOTAL FORECAST RUNS IN DB: ${forecastRuns.length}`);
  console.log('---------------------------------------------------------');
  for (const fr of forecastRuns) {
    console.log(
      `ID: ${fr.id} | RunDate: ${fr.runDate.toISOString()} | Model: ${fr.modelVersion} | Results: ${fr._count.results} | TriggeredBy: ${fr.triggeredBy?.username}`,
    );
  }
  console.log('\n');

  // 6. Overall Table Counts
  const [
    batchesCount,
    labelsCount,
    posCount,
    salesCount,
    wastageCount,
    movementsCount,
    auditLogsCount,
    sessionsCount,
  ] = await Promise.all([
    prisma.inventoryBatch.count(),
    prisma.weighingLabel.count(),
    prisma.purchaseOrder.count(),
    prisma.sale.count(),
    prisma.wastageRecord.count(),
    prisma.inventoryMovement.count(),
    prisma.auditLog.count(),
    prisma.session.count(),
  ]);

  console.log('TOTAL TABLE ROW COUNTS:');
  console.log(`- inventoryBatch: ${batchesCount}`);
  console.log(`- weighingLabel: ${labelsCount}`);
  console.log(`- purchaseOrder: ${posCount}`);
  console.log(`- sale: ${salesCount}`);
  console.log(`- wastageRecord: ${wastageCount}`);
  console.log(`- inventoryMovement: ${movementsCount}`);
  console.log(`- auditLog: ${auditLogsCount}`);
  console.log(`- session: ${sessionsCount}`);
}

inspect()
  .catch((e) => {
    console.error('Inspection error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
