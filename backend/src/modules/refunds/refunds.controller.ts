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
import { RefundStatus, Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RefundsService } from './refunds.service.js';
import { CreateRefundDto, RejectRefundDto, CompleteRefundDto } from './dto/refund.dto.js';

@Controller('refunds')
export class RefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.CASHIER)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateRefundDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: Role,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.refundsService.create(dto, actorId, actorRole, ipAddress, userAgent);
  }

  @Get()
  @Roles(Role.ADMIN, Role.CASHIER)
  async findAll(
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: Role,
    @Query('status') status?: RefundStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit, 10))) : 50;
    return this.refundsService.findAll(actorId, actorRole, status, parsedPage, parsedLimit);
  }

  @Patch(':id/approve')
  @Roles(Role.ADMIN)
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.refundsService.approve(id, actorId, ipAddress, userAgent);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN)
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectRefundDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.refundsService.reject(id, actorId, dto.note, ipAddress, userAgent);
  }

  @Patch(':id/complete')
  @Roles(Role.ADMIN, Role.CASHIER)
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteRefundDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: Role,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.refundsService.complete(
      id,
      dto.refundMethod,
      actorId,
      actorRole,
      ipAddress,
      userAgent,
    );
  }
}
