import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { ReplenishmentService } from './replenishment.service.js';
import { GenerateRecommendationsDto } from './dto/generate-recommendations.dto.js';
import { QueryRecommendationsDto } from './dto/query-recommendations.dto.js';
import { UpdateRecommendationStatusDto } from './dto/update-recommendation-status.dto.js';
import { ConvertRecommendationToPoDto } from './dto/convert-to-po.dto.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@Controller('replenishment')
export class ReplenishmentController {
  constructor(private readonly replenishmentService: ReplenishmentService) {}

  @Post('generate')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async generate(
    @Body() dto: GenerateRecommendationsDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.replenishmentService.generateRecommendations(
      dto,
      actorId,
      ipAddress,
      userAgent,
    );
  }

  @Get('recommendations')
  @Roles(Role.ADMIN)
  async findAll(@Query() query: QueryRecommendationsDto) {
    return this.replenishmentService.findAll(query);
  }

  @Get('recommendations/:id')
  @Roles(Role.ADMIN)
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.replenishmentService.findOne(id);
  }

  @Patch('recommendations/:id/status')
  @Roles(Role.ADMIN)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRecommendationStatusDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.replenishmentService.updateStatus(
      id,
      dto,
      actorId,
      ipAddress,
      userAgent,
    );
  }

  @Post('recommendations/:id/convert-to-po')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async convertToPo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertRecommendationToPoDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.replenishmentService.convertToPurchaseOrder(
      id,
      dto,
      actorId,
      ipAddress,
      userAgent,
    );
  }
}
