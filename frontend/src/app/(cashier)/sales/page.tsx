'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, ColumnDef } from '@/components/shared/data-table';
import {
  Receipt,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Calendar,
  CreditCard,
  Banknote,
  AlertCircle,
  FileText,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSales, getSaleById } from '@/lib/api/pos';
import { Sale } from '@/lib/api/types';
import { ReceiptModal } from '@/components/pos/receipt-modal';
import {
  RequestRefundModal,
  getSaleRefundSummary,
} from '@/components/pos/request-refund-modal';

export default function CashierSalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('COMPLETED');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected sale for receipt viewing & refund request
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [refundTargetSale, setRefundTargetSale] = useState<Sale | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fetchingReceipt, setFetchingReceipt] = useState(false);

  const fetchSales = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getSales({
        page,
        limit,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setSales(res.items);
      setTotalCount(res.meta.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSales();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchSales();
  };

  const handleViewReceipt = async (sale: Sale) => {
    try {
      setFetchingReceipt(true);
      const fullSale = await getSaleById(sale.id);
      setSelectedSale(fullSale);
    } catch (err: any) {
      setError(err?.message || 'Failed to load receipt details');
    } finally {
      setFetchingReceipt(false);
    }
  };

  const columns: ColumnDef<Sale>[] = [
    {
      header: 'Sale Number',
      accessorKey: 'saleNumber',
      cell: (row) => (
        <div className="whitespace-nowrap">
          <span className="font-mono font-bold text-sm text-[#1E293B]">
            {row.saleNumber || 'DRAFT'}
          </span>
          <span className="text-[11px] text-[#64748B] block font-mono">
            {row.completedAt
              ? new Date(row.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : new Date(row.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      ),
    },
    {
      header: 'Date',
      accessorKey: 'createdAt',
      cell: (row) => (
        <span className="font-mono text-xs text-[#64748B] whitespace-nowrap">
          {new Date(row.completedAt || row.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      header: 'Items Sold',
      accessorKey: 'items',
      align: 'center',
      cell: (row) => (
        <span className="inline-flex items-center whitespace-nowrap font-mono font-bold text-xs px-2.5 py-1 rounded-full bg-[#F8FAF5] border border-[#E2E8F0] text-[#166534]">
          {row.items?.length || 0} items
        </span>
      ),
    },
    {
      header: 'Total Amount',
      accessorKey: 'totalAmount',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-bold text-sm text-[#166534] whitespace-nowrap">
          LKR {Number(row.totalAmount).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Payment Method',
      accessorKey: 'payments',
      align: 'center',
      cell: (row) => {
        const p = row.payments && row.payments.length > 0 ? row.payments[0] : null;
        if (!p) return <span className="text-xs text-[#CBD5E1] font-mono">Unpaid</span>;

        if (p.paymentMethod === 'SIMULATED') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
              <CreditCard className="w-3 h-3" />
              SIMULATED
            </span>
          );
        }

        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded-full bg-[#DCFCE7]/40 text-[#166534] border border-[#DCFCE7]">
            <Banknote className="w-3 h-3" />
            CASH
          </span>
        );
      },
    },
    {
      header: 'Status',
      accessorKey: 'status',
      align: 'center',
      cell: (row) => {
        if (row.status === 'COMPLETED') {
          return (
            <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534]">
              PAID
            </span>
          );
        }
        if (row.status === 'CANCELLED') {
          return (
            <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
              CANCELLED
            </span>
          );
        }
        return (
          <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
            OPEN
          </span>
        );
      },
    },
    {
      header: 'Actions',
      accessorKey: 'id',
      align: 'right',
      cell: (row) => {
        const { remainingAmount } = getSaleRefundSummary(row);
        const canRefund = row.status === 'COMPLETED' && remainingAmount > 0;
        return (
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleViewReceipt(row)}
              disabled={fetchingReceipt || row.status !== 'COMPLETED'}
              className="border-[#CBD5E1] hover:bg-[#F8FAF5] text-[#166534] font-bold text-xs h-8 px-2.5"
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              Receipt
            </Button>
            {canRefund && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setRefundTargetSale(row);
                }}
                className="border-amber-200 hover:bg-amber-50 text-amber-800 font-bold text-xs h-8 px-2.5"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Request Refund
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="My Sales History"
        description="Inspect completed checkout transactions from your shift. Scoped strictly to your cashier session (IDOR protected)."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#E2E8F0] text-[#166534] font-mono font-bold">
            CASHIER REGISTER
          </span>
        }
      />

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-white shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sale number..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white font-mono focus:border-[#166534] focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs font-mono font-bold py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#166534] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="OPEN">Open</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchSales}
            disabled={loading}
            className="border-[#E2E8F0] text-[#166534] h-9 px-3"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Sales DataTable */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        {loading && sales.length === 0 ? (
          <div className="py-20 flex justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[#166534]" />
          </div>
        ) : sales.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-8 h-8 text-[#166534]" />}
            title="No sales transactions found"
            description="Completed customer transactions processed by your terminal will appear here."
          />
        ) : (
          <DataTable
            data={sales}
            columns={columns}
            pageSize={limit}
          />
        )}
      </div>

      {/* Customer Receipt Modal */}
      {selectedSale && (
        <ReceiptModal
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
        />
      )}

      {refundTargetSale && (
        <RequestRefundModal
          sale={refundTargetSale}
          onClose={() => setRefundTargetSale(null)}
          onSuccess={async (refund) => {
            setRefundTargetSale(null);
            setSuccessMsg(
              `Refund request ${refund.refundNumber} (LKR ${Number(refund.amount).toFixed(2)}) submitted. Track it on the Refunds page.`,
            );
            await fetchSales();
          }}
        />
      )}
    </div>
  );
}
