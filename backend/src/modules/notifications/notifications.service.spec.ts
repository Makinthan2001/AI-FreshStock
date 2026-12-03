import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { NotificationsService } from './notifications.service.js';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';

describe('NotificationsService (Unit)', () => {
  let service: NotificationsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      product: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'prod-1',
            name: 'Tomatoes',
            minStockKg: new Prisma.Decimal('10.000'),
            inventoryBatches: [{ remainingQtyKg: new Prisma.Decimal('4.000') }],
          },
        ]),
      },
      inventoryBatch: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'batch-1',
            batchNumber: 'B-001',
            productId: 'prod-1',
            remainingQtyKg: new Prisma.Decimal('4.000'),
            expiryDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
            product: { name: 'Tomatoes' },
          },
        ]),
      },
      notification: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        count: vi.fn().mockResolvedValue(2),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({ id: 'notif-1', isRead: true }),
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
        delete: vi.fn().mockResolvedValue({ id: 'notif-1' }),
      },
    };

    service = new NotificationsService(prisma);
  });

  it('scans active products and expiring batches without duplicating existing alerts', async () => {
    const res = await service.scanAndGenerateAlerts();

    expect(res.lowStockAlertsCreated).toBe(1);
    expect(res.expiryAlertsCreated).toBe(1);
    expect(res.totalUnread).toBe(2);
    expect(prisma.notification.create).toHaveBeenCalledTimes(2);
  });

  it('filters notifications by type and isRead and returns unreadCount', async () => {
    prisma.notification.findMany.mockResolvedValue([
      { id: 'n-1', type: NotificationType.LOW_STOCK, isRead: false },
    ]);
    prisma.notification.count.mockResolvedValueOnce(1).mockResolvedValueOnce(3);

    const res = await service.getNotifications({
      page: 1,
      limit: 20,
      type: NotificationType.LOW_STOCK,
      isRead: false,
    });

    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: NotificationType.LOW_STOCK, isRead: false },
      }),
    );
    expect(res.items).toHaveLength(1);
    expect(res.unreadCount).toBe(3);
    expect(res.supportedTypes).toEqual(Object.values(NotificationType));
  });

  it('preserves isRead=false when QueryNotificationsDto transforms query strings with enableImplicitConversion', () => {
    const unreadDto = plainToInstance(
      QueryNotificationsDto,
      { isRead: 'false', type: 'LOW_STOCK' },
      { enableImplicitConversion: true },
    );
    expect(unreadDto.isRead).toBe(false);
    expect(unreadDto.type).toBe(NotificationType.LOW_STOCK);

    const readDto = plainToInstance(
      QueryNotificationsDto,
      { isRead: 'true', type: '' },
      { enableImplicitConversion: true },
    );
    expect(readDto.isRead).toBe(true);
    expect(readDto.type).toBeUndefined();
  });

  it('marks single notification as read and throws NotFoundException if missing', async () => {
    prisma.notification.findUnique.mockResolvedValueOnce({ id: 'n-1', isRead: false });
    await service.markAsRead('n-1');
    expect(prisma.notification.update).toHaveBeenCalledWith({
      where: { id: 'n-1' },
      data: { isRead: true },
    });

    prisma.notification.findUnique.mockResolvedValueOnce(null);
    await expect(service.markAsRead('missing')).rejects.toThrow(NotFoundException);
  });

  it('marks all unread notifications as read', async () => {
    const res = await service.markAllAsRead();
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { isRead: false },
      data: { isRead: true },
    });
    expect(res).toEqual({ success: true });
  });

  it('deletes only the specified notification and throws NotFoundException if missing', async () => {
    prisma.notification.findUnique.mockResolvedValueOnce({ id: 'n-1' });
    const res = await service.deleteNotification('n-1');
    expect(prisma.notification.delete).toHaveBeenCalledWith({ where: { id: 'n-1' } });
    expect(res).toEqual({ success: true });

    prisma.notification.findUnique.mockResolvedValueOnce(null);
    await expect(service.deleteNotification('missing')).rejects.toThrow(NotFoundException);
  });

  it('paginates notifications with default limit=15, deterministic ordering, and clamped max limit', async () => {
    prisma.notification.findMany.mockResolvedValueOnce([{ id: 'n-16' }]);
    prisma.notification.count.mockResolvedValueOnce(32).mockResolvedValueOnce(5);

    const page2 = await service.getNotifications({ page: 2 });
    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 15,
        take: 15,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(page2.meta).toEqual({
      page: 2,
      limit: 15,
      total: 32,
      totalPages: 3,
    });

    prisma.notification.findMany.mockResolvedValueOnce([]);
    prisma.notification.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    await service.getNotifications({ page: 0, limit: 500 });
    expect(prisma.notification.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      }),
    );
  });
});
