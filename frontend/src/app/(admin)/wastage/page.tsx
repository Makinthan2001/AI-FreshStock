'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import {
  Trash2,
  Plus,
  AlertTriangle,
  RefreshCw,
  TrendingDown,
  Filter,
  DollarSign,
  Scale,
  Calendar,
  X,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getWastageRecords, getWastageSummary, recordWastage } from '@/lib/api/wastage';
import { getProducts } from '@/lib/api/master-data';
import { getBatches } from '@/lib/api/inventory';
import {
  InventoryBatchItem,
  Product,
  WastageReason,
  WastageRecord,
  WastageSummary,
} from '@/lib/api/types';

export default function WastagePage() {
  const [records, setRecords] = useState<WastageRecord[]>([]);
  const [summary, setSummary] = useState<WastageSummary | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [productBatches, setProductBatches] = useState<InventoryBatchItem[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  // Form State
  const [formProductId, setFormProductId] = useState('');
  const [formBatchId, setFormBatchId] = useState('');
  const [formQtyStr, setFormQtyStr] = useState('');
  const [formReason, setFormReason] = useState<WastageReason>('SPOILED');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [recRes, sumRes] = await Promise.all([
        getWastageRecords({
          reason: selectedReason || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          limit: 50,
        }),
        getWastageSummary(dateFrom || undefined, dateTo || undefined),
      ]);
      setRecords(recRes.items);
      setTotalCount(recRes.meta.total);
      setSummary(sumRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load wastage records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedReason, dateFrom, dateTo]);

  // Load products when opening modal
  const handleOpenModal = async () => {
    setFormProductId('');
    setFormBatchId('');
    setFormQtyStr('');
    setFormReason('SPOILED');
    setFormNotes('');
    setFormError(null);
    setShowModal(true);

    try {
      const pRes = await getProducts({ isActive: true, limit: 100 });
      setProducts(pRes.items);
    } catch (err: any) {
      setFormError('Failed to load products');
    }
  };

  // Load batches when product changes
  const handleProductChange = async (productId: string) => {
    setFormProductId(productId);
    setFormBatchId('');
    if (!productId) {
      setProductBatches([]);
      return;
    }

    try {
      setLoadingBatches(true);
      const bRes = await getBatches({ productId, limit: 50 });
      // Only keep batches with remaining stock
      setProductBatches(bRes.data.filter((b) => Number(b.remainingQtyKg) > 0));
    } catch {
      setProductBatches([]);
    } finally {
      setLoadingBatches(false);
    }
  };

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(formQtyStr);
    if (!formProductId || !qty || qty <= 0) {
      setFormError('Please select a product and enter a positive quantity');
      return;
    }

    if (formBatchId) {
      const batch = productBatches.find((b) => b.id === formBatchId);
      if (batch && qty > Number(batch.remainingQtyKg)) {
        setFormError(
          `Quantity (${qty.toFixed(3)} kg) exceeds batch remaining stock (${Number(batch.remainingQtyKg).toFixed(3)} kg)`,
        );
        return;
      }
    }

    try {
      setSaving(true);
      setFormError(null);
      await recordWastage({
        productId: formProductId,
        batchId: formBatchId || undefined,
        quantityKg: qty,
        reason: formReason,
        notes: formNotes || undefined,
      });

      setShowModal(false);
      setSuccessMsg(`Recorded ${qty.toFixed(3)} kg of ${formReason.toLowerCase()} produce`);
      fetchData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to record wastage');
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<WastageRecord>[] = [
    {
      header: 'Recorded At',
      accessorKey: 'recordedAt',
      cell: (row) => (
        <span className="font-mono text-xs text-[#1E293B]">
          {new Date(row.recordedAt).toLocaleString()}
        </span>
      ),
    },
    {
      header: 'Produce Item',
      accessorKey: 'product',
      cell: (row) => (
        <div>
          <span className="font-bold text-xs text-[#1E293B] block">
            {row.product?.name || 'Produce Item'}
          </span>
          <span className="text-[10px] text-[#64748B] font-mono">SKU: {row.product?.sku}</span>
        </div>
      ),
    },
    {
      header: 'Batch Link',
      accessorKey: 'batch',
      cell: (row) => (
        <span className="font-mono text-xs text-[#166534]">
          {row.batch?.batchNumber || 'Auto-FEFO'}
        </span>
      ),
    },
    {
      header: 'Weight Lost',
      accessorKey: 'quantityKg',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-bold text-xs text-rose-700">
          {Number(row.quantityKg).toFixed(3)} kg
        </span>
      ),
    },
    {
      header: 'Cost Loss',
      accessorKey: 'totalCost',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-bold text-xs text-rose-800">
          LKR {Number(row.totalCost).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Reason',
      accessorKey: 'reason',
      align: 'center',
      cell: (row) => {
        if (row.reason === 'SPOILED') {
          return (
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
              SPOILED
            </span>
          );
        }
        if (row.reason === 'EXPIRED') {
          return (
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
              EXPIRED
            </span>
          );
        }
        return (
          <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-orange-100 text-orange-900">
            DAMAGED
          </span>
        );
      },
    },
    {
      header: 'Recorded By',
      accessorKey: 'recordedBy',
      cell: (row) => (
        <span className="text-xs text-[#64748B]">
          {row.recordedBy?.fullName || row.recordedBy?.username || 'Admin'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Wastage & Spoilage Tracking"
        description="Record spoiled, damaged, or expired produce, track financial loss, and decrement inventory batch balances."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-rose-800 font-mono font-bold">
            INVENTORY LOSS ACCOUNTING
          </span>
        }
        actions={
          <Button
            onClick={handleOpenModal}
            className="bg-[#166534] text-[#F8FAF5] hover:bg-[#3d4f40] font-bold flex items-center gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4 text-[#DCFCE7]" />
            Record Wastage
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-[#DCFCE7]/30 border border-[#DCFCE7] text-[#166534] text-sm flex justify-between items-center">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="font-bold text-xs text-[#166534]">
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-rose-200 bg-rose-50/50 shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-rose-900 tracking-wider block">
            Total Financial Loss
          </span>
          <div className="text-2xl font-black font-mono text-rose-900">
            LKR {summary ? Number(summary.totalCost).toFixed(2) : '0.00'}
          </div>
          <span className="text-[11px] text-rose-700 font-mono">
            Purchase cost valuation of discarded produce
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#64748B] tracking-wider block">
            Total Weight Discarded
          </span>
          <div className="text-2xl font-black font-mono text-[#166534]">
            {summary ? Number(summary.totalQuantityKg).toFixed(3) : '0.000'} kg
          </div>
          <span className="text-[11px] text-[#64748B] font-mono">
            {summary?.totalRecords || 0} discard incidents
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#64748B] tracking-wider block">
            Spoilage vs Expiry
          </span>
          <div className="text-xs font-mono space-y-0.5 pt-1">
            <div className="flex justify-between text-rose-700">
              <span>Spoiled:</span>
              <strong>{summary?.reasonBreakdown.SPOILED.quantityKg || '0.000'} kg</strong>
            </div>
            <div className="flex justify-between text-amber-800">
              <span>Expired:</span>
              <strong>{summary?.reasonBreakdown.EXPIRED.quantityKg || '0.000'} kg</strong>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#64748B] tracking-wider block">
            Top Wasted Item
          </span>
          <div className="text-sm font-bold text-[#1E293B] truncate">
            {summary?.topProducts && summary.topProducts.length > 0
              ? summary.topProducts[0].name
              : 'None recorded'}
          </div>
          <span className="text-[11px] text-rose-700 font-mono">
            {summary?.topProducts && summary.topProducts.length > 0
              ? `LKR ${summary.topProducts[0].cost} lost`
              : 'Zero spoilage recorded'}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-3">
          <select
            value={selectedReason}
            onChange={(e) => setSelectedReason(e.target.value)}
            className="text-xs font-mono font-bold py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#166534] focus:outline-none"
          >
            <option value="">All Reasons</option>
            <option value="SPOILED">Spoiled</option>
            <option value="DAMAGED">Damaged</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchData}
          disabled={loading}
          className="border-[#E2E8F0] text-[#166534] h-9 px-3"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        {loading && records.length === 0 ? (
          <div className="py-20 flex justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[#166534]" />
          </div>
        ) : records.length === 0 ? (
          <EmptyState
            icon={<Trash2 className="w-8 h-8 text-[#166534]" />}
            title="No wastage records"
            description="Produce spoilage, trimming, or expiry write-offs will be logged here."
          />
        ) : (
          <DataTable data={records} columns={columns} pageSize={15} />
        )}
      </div>

      {/* Record Wastage Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAF5]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#1E293B]">Record Produce Wastage</h3>
                  <p className="text-xs text-[#64748B]">Deduct spoiled inventory and log financial loss</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#1E293B] hover:bg-black/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {formError}
                </div>
              )}

              {/* Product Select */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
                  Produce Item *
                </label>
                <select
                  required
                  value={formProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:outline-none focus:border-[#166534]"
                >
                  <option value="">Select produce product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (SKU: {p.sku})
                    </option>
                  ))}
                </select>
              </div>

              {/* Batch Select (Optional) */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
                  Specific Batch Link (Optional)
                </label>
                <select
                  value={formBatchId}
                  onChange={(e) => setFormBatchId(e.target.value)}
                  disabled={!formProductId || loadingBatches}
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:outline-none focus:border-[#166534] disabled:opacity-50"
                >
                  <option value="">Auto-allocate via FEFO (Earliest Expiry)</option>
                  {productBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} • {Number(b.remainingQtyKg).toFixed(3)} kg remaining • Exp:{' '}
                      {new Date(b.expiryDate).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
                  Wasted Quantity (kg) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={formQtyStr}
                  onChange={(e) => setFormQtyStr(e.target.value)}
                  placeholder="e.g. 2.500"
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:outline-none focus:border-[#166534]"
                />
              </div>

              {/* Reason */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
                  Classification Reason *
                </label>
                <select
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value as WastageReason)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:outline-none focus:border-[#166534]"
                >
                  <option value="SPOILED">SPOILED (Rotting, mold, moisture damage)</option>
                  <option value="DAMAGED">DAMAGED (Crushed, mishandled during handling)</option>
                  <option value="EXPIRED">EXPIRED (Passed maximum shelf-life threshold)</option>
                </select>
              </div>

              {/* Notes */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1E293B] uppercase tracking-wider block">
                  Notes
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Optional observation notes..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  className="border-[#CBD5E1] text-[#64748B] font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-rose-700 text-white hover:bg-rose-800 font-bold flex items-center gap-2"
                >
                  {saving ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Record Loss
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
