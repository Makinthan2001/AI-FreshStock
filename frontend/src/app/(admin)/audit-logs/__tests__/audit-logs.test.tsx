import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AuditLogsPage from '../page';
import * as auditApi from '@/lib/api/audit';
import { AuditLog } from '@/lib/api/types';

vi.mock('@/lib/api/audit', () => ({
  getAuditLogs: vi.fn(),
}));

function makeLogs(start: number, count: number): AuditLog[] {
  return Array.from({ length: count }, (_, idx) => {
    const num = start + idx;
    return {
      id: `log-${num}`,
      actorId: 'admin-1',
      action: 'AUTH_LOGIN_SUCCESS',
      entity: 'User',
      entityId: `entity-${num}`,
      oldValuesJson: null,
      newValuesJson: null,
      ipAddress: '::1',
      userAgent: 'vitest',
      createdAt: `2026-12-03T10:${String(num % 60).padStart(2, '0')}:00.000Z`,
      actor: {
        id: 'admin-1',
        username: `user${num}@gmail.com`,
        fullName: `Operator ${num}`,
        role: 'ADMIN',
      },
    };
  });
}

describe('AuditLogsPage - Server-Side Pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates 15 records per page, supports Next/Previous, disables bounds, and handles partial last page', async () => {
    vi.mocked(auditApi.getAuditLogs)
      .mockResolvedValueOnce({
        items: makeLogs(1, 15),
        meta: { page: 1, limit: 15, total: 35, totalPages: 3 },
      })
      .mockResolvedValueOnce({
        items: makeLogs(16, 15),
        meta: { page: 2, limit: 15, total: 35, totalPages: 3 },
      })
      .mockResolvedValueOnce({
        items: makeLogs(31, 5),
        meta: { page: 3, limit: 15, total: 35, totalPages: 3 },
      })
      .mockResolvedValueOnce({
        items: makeLogs(16, 15),
        meta: { page: 2, limit: 15, total: 35, totalPages: 3 },
      });

    render(<AuditLogsPage />);

    // Page 1: 15 records, 1–15 of 35, Previous disabled, Next enabled
    await waitFor(() => {
      expect(screen.getByText('Operator 1')).toBeInTheDocument();
    });
    expect(screen.getByText('Operator 15')).toBeInTheDocument();
    expect(screen.queryByText('Operator 16')).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getAllByText(/1–15/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Next/i })).not.toBeDisabled();
    expect(auditApi.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, limit: 15 }),
    );

    // Click Next -> Page 2: 16–30 of 35
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(screen.getByText('Operator 16')).toBeInTheDocument();
    });
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(screen.getAllByText(/16–30/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Previous/i })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /Next/i })).not.toBeDisabled();
    expect(auditApi.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 15 }),
    );

    // Click Next -> Page 3 (last page): 31–35 of 35, Next disabled
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(screen.getByText('Operator 31')).toBeInTheDocument();
    });
    expect(screen.getByText('Operator 35')).toBeInTheDocument();
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    expect(screen.getAllByText(/31–35/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Next/i })).toBeDisabled();

    // Click Previous -> back to Page 2
    fireEvent.click(screen.getByRole('button', { name: /Previous/i }));
    await waitFor(() => {
      expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    });
    expect(auditApi.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 15 }),
    );
  });

  it('preserves filters across pages, resets to page 1 when filter/search changes, and shows empty state', async () => {
    vi.mocked(auditApi.getAuditLogs)
      .mockResolvedValueOnce({
        items: makeLogs(1, 15),
        meta: { page: 1, limit: 15, total: 30, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        items: makeLogs(16, 15),
        meta: { page: 2, limit: 15, total: 30, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        items: makeLogs(1, 3),
        meta: { page: 1, limit: 15, total: 3, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        items: [],
        meta: { page: 1, limit: 15, total: 0, totalPages: 0 },
      });

    render(<AuditLogsPage />);

    await waitFor(() => {
      expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    });

    // Navigate to page 2
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    });

    // Changing entity filter must reset to page 1
    fireEvent.change(screen.getByLabelText('Filter by entity'), {
      target: { value: 'Sale' },
    });
    await waitFor(() => {
      expect(auditApi.getAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 15, entity: 'Sale' }),
      );
    });
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();

    // Searching with no matches displays EmptyState
    fireEvent.change(screen.getByPlaceholderText(/Search action, entity or username/i), {
      target: { value: 'nonexistent-query' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText('No audit logs matched')).toBeInTheDocument();
    });
    expect(auditApi.getAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 15,
        entity: 'Sale',
        search: 'nonexistent-query',
      }),
    );
  });
});
