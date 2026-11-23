import {
  Body,
  Controller,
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
import { MovementType, Role } from '@prisma/client';
import { InventoryService } from './inventory.service.js';
import { FefoService } from './fefo.service.js';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto.js';
import { FefoPreviewDto } from './dto/fefo-preview.dto.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
    private readonly fefoService: FefoService,
  ) {}

  @Get('stock')
  @Roles(Role.ADMIN)
  async getStockOnHand(
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('lowStockOnly') lowStockOnly?: string,
  ) {
    const isLowStock = lowStockOnly === 'true';
    return this.inventoryService.getStockOnHand(categoryId, search, isLowStock);
  }

  @Get('batches')
  @Roles(Role.ADMIN)
  async getBatches(
    @Query('productId') productId?: string,
    @Query('status') status?: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit
      ? Math.min(100, Math.max(1, parseInt(limit, 10)))
      : 50;
    return this.inventoryService.getBatches({
      productId,
      status,
      page: parsedPage,
      limit: parsedLimit,
    });
  }

  @Get('batches/:id')
  @Roles(Role.ADMIN)
  async getBatchById(@Param('id', ParseUUIDPipe) id: string) {
    return this.inventoryService.getBatchById(id);
  }

  @Get('movements')
  @Roles(Role.ADMIN)
  async getMovements(
    @Query('productId') productId?: string,
    @Query('movementType') movementType?: MovementType,
    @Query('batchId') batchId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit
      ? Math.min(100, Math.max(1, parseInt(limit, 10)))
      : 50;
    return this.inventoryService.getMovements({
      productId,
      movementType,
      batchId,
      page: parsedPage,
      limit: parsedLimit,
    });
  }

  @Post('adjust')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async adjustStock(
    @Body() dto: StockAdjustmentDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.inventoryService.adjustStock(dto, actorId, ipAddress, userAgent);
  }

  @Get('reconciliation')
  @Roles(Role.ADMIN)
  async getReconciliation(@Query('productId') productId?: string) {
    return this.inventoryService.getReconciliation(productId);
  }

  @Post('fefo/preview')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async previewFefo(@Body() dto: FefoPreviewDto) {
    return this.fefoService.previewFefo(dto.productId, dto.quantityKg);
  }
}

