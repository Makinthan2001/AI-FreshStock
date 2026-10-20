'use client';

import React from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { CreditCard, QrCode, ShoppingCart, Banknote, ShieldAlert, Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PosCheckoutPage() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="POS Cashier Terminal"
        description="Scan weighing QR labels, verify server-calculated items, accept cash or simulated card payments, issue receipts."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FFE2C3] border border-[#E8D4C6] text-[#4A3B2C] font-mono font-bold">
            CASHIER POS
          </span>
        }
      />

      {/* POS Touch Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: QR Scanner & Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {/* Scanner / Code Entry Bar */}
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <QrCode className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2B382D] pointer-events-none" />
                <input
                  type="text"
                  disabled
                  placeholder="Scan QR barcode or enter 8-char Label Code..."
                  className="w-full pl-11 pr-4 py-3 text-base rounded-xl border border-[#E8D4C6] bg-[#FBF2ED]/60 text-[#636D74] font-mono cursor-not-allowed"
                />
              </div>
              <Button
                disabled
                size="lg"
                className="min-h-[48px] px-5 bg-[#2B382D] text-[#FBF2ED] rounded-xl flex items-center justify-center gap-2 cursor-not-allowed font-bold"
              >
                <Camera className="w-5 h-5 text-[#FFE2C3]" />
                Scan Camera
              </Button>
            </div>
            <div className="text-[11px] text-[#636D74] flex items-center justify-between font-mono">
              <span>Ready for barcode scanner input (Enter/Return terminated)</span>
              <span className="font-bold text-[#2B382D]">Station #01</span>
            </div>
          </div>

          {/* Cart Table or Empty State */}
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 min-h-[350px] flex flex-col justify-center shadow-xs">
            <EmptyState
              icon={<ShoppingCart className="w-8 h-8 text-[#2B382D]" />}
              title="Cart is empty"
              description="Scan a weighing QR label or enter an active label code to begin customer checkout."
            />
          </div>
        </div>

        {/* Right Column: Checkout Summary & Payment Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 space-y-6 shadow-xs">
            <h2 className="text-sm font-bold text-[#22262A] uppercase tracking-wider border-b border-[#E8D4C6] pb-3">
              Payment Summary
            </h2>

            {/* Total Display */}
            <div className="rounded-2xl bg-[#2B382D] text-[#FBF2ED] p-5 text-right space-y-1 shadow-inner">
              <span className="text-xs uppercase tracking-wider text-[#CDD5C6] font-mono block">
                Total Payable (LKR)
              </span>
              <div className="text-4xl font-mono font-black text-[#FFE2C3]">
                0.00
              </div>
              <span className="text-[10px] text-[#B7BCBF] font-mono block pt-1">
                Server Authoritative • Zero Client Calculation
              </span>
            </div>

            {/* Payment Method Touch Buttons */}
            <div className="space-y-3 pt-2">
              <Button
                disabled
                size="lg"
                className="w-full min-h-[52px] text-base font-bold bg-[#CDD5C6] text-[#2B382D] hover:bg-[#BCC4B5] border border-[#B7BCBF] rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-not-allowed"
              >
                <Banknote className="w-5 h-5" />
                Cash Payment
              </Button>

              <Button
                disabled
                variant="outline"
                size="lg"
                className="w-full min-h-[52px] text-base font-bold border-[#E8D4C6] bg-[#FFE2C3]/40 text-[#4A3B2C] rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <CreditCard className="w-5 h-5 text-[#4A3B2C]" />
                SIMULATED Card Payment
              </Button>

              <Button
                disabled
                variant="ghost"
                size="sm"
                className="w-full text-[#636D74] hover:text-rose-600 cursor-not-allowed font-medium"
              >
                <X className="w-4 h-4 mr-1" />
                Cancel Checkout
              </Button>
            </div>

            {/* Architecture Banner */}
            <div className="p-3.5 rounded-xl bg-[#FBF2ED] border border-[#E8D4C6] text-xs text-[#636D74] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#2B382D] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#22262A]">Double-Scan Guard:</strong> Labels are atomically verified and locked via database row-level locking. Cannot be scanned twice or after expiry.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
