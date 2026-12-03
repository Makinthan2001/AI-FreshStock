'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Info,
  X,
  ChevronLeft,
  ChevronRight,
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
import {
  emitNotificationsSync,
  subscribeNotificationsSync,
} from '@/lib/notifications/sync';

const DEFAULT_SUPPORTED_TYPES: NotificationType[] = [
  'LOW_STOCK',
  'EXPIRY_WARNING',
  'SYSTEM',
];

const TYPE_LABELS: Record<string, string> = {
  LOW_STOCK: 'Low Stock',
  EXPIRY_WARNING: 'Expiry Risk',
  SYSTEM: 'System',
};

function formatTypeLabel(type?: string | null): string {
  if (!type) return 'System';
  return TYPE_LABELS[type] ?? type;
}

const PAGE_SIZE = 15;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [supportedTypes, setSupportedTypes] = useState<NotificationType[]>(
    DEFAULT_SUPPORTED_TYPES,
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);

  // Filters
  const [selectedType, setSelectedType] = useState<'ALL' | NotificationType>('ALL');
  const [readFilter, setReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const scanInFlightRef = useRef(false);
  const inFlightReadRef = useRef<Set<string>>(new Set());

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: NotificationsFilterParams = {
        page,
        limit: PAGE_SIZE,
      };

      if (selectedType !== 'ALL') {
        params.type = selectedType;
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
      setTotalPages(res.meta.totalPages);
      if (Array.isArray(res.supportedTypes) && res.supportedTypes.length > 0) {
        setSupportedTypes(res.supportedTypes);
      }
      emitNotificationsSync({ source: 'page', unreadCount: res.unreadCount });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [page, selectedType, readFilter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    return subscribeNotificationsSync((detail) => {
      if (detail.source === 'page') return;
      fetchNotifications();
    });
  }, [fetchNotifications]);

  const handleScanAlerts = async () => {
    if (scanInFlightRef.current) return;
    scanInFlightRef.current = true;
    try {
      setScanning(true);
      setError(null);
      setScanResult(null);

      const res = await scanAndGenerateAlerts();
      setScanResult(
        `System scan completed: ${res.lowStockAlertsCreated} low-stock alert(s) and ${res.expiryAlertsCreated} expiry alert(s) generated.`,
      );
      await fetchNotifications();
      emitNotificationsSync({ source: 'page', unreadCount: res.totalUnread });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to trigger system scan');
    } finally {
      scanInFlightRef.current = false;
      setScanning(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    if (inFlightReadRef.current.has(id)) return;
    inFlightReadRef.current.add(id);
    try {
      setActionLoading(id);
      setError(null);
      await markNotificationAsRead(id);
      const nextUnread = Math.max(0, unreadCount - 1);
      if (readFilter === 'UNREAD') {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        setTotalCount((c) => Math.max(0, c - 1));
      } else {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
      }
      setUnreadCount(nextUnread);
      emitNotificationsSync({ source: 'page', unreadCount: nextUnread });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to mark notification as read');
    } finally {
      inFlightReadRef.current.delete(id);
      setActionLoading(null);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setActionLoading('ALL');
      setError(null);
      await markAllNotificationsAsRead();
      if (readFilter === 'UNREAD') {
        setNotifications([]);
        setTotalCount(0);
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      }
      setUnreadCount(0);
      emitNotificationsSync({ source: 'page', unreadCount: 0 });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to mark all as read');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setActionLoading(id);
      setError(null);
      const target = notifications.find((n) => n.id === id);
      await deleteNotification(id);
      const nextUnread =
        target && !target.isRead ? Math.max(0, unreadCount - 1) : unreadCount;
      const remainingOnPage = notifications.length - 1;
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
      setUnreadCount(nextUnread);
      setConfirmDeleteId(null);
      emitNotificationsSync({ source: 'page', unreadCount: nextUnread });
      if (remainingOnPage === 0 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete notification');
    } finally {
      setActionLoading(null);
    }
  };

  const handleClearFilters = () => {
    setSelectedType('ALL');
    setReadFilter('ALL');
    setPage(1);
  };

  const handlePrevPage = () => {
    if (loading || page <= 1) return;
    setPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    if (loading || page >= totalPages) return;
    setPage((prev) => Math.min(totalPages, prev + 1));
  };

  const startRecord = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endRecord = Math.min(page * PAGE_SIZE, totalCount);

  const hasActiveFilters = selectedType !== 'ALL' || readFilter !== 'ALL';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Stay updated on important inventory and business activities."
        badge={
          <span
            data-testid="page-unread-badge"
            className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700"
          >
            {unreadCount} unread
          </span>
        }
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

      {scanResult && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <p className="text-sm font-medium">{scanResult}</p>
          </div>
          <button
            type="button"
            onClick={() => setScanResult(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900 text-xs font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Type Dropdown */}
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>Type:</span>
            <select
              aria-label="Filter by notification type"
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value as 'ALL' | NotificationType);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Types</option>
              {supportedTypes.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {formatTypeLabel(typeOption)}
                </option>
              ))}
            </select>
          </label>

          {/* Read / Unread Filter */}
          <div
            className="flex rounded-lg border bg-muted p-0.5"
            role="group"
            aria-label="Filter by read status"
          >
            {(['ALL', 'UNREAD', 'READ'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={readFilter === s}
                onClick={() => {
                  setReadFilter(s);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  readFilter === s
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {s === 'ALL' ? 'All' : s === 'UNREAD' ? 'Unread' : 'Read'}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Clear filters
            </Button>
          )}
        </div>

        <div className="text-xs text-muted-foreground">
          {totalCount === 0 ? (
            <span>0 notifications</span>
          ) : (
            <span>
              Showing <span className="font-semibold text-foreground">{startRecord}–{endRecord}</span> of{' '}
              <span className="font-semibold text-foreground">{totalCount}</span> notifications
            </span>
          )}
        </div>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl border bg-muted/40" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-10 w-10 text-muted-foreground" />}
          title="No notifications found"
          description={
            hasActiveFilters
              ? 'No notifications match the selected filters.'
              : 'No alerts yet. Run a system scan to check live inventory and expiry status.'
          }
          actionLabel={hasActiveFilters ? 'Clear filters' : 'Trigger System Scan'}
          onAction={hasActiveFilters ? handleClearFilters : handleScanAlerts}
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => {
            const isUnread = !n.isRead;
            const safeType = n.type ?? 'SYSTEM';
            const isExpiry = safeType === 'EXPIRY_WARNING';
            const isLowStock = safeType === 'LOW_STOCK';
            const isConfirming = confirmDeleteId === n.id;

            return (
              <div
                key={n.id}
                className={`flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  isUnread ? 'border-blue-200 bg-blue-50/40' : 'border-border bg-card'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 rounded-lg p-2 shrink-0 ${
                      isLowStock
                        ? 'bg-rose-100 text-rose-700'
                        : isExpiry
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {isLowStock ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : isExpiry ? (
                      <Clock className="h-4 w-4" />
                    ) : (
                      <Info className="h-4 w-4" />
                    )}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${
                          isLowStock
                            ? 'bg-rose-100 text-rose-800'
                            : isExpiry
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {formatTypeLabel(safeType)}
                      </span>
                      <h4 className="text-sm font-semibold text-foreground">{n.title}</h4>
                      {isUnread && (
                        <span
                          aria-label="Unread"
                          className="inline-block h-2 w-2 rounded-full bg-blue-600"
                        />
                      )}
                    </div>

                    <p className="text-sm text-muted-foreground">{n.message}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-0.5">
                      {n.product && (
                        <span>
                          Product:{' '}
                          <span className="font-medium text-foreground">
                            {n.product.name} ({n.product.sku})
                          </span>
                        </span>
                      )}
                      <span>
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

                {/* Action Controls */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {isUnread ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleMarkAsRead(n.id)}
                      disabled={actionLoading === n.id}
                      aria-label={`Mark ${n.title} as read`}
                      className="h-7 px-2.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Mark as Read
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium text-muted-foreground bg-muted/60">
                      Read
                    </span>
                  )}

                  {isConfirming ? (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(n.id)}
                        disabled={actionLoading === n.id}
                        className="h-7 px-2 text-xs"
                      >
                        Confirm
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={actionLoading === n.id}
                        className="h-7 px-2 text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteId(n.id)}
                      disabled={actionLoading === n.id}
                      title="Delete notification"
                      aria-label={`Delete ${n.title}`}
                      className="text-muted-foreground hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="sr-only">Delete</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalCount > 0 && (
        <div
          aria-label="Notifications pagination"
          className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-xs"
        >
          <div className="text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{startRecord}–{endRecord}</span> of{' '}
            <span className="font-semibold text-foreground">{totalCount}</span> notifications
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={loading || page <= 1}
              className="flex items-center gap-1 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </Button>

            <span className="font-medium text-foreground whitespace-nowrap">
              Page {page} of {Math.max(1, totalPages)}
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={loading || page >= totalPages}
              className="flex items-center gap-1 text-xs"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
