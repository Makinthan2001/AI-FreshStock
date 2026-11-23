import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    dto: CreateSupplierDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const trimmedName = dto.name.trim();
    const upperCode = dto.code.trim().toUpperCase();

    const [existingName, existingCode] = await Promise.all([
      this.prisma.supplier.findUnique({ where: { name: trimmedName } }),
      this.prisma.supplier.findUnique({ where: { code: upperCode } }),
    ]);

    if (existingName) {
      throw new ConflictException(`Supplier with name "${trimmedName}" already exists`);
    }
    if (existingCode) {
      throw new ConflictException(`Supplier with code "${upperCode}" already exists`);
    }

    const supplier = await this.prisma.supplier.create({
      data: {
        name: trimmedName,
        code: upperCode,
        contactPerson: dto.contactPerson?.trim() || null,
        email: dto.email?.trim() || null,
        phone: dto.phone?.trim() || null,
        leadTimeDays: dto.leadTimeDays,
        isActive: true,
      },
    });

    await this.auditService.record({
      actorId,
      action: 'SUPPLIER_CREATE',
      entity: 'Supplier',
      entityId: supplier.id,
      newValues: {
        name: supplier.name,
        code: supplier.code,
        leadTimeDays: supplier.leadTimeDays,
      },
      ipAddress,
      userAgent,
    });

    return supplier;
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
        { code: { contains: search.trim(), mode: 'insensitive' } },
        { contactPerson: { contains: search.trim(), mode: 'insensitive' } },
        { email: { contains: search.trim(), mode: 'insensitive' } },
        { phone: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.supplier.count({ where }),
      this.prisma.supplier.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { purchaseOrders: true },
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
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        _count: {
          select: { purchaseOrders: true },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundException(`Supplier with ID ${id} not found`);
    }

    return supplier;
  }

  async update(
    id: string,
    dto: UpdateSupplierDto,
    actorId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existing = await this.findOne(id);
    const updateData: any = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName !== existing.name) {
        const conflict = await this.prisma.supplier.findUnique({
          where: { name: trimmedName },
        });
        if (conflict) {
          throw new ConflictException(`Supplier with name "${trimmedName}" already exists`);
        }
        updateData.name = trimmedName;
      }
    }

    if (dto.code !== undefined) {
      const upperCode = dto.code.trim().toUpperCase();
      if (upperCode !== existing.code) {
        const conflict = await this.prisma.supplier.findUnique({
          where: { code: upperCode },
        });
        if (conflict) {
          throw new ConflictException(`Supplier with code "${upperCode}" already exists`);
        }
        updateData.code = upperCode;
      }
    }

    if (dto.contactPerson !== undefined) {
      updateData.contactPerson = dto.contactPerson?.trim() || null;
    }
    if (dto.email !== undefined) {
      updateData.email = dto.email?.trim() || null;
    }
    if (dto.phone !== undefined) {
      updateData.phone = dto.phone?.trim() || null;
    }
    if (dto.leadTimeDays !== undefined) {
      updateData.leadTimeDays = dto.leadTimeDays;
    }

    const updated = await this.prisma.supplier.update({
      where: { id },
      data: updateData,
    });

    await this.auditService.record({
      actorId,
      action: 'SUPPLIER_UPDATE',
      entity: 'Supplier',
      entityId: id,
      oldValues: {
        name: existing.name,
        code: existing.code,
        leadTimeDays: existing.leadTimeDays,
      },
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

    const updated = await this.prisma.supplier.update({
      where: { id },
      data: { isActive },
    });

    await this.auditService.record({
      actorId,
      action: isActive ? 'SUPPLIER_ACTIVATE' : 'SUPPLIER_DEACTIVATE',
      entity: 'Supplier',
      entityId: id,
      oldValues: { isActive: existing.isActive },
      newValues: { isActive: updated.isActive },
      ipAddress,
      userAgent,
    });

    return updated;
  }
}

