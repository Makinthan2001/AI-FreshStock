import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { MLClientModule } from '../../lib/ml-client/ml-client.module.js';
import { ForecastsService } from './forecasts.service.js';
import { ForecastsController } from './forecasts.controller.js';

@Module({
  imports: [PrismaModule, AuditModule, MLClientModule],
  controllers: [ForecastsController],
  providers: [ForecastsService],
  exports: [ForecastsService],
})
export class ForecastsModule {}
