'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Bell,
  AlertTriangle,
  Clock,
  CheckCheck,
  Check,
  Trash2,
  RefreshCw,
  Play,
  Filter,
  ShieldAlert,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  scanAndGenerateAlerts,
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  NotificationsFilterParams,
} from '@/lib/api/notifications';
import { Notification, NotificationType } from '@/lib/api/types';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);

  // Filters
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [readFilter, setReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: NotificationsFilterParams = {
        limit: 100,
      };

      if (selectedType !== 'ALL') {
        params.type = selectedType as NotificationType;
      }

      if (readFilter === 'UNREAD') {
        params.isRead = false;
      } else if (readFilter === 'READ') {
        params.isRead = true;
      }

      const res = await getNotifications(params);
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
      setTotalCount(res.meta.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [selectedType, readFilter]);

  const handleScanAlerts = async () => {
    try {
      setScanning(true);
      setError(null);
      setScanResult(null);

      const res = await scanAndGenerateAlerts();
      setScanResult(
        `System scan completed: ${res.lowStockAlertsCreated} low-stock alert(s) and ${res.expiryAlertsCreated} expiry alert(s) generated.`,
      );
      await fetchNotifications();
    } catch (err: any) {
      setError(err?.message || 'Failed to trigger automated system scan');
    } finally {
      setScanning(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      setActionLoading(id);
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err: any) {
      setError(err?.message || 'Failed to mark notification as read');
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setActionLoading('ALL');
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to mark all as read');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setActionLoading(id);
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
    } catch (err: any) {
      setError(err?.message || 'Failed to delete notification');
    } finally {
      setActionLoading(null);
    }
  };

  const lowStockCount = notifications.filter((n) => n.type === 'LOW_STOCK').length;
  const expiryCount = notifications.filter((n) => n.type === 'EXPIRY_WARNING').length;

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="System Notifications & Alerts"
        description="Automated monitoring for shelf-life expiry thresholds, safety stock breaches, and inventory health."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Notifications' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchNotifications}
              disabled={loading}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllAsRead}
                disabled={actionLoading === 'ALL'}
                className="flex items-center gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50"
              >
                <CheckCheck className="h-4 w-4" />
                Mark All Read
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleScanAlerts}
              disabled={scanning}
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <Play className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Scanning...' : 'Trigger System Scan'}
            </Button>
          </div>
        }
      />

      {/* Notifications Alert Feedback */}
      {scanResult && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCheck className="h-5 w-5 text-emerald-600" />
            <p className="text-sm font-medium">{scanResult}</p>
          </div>
          <button
            onClick={() => setScanResult(null)}
            className="text-emerald-700 hover:text-emerald-900 text-sm font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <p className="text-sm">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900 text-sm font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Total Alerts</span>
            <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
              <Bell className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold">{totalCount}</h3>
            <p className="text-xs text-muted-foreground mt-1">Logged system notifications</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Unread Alerts</span>
            <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-amber-600">{unreadCount}</h3>
            <p className="text-xs text-muted-foreground mt-1">Pending operator review</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Low Stock Warnings</span>
            <div className="rounded-lg bg-rose-100 p-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-rose-600">{lowStockCount}</h3>
            <p className="text-xs text-muted-foreground mt-1">Stock ≤ minStock threshold</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Expiry Warnings</span>
            <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-purple-600">{expiryCount}</h3>
            <p className="text-xs text-muted-foreground mt-1">Batches expiring ≤ 48 hours</p>
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Filters:
          </span>

          {/* Type Filter */}
          <div className="flex rounded-lg border bg-muted p-1">
            {(['ALL', 'LOW_STOCK', 'EXPIRY_WARNING', 'SYSTEM'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedType(t)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  selectedType === t
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t === 'ALL'
                  ? 'All Types'
                  : t === 'LOW_STOCK'
                  ? 'Low Stock'
                  : t === 'EXPIRY_WARNING'
                  ? 'Expiring'
                  : 'System'}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex rounded-lg border bg-muted p-1">
            {(['ALL', 'UNREAD', 'READ'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setReadFilter(s)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  readFilter === s
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {s === 'ALL' ? 'All Status' : s === 'UNREAD' ? 'Unread Only' : 'Read Only'}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{notifications.length}</span> of{' '}
          {totalCount} alerts
        </div>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl border bg-muted/40" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-10 w-10 text-muted-foreground" />}
          title="No alerts found"
          description="Everything is running smoothly. Trigger a system scan to verify current inventory levels and expiry deadlines."
          actionLabel="Trigger System Scan Now"
          onAction={handleScanAlerts}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isUnread = !n.isRead;
            const isExpiry = n.type === 'EXPIRY_WARNING';
            const isLowStock = n.type === 'LOW_STOCK';

            return (
              <div
                key={n.id}
                className={`relative flex items-start justify-between rounded-xl border p-4 transition-all ${
                  isUnread
                    ? 'border-blue-200 bg-blue-50/40 shadow-xs'
                    : 'border-border bg-card'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 rounded-lg p-2.5 ${
                      isLowStock
                        ? 'bg-rose-100 text-rose-700'
                        : isExpiry
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {isLowStock ? (
                      <AlertTriangle className="h-5 w-5" />
                    ) : isExpiry ? (
                      <Clock className="h-5 w-5" />
                    ) : (
                      <Info className="h-5 w-5" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
                          isLowStock
                            ? 'bg-rose-100 text-rose-800'
                            : isExpiry
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {isLowStock
                          ? 'LOW STOCK'
                          : isExpiry
                          ? 'EXPIRY RISK'
                          : 'SYSTEM ALERT'}
                      </span>
                      <h4 className="text-sm font-semibold text-foreground">{n.title}</h4>
                      {isUnread && (
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-600" />
                      )}
                    </div>

                    <p className="text-sm text-muted-foreground">{n.message}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
                      {n.product && (
                        <span>
                          Product:{' '}
                          <span className="font-medium text-foreground">
                            {n.product.name} ({n.product.sku})
                          </span>
                        </span>
                      )}
                      <span>
                        Generated:{' '}
                        {new Date(n.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Action Controls */}
                <div className="flex items-center gap-1.5 ml-4">
                  {isUnread && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkAsRead(n.id)}
                      disabled={actionLoading === n.id}
                      title="Mark as read"
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-100/50"
                    >
                      <Check className="h-4 w-4" />
                      <span className="sr-only">Mark Read</span>
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(n.id)}
                    disabled={actionLoading === n.id}
                    title="Dismiss alert"
                    className="text-muted-foreground hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="sr-only">Delete</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
