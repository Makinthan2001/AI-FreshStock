'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Download,
  Calendar,
  Filter,
  RefreshCw,
  TrendingUp,
  DollarSign,
  Scale,
  ShoppingBag,
  Trash2,
  Package,
  Truck,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getSalesReport,
  getWastageReport,
  getInventoryReport,
  getPurchasesReport,
  downloadReportCsv,
  ReportFilterParams,
} from '@/lib/api/reports';

type ReportTab = 'sales' | 'wastage' | 'inventory' | 'purchases';

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedReason, setSelectedReason] = useState<string>('');

  // Report Data
  const [salesData, setSalesData] = useState<any>(null);
  const [wastageData, setWastageData] = useState<any>(null);
  const [inventoryData, setInventoryData] = useState<any>(null);
  const [purchasesData, setPurchasesData] = useState<any>(null);

  const fetchCurrentReport = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: ReportFilterParams = {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        format: 'json',
      };

      if (activeTab === 'sales') {
        const res = await getSalesReport(params);
        setSalesData(res);
      } else if (activeTab === 'wastage') {
        params.reason = selectedReason || undefined;
        const res = await getWastageReport(params);
        setWastageData(res);
      } else if (activeTab === 'inventory') {
        const res = await getInventoryReport(params);
        setInventoryData(res);
      } else if (activeTab === 'purchases') {
        const res = await getPurchasesReport(params);
        setPurchasesData(res);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentReport();
  }, [activeTab, dateFrom, dateTo, selectedReason]);

  const handleDownloadCsv = async () => {
    try {
      setDownloading(true);
      setError(null);
      await downloadReportCsv(activeTab, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        reason: activeTab === 'wastage' && selectedReason ? selectedReason : undefined,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to download sanitized CSV');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Financial & Operational Reports"
        description="Business analytics, inventory stock valuation, wastage breakdown, and procurement history with formula-injection-safe CSV export."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Reports' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchCurrentReport}
              disabled={loading}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadCsv}
              disabled={downloading || loading}
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <Download className={`h-4 w-4 ${downloading ? 'animate-spin' : ''}`} />
              {downloading ? 'Exporting...' : 'Export Sanitized CSV'}
            </Button>
          </div>
        }
      />

     

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <p className="text-sm">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900 text-sm font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex border-b border-border">
        {(
          [
            { id: 'sales', label: 'Sales & Revenue', icon: ShoppingBag },
            { id: 'wastage', label: 'Wastage & Spoilage', icon: Trash2 },
            { id: 'inventory', label: 'Stock on Hand & Valuation', icon: Package },
            { id: 'purchases', label: 'Purchases & Procurement', icon: Truck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-emerald-600 text-emerald-700 font-semibold bg-emerald-50/30'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Date Range:
          </span>

          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">From:</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border px-2.5 py-1 text-xs bg-background"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">To:</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border px-2.5 py-1 text-xs bg-background"
            />
          </div>

          {activeTab === 'wastage' && (
            <div className="flex items-center gap-2 ml-2">
              <label className="text-xs text-muted-foreground">Reason:</label>
              <select
                value={selectedReason}
                onChange={(e) => setSelectedReason(e.target.value)}
                className="rounded-lg border px-2.5 py-1 text-xs bg-background"
              >
                <option value="">All Reasons</option>
                <option value="SPOILED">Spoiled / Rot</option>
                <option value="DAMAGED">Damaged / Bruised</option>
                <option value="EXPIRED">Expired Shelf-Life</option>
              </select>
            </div>
          )}

          {(dateFrom || dateTo || selectedReason) && (
            <button
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setSelectedReason('');
              }}
              className="text-xs text-emerald-600 hover:text-emerald-800 font-medium underline ml-2"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Tab Specific Content */}
      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl border bg-muted/40" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl border bg-muted/40" />
        </div>
      ) : (
        <>
          {/* TAB 1: SALES */}
          {activeTab === 'sales' && salesData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <span className="text-xs font-medium text-muted-foreground">Gross Sales</span>
                  <h3 className="text-xl font-bold mt-2">
                    LKR {salesData.summary?.grossRevenue || salesData.summary?.totalRevenue || '0.00'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {salesData.summary?.totalSalesCount || 0} completed sales
                  </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <span className="text-xs font-medium text-muted-foreground">Completed Refunds</span>
                  <h3 className="text-xl font-bold text-amber-700 mt-2">
                    LKR {salesData.summary?.completedRefunds || '0.00'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {salesData.summary?.completedRefundsCount || 0} refunded payouts
                  </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm border-emerald-200 bg-emerald-50/30">
                  <span className="text-xs font-semibold text-emerald-800">Net Revenue</span>
                  <h3 className="text-xl font-bold text-emerald-700 mt-2">
                    LKR {salesData.summary?.netRevenue || salesData.summary?.totalRevenue || '0.00'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Gross Sales - Completed Refunds
                  </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <span className="text-xs font-medium text-muted-foreground">Net Cash</span>
                  <h3 className="text-xl font-bold mt-2">
                    LKR {salesData.summary?.netCash || salesData.summary?.totalCash || '0.00'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Cash Refunds: LKR {salesData.summary?.cashRefunds || '0.00'}
                  </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <span className="text-xs font-medium text-muted-foreground">Net Simulated Card</span>
                  <h3 className="text-xl font-bold mt-2">
                    LKR {salesData.summary?.netSimulatedCard || salesData.summary?.totalSimulatedCard || '0.00'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Card Refunds: LKR {salesData.summary?.simulatedCardRefunds || '0.00'}
                  </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <span className="text-xs font-medium text-muted-foreground">Total Volume Sold</span>
                  <h3 className="text-xl font-bold mt-2">
                    {salesData.summary?.totalWeightKg || '0.000'} kg
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {salesData.summary?.totalItemsCount || 0} items weighed &amp; sold
                  </p>
                </div>
              </div>

              {Number(salesData.summary?.unknownMethodRefunds || 0) > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                  Note: Includes LKR {salesData.summary.unknownMethodRefunds} in historical REFUNDED records with unknown payout method (deducted from Net Revenue, not from Cash or Simulated Card).
                </div>
              )}

              {/* Sales Table */}
              <div className="rounded-xl border bg-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Sale #</th>
                        <th className="px-4 py-3">Date & Time</th>
                        <th className="px-4 py-3">Cashier</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3">Total (LKR)</th>
                        <th className="px-4 py-3">Payment Method</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {salesData.sales?.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-muted-foreground">
                            No sales records found for this period.
                          </td>
                        </tr>
                      ) : (
                        salesData.sales?.map((s: any) => (
                          <tr key={s.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3 font-mono font-medium">{s.saleNumber || s.id.slice(0, 8)}</td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {s.completedAt
                                ? new Date(s.completedAt).toLocaleString()
                                : 'Pending'}
                            </td>
                            <td className="px-4 py-3">
                              {s.cashier?.fullName || s.cashier?.username || 'Unknown'}
                            </td>
                            <td className="px-4 py-3">{s.items?.length || 0}</td>
                            <td className="px-4 py-3 font-semibold">
                              LKR {Number(s.totalAmount).toFixed(2)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-medium">
                                {s.payments?.[0]?.paymentMethod || 'N/A'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                                {s.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WASTAGE */}
          {activeTab === 'wastage' && wastageData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Financial Loss</span>
                    <div className="rounded-lg bg-rose-100 p-2 text-rose-700">
                      <DollarSign className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold text-rose-600">
                      LKR {wastageData.summary?.totalCost || '0.00'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Based on batch purchase cost</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Quantity Lost</span>
                    <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
                      <Scale className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">
                      {wastageData.summary?.totalQuantityKg || '0.000'} kg
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Total physical vegetable loss</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Incidents</span>
                    <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                      <Trash2 className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">{wastageData.summary?.totalRecords || 0}</h3>
                    <p className="text-xs text-muted-foreground mt-1">Logged write-off events</p>
                  </div>
                </div>
              </div>

              {/* Wastage Table */}
              <div className="rounded-xl border bg-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Recorded At</th>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Batch #</th>
                        <th className="px-4 py-3">Qty (kg)</th>
                        <th className="px-4 py-3">Unit Cost (LKR)</th>
                        <th className="px-4 py-3">Total Loss (LKR)</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Recorded By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {wastageData.records?.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-8 text-center text-muted-foreground">
                            No wastage records found for this period.
                          </td>
                        </tr>
                      ) : (
                        wastageData.records?.map((r: any) => (
                          <tr key={r.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3 text-muted-foreground">
                              {new Date(r.recordedAt).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {r.product?.name}{' '}
                              <span className="text-xs text-muted-foreground">({r.product?.sku})</span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {r.batch?.batchNumber || 'N/A'}
                            </td>
                            <td className="px-4 py-3">{Number(r.quantityKg).toFixed(3)} kg</td>
                            <td className="px-4 py-3">LKR {Number(r.unitCost).toFixed(2)}</td>
                            <td className="px-4 py-3 font-semibold text-rose-600">
                              LKR {Number(r.totalCost).toFixed(2)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${
                                  r.reason === 'SPOILED'
                                    ? 'bg-rose-100 text-rose-800'
                                    : r.reason === 'EXPIRED'
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {r.reason}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {r.recordedBy?.fullName || r.recordedBy?.username || 'N/A'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY VALUATION */}
          {activeTab === 'inventory' && inventoryData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Cost Valuation</span>
                    <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                      <DollarSign className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">
                      LKR {inventoryData.summary?.totalValuationCost || '0.00'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Based on batch purchase prices</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Retail Valuation</span>
                    <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold text-emerald-600">
                      LKR {inventoryData.summary?.totalValuationRetail || '0.00'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Projected retail value</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Usable Stock</span>
                    <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
                      <Scale className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">
                      {inventoryData.summary?.totalUsableStockKg || '0.000'} kg
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Non-expired available vegetable stock</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Active Catalog</span>
                    <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
                      <Package className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">{inventoryData.summary?.totalProducts || 0}</h3>
                    <p className="text-xs text-muted-foreground mt-1">Vegetable SKUs monitored</p>
                  </div>
                </div>
              </div>

              {/* Inventory Table */}
              <div className="rounded-xl border bg-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Product Name</th>
                        <th className="px-4 py-3">SKU</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Usable Stock (kg)</th>
                        <th className="px-4 py-3">Min Stock</th>
                        <th className="px-4 py-3">Selling Price (LKR)</th>
                        <th className="px-4 py-3">Cost Valuation (LKR)</th>
                        <th className="px-4 py-3">Retail Valuation (LKR)</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {inventoryData.items?.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="p-8 text-center text-muted-foreground">
                            No inventory items found.
                          </td>
                        </tr>
                      ) : (
                        inventoryData.items?.map((item: any) => (
                          <tr key={item.productId} className="hover:bg-muted/20">
                            <td className="px-4 py-3 font-medium">{item.name}</td>
                            <td className="px-4 py-3 font-mono text-xs">{item.sku}</td>
                            <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                            <td className="px-4 py-3 font-semibold">{item.usableStockKg} kg</td>
                            <td className="px-4 py-3 text-muted-foreground">{item.minStockKg} kg</td>
                            <td className="px-4 py-3">LKR {item.sellingPrice}</td>
                            <td className="px-4 py-3">LKR {item.costValuation}</td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">
                              LKR {item.retailValuation}
                            </td>
                            <td className="px-4 py-3">
                              {item.isLowStock ? (
                                <span className="inline-flex items-center rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                                  LOW STOCK
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                  OPTIMAL
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PURCHASES */}
          {activeTab === 'purchases' && purchasesData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Total Procurement Spend</span>
                    <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                      <DollarSign className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">
                      LKR {purchasesData.summary?.totalSpend || '0.00'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Across all completed purchase orders</p>
                  </div>
                </div>

                <div className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">Purchase Orders</span>
                    <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
                      <Truck className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-2xl font-bold">
                      {purchasesData.summary?.totalPurchaseOrders || 0}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">Processed supplier orders</p>
                  </div>
                </div>
              </div>

              {/* Purchases Table */}
              <div className="rounded-xl border bg-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">PO Number</th>
                        <th className="px-4 py-3">Created Date</th>
                        <th className="px-4 py-3">Supplier</th>
                        <th className="px-4 py-3">Items Count</th>
                        <th className="px-4 py-3">Total Cost (LKR)</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Created By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {purchasesData.purchaseOrders?.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-muted-foreground">
                            No purchase orders found for this period.
                          </td>
                        </tr>
                      ) : (
                        purchasesData.purchaseOrders?.map((po: any) => (
                          <tr key={po.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3 font-mono font-medium">{po.poNumber}</td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {new Date(po.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {po.supplier?.name}{' '}
                              <span className="text-xs text-muted-foreground">({po.supplier?.code})</span>
                            </td>
                            <td className="px-4 py-3">{po.items?.length || 0}</td>
                            <td className="px-4 py-3 font-semibold">
                              LKR {Number(po.totalCost).toFixed(2)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                                {po.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {po.createdBy?.fullName || po.createdBy?.username || 'N/A'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
