'use client';

import React, { useState, useId } from 'react';
import { Button } from '@/components/ui/button';
import { Banknote, X, Check, Calculator, ArrowRight, AlertCircle } from 'lucide-react';

interface CashPaymentModalProps {
  totalAmount: number;
  onClose: () => void;
  onComplete: (data: {
    amount: number;
    idempotencyKey: string;
    cashTendered: number;
    changeAmount: number;
  }) => Promise<void>;
  processing: boolean;
}

export function CashPaymentModal({
  totalAmount,
  onClose,
  onComplete,
  processing,
}: CashPaymentModalProps) {
  const [tenderedStr, setTenderedStr] = useState<string>(totalAmount.toFixed(2));
  const [error, setError] = useState<string | null>(null);

  const tendered = parseFloat(tenderedStr) || 0;
  const change = Math.max(0, tendered - totalAmount);
  const isInsufficient = tendered < totalAmount;

  const handleQuickAdd = (bill: number) => {
    const current = parseFloat(tenderedStr) || 0;
    setTenderedStr((current + bill).toFixed(2));
    setError(null);
  };

  const handleSetExact = () => {
    setTenderedStr(totalAmount.toFixed(2));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInsufficient) {
      setError(`Cash tendered (LKR ${tendered.toFixed(2)}) is less than total payable (LKR ${totalAmount.toFixed(2)})`);
      return;
    }

    const idempotencyKey = `idemp-cash-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    try {
      await onComplete({
        amount: totalAmount,
        idempotencyKey,
        cashTendered: tendered,
        changeAmount: change,
      });
    } catch (err: any) {
      setError(err?.message || 'Payment processing failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAF5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#166534] text-[#DCFCE7] flex items-center justify-center">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1E293B]">Cash Tender Payment</h3>
              <p className="text-xs text-[#64748B]">Record cash received and calculate change</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={processing}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#1E293B] hover:bg-black/5 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Amount Due Banner */}
          <div className="p-4 rounded-2xl bg-[#166534] text-[#F8FAF5] flex items-center justify-between shadow-inner">
            <div>
              <span className="text-xs uppercase text-[#DCFCE7] font-mono block">Total Due</span>
              <span className="text-xs text-[#CBD5E1]">Server Authoritative</span>
            </div>
            <div className="text-3xl font-black font-mono text-[#DCFCE7]">
              LKR {totalAmount.toFixed(2)}
            </div>
          </div>

          {/* Tendered Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
              Cash Tendered (LKR)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={tenderedStr}
                onChange={(e) => {
                  setTenderedStr(e.target.value);
                  setError(null);
                }}
                className={`w-full px-4 py-3 text-2xl font-mono font-bold rounded-xl border ${
                  isInsufficient
                    ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30'
                    : 'border-[#E2E8F0] focus:border-[#166534] bg-[#F8FAF5]/40'
                } text-[#1E293B] focus:outline-none`}
                placeholder="0.00"
                autoFocus
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold font-mono text-[#64748B]">
                LKR
              </span>
            </div>
          </div>

          {/* Quick Denominations */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-[#64748B] block">Quick Add Bills:</span>
            <div className="grid grid-cols-4 gap-2 font-mono text-xs font-bold">
              <button
                type="button"
                onClick={handleSetExact}
                className="py-2 px-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAF5] text-[#166534] transition-colors"
              >
                Exact
              </button>
              <button
                type="button"
                onClick={() => handleQuickAdd(500)}
                className="py-2 px-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAF5] text-[#166534] transition-colors"
              >
                +500
              </button>
              <button
                type="button"
                onClick={() => handleQuickAdd(1000)}
                className="py-2 px-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAF5] text-[#166534] transition-colors"
              >
                +1,000
              </button>
              <button
                type="button"
                onClick={() => handleQuickAdd(5000)}
                className="py-2 px-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAF5] text-[#166534] transition-colors"
              >
                +5,000
              </button>
            </div>
          </div>

          {/* Change Display */}
          <div className="p-4 rounded-xl bg-[#F9F6F0] border border-[#E2E8F0] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[#64748B]">
              <Calculator className="w-4 h-4 text-[#166534]" />
              <span>Change Due to Customer:</span>
            </div>
            <div className="text-xl font-bold font-mono text-[#166534]">
              LKR {change.toFixed(2)}
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={processing}
              onClick={onClose}
              className="flex-1 min-h-[48px] border-[#CBD5E1] text-[#64748B] hover:text-[#1E293B] font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={processing || isInsufficient}
              className="flex-1 min-h-[48px] bg-[#166534] text-[#F8FAF5] hover:bg-[#3d4f40] font-bold shadow-xs flex items-center justify-center gap-2"
            >
              {processing ? (
                <span>Completing...</span>
              ) : (
                <>
                  <Check className="w-5 h-5 text-[#DCFCE7]" />
                  <span>Accept LKR {totalAmount.toFixed(2)}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

