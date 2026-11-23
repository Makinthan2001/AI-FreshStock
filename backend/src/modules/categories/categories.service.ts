import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    dto: CreateCategoryDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const trimmedName = dto.name.trim();

    const existing = await this.prisma.category.findUnique({
      where: { name: trimmedName },
    });

    if (existing) {
      throw new ConflictException(`Category "${trimmedName}" already exists`);
    }

    const category = await this.prisma.category.create({
      data: {
        name: trimmedName,
        description: dto.description?.trim() || null,
        isActive: true,
      },
    });

    await this.auditService.record({
      actorId,
      action: 'CATEGORY_CREATE',
      entity: 'Category',
      entityId: category.id,
      newValues: { name: category.name, description: category.description },
      ipAddress,
      userAgent,
    });

    return category;
  }

  async findAll(isActive?: boolean, search?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where: any = {};

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.category.count({ where }),
      this.prisma.category.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { products: true },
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

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }

    return category;
  }

  async update(
    id: string,
    dto: UpdateCategoryDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.findOne(id);

    const updateData: any = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName !== existing.name) {
        const nameConflict = await this.prisma.category.findUnique({
          where: { name: trimmedName },
        });
        if (nameConflict) {
          throw new ConflictException(`Category "${trimmedName}" already exists`);
        }
        updateData.name = trimmedName;
      }
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description.trim() || null;
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: updateData,
    });

    await this.auditService.record({
      actorId,
      action: 'CATEGORY_UPDATE',
      entity: 'Category',
      entityId: id,
      oldValues: { name: existing.name, description: existing.description },
      newValues: updateData,
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async toggleActive(
    id: string,
    isActive: boolean,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.findOne(id);

    // FR-019: Cannot deactivate category with active products
    if (!isActive) {
      const activeProductsCount = await this.prisma.product.count({
        where: { categoryId: id, isActive: true },
      });

      if (activeProductsCount > 0) {
        throw new ConflictException(
          `Cannot deactivate category "${existing.name}" because it contains ${activeProductsCount} active product(s). Reassign or deactivate those products first.`,
        );
      }
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: { isActive },
    });

    await this.auditService.record({
      actorId,
      action: isActive ? 'CATEGORY_ACTIVATE' : 'CATEGORY_DEACTIVATE',
      entity: 'Category',
      entityId: id,
      oldValues: { isActive: existing.isActive },
      newValues: { isActive: updated.isActive },
      ipAddress,
      userAgent,
    });

    return updated;
  }
}

