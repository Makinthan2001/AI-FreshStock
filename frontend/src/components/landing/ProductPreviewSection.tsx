'use client';

import React, { useState } from 'react';
import {
  Boxes,
  TrendingUp,
  AlertTriangle,
  ClipboardCheck,
  CheckCircle2,
} from 'lucide-react';

type PreviewTab = 'inventory' | 'forecast' | 'expiry' | 'replenishment';

const TABS: { id: PreviewTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inventory', label: 'Inventory Overview', icon: Boxes },
  { id: 'forecast', label: 'Forecast Chart', icon: TrendingUp },
  { id: 'expiry', label: 'Expiry Alerts', icon: AlertTriangle },
  { id: 'replenishment', label: 'Replenishment', icon: ClipboardCheck },
];

const INVENTORY_ROWS = [
  { produce: 'Tomatoes', sku: 'VEG-TOM-01', batches: '3 Active Lots', available: '42.5 kg', status: 'Healthy' },
  { produce: 'Green Beans', sku: 'VEG-BEA-02', batches: '2 Active Lots', available: '18.0 kg', status: 'FEFO Priority' },
  { produce: 'Carrots', sku: 'VEG-CAR-03', batches: '4 Active Lots', available: '64.0 kg', status: 'Healthy' },
  { produce: 'Red Onions', sku: 'VEG-ONI-04', batches: '2 Active Lots', available: '51.2 kg', status: 'Healthy' },
];

const FORECAST_SERIES = [
  { label: 'Tomatoes', expected: 42, lower: 35, upper: 49 },
  { label: 'Carrots', expected: 36, lower: 30, upper: 42 },
  { label: 'Beans', expected: 28, lower: 22, upper: 34 },
  { label: 'Cabbage', expected: 31, lower: 25, upper: 37 },
  { label: 'Potatoes', expected: 48, lower: 41, upper: 55 },
];

const EXPIRY_ALERTS = [
  { batch: 'LOT-2026-B04', product: 'Green Beans', remaining: '6.5 kg', daysLeft: '1 day left', severity: 'Urgent' },
  { batch: 'LOT-2026-T11', product: 'Tomatoes', remaining: '11.0 kg', daysLeft: '2 days left', severity: 'Watch' },
  { batch: 'LOT-2026-S02', product: 'Spinach', remaining: '4.2 kg', daysLeft: '2 days left', severity: 'Watch' },
];

const REPLENISHMENT_PLANS = [
  { product: 'Tomatoes', currentStock: '42.5 kg', forecastDemand: '46.0 kg', recommended: '25.0 kg', note: 'Accounts for 2-day shelf life' },
  { product: 'Green Beans', currentStock: '18.0 kg', forecastDemand: '28.0 kg', recommended: '16.0 kg', note: 'Clears expiring lot first via FEFO' },
  { product: 'Carrots', currentStock: '64.0 kg', forecastDemand: '36.0 kg', recommended: '0.0 kg', note: 'Sufficient stock on hand' },
];

export function ProductPreviewSection() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('inventory');

  return (
    <div className="rounded-3xl border border-[#E2E8F0] bg-white shadow-lg shadow-[#0F172A]/5 overflow-hidden">
      {/* Top Preview Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#F8FAF5] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product preview views">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-[#166534] text-white shadow-xs'
                    : 'bg-white text-[#475569] border border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3 py-1 text-[11px] font-semibold text-[#64748B]">
          <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
          Illustrative Demo Data
        </span>
      </div>

      {/* Preview Body */}
      <div className="p-5 sm:p-8">
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Real-Time Fresh Produce Stock
                </h3>
                <p className="text-xs text-[#64748B]">
                  Batch-level quantities tracked with First-Expired, First-Out (FEFO) priority.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#166534] bg-[#F0FDF4] border border-[#DCFCE7] rounded-lg px-3 py-1.5 w-fit">
                4 Sample Produce Lines
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F8FAF5] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Produce</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Active Batches</th>
                    <th className="px-4 py-3">Available</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {INVENTORY_ROWS.map((row) => (
                    <tr key={row.sku} className="hover:bg-[#F8FAF5]/60">
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">{row.produce}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#64748B]">{row.sku}</td>
                      <td className="px-4 py-3 text-[#475569]">{row.batches}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#0F172A]">{row.available}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            row.status === 'FEFO Priority'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'forecast' && (
          <div className="space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Estimated Daily Demand &amp; Confidence Range (kg)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Illustrative demand forecast showing expected quantity alongside lower and upper bounds.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#166534]" />
                  Expected (kg)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#BBF7D0]" />
                  Upper Bound
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              {FORECAST_SERIES.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/50 p-3.5"
                >
                  <div className="mb-2 flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-[#0F172A]">{item.label}</span>
                    <span className="font-mono text-xs text-[#475569]">
                      Est. <strong className="text-[#166534]">{item.expected} kg</strong>{' '}
                      <span className="text-[#64748B]">
                        (Range: {item.lower}–{item.upper} kg)
                      </span>
                    </span>
                  </div>
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      style={{ width: `${(item.upper / 60) * 100}%` }}
                      className="absolute inset-y-0 left-0 rounded-full bg-[#BBF7D0]"
                    />
                    <div
                      style={{ width: `${(item.expected / 60) * 100}%` }}
                      className="absolute inset-y-0 left-0 rounded-full bg-[#166534]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'expiry' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Shelf-Life &amp; Expiry Monitoring Queue
              </h3>
              <p className="text-xs text-[#64748B]">
                Highlights approaching expiry windows early so staff can prioritise older batches first.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {EXPIRY_ALERTS.map((alert) => (
                <div
                  key={alert.batch}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF5]/60 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{alert.product}</p>
                      <p className="font-mono text-xs text-[#64748B]">{alert.batch}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        alert.severity === 'Urgent'
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      {alert.daysLeft}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-xs">
                    <span className="text-[#64748B]">Remaining Lot</span>
                    <span className="font-mono font-semibold text-[#0F172A]">{alert.remaining}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'replenishment' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Shelf-Life-Aware Replenishment Recommendations
              </h3>
              <p className="text-xs text-[#64748B]">
                Suggested order quantities combining forecasted demand, supplier lead time, and remaining stock.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {REPLENISHMENT_PLANS.map((plan) => (
                <div
                  key={plan.product}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#0F172A]">{plan.product}</span>
                    <CheckCircle2 className="h-4 w-4 text-[#166534]" />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">On Hand</span>
                      <span className="font-mono text-[#0F172A]">{plan.currentStock}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Forecast Demand</span>
                      <span className="font-mono text-[#0F172A]">{plan.forecastDemand}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#E2E8F0] pt-1.5 font-semibold">
                      <span className="text-[#166534]">Suggested Order</span>
                      <span className="font-mono text-[#166534]">{plan.recommended}</span>
                    </div>
                  </div>
                  <p className="rounded-lg bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-medium text-[#166534]">
                    {plan.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
