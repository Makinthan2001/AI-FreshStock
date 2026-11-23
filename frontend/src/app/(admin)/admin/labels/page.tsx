'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { LabelStatus, WeighingLabel } from '@/lib/api/types';
import { getLabels, voidLabel } from '@/lib/api/weighing';
import { QrLabelModal } from '@/components/shared/qr-label-modal';
import {
  QrCode,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Ban,
  X,
  Printer,
  ShieldAlert,
  Download,
} from 'lucide-react';

export default function AdminLabelsPage() {
  const [labels, setLabels] = useState<WeighingLabel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [selectedStatus, setSelectedStatus] = useState<string>('');

  // Modals
  const [viewLabel, setViewLabel] = useState<WeighingLabel | null>(null);
  const [voidingLabel, setVoidingLabel] = useState<WeighingLabel | null>(null);
  const [voidReason, setVoidReason] = useState('Damaged produce removed from shop floor');
  const [voidingSubmitting, setVoidingSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  const fetchLabels = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getLabels({
        status: (selectedStatus as LabelStatus) || undefined,
        limit: 100,
      });
      setLabels(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load weighing labels');
    } finally {
      setLoading(false);
    }
  }, [selectedStatus]);

  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidingLabel) return;
    if (!voidReason.trim()) {
      setVoidError('Mandatory reason is required to void a label');
      return;
    }

    try {
      setVoidingSubmitting(true);
      setVoidError(null);
      await voidLabel(voidingLabel.id, { reason: voidReason.trim() });
      setSuccessMessage(`Label ${voidingLabel.labelCode} successfully voided.`);
      setVoidingLabel(null);
      await fetchLabels();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setVoidError(err.message || 'Failed to void label');
    } finally {
      setVoidingSubmitting(false);
    }
  };

  const getStatusBadge = (status: LabelStatus) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';
      case 'SOLD':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300';
      case 'VOID':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300';
      case 'EXPIRED':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
      default:
        return 'bg-zinc-100 text-zinc-700';
    }
  };

  const columns: ColumnDef<WeighingLabel>[] = [
    {
      header: 'Label Code',
      accessorKey: 'labelCode',
      cell: (row) => (
        <span className="font-mono font-medium text-xs text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          {row.labelCode}
        </span>
      ),
    },
    {
      header: 'Product',
      cell: (row) => (
        <div>
          <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
            {row.product?.name || 'Produce Item'}
          </div>
          <div className="text-[10px] text-zinc-400 font-mono">{row.product?.sku}</div>
        </div>
      ),
    },
    {
      header: 'Weight',
      accessorKey: 'weightKg',
      cell: (row) => (
        <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          {Number(row.weightKg).toFixed(3)} kg
        </span>
      ),
    },
    {
      header: 'Total Amount',
      accessorKey: 'totalAmount',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
          Rs. {Number(row.totalAmount).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadge(
            row.status,
          )}`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: 'Weigher (Operator)',
      cell: (row) => (
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          {row.createdBy?.fullName || row.createdBy?.username || 'Operator'}
        </span>
      ),
    },
    {
      header: 'Print Audit',
      accessorKey: 'printCount',
      cell: (row) => (
        <span
          className={`text-xs font-mono font-semibold ${
            row.printCount > 1
              ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded'
              : 'text-zinc-500'
          }`}
        >
          {row.printCount === 1 ? '1' : `${row.printCount} (Reprinted)`}
        </span>
      ),
    },
    {
      header: 'Printed At',
      accessorKey: 'printedAt',
      cell: (row) => (
        <span className="text-xs text-zinc-500 font-mono">
          {new Date(row.printedAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      header: 'Action',
      cell: (row) => (
        <div className="flex items-center gap-1.5 justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewLabel(row)}
            title="Inspect Label"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewLabel(row)}
            title="Download QR Label"
            className="text-emerald-600 dark:text-emerald-400"
          >
            <Download className="w-3.5 h-3.5" />
          </Button>

          {row.status === 'ACTIVE' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setVoidingLabel(row);
                setVoidReason('Damaged produce removed from shop floor');
                setVoidError(null);
              }}
              className="h-7 px-2 text-xs flex items-center gap-1 text-rose-600 hover:text-rose-700"
              title="Void Label"
            >
              <Ban className="w-3 h-3" />
              Void
            </Button>
          )}
        </div>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <PageHeader
        title="QR Labels Registry"
        description="Inspect all server-issued QR labels across all weighing terminals, monitor lifecycle transitions, and audit reprint shrink."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'QR Labels' },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchLabels} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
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

      {/* Filter Tabs */}
      <div className="p-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex items-center gap-2 overflow-x-auto">
        {[
          { id: '', label: 'All Labels' },
          { id: 'ACTIVE', label: 'Active (Saleable)' },
          { id: 'SOLD', label: 'Sold' },
          { id: 'VOID', label: 'Voided' },
          { id: 'EXPIRED', label: 'Expired' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedStatus(tab.id)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
              selectedStatus === tab.id
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
        <DataTable
          data={labels}
          columns={columns}
          searchKey="labelCode"
          searchPlaceholder="Search by label code..."
        />
      </div>

      {/* View Label Modal */}
      {viewLabel && (
        <QrLabelModal
          label={viewLabel}
          onClose={() => setViewLabel(null)}
        />
      )}

      {/* Void Label Modal */}
      {voidingLabel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Ban className="h-5 w-5 text-rose-600" />
                Void Weighing Label
              </h2>
              <button
                onClick={() => setVoidingLabel(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleVoidSubmit} className="space-y-4">
              {voidError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {voidError}
                </div>
              )}

              <div className="text-xs bg-zinc-50 dark:bg-zinc-800/50 p-3 rounded-lg space-y-1">
                <div><strong>Label:</strong> <span className="font-mono">{voidingLabel.labelCode}</span></div>
                <div><strong>Produce:</strong> {voidingLabel.product?.name} ({Number(voidingLabel.weightKg).toFixed(3)} kg)</div>
                <div><strong>Amount:</strong> Rs. {Number(voidingLabel.totalAmount).toFixed(2)}</div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Mandatory Reason for Voiding *
                </label>
                <textarea
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  rows={2}
                  required
                  placeholder="Reason produce was discarded or label canceled..."
                  className="w-full text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-2 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVoidingLabel(null)}
                  disabled={voidingSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={voidingSubmitting}
                  className="bg-rose-600 hover:bg-rose-700 text-white"
                >
                  {voidingSubmitting ? 'Voiding...' : 'Confirm Void'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
