'use client';

import React from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Scale, QrCode, Search, Printer, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function WeighingStationPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Weighing Station Terminal"
        description="Search active vegetable catalog, place item on scale or enter weight in kg, generate server-authoritative QR label."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#CDD5C6] border border-[#B7BCBF] text-[#2B382D] font-mono font-bold">
            WEIGHER TERMINAL
          </span>
        }
      />

      {/* Touch-Friendly Station Workspace Mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Product Search & Quick Catalog */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-5 space-y-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#22262A] uppercase tracking-wider flex items-center gap-2">
              <Search className="w-4 h-4 text-[#2B382D]" />
              Product Selection
            </h2>

            {/* Large Search Input for Touch */}
            <div className="relative">
              <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#636D74] pointer-events-none" />
              <input
                type="text"
                disabled
                placeholder="Touch to search fresh vegetables (e.g., Carrots, Tomatoes)..."
                className="w-full pl-11 pr-4 py-3 text-base rounded-xl border border-[#E8D4C6] bg-[#FBF2ED]/60 text-[#636D74] cursor-not-allowed"
              />
            </div>

            {/* Quick Touch Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
              {['Carrot Local', 'Tomato Fresh', 'Red Onion', 'Leeks Premium', 'Cabbage Green', 'Potato Grade A'].map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    disabled
                    className="min-h-[60px] p-3 rounded-xl border border-[#E8D4C6] bg-[#FBF2ED]/40 text-left hover:border-[#CDD5C6] text-xs font-semibold text-[#636D74] flex flex-col justify-between cursor-not-allowed"
                  >
                    <span className="text-[#22262A]">{item}</span>
                    <span className="text-[10px] text-[#636D74] font-mono">Tap in Phase 7</span>
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Scale Weight Entry & QR Label Generation */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 space-y-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E8D4C6] pb-4">
              <h2 className="text-sm font-bold text-[#22262A] uppercase tracking-wider flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#2B382D]" />
                Scale Interface
              </h2>
              <span className="text-xs font-mono font-bold text-[#2B382D] bg-[#CDD5C6] px-2.5 py-0.5 rounded-md border border-[#B7BCBF]">
                Connected: RS-232 / USB
              </span>
            </div>

            {/* Scale Weight Display */}
            <div className="rounded-2xl bg-[#2B382D] text-[#FBF2ED] p-6 text-center space-y-1 shadow-inner">
              <div className="text-xs uppercase tracking-widest text-[#CDD5C6] font-mono font-semibold">
                Stable Net Weight
              </div>
              <div className="text-5xl font-mono font-black text-[#FFE2C3] tracking-tight">
                0.000 <span className="text-xl font-normal text-[#CDD5C6]">kg</span>
              </div>
              <div className="text-[11px] text-[#B7BCBF] font-mono pt-1">
                Precision: 3 decimal places (0.001 kg to 50.000 kg)
              </div>
            </div>

            {/* Touch Action Buttons */}
            <div className="space-y-3">
              <Button
                disabled
                size="lg"
                className="w-full min-h-[52px] text-base font-bold bg-[#2B382D] hover:bg-[#3B4A3D] text-[#FBF2ED] rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-not-allowed"
              >
                <QrCode className="w-5 h-5 text-[#FFE2C3]" />
                Generate & Print QR Label
              </Button>
              <Button
                disabled
                variant="outline"
                size="lg"
                className="w-full min-h-[48px] text-sm font-bold border-[#E8D4C6] text-[#22262A] rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                Reprint Last Label (Same ID)
              </Button>
            </div>

            {/* Security Safeguard Banner */}
            <div className="p-3.5 rounded-xl bg-[#FBF2ED] border border-[#E8D4C6] text-xs text-[#636D74] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#2B382D] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#22262A]">Zero Client Trust:</strong> Selling prices and totals are calculated authoritatively by the NestJS backend upon POST /v1/weighing/labels.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
