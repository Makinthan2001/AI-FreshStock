'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/shared/stat-card';
import { ChartCard } from '@/components/shared/chart-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import {
  Boxes,
  TrendingUp,
  Sparkles,
  Bell,
  CreditCard,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Package,
  ShoppingBag,
  Clock,
  Activity,
} from 'lucide-react';
import { getInventoryReport, getSalesReport } from '@/lib/api/reports';
import { getLatestForecast } from '@/lib/api/forecasts';
import { getRecommendations } from '@/lib/api/replenishment';
import { getNotifications } from '@/lib/api/notifications';
import { getAuditLogs } from '@/lib/api/audit';

interface DashboardState {
  grossSalesLkr: number;
  completedRefundsLkr: number;
  netRevenueLkr: number;
  todayNetRevenueLkr: number;
  todayCompletedRefundsLkr: number;
  todaySalesCount: number;
  totalSalesCount: number;
  totalProducts: number;
  availableStockKg: number;
  inventoryValueLkr: number;
  lowStockCount: number;
  expiringCount: number;
  expiredCount: number;
  forecastTotalKg: number;
  forecastDate: string | null;
  forecastItems: Array<{
    id: string;
    name: string;
    qtyKg: number;
    lowerKg: number;
    upperKg: number;
  }>;
  pendingRecsCount: number;
  pendingRecsKg: number;
  lowStockItems: Array<{ id: string; name: string; stockKg: number; minKg: number }>;
  expiringAlerts: Array<{ id: string; title: string; message: string; type: string }>;
  dailySalesBars: Array<{ label: string; revenue: number }>;
  topInventoryBars: Array<{ name: string; stockKg: number; valueLkr: number }>;
  recentActivity: Array<{ id: string; action: string; entity: string; createdAt: string; actor?: string }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const todayStr = new Date().toISOString().slice(0, 10);

      const [invRes, salesRes, todaySalesRes, forecastRes, recRes, notifRes, auditRes] =
        await Promise.all([
          getInventoryReport().catch(() => null),
          getSalesReport().catch(() => null),
          getSalesReport({ dateFrom: todayStr, dateTo: todayStr }).catch(() => null),
          getLatestForecast().catch(() => null),
          getRecommendations({ status: 'PENDING', limit: 100 }).catch(() => null),
          getNotifications({ isRead: false, limit: 10 }).catch(() => null),
          getAuditLogs({ page: 1, limit: 6 }).catch(() => null),
        ]);

      const invItems: Array<{
        productId?: string;
        id?: string;
        name: string;
        totalRemainingKg?: number;
        totalStockKg?: number;
        minStockKg?: number;
        valuation?: number;
      }> = invRes?.items || [];

      const lowStockList = invItems
        .filter((it) => {
          const stock = Number(it.totalRemainingKg ?? it.totalStockKg ?? 0);
          const min = Number(it.minStockKg ?? 0);
          return min > 0 && stock <= min;
        })
        .map((it) => ({
          id: it.productId || it.id || it.name,
          name: it.name,
          stockKg: Number(it.totalRemainingKg ?? it.totalStockKg ?? 0),
          minKg: Number(it.minStockKg ?? 0),
        }));

      const forecastResults = forecastRes?.results || [];
      const forecastTotalKg = forecastResults.reduce(
        (sum: number, r) => sum + Number(r.forecastedQtyKg || 0),
        0,
      );

      const pendingRecs = recRes?.data || [];
      const pendingRecsKg = pendingRecs.reduce(
        (sum, r) => sum + Number(r.recommendedQtyKg || 0),
        0,
      );

      const allNotifs: Array<{ id: string; title: string; message: string; type: string }> =
        notifRes?.items || [];
      const expiryNotifs = allNotifs.filter((n) => n.type === 'EXPIRY' || n.title.toLowerCase().includes('expir'));

      // Extract daily sales breakdown if available from sales report
      const dailyBreakdown: Array<{ date?: string; label?: string; revenue?: number; totalRevenue?: number }> =
        salesRes?.dailyBreakdown || salesRes?.daily || [];

