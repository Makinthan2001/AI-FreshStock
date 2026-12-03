import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationBell } from '../NotificationBell';
import NotificationsPage from '@/app/(admin)/notifications/page';
import * as notifApi from '@/lib/api/notifications';

vi.mock('@/lib/api/notifications', () => ({
  getNotifications: vi.fn(),
  scanAndGenerateAlerts: vi.fn(),
  markNotificationAsRead: vi.fn(),
  markAllNotificationsAsRead: vi.fn(),
  deleteNotification: vi.fn(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, onClick, className }: any) => (
    <a href={href} onClick={onClick} className={className}>
      {children}
    </a>
  ),
}));

const sampleItems = [
  {
    id: 'n-1',
    type: 'LOW_STOCK' as const,
    title: 'Low Stock: Tomatoes',
    message: 'Usable stock below threshold.',
    isRead: false,
    deduplicationKey: 'k1',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'n-2',
    type: 'EXPIRY_WARNING' as const,
    title: 'Expiring Soon: Beans',
    message: 'Batch expiring within 48h.',
    isRead: true,
    deduplicationKey: 'k2',
    createdAt: '2026-12-02T09:00:00.000Z',
  },
  {
    id: 'n-3',
    type: 'SYSTEM' as const,
    title: 'System Check',
    message: 'Daily check completed.',
    isRead: false,
    deduplicationKey: 'k3',
    createdAt: '2026-12-02T08:00:00.000Z',
  },
];

