'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import {
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  approveRefund,
  getRefunds,
  RefundRecord,
  RefundStatus,
  rejectRefund,
} from '@/lib/api/refunds';

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<RefundRecord | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchRefunds = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getRefunds({
        status: statusFilter !== 'ALL' ? (statusFilter as RefundStatus) : undefined,
        limit: 100,
      });
      setRefunds(res.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load refund requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, [statusFilter]);

  const handleApprove = async (r: RefundRecord) => {
    setProcessingId(r.id);
    setError(null);
    setSuccessMsg(null);
    try {
      await approveRefund(r.id);
      setSuccessMsg(`Approved refund ${r.refundNumber} (LKR ${Number(r.amount).toFixed(2)}).`);
      await fetchRefunds();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to approve refund');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    setError(null);
    setSuccessMsg(null);
    try {
      await rejectRefund(rejectTarget.id, rejectNote);
      setSuccessMsg(`Rejected refund ${rejectTarget.refundNumber}.`);
      setRejectTarget(null);
      setRejectNote('');
      await fetchRefunds();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reject refund');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refunds"
        description="Review and approve cashier refund requests."
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Refunds' }]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchRefunds} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {successMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {successMsg}
          </span>
          <button onClick={() => setSuccessMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-xs text-destructive">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </span>
          <button onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between bg-muted/20">
          <span className="text-sm font-semibold flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-emerald-600" />
            Refund Requests ({refunds.length})
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs rounded-md border border-input bg-background px-2.5 py-1.5"
            aria-label="Filter refund status"
          >
            <option value="ALL">All Statuses</option>
            <option value="REQUESTED">Pending Approval</option>
            <option value="APPROVED">Approved (Awaiting Payout)</option>
            <option value="REFUNDED">Refunded</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Loading refund requests...</div>
        ) : refunds.length === 0 ? (
          <EmptyState
            icon={<RotateCcw className="w-7 h-7" />}
            title="No refund requests found"
            description="Refund requests submitted for completed POS sales will appear here for Admin review."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">Refund #</th>
                  <th className="py-3 px-4">Sale #</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Requested By</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {refunds.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/20">
                    <td className="py-3 px-4 font-mono text-xs font-medium">{r.refundNumber}</td>
                    <td className="py-3 px-4 font-mono text-xs">{r.sale?.saleNumber || r.saleId.slice(0, 8)}</td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      LKR {Number(r.amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-xs max-w-xs">{r.reason}</td>
                    <td className="py-3 px-4 text-xs">
                      {r.requestedBy?.fullName || r.requestedBy?.username || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.status === 'REFUNDED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'APPROVED'
                            ? 'bg-blue-100 text-blue-800'
                            : r.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status === 'APPROVED'
                          ? 'Approved – Awaiting Refund'
                          : r.status === 'REFUNDED'
                          ? 'Refunded'
                          : r.status}
                      </span>
                      {r.status === 'REFUNDED' && r.refundedAt && (
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          By {r.refundedBy?.fullName || r.refundedBy?.username || 'Staff'} •{' '}
                          {new Date(r.refundedAt).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1">
                      {r.status === 'REQUESTED' && (
                        <>
                          <Button
                            size="sm"
                            disabled={processingId === r.id}
                            onClick={() => handleApprove(r)}
                            className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={processingId === r.id}
                            onClick={() => setRejectTarget(r)}
                            className="h-8 px-2.5 text-xs text-rose-600 border-rose-200"
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" />
                            Reject
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleRejectSubmit} className="bg-card w-full max-w-md rounded-xl border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-semibold text-base">Reject Refund {rejectTarget.refundNumber}</h3>
              <button type="button" onClick={() => setRejectTarget(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs space-y-2">
              <label className="font-medium block">Rejection Note (Optional)</label>
              <textarea
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                className="w-full rounded-md border border-input bg-background p-2"
                placeholder="Reason for rejecting this refund request..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" size="sm" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="bg-rose-600 hover:bg-rose-700 text-white">
                Confirm Rejection
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
