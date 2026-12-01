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
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ChangePriceDto } from './dto/change-price.dto.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ToggleActiveDto } from '../users/dto/toggle-active.dto.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post('upload-signature')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  getUploadSignature() {
    return this.productsService.getUploadSignature();
  }

  @Post()
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateProductDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.productsService.create(dto, actorId, ipAddress, userAgent);
  }

  @Get()
  @Roles(Role.ADMIN, Role.WEIGHER)
  async findAll(
    @CurrentUser('role') userRole: Role,
    @Query('isActive') isActive?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedIsActive =
      isActive === 'true' ? true : isActive === 'false' ? false : undefined;
    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit
      ? Math.min(100, Math.max(1, parseInt(limit, 10)))
      : 50;

    return this.productsService.findAll(
      userRole,
      parsedIsActive,
      categoryId,
      search,
      parsedPage,
      parsedLimit,
    );
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.WEIGHER)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('role') userRole: Role,
  ) {
    return this.productsService.findOne(id, userRole);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.productsService.update(id, dto, actorId, ipAddress, userAgent);
  }

  @Patch(':id/price')
  @Roles(Role.ADMIN)
  async changePrice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangePriceDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.productsService.changePrice(id, dto, actorId, ipAddress, userAgent);
  }

  @Get(':id/price-history')
  @Roles(Role.ADMIN)
  async getPriceHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.getPriceHistory(id);
  }

  @Patch(':id/active')
  @Roles(Role.ADMIN)
  async toggleActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleActiveDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.productsService.toggleActive(
      id,
      dto.isActive,
      actorId,
      ipAddress,
      userAgent,
    );
  }
}

