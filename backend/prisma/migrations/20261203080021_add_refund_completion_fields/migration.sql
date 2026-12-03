-- AlterEnum
ALTER TYPE "RefundStatus" ADD VALUE 'REFUNDED';

-- AlterTable
ALTER TABLE "Refund" ADD COLUMN     "refundedAt" TIMESTAMPTZ,
ADD COLUMN     "refundedById" UUID,
ALTER COLUMN "status" SET DEFAULT 'REQUESTED';

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_refundedById_fkey" FOREIGN KEY ("refundedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
