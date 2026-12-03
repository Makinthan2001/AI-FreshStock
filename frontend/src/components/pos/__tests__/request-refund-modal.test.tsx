import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RequestRefundModal } from '../request-refund-modal';
import * as refundsApi from '@/lib/api/refunds';
import { Sale } from '@/lib/api/types';

vi.mock('@/lib/api/refunds', () => ({
  createRefundRequest: vi.fn(),
}));

const completedSale: Sale = {
  id: 'sale-1',
  saleNumber: 'SALE-20261203-8167',
  status: 'COMPLETED',
  subtotalAmount: '1410.00',
  taxAmount: '0.00',
  discountAmount: '0.00',
  totalAmount: '1410.00',
  cashierId: 'cashier-1',
  openedAt: '2026-12-03T07:00:00.000Z',
  completedAt: '2026-12-03T07:05:00.000Z',
  createdAt: '2026-12-03T07:00:00.000Z',
  updatedAt: '2026-12-03T07:05:00.000Z',
  items: [],
  refunds: [
    {
      id: 'ref-old-1',
      refundNumber: 'REF-20261203-1001',
      amount: '410.00',
      status: 'APPROVED',
      reason: 'Partial return',
      createdAt: '2026-12-03T07:10:00.000Z',
    },
    {
      id: 'ref-old-2',
      refundNumber: 'REF-20261203-1002',
      amount: '200.00',
      status: 'REJECTED',
      reason: 'Rejected earlier',
      createdAt: '2026-12-03T07:11:00.000Z',
    },
  ],
};

describe('RequestRefundModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(refundsApi.createRefundRequest).mockResolvedValue({
      id: 'ref-new-1',
      refundNumber: 'REF-20261203-9999',
      saleId: 'sale-1',
      amount: '500.00',
      reason: 'Spoiled tomatoes returned',
      status: 'REQUESTED',
      createdAt: '2026-12-03T08:00:00.000Z',
      updatedAt: '2026-12-03T08:00:00.000Z',
    });
  });

  it('displays original, requested/approved, and remaining refundable amounts and validates bounds', async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    render(
      <RequestRefundModal
        sale={completedSale}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    expect(screen.getByText('LKR 1410.00')).toBeInTheDocument();
    expect(screen.getByText('LKR 410.00')).toBeInTheDocument();
    expect(screen.getByText('LKR 1000.00')).toBeInTheDocument();

    const amountInput = screen.getByLabelText('Refund Amount (LKR)') as HTMLInputElement;
    const reasonInput = screen.getByLabelText('Refund Reason');
    const submitBtn = screen.getByRole('button', { name: 'Submit Refund Request' });
    const form = submitBtn.closest('form')!;

    // Exceeds remaining balance (1000.00)
    fireEvent.change(amountInput, { target: { value: '1200' } });
    fireEvent.change(reasonInput, { target: { value: 'Spoiled produce' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(
        screen.getByText(/cannot exceed the remaining refundable balance \(LKR 1000\.00\)/i),
      ).toBeInTheDocument();
    });
    expect(refundsApi.createRefundRequest).not.toHaveBeenCalled();

    // Zero amount
    fireEvent.change(amountInput, { target: { value: '0' } });
    fireEvent.submit(form);
    await waitFor(() => {
      expect(
        screen.getByText(/must be greater than LKR 0\.00/i),
      ).toBeInTheDocument();
    });

    // Valid submission
    fireEvent.change(amountInput, { target: { value: '500' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(refundsApi.createRefundRequest).toHaveBeenCalledWith({
        saleId: 'sale-1',
        amount: 500,
        reason: 'Spoiled produce',
      });
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });
});
