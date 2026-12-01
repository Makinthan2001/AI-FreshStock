'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import {
  Boxes,
  TrendingUp,
  Sparkles,
  Bell,
  CreditCard,
  Trash2,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Package,
  ShoppingBag,
  Bot,
} from 'lucide-react';
import { getInventoryReport, getSalesReport } from '@/lib/api/reports';
import { getLatestForecast } from '@/lib/api/forecasts';
import { getRecommendations } from '@/lib/api/replenishment';
import { getNotifications } from '@/lib/api/notifications';
import { getWastageSummary } from '@/lib/api/wastage';

interface DashboardData {
  inventoryTotalKg: number;
  inventoryValueLkr: number;
  activeProductCount: number;
  expiringSoonCount: number;
  salesRevenueLkr: number;
  salesCount: number;
  forecastTotalKg: number;
  forecastDate: string | null;
  forecastItems: Array<{ id: string; name: string; qtyKg: number }>;
  pendingReplenishmentCount: number;
  pendingReplenishmentKg: number;
  wastageCostLkr: number;
  unreadNotifications: Array<{ id: string; title: string; message: string; type: string }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, salesRes, forecastRes, recRes, notifRes, wasteRes] = await Promise.all([
        getInventoryReport().catch(() => null),
        getSalesReport().catch(() => null),
        getLatestForecast().catch(() => null),
        getRecommendations({ status: 'PENDING', limit: 100 }).catch(() => null),
        getNotifications({ isRead: false, limit: 6 }).catch(() => null),
        getWastageSummary().catch(() => null),
      ]);

      const forecastResults = forecastRes?.results || [];
      const forecastTotalKg = forecastResults.reduce(
        (sum: number, r) => sum + Number(r.forecastedQtyKg || 0),
        0,
      );

      const pendingRecs = recRes?.data || [];
      const pendingReplenishmentKg = pendingRecs.reduce(
        (sum, r) => sum + Number(r.recommendedQtyKg || 0),
        0,
      );

      setData({
        inventoryTotalKg: Number(invRes?.summary?.totalStockKg ?? invRes?.totalStockKg ?? 0),
        inventoryValueLkr: Number(invRes?.summary?.totalValuation ?? invRes?.totalValuation ?? 0),
        activeProductCount: Number(invRes?.summary?.activeProducts ?? invRes?.items?.length ?? 0),
        expiringSoonCount: Number(invRes?.summary?.expiringSoonBatches ?? 0),
        salesRevenueLkr: Number(salesRes?.summary?.totalRevenue ?? salesRes?.totalRevenue ?? 0),
        salesCount: Number(salesRes?.summary?.totalSales ?? salesRes?.totalCount ?? 0),
        forecastTotalKg,
        forecastDate: forecastRes?.runDate ? String(forecastRes.runDate).slice(0, 10) : null,
        forecastItems: forecastResults.slice(0, 5).map((r) => ({
          id: r.id,
          name: r.product?.name || 'Vegetable',
          qtyKg: Number(r.forecastedQtyKg || 0),
        })),
        pendingReplenishmentCount: pendingRecs.length,
        pendingReplenishmentKg,
        wastageCostLkr: Number(wasteRes?.totalCost ?? 0),
        unreadNotifications: (notifRes?.items || []).map((n: { id: string; title: string; message: string; type: string }) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Command Dashboard"
        description="Live store overview across inventory valuation, POS sales, day-ahead AI demand forecasts, smart replenishment, and expiry alerts."
        breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Dashboard' }]}
        actions={
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>Inventory Valuation</span>
            <Boxes className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {loading ? '—' : `LKR ${(data?.inventoryValueLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {data ? `${data.inventoryTotalKg.toFixed(2)} kg across ${data.activeProductCount} catalog items` : 'Loading stock metrics...'}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>POS Sales Revenue</span>
            <CreditCard className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {loading ? '—' : `LKR ${(data?.salesRevenueLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {data ? `${data.salesCount} completed POS transactions` : 'Loading sales report...'}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>Day-Ahead AI Forecast</span>
            <TrendingUp className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {loading ? '—' : `${(data?.forecastTotalKg || 0).toFixed(2)} kg`}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {data?.forecastDate ? `Target date: ${data.forecastDate}` : 'No forecast run yet'}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <span>Pending Replenishment</span>
            <Sparkles className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {loading ? '—' : `${(data?.pendingReplenishmentKg || 0).toFixed(2)} kg`}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {data ? `${data.pendingReplenishmentCount} pending recommendations • Wastage: LKR ${data.wastageCostLkr.toFixed(2)}` : 'Loading recommendations...'}
          </p>
        </div>
      </div>

      {/* Middle Section: Forecast Top Items & Unread Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Latest Forecast Highlights
            </h2>
            <Link href="/forecasts" className="text-xs font-medium text-emerald-700 hover:underline flex items-center gap-1">
              Open Forecasts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="h-32 animate-pulse rounded-lg bg-muted/40" />
          ) : !data || data.forecastItems.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              No day-ahead forecast results available yet.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {data.forecastItems.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">{item.name}</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {item.qtyKg.toFixed(2)} kg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              Active Store & Expiry Alerts
            </h2>
            <Link href="/notifications" className="text-xs font-medium text-emerald-700 hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="h-32 animate-pulse rounded-lg bg-muted/40" />
          ) : !data || data.unreadNotifications.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              No unread expiry or low-stock alerts.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.unreadNotifications.map((n) => (
                <div key={n.id} className="rounded-lg border bg-muted/20 p-3 text-xs">
                  <div className="font-semibold text-foreground">{n.title}</div>
                  <div className="text-muted-foreground mt-0.5">{n.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="rounded-xl border bg-card p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-foreground mb-3">Quick Operational Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link href="/products">
            <Button variant="outline" className="w-full justify-start gap-2 text-xs">
              <Package className="h-4 w-4 text-emerald-600" />
              Manage Products
            </Button>
          </Link>
          <Link href="/purchases">
            <Button variant="outline" className="w-full justify-start gap-2 text-xs">
              <ShoppingBag className="h-4 w-4 text-blue-600" />
              Purchase Orders
            </Button>
          </Link>
          <Link href="/replenishment">
            <Button variant="outline" className="w-full justify-start gap-2 text-xs">
              <Sparkles className="h-4 w-4 text-amber-600" />
              Smart Replenishment
            </Button>
          </Link>
          <Link href="/ai-assistant">
            <Button variant="outline" className="w-full justify-start gap-2 text-xs">
              <Bot className="h-4 w-4 text-purple-600" />
              AI Store Assistant
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
