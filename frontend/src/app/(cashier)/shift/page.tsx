'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  Banknote,
  CreditCard,
  Calculator,
  RefreshCw,
  ShoppingBag,
  Weight,
  AlertTriangle,
  Printer,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getShiftSummary } from '@/lib/api/pos';
import { ShiftSummary } from '@/lib/api/types';

export default function CashierShiftPage() {
  const [shiftData, setShiftData] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cash Drawer Balance Form
  const [openingFloatStr, setOpeningFloatStr] = useState('5000.00');
  const [actualCashStr, setActualCashStr] = useState('');

  const fetchShift = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getShiftSummary();
      setShiftData(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load shift summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShift();
  }, []);

  const openingFloat = parseFloat(openingFloatStr) || 0;
  const cashSales = shiftData ? parseFloat(String(shiftData.totalCashAmount)) || 0 : 0;
  const cashRefunds = shiftData ? parseFloat(String(shiftData.cashRefundsAmount ?? 0)) || 0 : 0;
  const netCashCollections = shiftData
    ? parseFloat(String(shiftData.netCashCollections ?? cashSales - cashRefunds)) || 0
    : 0;
  const cardSales = shiftData ? parseFloat(String(shiftData.totalSimulatedCardAmount)) || 0 : 0;
  const cardRefunds = shiftData
    ? parseFloat(String(shiftData.simulatedCardRefundsAmount ?? 0)) || 0
    : 0;
  const totalRevenue = shiftData ? parseFloat(String(shiftData.totalSalesAmount)) || 0 : 0;

  // Expected Cash = Opening Float + Cash Sales - Completed Cash Refunds
  const expectedCashInDrawer = openingFloat + cashSales - cashRefunds;
  const actualCash = actualCashStr ? parseFloat(actualCashStr) : null;
  const cashDifference = actualCash !== null ? actualCash - expectedCashInDrawer : null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Shift Summary & Drawer Balance"
        description="Daily sales collections, cash in drawer tally, simulated card totals, and closing handover reconciliation."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#E2E8F0] text-[#166534] font-mono font-bold">
            CASHIER REGISTER #01
          </span>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Date & Refresh */}
      <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Calendar className="w-5 h-5 text-[#166534]" />
          <div>
            <span className="text-xs text-[#64748B] block">Shift Date</span>
            <span className="text-sm font-bold font-mono text-[#1E293B]">
              {shiftData?.shiftDate || new Date().toISOString().slice(0, 10)}
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchShift}
          disabled={loading}
          className="border-[#E2E8F0] text-[#166534] font-bold"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Tally
        </Button>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Cash Sales */}
        <div className="p-5 rounded-2xl border border-[#DCFCE7] bg-[#DCFCE7]/20 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-[#166534] tracking-wider">
              Cash Sales
            </span>
            <Banknote className="w-4 h-4 text-[#166534]" />
          </div>
          <div className="text-2xl font-black font-mono text-[#166534]">
            LKR {cashSales.toFixed(2)}
          </div>
          <span className="text-[11px] text-[#166534]/80 font-mono">
            {shiftData?.totalSalesCount || 0} completed checkouts
          </span>
        </div>

        {/* Cash Refunds */}
        <div className="p-5 rounded-2xl border border-rose-200 bg-rose-50/40 shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-rose-800 tracking-wider block">
            Cash Refunds
          </span>
          <div className="text-2xl font-black font-mono text-rose-700">
            LKR {cashRefunds.toFixed(2)}
          </div>
          <span className="text-[11px] text-rose-700/80 font-mono">
            Paid from physical drawer
          </span>
        </div>

        {/* Net Cash Collections */}
        <div className="p-5 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#64748B] tracking-wider block">
            Net Cash Collections
          </span>
          <div className="text-2xl font-black font-mono text-[#166534]">
            LKR {netCashCollections.toFixed(2)}
          </div>
          <span className="text-[11px] text-[#64748B] font-mono">
            Cash Sales - Cash Refunds
          </span>
        </div>

        {/* Simulated Card Payments */}
        <div className="p-5 rounded-2xl border border-amber-300 bg-amber-50/50 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-amber-900 tracking-wider">
              Simulated Card
            </span>
            <CreditCard className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-900">
            LKR {(cardSales - cardRefunds).toFixed(2)}
          </div>
          <span className="text-[10px] text-amber-800 font-mono block">
            Gross {cardSales.toFixed(2)} • Refunds {cardRefunds.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Drawer Balance Reconciliation Form */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
          <Calculator className="w-5 h-5 text-[#166534]" />
          <h2 className="text-sm font-bold text-[#1E293B] uppercase tracking-wider">
            Cash Drawer Balance Reconciliation
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Opening Float */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
              Opening Cash Float (LKR)
            </label>
            <input
              type="number"
              step="0.01"
              value={openingFloatStr}
              onChange={(e) => setOpeningFloatStr(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white font-mono font-bold text-sm text-[#1E293B] focus:border-[#166534] focus:outline-none"
            />
            <span className="text-[11px] text-[#64748B] block">
              Standard register cash reserve at shift start
            </span>
          </div>

          {/* Expected Cash in Drawer */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
              Expected Cash in Drawer
            </label>
            <div className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/60 font-mono font-black text-sm text-[#166534]">
              LKR {expectedCashInDrawer.toFixed(2)}
            </div>
            <span className="text-[11px] text-[#64748B] block font-mono">
              Float ({openingFloat.toFixed(2)}) + Cash Sales ({cashSales.toFixed(2)}) - Cash Refunds ({cashRefunds.toFixed(2)})
            </span>
          </div>

          {/* Actual Cash Counted */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
              Actual Cash Counted (LKR)
            </label>
            <input
              type="number"
              step="0.01"
              value={actualCashStr}
              onChange={(e) => setActualCashStr(e.target.value)}
              placeholder="Enter physical cash tally..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white font-mono font-bold text-sm text-[#1E293B] focus:border-[#166534] focus:outline-none"
            />
            <span className="text-[11px] text-[#64748B] block">
              Counted physical banknotes and coins
            </span>
          </div>
        </div>

        {/* Reconciliation Status Alert */}
        {actualCash !== null && cashDifference !== null && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center justify-between font-mono ${
              Math.abs(cashDifference) < 0.01
                ? 'bg-[#DCFCE7]/30 border-[#DCFCE7] text-[#166534]'
                : cashDifference > 0
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="font-bold">
                {Math.abs(cashDifference) < 0.01
                  ? 'DRAWER PERFECTLY BALANCED (0.00 discrepancy)'
                  : cashDifference > 0
                  ? `DRAWER OVERAGE: +LKR ${cashDifference.toFixed(2)}`
                  : `DRAWER SHORTAGE: -LKR ${Math.abs(cashDifference).toFixed(2)}`}
              </span>
            </div>
            <span className="text-xs">
              Counted: LKR {actualCash.toFixed(2)} vs Expected: LKR {expectedCashInDrawer.toFixed(2)}
            </span>
          </div>
        )}

        {/* Print Shift Handover Report */}
        <div className="pt-2 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="border-[#CBD5E1] text-[#166534] hover:bg-[#F8FAF5] font-bold flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print Shift Handover Report
          </Button>
        </div>
      </div>
    </div>
  );
}
