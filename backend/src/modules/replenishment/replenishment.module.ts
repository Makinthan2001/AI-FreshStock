import { Module } from '@nestjs/common';
import { ReplenishmentController } from './replenishment.controller.js';
import { ReplenishmentService } from './replenishment.service.js';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { PurchasesModule } from '../purchases/purchases.module.js';
import { MLClientModule } from '../../lib/ml-client/ml-client.module.js';

@Module({
  imports: [PrismaModule, AuditModule, PurchasesModule, MLClientModule],
  controllers: [ReplenishmentController],
  providers: [ReplenishmentService],
  exports: [ReplenishmentService],
})
export class ReplenishmentModule {}
