import React from 'react';
import {
  TrendingUp,
  AlertTriangle,
  PackageCheck,
  BarChart3,
  Clock,
} from 'lucide-react';

const SAMPLE_STOCK = [
  { name: 'Tomatoes', stock: '42.5 kg', status: 'FEFO Active', tone: 'green' },
  { name: 'Green Beans', stock: '18.0 kg', status: 'Expiring in 2d', tone: 'amber' },
  { name: 'Carrots', stock: '64.0 kg', status: 'Optimal', tone: 'green' },
];

const MINI_FORECAST_BARS = [
  { day: 'Mon', height: 48 },
  { day: 'Tue', height: 62 },
  { day: 'Wed', height: 55 },
  { day: 'Thu', height: 76 },
  { day: 'Fri', height: 90 },
  { day: 'Sat', height: 84 },
];

export function HeroDashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      {/* Subtle soft green backdrop glow */}
      <div
        aria-hidden="true"
        className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-[#DCFCE7]/80 via-[#F0FDF4]/70 to-[#E2E8F0]/40 blur-xl"
      />

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-[#0F172A]/5">
        {/* Mock Browser / App Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAF5] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="ml-2 text-xs font-semibold text-[#1E293B]">
              Operations Overview
            </span>
          </div>
          <span className="rounded-full border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
            Illustrative Preview
          </span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/70 p-3">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
                <span>Stock Ready</span>
                <PackageCheck className="h-3.5 w-3.5 text-[#166534]" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-[#0F172A]">
                124.5 kg
              </p>
              <p className="text-[11px] font-medium text-[#166534]">
                FEFO tracked
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/70 p-3">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
                <span>Forecast</span>
                <TrendingUp className="h-3.5 w-3.5 text-[#166534]" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-[#0F172A]">
                +14.2%
              </p>
              <p className="text-[11px] font-medium text-[#64748B]">
                Weekend range
              </p>
            </div>

            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#92400E]">
                <span>Expiry Watch</span>
                <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-[#0F172A]">
                2 Batches
              </p>
              <p className="text-[11px] font-medium text-[#B45309]">
                Prioritise sale
              </p>
            </div>
          </div>

          {/* Middle Grid: Demand Forecast Mini Chart & Profit Strategy */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:col-span-3">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    6-Day Demand Forecast
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Estimated daily kg range
                  </p>
                </div>
                <BarChart3 className="h-4 w-4 text-[#166534]" />
              </div>
              <div className="flex h-24 items-end justify-between gap-2 pt-2">
                {MINI_FORECAST_BARS.map((bar) => (
                  <div
                    key={bar.day}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <div className="relative flex h-16 w-full items-end justify-center rounded-md bg-[#F0FDF4]">
                      <div
                        style={{ height: `${bar.height}%` }}
                        className="w-full rounded-md bg-gradient-to-t from-[#166534] to-[#22C55E] transition-all"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-[#64748B]">
                      {bar.day}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-[#BBF7D0] bg-gradient-to-br from-[#F0FDF4] to-white p-3.5 sm:col-span-2">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534]">
                  <Clock className="h-3 w-3" />
                  Replenishment Plan
                </span>
                <p className="mt-1.5 text-sm font-bold text-[#0F172A]">
                  Shelf-Life Aware
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                  Balances order volume against lead time and spoilage risk.
                </p>
              </div>
              <div className="mt-3 rounded-lg border border-[#DCFCE7] bg-white px-2.5 py-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">Simulated Wastage</span>
                  <span className="font-semibold text-[#166534]">Lowered</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Vegetable Availability List */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/60 p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <span>Vegetable Inventory</span>
              <span>Batch Status</span>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {SAMPLE_STOCK.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between py-2 first:pt-1 last:pb-0 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-[#0F172A]">{item.name}</span>
                    <span className="font-mono text-[11px] text-[#64748B]">
                      {item.stock}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.tone === 'amber'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#DCFCE7] text-[#166534]'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