      setData({
        grossSalesLkr: Number(salesRes?.summary?.grossRevenue ?? salesRes?.summary?.totalRevenue ?? 0),
        completedRefundsLkr: Number(salesRes?.summary?.completedRefunds ?? 0),
        netRevenueLkr: Number(salesRes?.summary?.netRevenue ?? salesRes?.summary?.totalRevenue ?? 0),
        todayNetRevenueLkr: Number(todaySalesRes?.summary?.netRevenue ?? todaySalesRes?.summary?.totalRevenue ?? 0),
        todayCompletedRefundsLkr: Number(todaySalesRes?.summary?.completedRefunds ?? 0),
        todaySalesCount: Number(todaySalesRes?.summary?.totalSalesCount ?? todaySalesRes?.summary?.totalSales ?? 0),
        totalSalesCount: Number(salesRes?.summary?.totalSalesCount ?? salesRes?.summary?.totalSales ?? 0),
        totalProducts: Number(invRes?.summary?.activeProducts ?? invItems.length ?? 0),
        availableStockKg: Number(invRes?.summary?.totalStockKg ?? invRes?.totalStockKg ?? 0),
        inventoryValueLkr: Number(invRes?.summary?.totalValuation ?? invRes?.totalValuation ?? 0),
        lowStockCount: Number(invRes?.summary?.lowStockCount ?? lowStockList.length),
        expiringCount: Number(invRes?.summary?.expiringSoonBatches ?? expiryNotifs.length),
        expiredCount: Number(invRes?.summary?.expiredBatches ?? 0),
        forecastTotalKg,
        forecastDate: forecastRes?.runDate ? String(forecastRes.runDate).slice(0, 10) : null,
        forecastItems: forecastResults.slice(0, 5).map((r) => ({
          id: r.id,
          name: r.product?.name || 'Vegetable',
          qtyKg: Number(r.forecastedQtyKg || 0),
          lowerKg: Number(r.lowerBoundKg || 0),
          upperKg: Number(r.upperBoundKg || r.forecastedQtyKg || 0),
        })),
        pendingRecsCount: pendingRecs.length,
        pendingRecsKg,
        lowStockItems: lowStockList.slice(0, 5),
        expiringAlerts: allNotifs.slice(0, 5),
        dailySalesBars: dailyBreakdown.slice(-7).map((d) => ({
          label: String(d.date || d.label || '').slice(5),
          revenue: Number(d.revenue ?? d.totalRevenue ?? 0),
        })),
        topInventoryBars: [...invItems]
          .sort(
            (a, b) =>
              Number(b.totalRemainingKg ?? b.totalStockKg ?? 0) -
              Number(a.totalRemainingKg ?? a.totalStockKg ?? 0),
          )
          .slice(0, 5)
          .map((it) => ({
            name: it.name,
            stockKg: Number(it.totalRemainingKg ?? it.totalStockKg ?? 0),
            valueLkr: Number(it.valuation ?? 0),
          })),
        recentActivity: (auditRes?.items || []).map((a) => ({
          id: a.id,
          action: a.action,
          entity: a.entity,
          createdAt: a.createdAt,
          actor: a.actor?.username,
        })),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const maxInvKg = Math.max(1, ...(data?.topInventoryBars.map((b) => b.stockKg) || [1]));
  const maxSalesRev = Math.max(1, ...(data?.dailySalesBars.map((b) => b.revenue) || [1]));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dashboard"
        description="Sales, stock, alerts, and AI demand."
        breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Dashboard' }]}
        actions={
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-4">
        <StatCard
          title="Gross Sales"
          value={`LKR ${(data?.grossSalesLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`${data?.totalSalesCount || 0} completed sales`}
          icon={CreditCard}
          tone="slate"
          loading={loading}
        />
        <StatCard
          title="Completed Refunds"
          value={`LKR ${(data?.completedRefundsLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="REFUNDED payouts"
          icon={AlertTriangle}
          tone={(data?.completedRefundsLkr || 0) > 0 ? 'amber' : 'slate'}
          loading={loading}
        />
        <StatCard
          title="Net Revenue"
          value={`LKR ${(data?.netRevenueLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Gross - Completed Refunds"
          icon={TrendingUp}
          tone="green"
          loading={loading}
        />
        <StatCard
          title="Today's Net Revenue"
          value={`LKR ${(data?.todayNetRevenueLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`${data?.todaySalesCount || 0} sales today`}
          icon={ShoppingBag}
          tone="blue"
          loading={loading}
        />
        <StatCard
          title="Available Products"
          value={data?.totalProducts ?? 0}
          subtitle="Active catalog"
          icon={Package}
          tone="green"
          loading={loading}
        />
        <StatCard
          title="Available Stock"
          value={`${(data?.availableStockKg || 0).toFixed(2)} kg`}
          subtitle={`LKR ${(data?.inventoryValueLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} value`}
          icon={Boxes}
          tone="green"
          loading={loading}
        />
        <StatCard
          title="Low Stock Items"
          value={data?.lowStockCount ?? 0}
          subtitle="Below minimum"
          icon={AlertTriangle}
          tone={(data?.lowStockCount || 0) > 0 ? 'amber' : 'green'}
          loading={loading}
        />
        <StatCard
          title="Expiring Products"
          value={data?.expiringCount ?? 0}
          subtitle={`${data?.expiredCount ?? 0} expired`}
          icon={Clock}
          tone={(data?.expiringCount || 0) > 0 ? 'red' : 'green'}
          loading={loading}
        />
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Inventory Overview"
          subtitle="Top stocked produce (kg)"
          action={
            <Link href="/inventory" className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1">
              Inventory <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
          ) : !data || data.topInventoryBars.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#64748B]">
              No active batch stock recorded yet. Receive a purchase order to populate stock levels.
            </p>
          ) : (
            <div className="space-y-3">
              {data.topInventoryBars.map((bar) => {
                const pct = Math.max(6, (bar.stockKg / maxInvKg) * 100);
                return (
                  <div key={bar.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#1E293B]">{bar.name}</span>
                      <span className="font-mono font-semibold text-[#166534]">
                        {bar.stockKg.toFixed(2)} kg
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F0FDF4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#166534]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Daily Sales Performance"
          subtitle="Completed POS revenue over recent operating days"
          action={
            <Link href="/reports" className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1">
              Full Reports <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
          ) : !data || data.dailySalesBars.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B] space-y-1">
              <p>Net POS revenue: <strong className="text-[#1E293B]">LKR {(data?.netRevenueLkr || 0).toFixed(2)}</strong> (Gross LKR {(data?.grossSalesLkr || 0).toFixed(2)} − Refunds LKR {(data?.completedRefundsLkr || 0).toFixed(2)})</p>
              <p>Daily bar breakdown populates as POS sales are completed across days.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.dailySalesBars.map((bar) => {
                const pct = Math.max(6, (bar.revenue / maxSalesRev) * 100);
                return (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono text-[#64748B]">{bar.label}</span>
                      <span className="font-mono font-semibold text-[#1E293B]">
                        LKR {bar.revenue.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#22C55E]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      </div>

      {/* AI Forecasting & Replenishment Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="AI Sales Forecast"
          subtitle={
            data?.forecastDate
              ? `Day-ahead demand predictions for ${data.forecastDate}`
              : 'Run day-ahead ML forecast to inspect expected demand'
          }
          badge={<StatusBadge label={`${(data?.forecastTotalKg || 0).toFixed(2)} kg total`} variant="success" />}
          action={
            <Link href="/forecasts" className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1">
              View Forecast <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="h-36 animate-pulse rounded-lg bg-slate-100" />
          ) : !data || data.forecastItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              No forecast run available yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {data.forecastItems.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#1E293B]">{item.name}</div>
                    <div className="text-[11px] text-[#64748B] font-mono">
                      Range: {item.lowerKg.toFixed(1)} – {item.upperKg.toFixed(1)} kg
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-[#166534]">
                    {item.qtyKg.toFixed(2)} kg
                  </span>
                </div>
              ))}
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Inventory Alerts & Replenishment"
          subtitle="Low stock, near-expiry warnings, and pending order recommendations"
          action={
            <Link href="/replenishment" className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1">
              Replenishment <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F0FDF4] p-3 text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#166534]" />
                <span className="font-semibold text-[#1E293B]">Pending Replenishment Orders</span>
              </div>
              <span className="font-mono font-bold text-[#166534]">
                {data?.pendingRecsCount || 0} items ({(data?.pendingRecsKg || 0).toFixed(1)} kg)
              </span>
            </div>

            {data?.expiringAlerts && data.expiringAlerts.length > 0 ? (
              <div className="space-y-2">
                {data.expiringAlerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                    <div className="font-semibold text-amber-900">{alert.title}</div>
                    <div className="text-amber-800 mt-0.5">{alert.message}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-[#64748B]">
                No active expiry or low-stock notifications.
              </p>
            )}
          </div>
        </ChartCard>
      </div>

      {/* Recent System Activity */}
      <ChartCard
        title="Recent Activity"
        subtitle="Latest audited operations across inventory, POS, and administration"
        action={
          <Link href="/audit-logs" className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1">
            Audit Logs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {loading ? (
          <div className="h-28 animate-pulse rounded-lg bg-slate-100" />
        ) : !data || data.recentActivity.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#64748B]">No recent audit activity recorded.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {data.recentActivity.map((act) => (
              <div key={act.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-[#166534]" />
                  <span className="font-mono font-semibold text-[#1E293B]">{act.action}</span>
                  <span className="text-[#64748B]">• {act.entity}</span>
                </div>
                <span className="text-[#64748B]">
                  {act.actor ? `${act.actor} • ` : ''}
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </ChartCard>
    </div>
  );
}
