'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import {
  Category,
  InventoryBatchItem,
  Product,
  StockAdjustmentInput,
  StockOnHandItem,
  StockReconciliationResult,
} from '@/lib/api/types';
import { getCategories, getProducts } from '@/lib/api/master-data';
import {
  adjustStock,
  getBatches,
  getReconciliation,
  getStockOnHand,
} from '@/lib/api/inventory';
import {
  SlidersHorizontal,
  RefreshCw,
  AlertTriangle,
  Scale,
  CheckCircle2,
  X,
  Search,
  Package,
  Layers,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

export default function InventoryPage() {
  const [stockItems, setStockItems] = useState<StockOnHandItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(false);

  // Adjustment Modal
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustProductId, setAdjustProductId] = useState('');
  const [adjustBatchId, setAdjustBatchId] = useState('');
  const [adjustQtyKg, setAdjustQtyKg] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState('Routine physical count discrepancy');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustBatches, setAdjustBatches] = useState<InventoryBatchItem[]>([]);
  const [adjustErrors, setAdjustErrors] = useState<Record<string, string>>({});
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  // Reconciliation Modal
  const [isReconOpen, setIsReconOpen] = useState(false);
  const [reconResult, setReconResult] = useState<StockReconciliationResult | null>(null);
  const [reconLoading, setReconLoading] = useState(false);

  const fetchStock = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getStockOnHand({
        categoryId: selectedCategoryId || undefined,
        search: searchQuery.trim() || undefined,
        lowStockOnly,
      });
      setStockItems(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load stock levels');
    } finally {
      setLoading(false);
    }
  }, [selectedCategoryId, searchQuery, lowStockOnly]);

  useEffect(() => {
    fetchStock();
  }, [fetchStock]);

  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await getCategories({ isActive: true, limit: 100 });
        setCategories(res.items);
      } catch (err) {
        console.error('Failed to load categories', err);
      }
    }
    loadCategories();
  }, []);

  const openAdjustModal = async (product?: StockOnHandItem) => {
    const prodId = product ? product.productId : stockItems[0]?.productId || '';
    setAdjustProductId(prodId);
    setAdjustBatchId('');
    setAdjustQtyKg(0);
    setAdjustReason('Routine physical count discrepancy');
    setAdjustNotes('');
    setAdjustErrors({});
    setIsAdjustOpen(true);

    if (prodId) {
      try {
        const bRes = await getBatches({ productId: prodId, status: 'ACTIVE', limit: 50 });
        setAdjustBatches(bRes.data);
      } catch (err) {
        console.error('Failed to load batches for adjustment', err);
      }
    }
  };

  const handleProductChangeInAdjust = async (productId: string) => {
    setAdjustProductId(productId);
    setAdjustBatchId('');
    try {
      const bRes = await getBatches({ productId, status: 'ACTIVE', limit: 50 });
      setAdjustBatches(bRes.data);
    } catch (err) {
      console.error('Failed to load batches for adjustment', err);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!adjustProductId) errors.productId = 'Product is required';
    if (!adjustQtyKg || adjustQtyKg === 0) errors.qty = 'Adjustment quantity cannot be 0';
    if (!adjustReason.trim()) errors.reason = 'Reason is mandatory';

    if (Object.keys(errors).length > 0) {
      setAdjustErrors(errors);
      return;
    }

    try {
      setSubmittingAdjust(true);
      setAdjustErrors({});
      await adjustStock({
        productId: adjustProductId,
        batchId: adjustBatchId || undefined,
        quantityKg: adjustQtyKg,
        reason: adjustReason.trim(),
        notes: adjustNotes.trim() || undefined,
      });

      setSuccessMessage(
        `Stock adjustment of ${adjustQtyKg > 0 ? '+' : ''}${adjustQtyKg} kg successfully recorded.`,
      );
      setIsAdjustOpen(false);
      await fetchStock();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setAdjustErrors({ submit: err.message || 'Failed to adjust stock' });
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const openReconciliationModal = async () => {
    setIsReconOpen(true);
    try {
      setReconLoading(true);
      const res = await getReconciliation();
      setReconResult(res);
    } catch (err: any) {
      console.error('Failed to run reconciliation', err);
    } finally {
      setReconLoading(false);
    }
  };

  const getStatusBadge = (item: StockOnHandItem) => {
    switch (item.stockStatus) {
      case 'OUT_OF_STOCK':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
            Out of Stock
          </span>
        );
      case 'LOW_STOCK':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Low Stock
          </span>
        );
      case 'EXPIRING_SOON':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300">
            Expiring Soon
          </span>
        );
      case 'OPTIMAL':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            Optimal
          </span>
        );
      default:
        return null;
    }
  };

  const columns: ColumnDef<StockOnHandItem>[] = [
    {
      header: 'Product',
      accessorKey: 'productName',
      cell: (row) => (
        <div>
          <div className="font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            {row.productName}
            {row.isLowStock && (
              <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                LOW
              </span>
            )}
          </div>
          <div className="text-xs text-zinc-500 font-mono">{row.sku}</div>
        </div>
      ),
    },
    {
      header: 'Category',
      accessorKey: 'categoryName',
      cell: (row) => (
        <span className="text-zinc-600 dark:text-zinc-400 text-xs">{row.categoryName}</span>
      ),
    },
    {
      header: 'Usable Stock (kg)',
      accessorKey: 'usableStockKg',
      cell: (row) => (
        <span
          className={`font-mono font-bold ${
            Number(row.usableStockKg) === 0
              ? 'text-rose-600 dark:text-rose-400'
              : row.isLowStock
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-zinc-900 dark:text-zinc-100'
          }`}
        >
          {Number(row.usableStockKg).toFixed(3)} kg
        </span>
      ),
    },
    {
      header: 'Min / Safety Stock',
      cell: (row) => (
        <div className="text-xs font-mono text-zinc-500">
          Min: {Number(row.minStockKg).toFixed(1)} kg | Safety: {Number(row.safetyStockKg).toFixed(1)} kg
        </div>
      ),
    },
    {
      header: 'Expired Stock',
      accessorKey: 'expiredStockKg',
      cell: (row) => {
        const expired = Number(row.expiredStockKg);
        return (
          <span
            className={`font-mono text-xs ${
              expired > 0
                ? 'font-bold text-rose-600 dark:text-rose-400'
                : 'text-zinc-400'
            }`}
          >
            {expired > 0 ? `${expired.toFixed(3)} kg` : '—'}
          </span>
        );
      },
    },
    {
      header: 'Active Batches',
      accessorKey: 'activeBatchesCount',
      cell: (row) => (
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          {row.activeBatchesCount} {row.activeBatchesCount === 1 ? 'batch' : 'batches'}
        </span>
      ),
    },
    {
      header: 'Stock Status',
      cell: (row) => getStatusBadge(row),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openAdjustModal(row)}
            title="Adjust Stock"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 mr-1" />
            Adjust
          </Button>
          <Link href={`/batches?productId=${row.productId}`}>
            <Button variant="ghost" size="sm" title="View Batches">
              <Layers className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  const totalUsableStock = stockItems.reduce(
    (sum, item) => sum + Number(item.usableStockKg),
    0,
  );
  const lowStockCount = stockItems.filter((i) => i.isLowStock).length;
  const expiredStockTotal = stockItems.reduce(
    (sum, item) => sum + Number(item.expiredStockKg),
    0,
  );
  const totalBatchesCount = stockItems.reduce(
    (sum, item) => sum + item.activeBatchesCount,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Levels & Stock on Hand"
        description="Monitor real-time aggregated vegetable stock, safety thresholds, shelf-life integrity, and physical adjustments."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Inventory' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchStock} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={openReconciliationModal}>
              <Scale className="h-4 w-4 mr-2" />
              Reconciliation Report
            </Button>
            <Button onClick={() => openAdjustModal()} size="sm">
              <SlidersHorizontal className="h-4 w-4 mr-2" />
              Stock Adjustment
            </Button>
          </div>
        }
      />

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-zinc-500 font-medium">Usable Stock on Hand</div>
          <div className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400 font-mono">
            {totalUsableStock.toFixed(2)} kg
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
            Low Stock Alerts
          </div>
          <div className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
            {lowStockCount} items
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            Expired Stock (Wastage Risk)
          </div>
          <div className="text-2xl font-bold mt-1 text-rose-600 dark:text-rose-400 font-mono">
            {expiredStockTotal.toFixed(2)} kg
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-zinc-500 font-medium">Active Traceable Batches</div>
          <div className="text-2xl font-bold mt-1 text-zinc-900 dark:text-zinc-100">
            {totalBatchesCount}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="w-48">
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLowStockOnly(!lowStockOnly)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                lowStockOnly
                  ? 'bg-amber-600 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Low Stock Only
            </button>
          </div>
        </div>
      </div>

      {/* Stock Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
        <DataTable
          columns={columns}
          data={stockItems}
          searchKey="productName"
          searchPlaceholder="Search vegetables..."
        />
      </div>

      {/* STOCK ADJUSTMENT MODAL */}
      {isAdjustOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-lg p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <SlidersHorizontal className="h-5 w-5 text-emerald-600" />
                  Stock Adjustment (FR-028)
                </h2>
                <div className="text-xs text-zinc-500">
                  Record physical inventory count adjustments with mandatory audit reasons.
                </div>
              </div>
              <button
                onClick={() => setIsAdjustOpen(false)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              {adjustErrors.submit && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg">
                  {adjustErrors.submit}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Product *
                </label>
                <select
                  value={adjustProductId}
                  onChange={(e) => handleProductChangeInAdjust(e.target.value)}
                  className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                  required
                >
                  {stockItems.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.productName} ({p.sku}) — Usable: {Number(p.usableStockKg).toFixed(3)} kg
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Specific Batch (Optional)
                </label>
                <select
                  value={adjustBatchId}
                  onChange={(e) => setAdjustBatchId(e.target.value)}
                  className="w-full text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Auto-allocate via FEFO (Deduction) or New Adjustment Batch (Addition)</option>
                  {adjustBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} (Rem: {Number(b.remainingQtyKg).toFixed(3)} kg, Exp: {new Date(b.expiryDate).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Adjustment Quantity (kg) * (Negative to reduce, Positive to add)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.001"
                    value={adjustQtyKg}
                    onChange={(e) => setAdjustQtyKg(parseFloat(e.target.value) || 0)}
                    placeholder="e.g. -2.500 or 5.000"
                    className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 font-mono text-zinc-900 dark:text-zinc-100"
                    required
                  />
                  <div className="absolute right-3 top-2.5 text-xs text-zinc-500 flex items-center gap-1">
                    {adjustQtyKg < 0 ? (
                      <TrendingDown className="h-4 w-4 text-rose-500" />
                    ) : adjustQtyKg > 0 ? (
                      <TrendingUp className="h-4 w-4 text-emerald-500" />
                    ) : null}
                    kg
                  </div>
                </div>
                {adjustErrors.qty && (
                  <div className="text-xs text-rose-500 mt-1">{adjustErrors.qty}</div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Mandatory Reason *
                </label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                  required
                >
                  <option value="Routine physical count discrepancy">
                    Routine physical count discrepancy
                  </option>
                  <option value="Unrecorded damage or moisture weight loss">
                    Unrecorded damage or moisture weight loss
                  </option>
                  <option value="Unopened extra crates found in cold storage">
                    Unopened extra crates found in cold storage
                  </option>
                  <option value="Supplier invoice / delivery correction">
                    Supplier invoice / delivery correction
                  </option>
                  <option value="Customer return / inspection adjustment">
                    Customer return / inspection adjustment
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Additional Notes
                </label>
                <textarea
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Audit details, approver notes, or incident references..."
                  rows={2}
                  className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAdjustOpen(false)}
                  disabled={submittingAdjust}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingAdjust}>
                  {submittingAdjust ? 'Recording Adjustment...' : 'Confirm Adjustment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECONCILIATION REPORT MODAL */}
      {isReconOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <Scale className="h-5 w-5 text-emerald-600" />
                  Inventory Ledger Reconciliation (FR-029)
                </h2>
                <div className="text-xs text-zinc-500">
                  Mathematical reconciliation comparing active batch sums against the immutable movement ledger.
                </div>
              </div>
              <button
                onClick={() => setIsReconOpen(false)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reconLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="h-8 w-8 text-emerald-600 animate-spin" />
                <span className="text-sm text-zinc-500">
                  Computing batch and movement ledger balances...
                </span>
              </div>
            ) : reconResult ? (
              <div className="space-y-4">
                <div
                  className={`p-3 rounded-lg flex items-center justify-between ${
                    reconResult.summary.overallStatus === 'HEALTHY'
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {reconResult.summary.overallStatus === 'HEALTHY' ? (
                      <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    )}
                    <div>
                      <div className="text-sm font-semibold">
                        Overall Ledger Status: {reconResult.summary.overallStatus}
                      </div>
                      <div className="text-xs opacity-90">
                        {reconResult.summary.matchedCount} of {reconResult.summary.totalProducts}{' '}
                        products 100% matched.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
                      <tr>
                        <th className="p-2.5">Product</th>
                        <th className="p-2.5 text-right">Batch Stock (kg)</th>
                        <th className="p-2.5 text-right">Movement Stock (kg)</th>
                        <th className="p-2.5 text-right">Discrepancy (kg)</th>
                        <th className="p-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-mono">
                      {reconResult.details.map((detail) => (
                        <tr key={detail.productId}>
                          <td className="p-2.5 font-sans font-medium text-zinc-900 dark:text-zinc-100">
                            {detail.productName}{' '}
                            <span className="text-zinc-400 font-mono">({detail.sku})</span>
                          </td>
                          <td className="p-2.5 text-right text-zinc-900 dark:text-zinc-100">
                            {Number(detail.batchStockKg).toFixed(3)}
                          </td>
                          <td className="p-2.5 text-right text-zinc-900 dark:text-zinc-100">
                            {Number(detail.movementStockKg).toFixed(3)}
                          </td>
                          <td
                            className={`p-2.5 text-right font-bold ${
                              detail.status === 'MATCH'
                                ? 'text-zinc-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {Number(detail.discrepancyKg).toFixed(3)}
                          </td>
                          <td className="p-2.5 text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                detail.status === 'MATCH'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {detail.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-lg text-xs text-zinc-500 italic">
                  Rule FR-029: The system never auto-corrects discrepancies silently. Any divergence must be inspected and documented through formal stock adjustments.
                </div>
              </div>
            ) : null}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setIsReconOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