describe('Notification System (Bell + Page)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notifApi.getNotifications).mockImplementation(async (params) => {
      let filtered = [...sampleItems];
      if (params?.type) {
        filtered = filtered.filter((item) => item.type === params.type);
      }
      if (params?.isRead !== undefined) {
        filtered = filtered.filter((item) => item.isRead === params.isRead);
      }
      const page = params?.page ?? 1;
      const limit = params?.limit ?? 15;
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit),
        unreadCount: sampleItems.filter((item) => !item.isRead).length,
        supportedTypes: ['LOW_STOCK', 'EXPIRY_WARNING', 'SYSTEM'],
        meta: {
          total: filtered.length,
          page,
          limit,
          totalPages: filtered.length === 0 ? 0 : Math.ceil(filtered.length / limit),
        },
      };
    });
    vi.mocked(notifApi.markNotificationAsRead).mockResolvedValue({
      ...sampleItems[0],
      isRead: true,
    });
    vi.mocked(notifApi.markAllNotificationsAsRead).mockResolvedValue({ success: true });
    vi.mocked(notifApi.deleteNotification).mockResolvedValue({ success: true });
    vi.mocked(notifApi.scanAndGenerateAlerts).mockResolvedValue({
      lowStockAlertsCreated: 1,
      expiryAlertsCreated: 0,
      totalUnread: 3,
    });
  });

  it('hides bell badge when unreadCount is zero', async () => {
    vi.mocked(notifApi.getNotifications).mockResolvedValueOnce({
      items: [],
      unreadCount: 0,
      supportedTypes: ['LOW_STOCK', 'EXPIRY_WARNING', 'SYSTEM'],
      meta: { total: 0, page: 1, limit: 5, totalPages: 0 },
    });

    render(<NotificationBell />);
    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('header-unread-badge')).not.toBeInTheDocument();
  });

  it('displays 1 for single unread, multiple count, and 99+ when exceeding 99, and closes dropdown on outside click', async () => {
    vi.mocked(notifApi.getNotifications).mockResolvedValueOnce({
      items: [sampleItems[0]],
      unreadCount: 1,
      meta: { total: 1, page: 1, limit: 5, totalPages: 1 },
    });

    const { unmount } = render(<NotificationBell />);
    await waitFor(() => {
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('1');
    });
    unmount();

    vi.mocked(notifApi.getNotifications).mockResolvedValueOnce({
      items: sampleItems,
      unreadCount: 125,
      meta: { total: 125, page: 1, limit: 5, totalPages: 25 },
    });

    render(<NotificationBell />);
    await waitFor(() => {
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('99+');
    });

    fireEvent.click(screen.getByLabelText('Notifications'));
    await waitFor(() => {
      expect(screen.getByText('View All Notifications')).toBeInTheDocument();
    });

    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(screen.queryByText('View All Notifications')).not.toBeInTheDocument();
    });
  });

  it('shows visible Mark as Read button on unread items, updates UI & Bell on success, and does not falsely update on API failure', async () => {
    render(
      <div>
        <NotificationBell />
        <NotificationsPage />
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('2');
      expect(screen.getByTestId('page-unread-badge')).toHaveTextContent('2 unread');
    });

    const markButtons = screen.getAllByRole('button', { name: /Mark .* as read/i });
    expect(markButtons).toHaveLength(2);
    expect(markButtons[0]).toHaveTextContent('Mark as Read');

    // Simulate API failure: UI must remain unread
    vi.mocked(notifApi.markNotificationAsRead).mockRejectedValueOnce(
      new Error('Server error'),
    );
    fireEvent.click(markButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Server error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('2');
    expect(screen.getByTestId('page-unread-badge')).toHaveTextContent('2 unread');

    // Simulate API success: item becomes Read and counts drop to 1
    fireEvent.click(screen.getByLabelText('Mark Low Stock: Tomatoes as read'));
    await waitFor(() => {
      expect(notifApi.markNotificationAsRead).toHaveBeenCalledWith('n-1');
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('1');
      expect(screen.getByTestId('page-unread-badge')).toHaveTextContent('1 unread');
    });
  });

  it('supports Type filter, Read/Unread filter, combined filtering, empty state, and Clear filters', async () => {
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText('Low Stock: Tomatoes')).toBeInTheDocument();
      expect(screen.getByText('Expiring Soon: Beans')).toBeInTheDocument();
      expect(screen.getByText('System Check')).toBeInTheDocument();
    });

    const typeSelect = screen.getByLabelText('Filter by notification type');
    fireEvent.change(typeSelect, { target: { value: 'LOW_STOCK' } });

    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 15,
        type: 'LOW_STOCK',
      });
      expect(screen.getByText('Low Stock: Tomatoes')).toBeInTheDocument();
      expect(screen.queryByText('Expiring Soon: Beans')).not.toBeInTheDocument();
    });

    // Combine with Read filter (LOW_STOCK + READ => empty)
    fireEvent.click(screen.getByRole('button', { name: 'Read' }));
    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 15,
        type: 'LOW_STOCK',
        isRead: true,
      });
      expect(screen.getByText('No notifications found')).toBeInTheDocument();
    });

    // Switch to Unread without resetting Type filter
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 15,
        type: 'LOW_STOCK',
        isRead: false,
      });
      expect(screen.getByText('Low Stock: Tomatoes')).toBeInTheDocument();
    });

    // Clear filters resets both and resets page to 1
    fireEvent.click(screen.getAllByText('Clear filters')[0]);
    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 15,
      });
      expect(screen.getByText('Expiring Soon: Beans')).toBeInTheDocument();
    });
  });

  it('synchronizes unread count on Delete (confirm) and Scan, and preserves count across remount', async () => {
    const { unmount } = render(
      <div>
        <NotificationBell />
        <NotificationsPage />
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('2');
      expect(screen.getByTestId('page-unread-badge')).toHaveTextContent('2 unread');
    });

    // Delete unread item n-1 with confirmation
    fireEvent.click(screen.getByLabelText('Delete Low Stock: Tomatoes'));
    fireEvent.click(screen.getByText('Confirm'));

    await waitFor(() => {
      expect(notifApi.deleteNotification).toHaveBeenCalledWith('n-1');
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('1');
      expect(screen.getByTestId('page-unread-badge')).toHaveTextContent('1 unread');
    });

    // Trigger System Scan
    fireEvent.click(screen.getByText('Trigger System Scan'));
    await waitFor(() => {
      expect(notifApi.scanAndGenerateAlerts).toHaveBeenCalledTimes(1);
    });

    // Simulate page refresh / navigation remount reading from backend
    unmount();
    render(<NotificationBell />);
    await waitFor(() => {
      expect(screen.getByTestId('header-unread-badge')).toHaveTextContent('2');
    });
  });

  it('paginates notifications at 15 per page, navigates Next/Previous, and resets to page 1 on filter change', async () => {
    const manyItems = Array.from({ length: 20 }, (_, idx) => ({
      id: `notif-${idx + 1}`,
      type: 'LOW_STOCK' as const,
      title: `Low Stock Item ${idx + 1}`,
      message: `Stock alert ${idx + 1}`,
      isRead: false,
      deduplicationKey: `k-${idx + 1}`,
      createdAt: `2026-12-03T10:${String(idx).padStart(2, '0')}:00.000Z`,
    }));

    vi.mocked(notifApi.getNotifications).mockImplementation(async (params) => {
      const page = params?.page ?? 1;
      const limit = params?.limit ?? 15;
      const start = (page - 1) * limit;
      return {
        items: manyItems.slice(start, start + limit),
        unreadCount: 20,
        supportedTypes: ['LOW_STOCK', 'EXPIRY_WARNING', 'SYSTEM'],
        meta: { total: 20, page, limit, totalPages: 2 },
      };
    });

    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText('Low Stock Item 1')).toBeInTheDocument();
    });
    expect(screen.getByText('Low Stock Item 15')).toBeInTheDocument();
    expect(screen.queryByText('Low Stock Item 16')).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Next/i })).not.toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(screen.getByText('Low Stock Item 16')).toBeInTheDocument();
    });
    expect(screen.getByText('Low Stock Item 20')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next/i })).toBeDisabled();

    // Changing filter resets back to page 1
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    await waitFor(() => {
      expect(notifApi.getNotifications).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 15, isRead: false }),
      );
    });
  });
});
