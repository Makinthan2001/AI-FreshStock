'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CreditCard, X, Check, AlertTriangle, ShieldCheck, Wifi } from 'lucide-react';

interface SimulatedCardModalProps {
  totalAmount: number;
  onClose: () => void;
  onComplete: (data: {
    amount: number;
    idempotencyKey: string;
    referenceNumber: string;
    notes: string;
  }) => Promise<void>;
  processing: boolean;
}

export function SimulatedCardModal({
  totalAmount,
  onClose,
  onComplete,
  processing,
}: SimulatedCardModalProps) {
  const [network, setNetwork] = useState<'Visa' | 'Mastercard' | 'UnionPay'>('Visa');
  const [last4] = useState(() => Math.floor(1000 + Math.random() * 9000).toString());
  const [authCode] = useState(() => `SIM-AUTH-${Math.floor(100000 + Math.random() * 900000)}`);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const idempotencyKey = `idemp-sim-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    try {
      await onComplete({
        amount: totalAmount,
        idempotencyKey,
        referenceNumber: authCode,
        notes: `Simulated ${network} ****${last4} approved`,
      });
    } catch (err: any) {
      setError(err?.message || 'Simulated card transaction failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAF5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#166534] text-[#DCFCE7] flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1E293B]">Card Terminal Payment</h3>
              <p className="text-xs text-[#64748B] font-mono">SIMULATED ENVIRONMENT</p>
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
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* CRITICAL SECURITY & REGULATORY BANNER */}
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 space-y-1.5 shadow-xs">
            <div className="flex items-center gap-2 font-bold text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>SIMULATED CARD PAYMENT</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              No real credit or debit card is charged. No cardholder data or CVVs are collected or stored.
              This simulates an EMV contactless tap or chip authorization.
            </p>
          </div>

          {/* Simulated Payment Terminal Card Widget */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-[#166534] to-[#1E2620] text-white shadow-lg space-y-4">
            <div className="flex justify-between items-center text-xs">
              <span className="font-mono text-[#DCFCE7] tracking-wider uppercase">Contactless EMV</span>
              <Wifi className="w-5 h-5 text-[#DCFCE7] rotate-90" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-[#CBD5E1] font-mono uppercase block">Total Amount</span>
              <div className="text-3xl font-black font-mono text-[#DCFCE7]">
                LKR {totalAmount.toFixed(2)}
              </div>
            </div>

            <div className="flex justify-between items-end pt-2 text-xs font-mono">
              <div>
                <span className="text-[9px] text-[#CBD5E1] block uppercase">Card Number</span>
                <span className="tracking-widest">•••• •••• •••• {last4}</span>
              </div>
              <span className="font-bold text-sm text-[#DCFCE7]">{network}</span>
            </div>
          </div>

          {/* Card Network Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
              Simulated Card Network
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Visa', 'Mastercard', 'UnionPay'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetwork(net)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                    network === net
                      ? 'border-[#166534] bg-[#166534] text-[#DCFCE7]'
                      : 'border-[#E2E8F0] bg-white text-[#166534] hover:bg-[#F8FAF5]'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>
          </div>

          {/* Authorization Code Preview */}
          <div className="p-3 rounded-xl bg-[#F8FAF5] border border-[#E2E8F0] text-xs flex justify-between items-center font-mono">
            <span className="text-[#64748B]">Generated Auth Code:</span>
            <span className="font-bold text-[#166534]">{authCode}</span>
          </div>

          {/* Actions */}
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
              disabled={processing}
              className="flex-1 min-h-[48px] bg-[#166534] text-[#F8FAF5] hover:bg-[#3d4f40] font-bold shadow-xs flex items-center justify-center gap-2"
            >
              {processing ? (
                <span>Simulating Tap...</span>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-[#DCFCE7]" />
                  <span>Simulate Tap & Pay</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

