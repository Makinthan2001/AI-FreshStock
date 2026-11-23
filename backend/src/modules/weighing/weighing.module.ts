import { Module } from '@nestjs/common';
import { WeighingController } from './weighing.controller.js';
import { WeighingService } from './weighing.service.js';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [WeighingController],
  providers: [WeighingService],
  exports: [WeighingService],
})
export class WeighingModule {}

