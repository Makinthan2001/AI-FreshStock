import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashierRefundsPage from '../page';
import * as posApi from '@/lib/api/pos';
import * as refundsApi from '@/lib/api/refunds';
import * as authContext from '@/lib/auth/auth-context';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/cashier/refunds',
}));

vi.mock('@/lib/api/pos', () => ({
  getSales: vi.fn(),
}));

vi.mock('@/lib/api/refunds', () => ({
  getRefunds: vi.fn(),
  createRefundRequest: vi.fn(),
  completeRefund: vi.fn(),
}));

describe('CashierRefundsPage (/cashier/refunds)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: {
        id: 'cashier-1',
        username: 'cashier1',
        fullName: 'Jane Cashier',
        role: 'CASHIER',
        isActive: true,
      },
      isLoading: false,
      isAuthenticated: true,
      error: null,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasRole: (r) => r === 'CASHIER',
      hasAnyRole: (roles) => roles.includes('CASHIER'),
    });

    vi.mocked(refundsApi.getRefunds).mockResolvedValue({
      items: [
        {
          id: 'ref-1',
          refundNumber: 'REF-20261203-1001',
          saleId: 'sale-1',
          amount: '50.00',
          reason: 'Bruised tomatoes',
          status: 'REQUESTED',
          createdAt: '2026-12-03T07:10:00.000Z',
          updatedAt: '2026-12-03T07:10:00.000Z',
          sale: { id: 'sale-1', saleNumber: 'SALE-101', totalAmount: '200.00' },
        },
        {
          id: 'ref-2',
          refundNumber: 'REF-20261203-1002',
          saleId: 'sale-2',
          amount: '40.00',
          reason: 'Short weight',
          status: 'APPROVED',
          createdAt: '2026-12-03T07:12:00.000Z',
          updatedAt: '2026-12-03T07:15:00.000Z',
          sale: { id: 'sale-2', saleNumber: 'SALE-102', totalAmount: '240.00' },
        },
        {
          id: 'ref-3',
          refundNumber: 'REF-20261203-1003',
          saleId: 'sale-3',
          amount: '100.00',
          reason: 'Returned',
          status: 'REFUNDED',
          refundedAt: '2026-12-03T08:00:00.000Z',
          createdAt: '2026-12-03T07:20:00.000Z',
          updatedAt: '2026-12-03T08:00:00.000Z',
          sale: { id: 'sale-3', saleNumber: 'SALE-103', totalAmount: '300.00' },
        },
      ],
      meta: { total: 3, page: 1, limit: 100, totalPages: 1 },
    });

    vi.mocked(posApi.getSales).mockResolvedValue({
      items: [
        {
          id: 'sale-1',
          saleNumber: 'SALE-101',
          status: 'COMPLETED',
          subtotalAmount: '200.00',
          taxAmount: '0.00',
          discountAmount: '0.00',
          totalAmount: '200.00',
          cashierId: 'cashier-1',
          openedAt: '2026-12-03T07:00:00.000Z',
          completedAt: '2026-12-03T07:05:00.000Z',
          createdAt: '2026-12-03T07:00:00.000Z',
          updatedAt: '2026-12-03T07:05:00.000Z',
          items: [],
          refunds: [],
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });

    vi.mocked(refundsApi.completeRefund).mockResolvedValue({
      id: 'ref-2',
      refundNumber: 'REF-20261203-1002',
      saleId: 'sale-2',
      amount: '40.00',
      reason: 'Short weight',
      status: 'REFUNDED',
      createdAt: '2026-12-03T07:12:00.000Z',
      updatedAt: '2026-12-03T08:10:00.000Z',
    });
  });

  it('renders summary cards, filters, search, and completes APPROVED refund after confirmation', async () => {
    render(<CashierRefundsPage />);

    await waitFor(() => {
      expect(screen.getByText('REF-20261203-1001')).toBeInTheDocument();
      expect(screen.getByText('REF-20261203-1002')).toBeInTheDocument();
      expect(screen.getByText('REF-20261203-1003')).toBeInTheDocument();
    });

    expect(screen.getByText('Waiting for Admin Approval')).toBeInTheDocument();
    expect(screen.getByText('Approved – Awaiting Refund')).toBeInTheDocument();

    // Only APPROVED row shows Complete Refund
    const completeBtns = screen.getAllByRole('button', { name: /Complete Refund/i });
    expect(completeBtns).toHaveLength(1);

    fireEvent.click(completeBtns[0]);
    expect(screen.getByText('Confirm Refund Completion')).toBeInTheDocument();
    expect(refundsApi.completeRefund).not.toHaveBeenCalled();

    const confirmBtn = screen.getAllByRole('button', { name: 'Complete Refund' }).pop()!;
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /CASH \(From Drawer\)/i }));
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(refundsApi.completeRefund).toHaveBeenCalledWith('ref-2', 'CASH');
      expect(refundsApi.getRefunds).toHaveBeenCalledTimes(2);
    });

    // Search filters by sale reference
    fireEvent.change(screen.getByLabelText('Search refunds'), {
      target: { value: 'SALE-101' },
    });
    expect(screen.getByText('REF-20261203-1001')).toBeInTheDocument();
    expect(screen.queryByText('REF-20261203-1002')).not.toBeInTheDocument();
  });
});
