import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { MLClientModule } from '../../lib/ml-client/ml-client.module.js';
import { OpenAiModule } from '../../lib/openai/openai.module.js';
import { ForecastsService } from './forecasts.service.js';
import { ForecastExplainService } from './forecast-explain.service.js';
import { ForecastsController } from './forecasts.controller.js';

@Module({
  imports: [PrismaModule, AuditModule, MLClientModule, OpenAiModule],
  controllers: [ForecastsController],
  providers: [ForecastsService, ForecastExplainService],
  exports: [ForecastsService, ForecastExplainService],
})
export class ForecastsModule {}
