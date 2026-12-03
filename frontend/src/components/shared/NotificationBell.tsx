'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, CheckCheck, Clock, AlertTriangle, Info } from 'lucide-react';
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../../lib/api/notifications';
import { Notification } from '../../lib/api/types';
import {
  emitNotificationsSync,
  subscribeNotificationsSync,
} from '../../lib/notifications/sync';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inFlightIdsRef = useRef<Set<string>>(new Set());

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getNotifications({ page: 1, limit: 5 });
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // Keep previous state on transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    return subscribeNotificationsSync((detail) => {
      if (detail.source === 'bell') return;
      if (typeof detail.unreadCount === 'number') {
        setUnreadCount(detail.unreadCount);
        if (open) {
          loadNotifications();
        }
      } else {
        loadNotifications();
      }
    });
  }, [loadNotifications, open]);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      loadNotifications();
    }
  };

  const handleMarkAsRead = async (id: string) => {
    if (inFlightIdsRef.current.has(id)) return;
    inFlightIdsRef.current.add(id);
    try {
      setBusyId(id);
      await markNotificationAsRead(id);
      const nextUnread = Math.max(0, unreadCount - 1);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount(nextUnread);
      emitNotificationsSync({ source: 'bell', unreadCount: nextUnread });
    } catch {
      // Ignore transient error; do not falsely update state
    } finally {
      inFlightIdsRef.current.delete(id);
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setBusyId('ALL');
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      emitNotificationsSync({ source: 'bell', unreadCount: 0 });
    } catch {
      // Ignore transient error
    } finally {
      setBusyId(null);
    }
  };

  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
        className="relative p-2 rounded-xl text-[#64748B] hover:text-[#166534] hover:bg-[#F0FDF4] transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            data-testid="header-unread-badge"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-[18px] text-center shadow-xs"
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E2E8F0] bg-white shadow-lg z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#1E293B]">Notifications</span>
              {unreadCount > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-700">
                  {badgeLabel} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={busyId === 'ALL'}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
            {loading && notifications.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#64748B]">Loading...</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => {
                const isLowStock = n.type === 'LOW_STOCK';
                const isExpiry = n.type === 'EXPIRY_WARNING';
                return (
                  <div
                    key={n.id}
                    className={`flex items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                      n.isRead ? 'bg-white' : 'bg-blue-50/50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                          isLowStock
                            ? 'bg-rose-100 text-rose-700'
                            : isExpiry
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {isLowStock ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : isExpiry ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <Info className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold text-[#1E293B] truncate">
                            {n.title}
                          </p>
                          {!n.isRead && (
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] line-clamp-2 mt-0.5">
                          {n.message}
                        </p>
                      </div>
                    </div>

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkAsRead(n.id)}
                        disabled={busyId === n.id}
                        title="Mark as read"
                        aria-label={`Mark ${n.title} as read`}
                        className="p-1 rounded-md text-blue-600 hover:bg-blue-100/70 shrink-0 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View All Notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
