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

const NEW_CATEGORIES = [
  { name: 'Legumes', description: 'Fresh beans, peas, and podded vegetables' },
  { name: 'Gourds & Fruiting', description: 'Cucurbits, gourds, and fruiting vegetables' },
];

const DATASET_PRODUCTS_TO_IMPORT = [
  {
    name: 'Red onion',
    sku: 'VEG-RON-005',
    categoryName: 'Root Vegetables',
    purchaseCost: 330.0,
    sellingPrice: 420.0,
    shelfLifeDays: 25,
    minStockKg: 20.0,
    safetyStockKg: 20.0,
  },
  {
    name: 'Potato',
    sku: 'VEG-POT-006',
    categoryName: 'Root Vegetables',
    purchaseCost: 280.0,
    sellingPrice: 360.0,
    shelfLifeDays: 20,
    minStockKg: 20.0,
    safetyStockKg: 20.0,
  },
  {
    name: 'Cabbage',
    sku: 'VEG-CAB-007',
    categoryName: 'Cruciferous',
    purchaseCost: 200.0,
    sellingPrice: 270.0,
    shelfLifeDays: 10,
    minStockKg: 8.0,
    safetyStockKg: 8.0,
  },
  {
    name: 'Beans',
    sku: 'VEG-BEN-008',
    categoryName: 'Legumes',
    purchaseCost: 380.0,
    sellingPrice: 480.0,
    shelfLifeDays: 5,
    minStockKg: 8.0,
    safetyStockKg: 8.0,
  },
  {
    name: 'Brinjal',
    sku: 'VEG-BRN-009',
    categoryName: 'Nightshades',
    purchaseCost: 260.0,
    sellingPrice: 340.0,
    shelfLifeDays: 6,
    minStockKg: 7.0,
    safetyStockKg: 7.0,
  },
  {
    name: 'Green chilli',
    sku: 'VEG-GCH-010',
    categoryName: 'Nightshades',
    purchaseCost: 520.0,
    sellingPrice: 680.0,
    shelfLifeDays: 5,
    minStockKg: 4.0,
    safetyStockKg: 4.0,
  },
  {
    name: 'Cucumber',
    sku: 'VEG-CUC-011',
    categoryName: 'Gourds & Fruiting',
    purchaseCost: 170.0,
    sellingPrice: 230.0,
    shelfLifeDays: 6,
    minStockKg: 6.0,
    safetyStockKg: 6.0,
  },
  {
    name: 'Pumpkin',
    sku: 'VEG-PUM-012',
    categoryName: 'Gourds & Fruiting',
    purchaseCost: 150.0,
    sellingPrice: 210.0,
    shelfLifeDays: 25,
    minStockKg: 10.0,
    safetyStockKg: 10.0,
  },
  {
    name: 'Beetroot',
    sku: 'VEG-BEE-013',
    categoryName: 'Root Vegetables',
    purchaseCost: 260.0,
    sellingPrice: 340.0,
    shelfLifeDays: 12,
    minStockKg: 6.0,
    safetyStockKg: 6.0,
  },
  {
    name: 'Ladies\' fingers',
    sku: 'VEG-LDF-014',
    categoryName: 'Gourds & Fruiting',
    purchaseCost: 280.0,
    sellingPrice: 370.0,
    shelfLifeDays: 4,
    minStockKg: 6.0,
    safetyStockKg: 6.0,
  },
  {
    name: 'Leeks',
    sku: 'VEG-LEK-015',
    categoryName: 'Cruciferous',
    purchaseCost: 330.0,
    sellingPrice: 430.0,
    shelfLifeDays: 7,
    minStockKg: 5.0,
    safetyStockKg: 5.0,
  },
  {
    name: 'Capsicum',
    sku: 'VEG-CAP-016',
    categoryName: 'Nightshades',
    purchaseCost: 600.0,
    sellingPrice: 780.0,
    shelfLifeDays: 7,
    minStockKg: 4.0,
    safetyStockKg: 4.0,
  },
  {
    name: 'Cauliflower',
    sku: 'VEG-CAU-017',
    categoryName: 'Cruciferous',
    purchaseCost: 480.0,
    sellingPrice: 620.0,
    shelfLifeDays: 6,
    minStockKg: 3.0,
    safetyStockKg: 3.0,
  },
];

