'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Search,
  Filter,
  RefreshCw,
  Eye,
  X,
  Lock,
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAuditLogs, AuditLogFilterParams } from '@/lib/api/audit';
import { AuditLog } from '@/lib/api/types';

const PAGE_SIZE = 15;

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedEntity, setSelectedEntity] = useState('');
  const [selectedAction, setSelectedAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Inspect Modal
  const [inspectingLog, setInspectingLog] = useState<AuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: AuditLogFilterParams = {
        page,
        limit: PAGE_SIZE,
        search: appliedSearch || undefined,
        entity: selectedEntity || undefined,
        action: selectedAction || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      };

      const res = await getAuditLogs(params);
      setLogs(res.items);
      setTotalCount(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err: any) {
      setError(err?.message || 'Failed to retrieve audit log trail');
    } finally {
      setLoading(false);
    }
  }, [page, appliedSearch, selectedEntity, selectedAction, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs, refreshTick]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const resetAllFilters = () => {
    setSelectedEntity('');
    setSelectedAction('');
    setDateFrom('');
    setDateTo('');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const handlePrevPage = () => {
    if (loading || page <= 1) return;
    setPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    if (loading || page >= totalPages) return;
    setPage((prev) => Math.min(totalPages, prev + 1));
  };

  const startRecord = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endRecord = Math.min(page * PAGE_SIZE, totalCount);

  const getActionBadgeClass = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'UPDATE':
      case 'PRICE_CHANGE':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'DELETE':
      case 'VOID_LABEL':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'RECORD_WASTAGE':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'COMPLETE_CHECKOUT':
      case 'EXPORT_REPORT':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Security & System Audit Logs"
        description="Immutable append-only trail tracking user logins, inventory reconciliations, price changes, label voids, and transactions."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Audit Logs' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {/* Security Assurance Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900">
        <Lock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-sm">PostgreSQL Immutability Guarantee</h4>
          <p className="mt-0.5 leading-relaxed text-blue-800">
            AuditLog records are strictly append-only, enforced by database-level triggers that reject
            all UPDATE and DELETE operations. In accordance with zero-trust security principles, passwords,
            session tokens, and simulated card numbers are strictly stripped before persistence.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <p className="text-sm">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-900 text-sm font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search action, entity or username..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-lg border bg-background pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={loading}
              className="text-xs"
            >
              Search
            </Button>
          </form>

          <div className="text-xs text-muted-foreground">
            {totalCount === 0 ? (
              <span>0 audit records</span>
            ) : (
              <span>
                Showing <span className="font-semibold text-foreground">{startRecord}–{endRecord}</span> of{' '}
                <span className="font-semibold text-foreground">{totalCount}</span> records
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Filters:
          </span>

          {/* Entity Filter */}
          <select
            aria-label="Filter by entity"
            value={selectedEntity}
            onChange={(e) => {
              setSelectedEntity(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border px-2.5 py-1 text-xs bg-background"
          >
            <option value="">All Entities</option>
            <option value="Product">Product</option>
            <option value="InventoryBatch">InventoryBatch</option>
            <option value="WeighingLabel">WeighingLabel</option>
            <option value="Sale">Sale</option>
            <option value="CheckoutSession">CheckoutSession</option>
            <option value="WastageRecord">WastageRecord</option>
            <option value="User">User</option>
            <option value="Report:Sales">Report:Sales</option>
            <option value="Report:Wastage">Report:Wastage</option>
            <option value="Report:Inventory">Report:Inventory</option>
            <option value="Report:Purchases">Report:Purchases</option>
          </select>

          {/* Action Filter */}
          <select
            aria-label="Filter by action"
            value={selectedAction}
            onChange={(e) => {
              setSelectedAction(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border px-2.5 py-1 text-xs bg-background"
          >
            <option value="">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="PRICE_CHANGE">PRICE_CHANGE</option>
            <option value="VOID_LABEL">VOID_LABEL</option>
            <option value="RECORD_WASTAGE">RECORD_WASTAGE</option>
            <option value="COMPLETE_CHECKOUT">COMPLETE_CHECKOUT</option>
            <option value="EXPORT_REPORT">EXPORT_REPORT</option>
          </select>

          {/* Date Range */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-muted-foreground">From:</label>
            <input
              type="date"
              aria-label="Date from"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border px-2.5 py-1 text-xs bg-background"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-xs text-muted-foreground">To:</label>
            <input
              type="date"
              aria-label="Date to"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border px-2.5 py-1 text-xs bg-background"
            />
          </div>

          {(selectedEntity || selectedAction || dateFrom || dateTo || appliedSearch || searchInput) && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs text-emerald-600 hover:text-emerald-800 font-medium underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted/40" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<Activity className="h-10 w-10 text-muted-foreground" />}
              title="No audit logs matched"
              description="No system security events matched your filter criteria. Try adjusting dates or filters."
              actionLabel="Clear Filters"
              onAction={resetAllFilters}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor / Operator</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target Entity</th>
                  <th className="px-4 py-3">Entity ID</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      {log.actor ? (
                        <div>
                          <span className="font-medium text-foreground">
                            {log.actor.fullName || log.actor.username}
                          </span>
                          <div className="text-xs text-muted-foreground">@{log.actor.username}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">System / Anonymous</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getActionBadgeClass(
                          log.action,
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">{log.entity}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {log.entityId ? (
                        <span title={log.entityId}>
                          {log.entityId.length > 12
                            ? `${log.entityId.slice(0, 10)}...`
                            : log.entityId}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                      {log.ipAddress || '127.0.0.1'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setInspectingLog(log)}
                        className="text-xs flex items-center gap-1 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 ml-auto"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalCount > 0 && (
          <div
            aria-label="Audit log pagination"
            className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-xs"
          >
            <div className="text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{startRecord}–{endRecord}</span> of{' '}
              <span className="font-semibold text-foreground">{totalCount}</span> records
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrevPage}
                disabled={loading || page <= 1}
                className="flex items-center gap-1 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </Button>

              <span className="font-medium text-foreground whitespace-nowrap">
                Page {page} of {Math.max(1, totalPages)}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleNextPage}
                disabled={loading || page >= totalPages}
                className="flex items-center gap-1 text-xs"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* JSON Payload Inspection Modal */}
      {inspectingLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-card p-6 shadow-xl border max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getActionBadgeClass(
                    inspectingLog.action,
                  )}`}
                >
                  {inspectingLog.action}
                </span>
                <h3 className="text-base font-bold text-foreground">
                  {inspectingLog.entity} Audit Details
                </h3>
              </div>
              <button
                onClick={() => setInspectingLog(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-muted/30 p-3 rounded-lg border">
                <div>
                  <span className="text-muted-foreground block">Event ID</span>
                  <span className="font-mono">{inspectingLog.id}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Target Entity ID</span>
                  <span className="font-mono">{inspectingLog.entityId || 'None'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Operator</span>
                  <span>
                    {inspectingLog.actor?.fullName || inspectingLog.actor?.username || 'System'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Client IP</span>
                  <span className="font-mono">{inspectingLog.ipAddress || '127.0.0.1'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground block">User Agent</span>
                  <span className="font-mono truncate block" title={inspectingLog.userAgent || ''}>
                    {inspectingLog.userAgent || 'Internal API Client'}
                  </span>
                </div>
              </div>

              {/* Old vs New State Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Previous State (oldValuesJson)
                  </h4>
                  <pre className="p-3 rounded-lg bg-muted text-xs font-mono overflow-x-auto max-h-64 border">
                    {inspectingLog.oldValuesJson
                      ? JSON.stringify(inspectingLog.oldValuesJson, null, 2)
                      : 'null (None / Record Created)'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    New State (newValuesJson)
                  </h4>
                  <pre className="p-3 rounded-lg bg-muted text-xs font-mono overflow-x-auto max-h-64 border">
                    {inspectingLog.newValuesJson
                      ? JSON.stringify(inspectingLog.newValuesJson, null, 2)
                      : 'null (None / Record Deleted)'}
                  </pre>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t flex justify-end">
              <Button size="sm" onClick={() => setInspectingLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
