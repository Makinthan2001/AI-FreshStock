'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RoleGuard } from '@/components/shared/role-guard';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { StatCard } from '@/components/shared/stat-card';
import { RequestRefundModal } from '@/components/pos/request-refund-modal';
import { Button } from '@/components/ui/button';
import {
  RotateCcw,
  RefreshCw,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  X,
  Banknote,
} from 'lucide-react';
import {
  completeRefund,
  getRefunds,
  RefundRecord,
  RefundStatus,
} from '@/lib/api/refunds';
import { getSales } from '@/lib/api/pos';
import { PaymentMethod, Sale } from '@/lib/api/types';

type FilterTab = 'ALL' | RefundStatus;

const STATUS_META: Record<
  RefundStatus,
  { label: string; badgeClass: string }
> = {
  REQUESTED: {
    label: 'Waiting for Admin Approval',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  APPROVED: {
    label: 'Approved – Awaiting Refund',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  REJECTED: {
    label: 'Rejected by Admin',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  REFUNDED: {
    label: 'Refunded',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export default function CashierRefundsPage() {
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<RefundRecord | null>(null);
  const [selectedRefundMethod, setSelectedRefundMethod] = useState<PaymentMethod | ''>('');
  const [completing, setCompleting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [refundsRes, salesRes] = await Promise.all([
        getRefunds({ limit: 100 }),
        getSales({ status: 'COMPLETED', limit: 100 }),
      ]);
      setRefunds(refundsRes.items || []);
      setSales(salesRes.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load refunds');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const counts = useMemo(() => {
    return {
      total: refunds.length,
      requested: refunds.filter((r) => r.status === 'REQUESTED').length,
      approved: refunds.filter((r) => r.status === 'APPROVED').length,
      refunded: refunds.filter((r) => r.status === 'REFUNDED').length,
      rejected: refunds.filter((r) => r.status === 'REJECTED').length,
    };
  }, [refunds]);

  const filteredRefunds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refunds.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      const refMatch = r.refundNumber.toLowerCase().includes(q);
      const saleMatch = (r.sale?.saleNumber || r.saleId).toLowerCase().includes(q);
      return refMatch || saleMatch;
    });
  }, [refunds, statusFilter, searchQuery]);

  return (
    <RoleGuard allowedRoles={['CASHIER']}>
      <div className="space-y-5 max-w-6xl mx-auto">
        <PageHeader
          title="Refunds"
          description="Submit refund requests for your completed sales and record approved customer payouts."
          breadcrumbs={[
            { label: 'POS Terminal', href: '/pos' },
            { label: 'Refunds' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchData}
                disabled={loading}
                className="gap-1.5"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setRequestModalOpen(true);
                }}
                className="gap-1.5 bg-[#166534] hover:bg-[#14532D] text-white"
              >
                <Plus className="h-4 w-4" />
                Request Refund
              </Button>
            </div>
          }
        />

        {successMsg && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </span>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              aria-label="Dismiss success message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 5 Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard
            title="Total Requests"
            value={counts.total}
            icon={RotateCcw}
            tone="slate"
            loading={loading}
          />
          <StatCard
            title="Awaiting Approval"
            value={counts.requested}
            icon={Clock}
            tone="amber"
            loading={loading}
          />
          <StatCard
            title="Approved – Awaiting"
            value={counts.approved}
            icon={Banknote}
            tone="blue"
            loading={loading}
          />
          <StatCard
            title="Refunded"
            value={counts.refunded}
            icon={CheckCircle2}
            tone="green"
            loading={loading}
          />
          <StatCard
            title="Rejected"
            value={counts.rejected}
            icon={XCircle}
            tone="red"
            loading={loading}
          />
        </div>

        {/* Filters & Search */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1"
              role="group"
              aria-label="Filter refunds by status"
            >
              {(
                [
                  { key: 'ALL', label: 'All' },
                  { key: 'REQUESTED', label: 'Requested' },
                  { key: 'APPROVED', label: 'Approved' },
                  { key: 'REFUNDED', label: 'Refunded' },
                  { key: 'REJECTED', label: 'Rejected' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    statusFilter === tab.key
                      ? 'bg-[#166534] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search refund # or sale #..."
                aria-label="Search refunds"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-1.5 text-xs font-mono text-[#1E293B] focus:border-[#166534] focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-[#64748B]">
              Loading your refund requests...
            </div>
          ) : filteredRefunds.length === 0 ? (
            <EmptyState
              icon={<RotateCcw className="w-7 h-7" />}
              title="No refund requests found"
              description="Submit a refund request for one of your completed sales or adjust the status filter."
              actionLabel="Request Refund"
              onAction={() => setRequestModalOpen(true)}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Refund #</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Sale #</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Amount</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredRefunds.map((r) => {
                    const meta = STATUS_META[r.status] || STATUS_META.REQUESTED;
                    return (
                      <tr key={r.id} className="hover:bg-[#F8FAF5]/60">
                        <td className="py-2.5 px-3 font-mono text-xs font-semibold text-[#1E293B] whitespace-nowrap">
                          {r.refundNumber}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                          {r.sale?.saleNumber || r.saleId.slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs font-bold text-[#166534] whitespace-nowrap">
                          LKR {Number(r.amount).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#475569] max-w-[180px] truncate" title={r.reason}>
                          {r.reason}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono text-[#64748B] whitespace-nowrap">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {r.status === 'REFUNDED' && r.refundedAt && (
                            <div className="text-[10px] text-[#64748B] mt-0.5 font-mono">
                              {r.refundMethod ? `${r.refundMethod} • ` : 'Method Unknown • '}
                              {new Date(r.refundedAt).toLocaleDateString()}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {r.status === 'APPROVED' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setError(null);
                                setSuccessMsg(null);
                                setSelectedRefundMethod('');
                                setCompleteTarget(r);
                              }}
                              className="h-7 px-2.5 text-xs font-semibold border-blue-300 bg-blue-50/70 text-blue-800 hover:bg-blue-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Complete Refund
                            </Button>
                          ) : (
                            <span className="text-xs text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {requestModalOpen && (
          <RequestRefundModal
            sales={sales}
            onClose={() => setRequestModalOpen(false)}
            onSuccess={async (created) => {
              setRequestModalOpen(false);
              setSuccessMsg(
                `Refund request ${created.refundNumber} (LKR ${Number(created.amount).toFixed(2)}) submitted for Admin approval.`,
              );
              await fetchData();
            }}
          />
        )}

        {completeTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="complete-refund-title"
          >
            <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 id="complete-refund-title" className="text-base font-semibold text-[#1E293B]">
                  Confirm Refund Completion
                </h3>
                <button
                  type="button"
                  onClick={() => setCompleteTarget(null)}
                  disabled={completing}
                  className="rounded-md p-1 text-[#64748B] hover:text-[#1E293B]"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-[#64748B] leading-relaxed">
                Confirm that the customer has actually received{' '}
                <strong className="text-[#1E293B]">
                  LKR {Number(completeTarget.amount).toFixed(2)}
                </strong>{' '}
                for <span className="font-mono">{completeTarget.refundNumber}</span>. This records
                a manually completed refund and does not process a real bank or card payout.
              </p>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#1E293B] block">
                  Actual Refund Payout Method (Required)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRefundMethod('CASH')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold text-left transition-colors ${
                      selectedRefundMethod === 'CASH'
                        ? 'border-[#166534] bg-[#DCFCE7]/50 text-[#166534]'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    CASH (From Drawer)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRefundMethod('SIMULATED')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold text-left transition-colors ${
                      selectedRefundMethod === 'SIMULATED'
                        ? 'border-[#166534] bg-[#DCFCE7]/50 text-[#166534]'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    SIMULATED (Card)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCompleteTarget(null)}
                  disabled={completing}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={completing || !selectedRefundMethod}
                  onClick={async () => {
                    if (!selectedRefundMethod) return;
                    setCompleting(true);
                    setError(null);
                    try {
                      const completed = await completeRefund(
                        completeTarget.id,
                        selectedRefundMethod,
                      );
                      setCompleteTarget(null);
                      setSuccessMsg(
                        `Refund ${completed.refundNumber} (LKR ${Number(completed.amount).toFixed(2)}, ${selectedRefundMethod}) recorded as Refunded.`,
                      );
                      await fetchData();
                    } catch (err: unknown) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : 'Failed to complete refund',
                      );
                      setCompleteTarget(null);
                    } finally {
                      setCompleting(false);
                    }
                  }}
                  className="bg-[#166534] hover:bg-[#14532D] text-white"
                >
                  {completing ? 'Processing...' : 'Complete Refund'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