async function syncCatalog() {
  console.log('--- STARTING CATALOG SYNCHRONIZATION ---');

  await prisma.$transaction(async (tx) => {
    // 1. Upsert Categories
    for (const cat of NEW_CATEGORIES) {
      await tx.category.upsert({
        where: { name: cat.name },
        update: { description: cat.description, isActive: true },
        create: { name: cat.name, description: cat.description, isActive: true },
      });
      console.log(`✅ Category verified/created: "${cat.name}"`);
    }

    const allCategories = await tx.category.findMany();
    const categoryMap = new Map(allCategories.map((c) => [c.name, c.id]));

    // 2. Upsert Products
    let createdCount = 0;
    let updatedCount = 0;

    for (const p of DATASET_PRODUCTS_TO_IMPORT) {
      const categoryId = categoryMap.get(p.categoryName);
      if (!categoryId) {
        throw new Error(`Category "${p.categoryName}" not found for product "${p.name}"`);
      }

      const existing = await tx.product.findUnique({
        where: { sku: p.sku },
      });

      if (!existing) {
        await tx.product.create({
          data: {
            name: p.name,
            sku: p.sku,
            categoryId,
            sellingPrice: p.sellingPrice,
            purchaseCost: p.purchaseCost,
            shelfLifeDays: p.shelfLifeDays,
            safetyStockKg: p.safetyStockKg,
            minStockKg: p.minStockKg,
            isActive: true,
          },
        });
        createdCount++;
        console.log(`✨ Created product: [${p.sku}] "${p.name}" (Category: ${p.categoryName})`);
      } else {
        await tx.product.update({
          where: { sku: p.sku },
          data: {
            name: p.name,
            categoryId,
            sellingPrice: p.sellingPrice,
            purchaseCost: p.purchaseCost,
            shelfLifeDays: p.shelfLifeDays,
            safetyStockKg: p.safetyStockKg,
            minStockKg: p.minStockKg,
            isActive: true,
          },
        });
        updatedCount++;
        console.log(`🔄 Updated existing product: [${p.sku}] "${p.name}"`);
      }
    }

    // 3. Append Audit Log
    const adminUser = await tx.user.findUnique({ where: { username: 'admin' } });
    if (adminUser) {
      await tx.auditLog.create({
        data: {
          actorId: adminUser.id,
          action: 'PRODUCT_CATALOG_SYNC',
          entity: 'Product',
          entityId: adminUser.id,
          newValuesJson: {
            description: 'Synchronized 13 missing ML dataset vegetables with PostgreSQL catalog',
            createdProductsCount: createdCount,
            updatedProductsCount: updatedCount,
            totalNewProducts: DATASET_PRODUCTS_TO_IMPORT.length,
          },
        },
      });
      console.log('✅ Appended AuditLog entry for catalog synchronization.');
    }
  });

  const finalProducts = await prisma.product.findMany({
    include: { category: true },
    orderBy: { sku: 'asc' },
  });

  console.log(`\n🎉 CATALOG SYNCHRONIZATION COMPLETE! Total products in DB: ${finalProducts.length}`);
  console.log('---------------------------------------------------------------------------------');
  for (const prod of finalProducts) {
    console.log(
      `SKU: ${prod.sku.padEnd(12)} | Name: ${prod.name.padEnd(18)} | Category: ${prod.category.name.padEnd(18)} | Cost: Rs. ${Number(prod.purchaseCost).toFixed(2).padStart(6)} | Price: Rs. ${Number(prod.sellingPrice).toFixed(2).padStart(6)} | ShelfLife: ${prod.shelfLifeDays}d`,
    );
  }
}

syncCatalog()
  .catch((e) => {
    console.error('❌ Synchronization error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
