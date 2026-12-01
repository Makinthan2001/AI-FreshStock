import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { RefundsController } from './refunds.controller.js';
import { RefundsService } from './refunds.service.js';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [RefundsController],
  providers: [RefundsService],
  exports: [RefundsService],
})
export class RefundsModule {}
