import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';
import { AssistantRetrievalService } from './assistant-retrieval.service.js';
import { PrismaModule } from '../../lib/prisma/prisma.module.js';
import { OpenAiModule } from '../../lib/openai/openai.module.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [PrismaModule, OpenAiModule, AuditModule],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantRetrievalService],
  exports: [AssistantService],
})
export class AssistantModule {}
