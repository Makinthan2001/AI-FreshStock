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
  const latest = await prisma.forecastRun.findFirst({
    orderBy: { runDate: 'desc' },
    include: {
      results: {
        include: {
          product: {
            select: { id: true, name: true, sku: true, sellingPrice: true },
          },
        },
      },
      triggeredBy: { select: { username: true } },
    },
  });

  console.log('Latest Forecast Run:');
  console.log('ID:', latest?.id);
  console.log('Model:', latest?.modelVersion);
  console.log('RunDate:', latest?.runDate);
  console.log('Results count:', latest?.results.length);
  console.log('Results:');
  for (const r of latest?.results || []) {
    console.log(`- ${r.product.sku}: ${r.product.name} -> Predicted: ${r.forecastedQtyKg} kg (Confidence: [${r.lowerBoundKg}, ${r.upperBoundKg}])`);
  }
}

main().finally(() => prisma.$disconnect());
