'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { FefoPreviewResult, InventoryBatchItem, Product } from '@/lib/api/types';
import { getProducts } from '@/lib/api/master-data';
import { getBatches, previewFefo } from '@/lib/api/inventory';
import {
  Layers,
  RefreshCw,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  Play,
  Package,
  ShieldAlert,
} from 'lucide-react';

export default function BatchesAndExpiryPage() {
  const [batches, setBatches] = useState<InventoryBatchItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ACTIVE');

  // FEFO Simulator state
  const [isSimOpen, setIsSimOpen] = useState(false);
  const [simProductId, setSimProductId] = useState('');
  const [simQtyKg, setSimQtyKg] = useState<number>(10);
  const [simResult, setSimResult] = useState<FefoPreviewResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const fetchBatches = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getBatches({
        productId: selectedProductId || undefined,
        status: (selectedStatus as any) || undefined,
        limit: 100,
      });
      setBatches(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load inventory batches');
    } finally {
      setLoading(false);
    }
  }, [selectedProductId, selectedStatus]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await getProducts({ isActive: true, limit: 100 });
        setProducts(res.items);
      } catch (err) {
        console.error('Failed to load products', err);
      }
    }
    loadProducts();
  }, []);

  const openSimulator = () => {
    setSimProductId(products[0]?.id || '');
    setSimQtyKg(10);
    setSimResult(null);
    setSimError(null);
    setIsSimOpen(true);
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simProductId || simQtyKg <= 0) return;

    try {
      setSimLoading(true);
      setSimError(null);
      const result = await previewFefo({
        productId: simProductId,
        quantityKg: simQtyKg,
      });
      setSimResult(result);
    } catch (err: any) {
      setSimError(err.message || 'FEFO Simulation failed');
      setSimResult(null);
    } finally {
      setSimLoading(false);
    }
  };

  const getStatusBadge = (batch: InventoryBatchItem) => {
    switch (batch.batchStatus) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            Fresh ({batch.daysUntilExpiry}d left)
          </span>
        );
      case 'EXPIRING_SOON':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 animate-pulse">
            <Clock className="h-3 w-3" />
            Expiring ({batch.hoursUntilExpiry}h left)
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
            <ShieldAlert className="h-3 w-3" />
            EXPIRED (POS blocked)
          </span>
        );
      case 'DEPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            Depleted (0 kg)
          </span>
        );
      default:
        return null;
    }
  };

  const columns: ColumnDef<InventoryBatchItem>[] = [
    {
      header: 'Batch Number',
      accessorKey: 'batchNumber',
      cell: (row) => (
        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
          {row.batchNumber}
        </span>
      ),
    },
    {
      header: 'Product',
      cell: (row) => (
        <div>
          <div className="font-medium text-zinc-900 dark:text-zinc-100">
            {row.product?.name || 'Product'}
          </div>
          <div className="text-xs text-zinc-500 font-mono">{row.product?.sku}</div>
        </div>
      ),
    },
    {
      header: 'Remaining / Received (kg)',
      cell: (row) => {
        const remaining = Number(row.remainingQtyKg);
        const received = Number(row.receivedQtyKg);
        const pct = received > 0 ? Math.min(100, Math.round((remaining / received) * 100)) : 0;
        return (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-mono font-medium">
              <span className="text-zinc-900 dark:text-zinc-100">{remaining.toFixed(3)} kg</span>
              <span className="text-zinc-400">{received.toFixed(3)} kg ({pct}%)</span>
            </div>
            <div className="w-28 h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  pct > 50
                    ? 'bg-emerald-500'
                    : pct > 20
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      header: 'Unit Cost',
      accessorKey: 'unitCost',
      cell: (row) => (
        <span className="font-mono text-zinc-900 dark:text-zinc-100">
          Rs. {Number(row.unitCost).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Expiry Status (FEFO)',
      cell: (row) => getStatusBadge(row),
    },
    {
      header: 'Expiry Date',
      accessorKey: 'expiryDate',
      cell: (row) => (
        <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
          {new Date(row.expiryDate).toLocaleDateString()}
        </span>
      ),
    },
    {
      header: 'PO Provenance',
      cell: (row) => {
        const po = row.purchaseOrderItem?.purchaseOrder;
        if (!po) return <span className="text-xs text-zinc-400 italic">Adjustment</span>;
        return (
          <div className="text-xs">
            <div className="font-mono text-emerald-600 dark:text-emerald-400">
              {po.poNumber}
            </div>
            <div className="text-zinc-500">{po.supplier?.name}</div>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batches & FEFO Expiry Tracking"
        description="Monitor individual produce batches, shelf-life countdowns, zero-trust expiry barriers, and FEFO allocation order."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Batches and Expiry' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchBatches} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={openSimulator} size="sm">
              <Layers className="h-4 w-4 mr-2" />
              FEFO Queue Simulator
            </Button>
          </div>
        }
      />

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Filter Tabs & Bar */}
      <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: '', label: 'All Batches' },
              { id: 'ACTIVE', label: 'Fresh Active' },
              { id: 'EXPIRING_SOON', label: 'Expiring (< 48h)' },
              { id: 'EXPIRED', label: 'Expired (Blocked)' },
              { id: 'DEPLETED', label: 'Depleted' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedStatus(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedStatus === tab.id
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
        <DataTable
          columns={columns}
          data={batches}
          searchKey="batchNumber"
          searchPlaceholder="Search by batch number..."
        />
      </div>

      {/* FEFO QUEUE SIMULATOR MODAL */}
      {isSimOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-emerald-600" />
                  FEFO Queue Simulator
                </h2>
                <div className="text-xs text-zinc-500">
                  Simulate which batches will be consumed first based on FEFO (First-Expired, First-Out).
                </div>
              </div>
              <button
                onClick={() => setIsSimOpen(false)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRunSimulation} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Select Product *
                  </label>
                  <select
                    value={simProductId}
                    onChange={(e) => setSimProductId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                    required
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Required Quantity (kg) *
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={simQtyKg}
                    onChange={(e) => setSimQtyKg(parseFloat(e.target.value) || 0)}
                    className="w-full text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={simLoading} size="sm">
                  <Play className="h-3.5 w-3.5 mr-1" />
                  {simLoading ? 'Simulating...' : 'Run FEFO Allocation'}
                </Button>
              </div>
            </form>

            {simError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{simError}</span>
              </div>
            )}

            {simResult && (
              <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                    Allocation Queue Breakdown
                  </span>
                  <span className="text-zinc-500">
                    Allocated: {Number(simResult.totalAllocatedKg).toFixed(3)} kg | Total Cost: Rs. {Number(simResult.totalCost).toFixed(2)}
                  </span>
                </div>

                <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
                      <tr>
                        <th className="p-2">Order</th>
                        <th className="p-2">Batch Number</th>
                        <th className="p-2">Expiry Date</th>
                        <th className="p-2 text-right">Allocated (kg)</th>
                        <th className="p-2 text-right">Unit Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-mono">
                      {simResult.allocations.map((alloc, idx) => (
                        <tr key={alloc.batchId}>
                          <td className="p-2 font-bold text-emerald-600 dark:text-emerald-400">
                            #{idx + 1}
                          </td>
                          <td className="p-2 font-semibold text-zinc-900 dark:text-zinc-100">
                            {alloc.batchNumber}
                          </td>
                          <td className="p-2 text-zinc-600 dark:text-zinc-400">
                            {new Date(alloc.expiryDate).toLocaleDateString()}
                          </td>
                          <td className="p-2 text-right font-bold text-zinc-900 dark:text-zinc-100">
                            {Number(alloc.allocatedQtyKg).toFixed(3)}
                          </td>
                          <td className="p-2 text-right text-zinc-600 dark:text-zinc-400">
                            Rs. {Number(alloc.unitCost).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-lg text-xs space-y-1">
                  <div className="text-zinc-700 dark:text-zinc-300">
                    <strong>Weighted Average Unit Cost:</strong> Rs.{' '}
                    {Number(simResult.averageUnitCost).toFixed(2)} / kg
                  </div>
                  <div className="text-zinc-500 italic">
                    Zero-trust guarantee: Any batch that has passed its expiry date is completely omitted from the allocation queue.
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setIsSimOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
