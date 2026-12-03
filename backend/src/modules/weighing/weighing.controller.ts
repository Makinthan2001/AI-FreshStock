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
import { LabelStatus, Role } from '@prisma/client';
import { WeighingService } from './weighing.service.js';
import { GenerateLabelDto } from './dto/generate-label.dto.js';
import { VoidLabelDto } from './dto/void-label.dto.js';
import { ReprintLabelDto } from './dto/reprint-label.dto.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@Controller('weighing')
export class WeighingController {
  constructor(private readonly weighingService: WeighingService) {}

  @Get('products')
  @Roles(Role.ADMIN, Role.WEIGHER)
  async getWeighableProducts() {
    return this.weighingService.getWeighableProducts();
  }

  @Post('labels')
  @Roles(Role.ADMIN, Role.WEIGHER)
  @HttpCode(HttpStatus.CREATED)
  async generateLabel(
    @Body() dto: GenerateLabelDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.weighingService.generateLabel(dto, actorId, ipAddress, userAgent);
  }

  @Get('labels')
  @Roles(Role.ADMIN, Role.WEIGHER)
  async getLabels(
    @CurrentUser('role') userRole: Role,
    @CurrentUser('id') currentUserId: string,
    @Query('status') status?: LabelStatus,
    @Query('productId') productId?: string,
    @Query('createdById') createdById?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit
      ? Math.min(100, Math.max(1, parseInt(limit, 10)))
      : 50;

    return this.weighingService.getLabels({
      userRole,
      currentUserId,
      status,
      productId,
      createdById,
      startDate,
      endDate,
      page: parsedPage,
      limit: parsedLimit,
    });
  }

  @Get('labels/code/:code')
  @Roles(Role.ADMIN, Role.WEIGHER, Role.CASHIER)
  async getLabelByCode(@Param('code') code: string) {
    return this.weighingService.getLabelByCode(code);
  }

  @Get('labels/:id')
  @Roles(Role.ADMIN, Role.WEIGHER, Role.CASHIER)
  async getLabelById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') userRole: Role,
  ) {
    return this.weighingService.getLabelById(id, currentUserId, userRole);
  }

  @Post('labels/:id/reprint')
  @Roles(Role.ADMIN, Role.WEIGHER)
  @HttpCode(HttpStatus.OK)
  async reprintLabel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReprintLabelDto,
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') userRole: Role,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.weighingService.reprintLabel(
      id,
      dto,
      currentUserId,
      userRole,
      ipAddress,
      userAgent,
    );
  }

  @Patch('labels/:id/void')
  @Roles(Role.ADMIN)
  async voidLabel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidLabelDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.weighingService.voidLabel(id, dto, actorId, ipAddress, userAgent);
  }

  @Get('activity')
  @Roles(Role.ADMIN, Role.WEIGHER)
  async getActivitySummary(
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') userRole: Role,
  ) {
    return this.weighingService.getActivitySummary(currentUserId, userRole);
  }
}

