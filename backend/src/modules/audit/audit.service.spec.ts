import { describe, it, expect, beforeEach, vi } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AuditService } from './audit.service.js';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto.js';

describe('AuditService - Server-Side Pagination', () => {
  let service: AuditService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      auditLog: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
    };
    service = new AuditService(mockPrisma as unknown as PrismaService);
  });

  it('uses default page=1, limit=15, deterministic ordering (createdAt DESC, id DESC), and returns pagination meta', async () => {
    const sample15 = Array.from({ length: 15 }, (_, idx) => ({
      id: `log-${idx + 1}`,
      action: 'AUTH_LOGIN_SUCCESS',
      entity: 'User',
      createdAt: new Date(`2026-12-03T10:00:${String(idx).padStart(2, '0')}Z`),
    }));
    mockPrisma.auditLog.findMany.mockResolvedValueOnce(sample15);
    mockPrisma.auditLog.count.mockResolvedValueOnce(35);

    const res = await service.getAuditLogs({});

    expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 15,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(res.items).toHaveLength(15);
    expect(res.meta).toEqual({
      page: 1,
      limit: 15,
      total: 35,
      totalPages: 3,
    });
  });

  it('computes skip/take accurately for page 2 and partial last page 3', async () => {
    mockPrisma.auditLog.findMany.mockResolvedValueOnce([{ id: 'log-16' }]);
    mockPrisma.auditLog.count.mockResolvedValueOnce(35);

    const page2 = await service.getAuditLogs({ page: 2, limit: 15 });
    expect(mockPrisma.auditLog.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 15, take: 15 }),
    );
    expect(page2.meta).toEqual({ page: 2, limit: 15, total: 35, totalPages: 3 });

    mockPrisma.auditLog.findMany.mockResolvedValueOnce([
      { id: 'log-31' },
      { id: 'log-32' },
      { id: 'log-33' },
      { id: 'log-34' },
      { id: 'log-35' },
    ]);
    mockPrisma.auditLog.count.mockResolvedValueOnce(35);

    const page3 = await service.getAuditLogs({ page: 3, limit: 15 });
    expect(mockPrisma.auditLog.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 30, take: 15 }),
    );
    expect(page3.items).toHaveLength(5);
    expect(page3.meta).toEqual({ page: 3, limit: 15, total: 35, totalPages: 3 });
  });

  it('applies filters and search before pagination and counts filtered records', async () => {
    mockPrisma.auditLog.findMany.mockResolvedValueOnce([]);
    mockPrisma.auditLog.count.mockResolvedValueOnce(0);

    const res = await service.getAuditLogs({
      page: 2,
      limit: 15,
      entity: 'Refund',
      action: 'REFUND_COMPLETED',
      search: 'cashier001',
    });

    const expectedWhere = expect.objectContaining({
      entity: { contains: 'Refund', mode: 'insensitive' },
      action: { contains: 'REFUND_COMPLETED', mode: 'insensitive' },
      OR: expect.arrayContaining([
        { entity: { contains: 'cashier001', mode: 'insensitive' } },
        { action: { contains: 'cashier001', mode: 'insensitive' } },
        { entityId: { contains: 'cashier001', mode: 'insensitive' } },
        { actor: { username: { contains: 'cashier001', mode: 'insensitive' } } },
      ]),
    });

    expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expectedWhere, skip: 15, take: 15 }),
    );
    expect(mockPrisma.auditLog.count).toHaveBeenCalledWith({ where: expectedWhere });
    expect(res.meta.totalPages).toBe(0);
  });

  it('clamps excessive limit values defensively and rejects invalid DTO page/limit', async () => {
    mockPrisma.auditLog.findMany.mockResolvedValueOnce([]);
    mockPrisma.auditLog.count.mockResolvedValueOnce(0);

    await service.getAuditLogs({ page: -3, limit: 5000 });
    expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );

    const invalidDto = plainToInstance(QueryAuditLogsDto, { page: '0', limit: '500' });
    const errors = await validate(invalidDto);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
