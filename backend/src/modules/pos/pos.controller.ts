import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PosService } from './pos.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { CreateCheckoutDto } from './dto/create-checkout.dto.js';
import { CompletePaymentDto } from './dto/complete-payment.dto.js';
import { QuerySalesDto } from './dto/query-sales.dto.js';
import { QueryShiftDto } from './dto/query-shift.dto.js';

@Controller('pos')
@Roles(Role.ADMIN, Role.CASHIER)
export class PosController {
  constructor(private readonly posService: PosService) {}

  @Get('checkout/active')
  async getActiveCheckout(@CurrentUser('id') cashierId: string) {
    return this.posService.getOrCreateActiveCheckout(cashierId);
  }

  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  async getOrCreateActiveCheckout(
    @Body() dto: CreateCheckoutDto,
    @CurrentUser('id') cashierId: string,
  ) {
    return this.posService.getOrCreateActiveCheckout(cashierId, dto);
  }

  @Post('checkout/:id/items')
  @HttpCode(HttpStatus.CREATED)
  async addItemToCart(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddCartItemDto,
    @CurrentUser('id') cashierId: string,
    @CurrentUser('role') userRole: Role,
  ) {
    return this.posService.addItemToCart(id, dto, cashierId, userRole);
  }

  @Delete('checkout/:id/items/:itemId')
  @HttpCode(HttpStatus.OK)
  async removeItemFromCart(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @CurrentUser('id') cashierId: string,
    @CurrentUser('role') userRole: Role,
  ) {
    return this.posService.removeItemFromCart(id, itemId, cashierId, userRole);
  }

  @Post('checkout/:id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelCheckout(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') cashierId: string,
    @CurrentUser('role') userRole: Role,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.posService.cancelCheckout(id, cashierId, userRole, ipAddress, userAgent);
  }

  @Post('checkout/:id/pay')
  @HttpCode(HttpStatus.OK)
  async completePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompletePaymentDto,
    @CurrentUser('id') cashierId: string,
    @CurrentUser('role') userRole: Role,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.posService.completeCheckoutPayment(
      id,
      dto,
      cashierId,
      userRole,
      ipAddress,
      userAgent,
    );
  }

  @Get('sales')
  async getSales(
    @Query() query: QuerySalesDto,
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') currentUserRole: Role,
  ) {
    return this.posService.getSales(query, currentUserId, currentUserRole);
  }

  @Get('shift')
  async getShiftSummary(
    @Query() query: QueryShiftDto,
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') currentUserRole: Role,
  ) {
    return this.posService.getShiftSummary(query, currentUserId, currentUserRole);
  }

  @Get('sales/:id')
  async getSaleById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') currentUserId: string,
    @CurrentUser('role') currentUserRole: Role,
  ) {
    return this.posService.getSaleById(id, currentUserId, currentUserRole);
  }
}

