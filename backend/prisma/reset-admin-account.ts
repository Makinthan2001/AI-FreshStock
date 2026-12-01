import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const TARGET_ADMIN_EMAIL = process.env.RESET_ADMIN_EMAIL || 'admin@gmail.com';
const TARGET_ADMIN_PASSWORD = process.env.RESET_ADMIN_PASSWORD;
if (!TARGET_ADMIN_PASSWORD) {
  throw new Error('RESET_ADMIN_PASSWORD environment variable is required');
}

async function main() {
  console.log('Inspecting users and foreign-key dependencies...');

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      _count: {
        select: {
          sessions: true,
          priceHistories: true,
          purchaseOrders: true,
          weighingLabels: true,
          sales: true,
          refundsRequested: true,
          refundsApproved: true,
          wastageRecords: true,
          forecastRuns: true,
          strategySimulations: true,
          inventoryMovements: true,
          auditLogs: true,
        },
      },
    },
  });

  for (const u of users) {
    console.log(`User ${u.username} (${u.role}, active=${u.isActive}):`, u._count);
  }

  const passwordHash = await argon2.hash(TARGET_ADMIN_PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  // 1. Upsert or rename primary admin account to admin@gmail.com
  const existingTarget = users.find((u) => u.username === TARGET_ADMIN_EMAIL);
  const legacyAdmin = users.find((u) => u.username === 'admin');

  let adminRecord;
  if (existingTarget) {
    adminRecord = await prisma.user.update({
      where: { id: existingTarget.id },
      data: {
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
    console.log(`Updated existing ${TARGET_ADMIN_EMAIL} (${adminRecord.id})`);
  } else if (legacyAdmin) {
    adminRecord = await prisma.user.update({
      where: { id: legacyAdmin.id },
      data: {
        username: TARGET_ADMIN_EMAIL,
        passwordHash,
        role: Role.ADMIN,
        fullName: 'System Administrator',
        isActive: true,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
    console.log(`Migrated legacy 'admin' account (${adminRecord.id}) -> ${TARGET_ADMIN_EMAIL}`);
  } else {
    adminRecord = await prisma.user.create({
      data: {
        username: TARGET_ADMIN_EMAIL,
        passwordHash,
        role: Role.ADMIN,
        fullName: 'System Administrator',
        isActive: true,
        mustChangePassword: false,
      },
    });
    console.log(`Created new ${TARGET_ADMIN_EMAIL} (${adminRecord.id})`);
  }

  // Clear existing sessions for admin so fresh login is tested cleanly
  await prisma.session.deleteMany({ where: { userId: adminRecord.id } });

  // 2. Remove or safely deactivate all other user accounts
  const otherUsers = await prisma.user.findMany({
    where: { id: { not: adminRecord.id } },
    include: {
      _count: {
        select: {
          priceHistories: true,
          purchaseOrders: true,
          weighingLabels: true,
          sales: true,
          refundsRequested: true,
          refundsApproved: true,
          wastageRecords: true,
          forecastRuns: true,
          strategySimulations: true,
          inventoryMovements: true,
          auditLogs: true,
        },
      },
    },
  });

  let deletedCount = 0;
  let deactivatedCount = 0;

  for (const other of otherUsers) {
    // Always terminate active sessions
    await prisma.session.deleteMany({ where: { userId: other.id } });

    const fkCount =
      other._count.priceHistories +
      other._count.purchaseOrders +
      other._count.weighingLabels +
      other._count.sales +
      other._count.refundsRequested +
      other._count.refundsApproved +
      other._count.wastageRecords +
      other._count.forecastRuns +
      other._count.strategySimulations +
      other._count.inventoryMovements +
      other._count.auditLogs;

    if (fkCount === 0) {
      await prisma.user.delete({ where: { id: other.id } });
      deletedCount++;
      console.log(`Deleted unused user ${other.username} (${other.id}) - 0 FK references.`);
    } else {
      await prisma.user.update({
        where: { id: other.id },
        data: {
          isActive: false,
          lockedUntil: new Date('2099-12-31T23:59:59.000Z'),
        },
      });
      deactivatedCount++;
      console.log(
        `Safely deactivated user ${other.username} (${other.id}) - preserved ${fkCount} historical/audit FK references.`,
      );
    }
  }

  console.log(
    `Summary: admin=${TARGET_ADMIN_EMAIL}, deleted=${deletedCount}, deactivated=${deactivatedCount}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
