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
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E8D4C6] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E8D4C6] flex items-center justify-between bg-[#FBF2ED]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2B382D] text-[#FFE2C3] flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#22262A]">Card Terminal Payment</h3>
              <p className="text-xs text-[#636D74] font-mono">SIMULATED ENVIRONMENT</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={processing}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#636D74] hover:text-[#22262A] hover:bg-black/5 transition-colors disabled:opacity-50"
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
          <div className="p-5 rounded-2xl bg-gradient-to-br from-[#2B382D] to-[#1E2620] text-white shadow-lg space-y-4">
            <div className="flex justify-between items-center text-xs">
              <span className="font-mono text-[#CDD5C6] tracking-wider uppercase">Contactless EMV</span>
              <Wifi className="w-5 h-5 text-[#FFE2C3] rotate-90" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-[#B7BCBF] font-mono uppercase block">Total Amount</span>
              <div className="text-3xl font-black font-mono text-[#FFE2C3]">
                LKR {totalAmount.toFixed(2)}
              </div>
            </div>

            <div className="flex justify-between items-end pt-2 text-xs font-mono">
              <div>
                <span className="text-[9px] text-[#B7BCBF] block uppercase">Card Number</span>
                <span className="tracking-widest">•••• •••• •••• {last4}</span>
              </div>
              <span className="font-bold text-sm text-[#CDD5C6]">{network}</span>
            </div>
          </div>

          {/* Card Network Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#22262A] uppercase tracking-wider block">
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
                      ? 'border-[#2B382D] bg-[#2B382D] text-[#FFE2C3]'
                      : 'border-[#E8D4C6] bg-white text-[#4A3B2C] hover:bg-[#FBF2ED]'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>
          </div>

          {/* Authorization Code Preview */}
          <div className="p-3 rounded-xl bg-[#FBF2ED] border border-[#E8D4C6] text-xs flex justify-between items-center font-mono">
            <span className="text-[#636D74]">Generated Auth Code:</span>
            <span className="font-bold text-[#2B382D]">{authCode}</span>
          </div>

          {/* Actions */}
          <div className="pt-2 flex gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={processing}
              onClick={onClose}
              className="flex-1 min-h-[48px] border-[#B7BCBF] text-[#636D74] hover:text-[#22262A] font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={processing}
              className="flex-1 min-h-[48px] bg-[#2B382D] text-[#FBF2ED] hover:bg-[#3d4f40] font-bold shadow-xs flex items-center justify-center gap-2"
            >
              {processing ? (
                <span>Simulating Tap...</span>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-[#FFE2C3]" />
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

