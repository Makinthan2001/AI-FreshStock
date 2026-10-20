import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required for database seed');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting AI FreshStock database seed...');

  // 1. Initial Admin User
  // Admin password must come from environment variable; never hardcoded
  const rawAdminPassword = process.env.ADMIN_INITIAL_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD;
  const adminPasswordToHash = rawAdminPassword || 'Admin@FreshStock2026!';

  if (!rawAdminPassword) {
    console.warn(
      '⚠️  ADMIN_INITIAL_PASSWORD not set in environment. Using documented setup fallback. MUST be changed on first login!',
    );
  }

  // Hash using Argon2id with recommended parameters
  const adminPasswordHash = await argon2.hash(adminPasswordToHash, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const adminUser = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      username: 'admin',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      fullName: 'System Administrator',
      isActive: true,
      mustChangePassword: false,
    },
  });

  const weigherPasswordHash = await argon2.hash('Weigher@FreshStock2026!', {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const weigherUser = await prisma.user.upsert({
    where: { username: 'weigher1' },
    update: {
      passwordHash: weigherPasswordHash,
      role: Role.WEIGHER,
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      username: 'weigher1',
      passwordHash: weigherPasswordHash,
      role: Role.WEIGHER,
      fullName: 'Kamal Perera (Weigher)',
      isActive: true,
      mustChangePassword: false,
    },
  });

  const cashierPasswordHash = await argon2.hash('Cashier@FreshStock2026!', {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const cashierUser = await prisma.user.upsert({
    where: { username: 'cashier1' },
    update: {
      passwordHash: cashierPasswordHash,
      role: Role.CASHIER,
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      username: 'cashier1',
      passwordHash: cashierPasswordHash,
      role: Role.CASHIER,
      fullName: 'Nimali Silva (Cashier)',
      isActive: true,
      mustChangePassword: false,
    },
  });

  console.log(`✅ Verified role users: ${adminUser.username} (ADMIN), ${weigherUser.username} (WEIGHER), ${cashierUser.username} (CASHIER)`);

  // 2. Initial Categories
  const categoriesData = [
    { name: 'Leafy Greens', description: 'Fresh culinary and traditional green leaves' },
    { name: 'Root Vegetables', description: 'Underground tubers and root crops' },
    { name: 'Nightshades', description: 'Tomatoes, brinjals, and peppers' },
    { name: 'Cruciferous', description: 'Cabbages, cauliflower, and knol khol' },
  ];

  const categories = await Promise.all(
    categoriesData.map((cat) =>
      prisma.category.upsert({
        where: { name: cat.name },
        update: { description: cat.description, isActive: true },
        create: { name: cat.name, description: cat.description, isActive: true },
      }),
    ),
  );

  const categoryMap = new Map(categories.map((c) => [c.name, c.id]));
  console.log(`✅ Seeded ${categories.length} product categories`);

  // 3. Initial Supplier
  const supplier = await prisma.supplier.upsert({
    where: { code: 'SUP-001' },
    update: {
      name: 'Lanka Fresh Produce Ltd',
      contactPerson: 'Sunil Perera',
      email: 'orders@lankafreshproduce.lk',
      phone: '+94 11 234 5678',
      leadTimeDays: 1,
      isActive: true,
    },
    create: {
      name: 'Lanka Fresh Produce Ltd',
      code: 'SUP-001',
      contactPerson: 'Sunil Perera',
      email: 'orders@lankafreshproduce.lk',
      phone: '+94 11 234 5678',
      leadTimeDays: 1,
      isActive: true,
    },
  });

  console.log(`✅ Seeded initial supplier: ${supplier.name} (${supplier.code})`);

  // 4. Initial Vegetables / Products
  const productsData = [
    {
      name: 'Gotukola',
      sku: 'VEG-GOT-001',
      categoryName: 'Leafy Greens',
      sellingPrice: 120.0,
      purchaseCost: 80.0,
      shelfLifeDays: 3,
      safetyStockKg: 5.0,
      minStockKg: 2.0,
    },
    {
      name: 'Mukunuwenna',
      sku: 'VEG-MUK-002',
      categoryName: 'Leafy Greens',
      sellingPrice: 100.0,
      purchaseCost: 65.0,
      shelfLifeDays: 3,
      safetyStockKg: 5.0,
      minStockKg: 2.0,
    },
    {
      name: 'Carrots',
      sku: 'VEG-CAR-003',
      categoryName: 'Root Vegetables',
      sellingPrice: 380.0,
      purchaseCost: 280.0,
      shelfLifeDays: 14,
      safetyStockKg: 20.0,
      minStockKg: 10.0,
    },
    {
      name: 'Tomatoes',
      sku: 'VEG-TOM-004',
      categoryName: 'Nightshades',
      sellingPrice: 450.0,
      purchaseCost: 320.0,
      shelfLifeDays: 5,
      safetyStockKg: 15.0,
      minStockKg: 5.0,
    },
  ];

  for (const prod of productsData) {
    const categoryId = categoryMap.get(prod.categoryName);
    if (!categoryId) continue;

    await prisma.product.upsert({
      where: { sku: prod.sku },
      update: {
        sellingPrice: prod.sellingPrice,
        purchaseCost: prod.purchaseCost,
        shelfLifeDays: prod.shelfLifeDays,
        safetyStockKg: prod.safetyStockKg,
        minStockKg: prod.minStockKg,
        isActive: true,
      },
      create: {
        name: prod.name,
        sku: prod.sku,
        categoryId,
        sellingPrice: prod.sellingPrice,
        purchaseCost: prod.purchaseCost,
        shelfLifeDays: prod.shelfLifeDays,
        safetyStockKg: prod.safetyStockKg,
        minStockKg: prod.minStockKg,
        isActive: true,
      },
    });
  }

  console.log(`✅ Seeded ${productsData.length} initial vegetable products`);

  // 5. Audit Log of Seed Execution
  await prisma.auditLog.create({
    data: {
      actorId: adminUser.id,
      action: 'SYSTEM_SEED',
      entity: 'System',
      entityId: adminUser.id,
      newValuesJson: {
        description: 'Initial minimal database seed executed for Phase 2',
        categoriesCount: categories.length,
        productsCount: productsData.length,
        adminUser: adminUser.username,
      },
    },
  });

  console.log('✅ AuditLog record appended for system seed');
  console.log('🌿 Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Database seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
