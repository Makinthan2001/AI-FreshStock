'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import { Button } from '@/components/ui/button';
import { LabelStatus, WeighingLabel } from '@/lib/api/types';
import { getLabels, reprintLabel } from '@/lib/api/weighing';
import { QrLabelModal } from '@/components/shared/qr-label-modal';
import {
  Printer,
  QrCode,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Download,
} from 'lucide-react';

export default function LabelHistoryPage() {
  const [labels, setLabels] = useState<WeighingLabel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter
  const [selectedStatus, setSelectedStatus] = useState<string>('');

  // Active Label Modal
  const [modalLabel, setModalLabel] = useState<WeighingLabel | null>(null);
  const [reprintingId, setReprintingId] = useState<string | null>(null);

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

  const handleReprint = async (label: WeighingLabel) => {
    try {
      setReprintingId(label.id);
      const updated = await reprintLabel(label.id, {
        reason: 'Reprint from label history table',
      });
      setSuccessMessage(`Label ${updated.labelCode} reprinted (Copy #${updated.printCount}).`);
      setModalLabel(updated);
      await fetchLabels();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to reprint label');
    } finally {
      setReprintingId(null);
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
      header: 'Price / Amount',
      cell: (row) => (
        <div className="text-xs">
          <div className="font-bold font-mono text-zinc-900 dark:text-zinc-100">
            Rs. {Number(row.totalAmount).toFixed(2)}
          </div>
          <div className="text-[10px] text-zinc-400 font-mono">
            @ Rs. {Number(row.unitPrice).toFixed(2)}/kg
          </div>
        </div>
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
      header: 'Print Count',
      accessorKey: 'printCount',
      cell: (row) => (
        <span
          className={`text-xs font-mono font-semibold ${
            row.printCount > 1
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-zinc-500'
          }`}
        >
          {row.printCount === 1 ? '1 (Original)' : `${row.printCount} (Reprinted)`}
        </span>
      ),
    },
    {
      header: 'Printed At',
      accessorKey: 'printedAt',
      cell: (row) => (
        <span className="text-xs text-zinc-500 font-mono">
          {new Date(row.printedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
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
            onClick={() => setModalLabel(row)}
            title="View Label"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setModalLabel(row)}
            title="Download QR Label"
            className="text-emerald-600 dark:text-emerald-400"
          >
            <Download className="w-3.5 h-3.5" />
          </Button>

          {row.status === 'ACTIVE' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleReprint(row)}
              disabled={reprintingId === row.id}
              className="h-7 px-2 text-xs flex items-center gap-1 text-zinc-700 dark:text-zinc-300"
              title="Reprint Same Label"
            >
              <Printer className="w-3 h-3" />
              {reprintingId === row.id ? 'Reprinting...' : 'Reprint'}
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
        title="My Label History"
        description="Inspect and reprint QR labels generated during your active shift. Restricted strictly to own records (IDOR protected)."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
            OWN RECORDS ONLY
          </span>
        }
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
          { id: 'ACTIVE', label: 'Active' },
          { id: 'SOLD', label: 'Sold' },
          { id: 'VOID', label: 'Void' },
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
          emptyTitle="No labels generated yet"
          emptyDescription="Labels generated at the weighing station will appear here."
        />
      </div>

      {modalLabel && (
        <QrLabelModal
          label={modalLabel}
          onClose={() => setModalLabel(null)}
          onReprint={modalLabel.status === 'ACTIVE' ? () => handleReprint(modalLabel) : undefined}
          reprinting={reprintingId === modalLabel.id}
        />
      )}
    </div>
  );
}
