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
  CreditCard,
  Banknote,
  AlertCircle,
  FileText,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSales, getSaleById, getShiftSummary } from '@/lib/api/pos';
import { Sale, ShiftSummary } from '@/lib/api/types';
import { ReceiptModal } from '@/components/pos/receipt-modal';

export default function AdminPosPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [shiftData, setShiftData] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected sale for receipt viewing
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [fetchingReceipt, setFetchingReceipt] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [salesRes, shiftRes] = await Promise.all([
        getSales({
          page,
          limit,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
        }),
        getShiftSummary(),
      ]);
      setSales(salesRes.items);
      setTotalCount(salesRes.meta.total);
      setShiftData(shiftRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load storewide POS data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchData();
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
        <div>
          <span className="font-mono font-bold text-sm text-[#22262A]">
            {row.saleNumber || 'DRAFT'}
          </span>
          <span className="text-[11px] text-[#636D74] block font-mono">
            {row.completedAt
              ? new Date(row.completedAt).toLocaleString()
              : new Date(row.createdAt).toLocaleString()}
          </span>
        </div>
      ),
    },
    {
      header: 'Cashier',
      accessorKey: 'cashier',
      cell: (row) => (
        <div>
          <span className="font-bold text-xs text-[#22262A] block">
            {row.cashier?.fullName || row.cashier?.username || 'Unknown Cashier'}
          </span>
          <span className="text-[10px] text-[#636D74] font-mono">
            @{row.cashier?.username}
          </span>
        </div>
      ),
    },
    {
      header: 'Items',
      accessorKey: 'items',
      align: 'center',
      cell: (row) => (
        <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-full bg-[#FBF2ED] border border-[#E8D4C6] text-[#2B382D]">
          {row.items?.length || 0} items
        </span>
      ),
    },
    {
      header: 'Total Amount',
      accessorKey: 'totalAmount',
      align: 'right',
      cell: (row) => (
        <span className="font-mono font-bold text-sm text-[#2B382D]">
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
        if (!p) return <span className="text-xs text-[#B7BCBF] font-mono">Unpaid</span>;

        if (p.paymentMethod === 'SIMULATED') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
              <CreditCard className="w-3 h-3" />
              SIMULATED
            </span>
          );
        }

        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 rounded-full bg-[#CDD5C6]/40 text-[#2B382D] border border-[#CDD5C6]">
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
            <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#CDD5C6] text-[#2B382D]">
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
      cell: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleViewReceipt(row)}
          disabled={fetchingReceipt || row.status !== 'COMPLETED'}
          className="border-[#B7BCBF] hover:bg-[#FBF2ED] text-[#2B382D] font-bold text-xs h-8 px-2.5"
        >
          <Eye className="w-3.5 h-3.5 mr-1" />
          Receipt
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Storewide POS & Checkout Oversight"
        description="Monitor active and completed register checkouts across all cashier stations, track cash vs simulated payments, inspect receipts."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#2B382D] text-[#FFE2C3] font-mono font-bold">
            ADMIN OVERSIGHT
          </span>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Storewide Today's Tally Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#636D74] tracking-wider block">
            Storewide Revenue
          </span>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            LKR {shiftData ? Number(shiftData.totalSalesAmount).toFixed(2) : '0.00'}
          </div>
          <span className="text-[11px] text-[#636D74] font-mono">
            {shiftData?.totalSalesCount || 0} completed checkouts
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[#CDD5C6] bg-[#CDD5C6]/20 shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#2B382D] tracking-wider block">
            Cash Collections
          </span>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            LKR {shiftData ? Number(shiftData.totalCashAmount).toFixed(2) : '0.00'}
          </div>
          <span className="text-[11px] text-[#2B382D]/80 font-mono">
            Drawer cash takings
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-amber-300 bg-amber-50/50 shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-amber-900 tracking-wider block">
            Simulated Card
          </span>
          <div className="text-2xl font-black font-mono text-amber-900">
            LKR {shiftData ? Number(shiftData.totalSimulatedCardAmount).toFixed(2) : '0.00'}
          </div>
          <span className="text-[10px] text-amber-800 font-mono block">
            Simulated Electronic Taps
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs space-y-1">
          <span className="text-xs uppercase font-bold text-[#636D74] tracking-wider block">
            Produce Dispensed
          </span>
          <div className="text-2xl font-black font-mono text-[#2B382D]">
            {shiftData ? Number(shiftData.totalWeightSoldKg).toFixed(2) : '0.00'} kg
          </div>
          <span className="text-[11px] text-[#636D74] font-mono">
            {shiftData?.cancelledSalesCount || 0} abandoned/cancelled
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl border border-[#E8D4C6] bg-white shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#636D74] pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sale number..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E8D4C6] bg-white font-mono focus:border-[#2B382D] focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs font-mono font-bold py-2 px-3 rounded-xl border border-[#E8D4C6] bg-white text-[#2B382D] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="OPEN">Open</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
            className="border-[#E8D4C6] text-[#2B382D] h-9 px-3"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Transactions DataTable */}
      <div className="rounded-2xl border border-[#E8D4C6] bg-white p-4 shadow-xs">
        {loading && sales.length === 0 ? (
          <div className="py-20 flex justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[#2B382D]" />
          </div>
        ) : sales.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-8 h-8 text-[#2B382D]" />}
            title="No store sales transactions found"
            description="Transactions recorded at checkout registers will appear here."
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
    </div>
  );
}
