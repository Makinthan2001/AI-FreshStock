import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service.js';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Scans active inventory batches and products to generate deduplicated
   * Low-Stock alerts and Expiry warnings.
   */
  async scanAndGenerateAlerts() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const now = new Date();
    // Expiry threshold: 48 hours from now
    const expiryThreshold = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    let lowStockCount = 0;
    let expiryCount = 0;

    // 1. Scan for Low Stock
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        inventoryBatches: {
          where: {
            remainingQtyKg: { gt: 0 },
            expiryDate: { gt: now },
          },
        },
      },
    });

    for (const prod of products) {
      const usableStock = prod.inventoryBatches.reduce(
        (acc, b) => acc.add(b.remainingQtyKg),
        new Prisma.Decimal(0),
      );

      const minThreshold = new Prisma.Decimal(prod.minStockKg);
      if (usableStock.lte(minThreshold)) {
        const dedupKey = `LOW_STOCK:${prod.id}:${todayStr}`;

        const existing = await this.prisma.notification.findUnique({
          where: { deduplicationKey: dedupKey },
        });

        if (!existing) {
          try {
            await this.prisma.notification.create({
              data: {
                type: NotificationType.LOW_STOCK,
                title: `Low Stock: ${prod.name}`,
                message: `Usable stock (${usableStock.toFixed(3)} kg) has fallen below the minimum threshold (${minThreshold.toFixed(3)} kg).`,
                deduplicationKey: dedupKey,
                productId: prod.id,
              },
            });
            lowStockCount += 1;
          } catch (e: any) {
            // If already created concurrently, ignore
            if (e.code !== 'P2002') throw e;
          }
        }
      }
    }

    // 2. Scan for Expiring Batches
    const expiringBatches = await this.prisma.inventoryBatch.findMany({
      where: {
        remainingQtyKg: { gt: 0 },
        expiryDate: {
          gt: now,
          lte: expiryThreshold,
        },
      },
      include: { product: true },
    });

    for (const batch of expiringBatches) {
      const dedupKey = `EXPIRY:${batch.id}:${todayStr}`;
      const expiryFormatted = new Date(batch.expiryDate).toLocaleDateString();

      const existing = await this.prisma.notification.findUnique({
        where: { deduplicationKey: dedupKey },
      });

      if (!existing) {
        try {
          await this.prisma.notification.create({
            data: {
              type: NotificationType.EXPIRY_WARNING,
              title: `Expiring Soon: ${batch.product.name} (Batch ${batch.batchNumber})`,
              message: `Batch "${batch.batchNumber}" has ${Number(batch.remainingQtyKg).toFixed(3)} kg remaining, expiring on ${expiryFormatted}. Prioritize sales or consider markdown.`,
              deduplicationKey: dedupKey,
              productId: batch.productId,
            },
          });
          expiryCount += 1;
        } catch (e: any) {
          // If already created concurrently, ignore
          if (e.code !== 'P2002') throw e;
        }
      }
    }

    const unreadCount = await this.prisma.notification.count({
      where: { isRead: false },
    });

    return {
      lowStockAlertsCreated: lowStockCount,
      expiryAlertsCreated: expiryCount,
      totalUnread: unreadCount,
    };
  }

  /**
   * Retrieves paginated notifications with unread badge count.
   */
  async getNotifications(query: QueryNotificationsDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {};

    if (query.isRead !== undefined) {
      where.isRead = query.isRead;
    }
    if (query.type) {
      where.type = query.type;
    }

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          product: {
            select: { id: true, name: true, sku: true },
          },
        },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { isRead: false } }),
    ]);

    return {
      items,
      unreadCount,
      supportedTypes: Object.values(NotificationType),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  /**
   * Marks a notification as read.
   */
  async markAsRead(id: string) {
    const notif = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!notif) {
      throw new NotFoundException(`Notification with ID "${id}" not found`);
    }

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  /**
   * Marks all notifications as read.
   */
  async markAllAsRead() {
    await this.prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });

    return { success: true };
  }

  /**
   * Deletes a notification by ID.
   */
  async deleteNotification(id: string) {
    const notif = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!notif) {
      throw new NotFoundException(`Notification with ID "${id}" not found`);
    }

    await this.prisma.notification.delete({
      where: { id },
    });

    return { success: true };
  }
}
