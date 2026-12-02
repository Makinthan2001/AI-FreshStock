import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { ForecastsService } from './forecasts.service.js';
import { ForecastExplainService } from './forecast-explain.service.js';
import { RunForecastDto } from './dto/run-forecast.dto.js';
import { QueryForecastDto } from './dto/query-forecast.dto.js';
import { ExplainForecastDto } from './dto/explain-forecast.dto.js';

@Controller('forecasts')
@UseGuards(RolesGuard)
export class ForecastsController {
  constructor(
    private readonly forecastsService: ForecastsService,
    private readonly forecastExplainService: ForecastExplainService,
  ) {}

  @Post('run')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  async runForecast(
    @Body() dto: RunForecastDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Req() req: Request,
  ) {
    const userAgent = req.headers['user-agent'];
    return this.forecastsService.runDayAheadForecast(dto, actorId, ip, userAgent);
  }

  @Get('latest')
  @Roles(Role.ADMIN)
  async getLatestForecast() {
    return this.forecastsService.getLatestForecastRun();
  }

  @Get('runs')
  @Roles(Role.ADMIN)
  async getForecastRuns(@Query() query: QueryForecastDto) {
    return this.forecastsService.getForecastRuns(query);
  }

  @Get('evaluation')
  @Roles(Role.ADMIN)
  async getEvaluationMetrics() {
    return this.forecastsService.getEvaluationReport();
  }

  @Get('explain/global')
  @Roles(Role.ADMIN)
  async getGlobalExplainability() {
    return this.forecastsService.getGlobalExplainability();
  }

  @Post(':runId/explain')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  async explainRunProductForecast(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: ExplainForecastDto,
  ) {
    return this.forecastExplainService.explainRunProduct(runId, dto.productId);
  }

  @Get('explain/:productId')
  @Roles(Role.ADMIN)
  async explainProductForecast(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query('targetDate') targetDate?: string,
  ) {
    return this.forecastsService.explainProductForecast(productId, targetDate);
  }
}
