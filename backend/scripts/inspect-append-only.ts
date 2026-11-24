import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const ph = await prisma.priceHistory.findMany({ take: 5 });
  console.log('PriceHistory sample:', ph);
  const im = await prisma.inventoryMovement.findMany({ take: 5 });
  console.log('InventoryMovement sample:', im);
  const al = await prisma.auditLog.findMany({ take: 5 });
  console.log('AuditLog sample:', al);
}

main().finally(() => prisma.$disconnect());
