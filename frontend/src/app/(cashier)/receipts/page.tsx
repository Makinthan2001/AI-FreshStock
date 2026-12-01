'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { ReceiptModal } from '@/components/pos/receipt-modal';
import {
  Receipt,
  RefreshCw,
  Search,
  Printer,
  AlertTriangle,
} from 'lucide-react';
import { getSaleById, getSales } from '@/lib/api/pos';
import { Sale } from '@/lib/api/types';

export default function CashierReceiptsPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  const fetchReceipts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSales({
        status: 'COMPLETED',
        search: search.trim() || undefined,
        limit: 50,
      });
      setSales(res.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load POS receipts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, []);

  const handleOpenReceipt = async (saleId: string) => {
    setLoadingReceipt(true);
    setError(null);
    try {
      const fullSale = await getSaleById(saleId);
      setSelectedSale(fullSale);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load receipt details');
    } finally {
      setLoadingReceipt(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="POS Receipts & Reprint"
        description="Search completed checkout receipts and reprint thermal copies. Simulated payments are prominently labeled SIMULATED."
        breadcrumbs={[{ label: 'POS Terminal', href: '/pos' }, { label: 'Receipts' }]}
        actions={
          <Button variant="outline" size="sm" onClick={fetchReceipts} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-xs text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReceipts();
          }}
          className="p-4 border-b bg-muted/20 flex flex-wrap items-center gap-3"
        >
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Sale / Receipt Number (e.g. SALE-...)"
              className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary">
            Search
          </Button>
        </form>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Loading completed receipts...</div>
        ) : sales.length === 0 ? (
          <EmptyState
            icon={<Receipt className="w-7 h-7" />}
            title="No completed receipts found"
            description="Completed POS checkouts will appear here for viewing and thermal printing."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">Receipt / Sale #</th>
                  <th className="py-3 px-4">Completed At</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sales.map((s) => {
                  const paymentMethod = s.payments?.[0]?.paymentMethod || 'CASH';
                  const isSimulated = paymentMethod === 'SIMULATED';
                  return (
                    <tr key={s.id} className="hover:bg-muted/20">
                      <td className="py-3 px-4 font-mono font-medium">
                        {s.saleNumber || s.id.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground">
                        {s.completedAt ? new Date(s.completedAt).toLocaleString() : new Date(s.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isSimulated
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isSimulated ? 'SIMULATED' : paymentMethod}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        LKR {Number(s.totalAmount).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loadingReceipt}
                          onClick={() => handleOpenReceipt(s.id)}
                          className="h-8 px-2.5 text-xs gap-1.5"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          View / Reprint
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedSale && (
        <ReceiptModal
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
        />
      )}
    </div>
  );
}
