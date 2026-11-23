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
  const cardSales = shiftData ? parseFloat(String(shiftData.totalSimulatedCardAmount)) || 0 : 0;
  const totalRevenue = shiftData ? parseFloat(String(shiftData.totalSalesAmount)) || 0 : 0;

  // Expected Cash = Opening Float + Cash Sales
  const expectedCashInDrawer = openingFloat + cashSales;
  const actualCash = actualCashStr ? parseFloat(actualCashStr) : null;
  const cashDifference = actualCash !== null ? actualCash - expectedCashInDrawer : null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Shift Summary & Drawer Balance"
        description="Daily sales collections, cash in drawer tally, simulated card totals, and closing handover reconciliation."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FFE2C3] border border-[#E8D4C6] text-[#4A3B2C] font-mono font-bold">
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
      <div className="p-4 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Calendar className="w-5 h-5 text-[#2B382D]" />
          <div>
            <span className="text-xs text-[#636D74] block">Shift Date</span>
            <span className="text-sm font-bold font-mono text-[#22262A]">
              {shiftData?.shiftDate || new Date().toISOString().slice(0, 10)}
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchShift}
          disabled={loading}
          className="border-[#E8D4C6] text-[#2B382D] font-bold"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Tally
        </Button>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales */}
        <div className="p-5 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#636D74] tracking-wider block">
            Total Revenue
          </span>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            LKR {totalRevenue.toFixed(2)}
          </div>
          <span className="text-[11px] text-[#636D74] font-mono">
            {shiftData?.totalSalesCount || 0} completed checkouts
          </span>
        </div>

        {/* Cash in Drawer */}
        <div className="p-5 rounded-2xl border border-[#CDD5C6] bg-[#CDD5C6]/20 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-[#2B382D] tracking-wider">
              Cash Sales
            </span>
            <Banknote className="w-4 h-4 text-[#2B382D]" />
          </div>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            LKR {cashSales.toFixed(2)}
          </div>
          <span className="text-[11px] text-[#2B382D]/80 font-mono">
            Physically received cash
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
            LKR {cardSales.toFixed(2)}
          </div>
          <span className="text-[10px] text-amber-800 font-mono block">
            ⚠️ Simulated Electronic Tap
          </span>
        </div>

        {/* Items & Net Weight */}
        <div className="p-5 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#636D74] tracking-wider block">
            Produce Dispensed
          </span>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            {shiftData ? Number(shiftData.totalWeightSoldKg).toFixed(2) : '0.00'} kg
          </div>
          <span className="text-[11px] text-[#636D74] font-mono">
            {shiftData?.totalItemsSold || 0} weighing labels sold
          </span>
        </div>
      </div>

      {/* Drawer Balance Reconciliation Form */}
      <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-2 border-b border-[#E8D4C6] pb-3">
          <Calculator className="w-5 h-5 text-[#2B382D]" />
          <h2 className="text-sm font-bold text-[#22262A] uppercase tracking-wider">
            Cash Drawer Balance Reconciliation
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Opening Float */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#22262A] uppercase tracking-wider block">
              Opening Cash Float (LKR)
            </label>
            <input
              type="number"
              step="0.01"
              value={openingFloatStr}
              onChange={(e) => setOpeningFloatStr(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8D4C6] bg-white font-mono font-bold text-sm text-[#22262A] focus:border-[#2B382D] focus:outline-none"
            />
            <span className="text-[11px] text-[#636D74] block">
              Standard register cash reserve at shift start
            </span>
          </div>

          {/* Expected Cash in Drawer */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#22262A] uppercase tracking-wider block">
              Expected Cash in Drawer
            </label>
            <div className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8D4C6] bg-[#FBF2ED]/60 font-mono font-black text-sm text-[#2B382D]">
              LKR {expectedCashInDrawer.toFixed(2)}
            </div>
            <span className="text-[11px] text-[#636D74] block font-mono">
              Float ({openingFloat.toFixed(2)}) + Cash Sales ({cashSales.toFixed(2)})
            </span>
          </div>

          {/* Actual Cash Counted */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#22262A] uppercase tracking-wider block">
              Actual Cash Counted (LKR)
            </label>
            <input
              type="number"
              step="0.01"
              value={actualCashStr}
              onChange={(e) => setActualCashStr(e.target.value)}
              placeholder="Enter physical cash tally..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8D4C6] bg-white font-mono font-bold text-sm text-[#22262A] focus:border-[#2B382D] focus:outline-none"
            />
            <span className="text-[11px] text-[#636D74] block">
              Counted physical banknotes and coins
            </span>
          </div>
        </div>

        {/* Reconciliation Status Alert */}
        {actualCash !== null && cashDifference !== null && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center justify-between font-mono ${
              Math.abs(cashDifference) < 0.01
                ? 'bg-[#CDD5C6]/30 border-[#CDD5C6] text-[#2B382D]'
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
            className="border-[#B7BCBF] text-[#2B382D] hover:bg-[#FBF2ED] font-bold flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print Shift Handover Report
          </Button>
        </div>
      </div>
    </div>
  );
}
