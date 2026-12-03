'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sale } from '@/lib/api/types';
import { createRefundRequest, RefundRecord } from '@/lib/api/refunds';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface RequestRefundModalProps {
  sale?: Sale;
  sales?: Sale[];
  onClose: () => void;
  onSuccess: (refund: RefundRecord) => Promise<void> | void;
}

export function getSaleRefundSummary(sale: Sale) {
  const originalAmount = Number(sale.totalAmount || 0);
  const nonRejectedTotal = (sale.refunds || [])
    .filter((r) => r.status !== 'REJECTED')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const remainingAmount = Math.max(0, Math.round((originalAmount - nonRejectedTotal) * 100) / 100);
  return {
    originalAmount,
    previouslyRequestedOrApproved: Math.round(nonRejectedTotal * 100) / 100,
    remainingAmount,
  };
}

export function RequestRefundModal({
  sale,
  sales,
  onClose,
  onSuccess,
}: RequestRefundModalProps) {
  const eligibleSales = useMemo(() => {
    if (sale) return [sale];
    return (sales || []).filter((s) => {
      if (s.status !== 'COMPLETED') return false;
      return getSaleRefundSummary(s).remainingAmount > 0;
    });
  }, [sale, sales]);

  const [selectedSaleId, setSelectedSaleId] = useState<string>(
    eligibleSales[0]?.id || '',
  );

  const activeSale = useMemo(
    () => eligibleSales.find((s) => s.id === selectedSaleId) || eligibleSales[0] || null,
    [eligibleSales, selectedSaleId],
  );

  const { originalAmount, previouslyRequestedOrApproved, remainingAmount } = useMemo(() => {
    if (!activeSale) {
      return {
        originalAmount: 0,
        previouslyRequestedOrApproved: 0,
        remainingAmount: 0,
      };
    }
    return getSaleRefundSummary(activeSale);
  }, [activeSale]);

  const [amountInput, setAmountInput] = useState(
    remainingAmount > 0 ? remainingAmount.toFixed(2) : '',
  );
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setAmountInput(remainingAmount > 0 ? remainingAmount.toFixed(2) : '');
    setError(null);
  }, [activeSale?.id, remainingAmount]);

  const parsedAmount = Number(amountInput);
  const isCompleted = activeSale?.status === 'COMPLETED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    if (!activeSale) {
      setError('Please select an eligible completed sale.');
      return;
    }
    if (!isCompleted) {
      setError('Refunds can only be requested for completed sales.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Refund amount must be greater than LKR 0.00.');
      return;
    }
    if (parsedAmount > remainingAmount + 0.001) {
      setError(
        `Refund amount cannot exceed the remaining refundable balance (LKR ${remainingAmount.toFixed(2)}).`,
      );
      return;
    }
    if (reason.trim().length < 5) {
      setError('Please enter a refund reason of at least 5 characters.');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const created = await createRefundRequest({
        saleId: activeSale.id,
        amount: Math.round(parsedAmount * 100) / 100,
        reason: reason.trim(),
      });
      await onSuccess(created);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit refund request.');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-refund-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl max-w-md w-full border border-[#E2E8F0] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAF5] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h3 id="request-refund-title" className="font-bold text-sm text-[#1E293B]">
                Request Refund
              </h3>
              <p className="text-xs text-[#64748B] font-mono">
                {activeSale ? activeSale.saleNumber || activeSale.id.slice(0, 8) : 'No eligible sales'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close refund dialog"
            className="p-1 rounded-md text-[#64748B] hover:text-[#1E293B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {!sale && (
            <div>
              <label htmlFor="refund-sale-select" className="font-semibold text-[#1E293B] block mb-1">
                Select Completed Sale
              </label>
              {eligibleSales.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-800">
                  No completed sales with remaining refundable balance found.
                </div>
              ) : (
                <select
                  id="refund-sale-select"
                  value={activeSale?.id || ''}
                  onChange={(e) => setSelectedSaleId(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#1E293B] focus:border-[#166534] focus:outline-none"
                >
                  {eligibleSales.map((s) => {
                    const summary = getSaleRefundSummary(s);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.saleNumber || s.id.slice(0, 8)} — Rem: LKR {summary.remainingAmount.toFixed(2)}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          )}

          {/* Sale & Balance Summary */}
          {activeSale && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Sale Reference</span>
                <span className="font-bold text-[#1E293B]">
                  {activeSale.saleNumber || activeSale.id}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Original Sale Amount</span>
                <span className="font-semibold text-[#1E293B]">
                  LKR {originalAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Requested / Approved / Refunded</span>
                <span className="font-semibold text-amber-700">
                  LKR {previouslyRequestedOrApproved.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#E2E8F0]">
                <span className="font-semibold text-[#1E293B]">Remaining Refundable</span>
                <span className="font-bold text-[#166534]">
                  LKR {remainingAmount.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-700 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="refund-amount" className="font-semibold text-[#1E293B] block mb-1">
              Refund Amount (LKR)
            </label>
            <input
              id="refund-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={remainingAmount}
              required
              disabled={submitting || !activeSale || remainingAmount <= 0}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#1E293B] focus:border-[#166534] focus:outline-none"
              placeholder="0.00"
            />
          </div>

          <div>
            <label htmlFor="refund-reason" className="font-semibold text-[#1E293B] block mb-1">
              Refund Reason
            </label>
            <textarea
              id="refund-reason"
              required
              minLength={5}
              maxLength={500}
              rows={3}
              disabled={submitting || !activeSale || remainingAmount <= 0}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#1E293B] focus:border-[#166534] focus:outline-none"
              placeholder="Describe why this refund is being requested (min 5 characters)..."
            />
          </div>

          <p className="text-[11px] text-[#64748B]">
            Submitting sends a request for Admin approval. It does not automatically issue a cash payout or restock inventory.
          </p>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAF5] flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={submitting || !activeSale || !isCompleted || remainingAmount <= 0}
            className="bg-[#166534] hover:bg-[#14532D] text-white"
          >
            {submitting ? 'Submitting...' : 'Submit Refund Request'}
          </Button>
        </div>
      </form>
    </div>
  );
}
