import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ChangePriceDto } from './dto/change-price.dto.js';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {}

  getUploadSignature() {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET')?.trim();

    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Cloudinary image upload is not configured on the server',
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'aifreshstock/products';
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash('sha1')
      .update(`${paramsToSign}${apiSecret}`)
      .digest('hex');

    return {
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature,
    };
  }

  async create(
    dto: CreateProductDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const trimmedName = dto.name.trim();
    const upperSku = dto.sku.trim().toUpperCase();

    // Verify category exists and is active
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new NotFoundException(`Category with ID ${dto.categoryId} not found`);
    }
    if (!category.isActive) {
      throw new BadRequestException(`Cannot assign inactive category "${category.name}" to product`);
    }

    // Check unique name and sku
    const [existingName, existingSku] = await Promise.all([
      this.prisma.product.findUnique({ where: { name: trimmedName } }),
      this.prisma.product.findUnique({ where: { sku: upperSku } }),
    ]);

    if (existingName) {
      throw new ConflictException(`Product with name "${trimmedName}" already exists`);
    }
    if (existingSku) {
      throw new ConflictException(`Product with SKU "${upperSku}" already exists`);
    }

    const sellingPriceDec = new Prisma.Decimal(dto.sellingPrice);
    const purchaseCostDec = new Prisma.Decimal(dto.purchaseCost);

    const result = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: trimmedName,
          sku: upperSku,
          categoryId: dto.categoryId,
          sellingPrice: sellingPriceDec,
          purchaseCost: purchaseCostDec,
          shelfLifeDays: dto.shelfLifeDays,
          safetyStockKg: dto.safetyStockKg ? new Prisma.Decimal(dto.safetyStockKg) : new Prisma.Decimal(0),
          minStockKg: dto.minStockKg ? new Prisma.Decimal(dto.minStockKg) : new Prisma.Decimal(0),
          imageUrl: dto.imageUrl?.trim() || null,
          isActive: true,
        },
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      });

      // Create initial PriceHistory row
      const priceHistory = await tx.priceHistory.create({
        data: {
          productId: product.id,
          oldSellingPrice: new Prisma.Decimal(0),
          newSellingPrice: sellingPriceDec,
          oldPurchaseCost: new Prisma.Decimal(0),
          newPurchaseCost: purchaseCostDec,
          reason: 'Initial pricing on product creation',
          changedById: actorId,
        },
      });

      return { product, priceHistory };
    });

    await this.auditService.record({
      actorId,
      action: 'PRODUCT_CREATE',
      entity: 'Product',
      entityId: result.product.id,
      newValues: {
        name: result.product.name,
        sku: result.product.sku,
        categoryId: result.product.categoryId,
        sellingPrice: result.product.sellingPrice.toString(),
        purchaseCost: result.product.purchaseCost.toString(),
      },
      ipAddress,
      userAgent,
    });

    return result.product;
  }

  async findAll(
    userRole: Role,
    isActive?: boolean,
    categoryId?: string,
    search?: string,
    page = 1,
    limit = 50,
  ) {
    const skip = (page - 1) * limit;
    const where: any = {};

    // WEIGHER role can ONLY see active products
    if (userRole === Role.WEIGHER) {
      where.isActive = true;
    } else if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { sku: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, userRole: Role) {
    const where: any = { id };
    if (userRole === Role.WEIGHER) {
      where.isActive = true;
    }

    const product = await this.prisma.product.findFirst({
      where,
      include: {
        category: {
          select: { id: true, name: true, description: true },
        },
        priceHistories: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            changedBy: {
              select: { id: true, fullName: true, username: true, role: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    return product;
  }

  async update(
    id: string,
    dto: UpdateProductDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const updateData: any = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName !== existing.name) {
        const conflict = await this.prisma.product.findUnique({
          where: { name: trimmedName },
        });
        if (conflict) {
          throw new ConflictException(`Product with name "${trimmedName}" already exists`);
        }
        updateData.name = trimmedName;
      }
    }

    if (dto.sku !== undefined) {
      const upperSku = dto.sku.trim().toUpperCase();
      if (upperSku !== existing.sku) {
        const conflict = await this.prisma.product.findUnique({
          where: { sku: upperSku },
        });
        if (conflict) {
          throw new ConflictException(`Product with SKU "${upperSku}" already exists`);
        }
        updateData.sku = upperSku;
      }
    }

    if (dto.categoryId !== undefined && dto.categoryId !== existing.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new NotFoundException(`Category with ID ${dto.categoryId} not found`);
      }
      if (!category.isActive) {
        throw new BadRequestException(`Cannot reassign to inactive category "${category.name}"`);
      }
      updateData.categoryId = dto.categoryId;
    }

    if (dto.shelfLifeDays !== undefined) {
      updateData.shelfLifeDays = dto.shelfLifeDays;
    }
    if (dto.safetyStockKg !== undefined) {
      updateData.safetyStockKg = new Prisma.Decimal(dto.safetyStockKg);
    }
    if (dto.minStockKg !== undefined) {
      updateData.minStockKg = new Prisma.Decimal(dto.minStockKg);
    }
    if (dto.imageUrl !== undefined) {
      updateData.imageUrl = dto.imageUrl?.trim() || null;
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: updateData,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.record({
      actorId,
      action: 'PRODUCT_UPDATE',
      entity: 'Product',
      entityId: id,
      oldValues: {
        name: existing.name,
        sku: existing.sku,
        categoryId: existing.categoryId,
        shelfLifeDays: existing.shelfLifeDays,
      },
      newValues: updateData,
      ipAddress,
      userAgent,
    });

    return updated;
  }

  /**
   * Dedicated endpoint for revising selling price or purchase cost.
   * Atomically updates Product and appends an immutable PriceHistory entry.
   */
  async changePrice(
    id: string,
    dto: ChangePriceDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (dto.sellingPrice === undefined && dto.purchaseCost === undefined) {
      throw new BadRequestException('At least one of sellingPrice or purchaseCost must be specified');
    }

    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const oldSellingPrice = existing.sellingPrice;
    const oldPurchaseCost = existing.purchaseCost;

    const newSellingPrice =
      dto.sellingPrice !== undefined
        ? new Prisma.Decimal(dto.sellingPrice)
        : oldSellingPrice;

    const newPurchaseCost =
      dto.purchaseCost !== undefined
        ? new Prisma.Decimal(dto.purchaseCost)
        : oldPurchaseCost;

    const isPriceChanged =
      !newSellingPrice.equals(oldSellingPrice) ||
      !newPurchaseCost.equals(oldPurchaseCost);

    if (!isPriceChanged) {
      throw new BadRequestException('New prices must differ from existing product prices');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          sellingPrice: newSellingPrice,
          purchaseCost: newPurchaseCost,
        },
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      });

      const priceHistory = await tx.priceHistory.create({
        data: {
          productId: id,
          oldSellingPrice,
          newSellingPrice,
          oldPurchaseCost,
          newPurchaseCost,
          reason: dto.reason.trim(),
          changedById: actorId,
        },
        include: {
          changedBy: {
            select: { id: true, fullName: true, username: true, role: true },
          },
        },
      });

      return { product, priceHistory };
    });

    await this.auditService.record({
      actorId,
      action: 'PRODUCT_PRICE_CHANGE',
      entity: 'Product',
      entityId: id,
      oldValues: {
        sellingPrice: oldSellingPrice.toString(),
        purchaseCost: oldPurchaseCost.toString(),
      },
      newValues: {
        sellingPrice: newSellingPrice.toString(),
        purchaseCost: newPurchaseCost.toString(),
        reason: dto.reason.trim(),
      },
      ipAddress,
      userAgent,
    });

    return result;
  }

  async getPriceHistory(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, name: true, sku: true },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const history = await this.prisma.priceHistory.findMany({
      where: { productId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        changedBy: {
          select: { id: true, fullName: true, username: true, role: true },
        },
      },
    });

    return {
      product,
      history,
    };
  }

  async toggleActive(
    id: string,
    isActive: boolean,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: { isActive },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.record({
      actorId,
      action: isActive ? 'PRODUCT_ACTIVATE' : 'PRODUCT_DEACTIVATE',
      entity: 'Product',
      entityId: id,
      oldValues: { isActive: existing.isActive },
      newValues: { isActive: updated.isActive },
      ipAddress,
      userAgent,
    });

    return updated;
  }
}

