'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Boxes,
  RefreshCw,
  Play,
  CheckCircle,
  AlertTriangle,
  Scale,
  Sparkles,
  ShieldCheck,
  Info,
  Clock,
  ArrowRight,
  TrendingDown,
  FileText,
  ShoppingCart,
  X,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getRecommendations,
  generateRecommendations,
  updateRecommendationStatus,
  convertRecommendationToPo,
  ReplenishmentRecommendation,
} from '@/lib/api/replenishment';
import { getSuppliers } from '@/lib/api/master-data';
import { Supplier } from '@/lib/api/types';

/**
 * Accessible info tooltip component.
 */
function InfoTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center ml-1 align-middle">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="text-muted-foreground/70 hover:text-foreground transition-colors p-0.5 rounded focus:outline-none"
        aria-label={text}
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-normal normal-case text-white shadow-xl text-center leading-relaxed pointer-events-none">
          {text}
          <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
        </span>
      )}
    </span>
  );
}

export default function ReplenishmentPage() {
  const [recommendations, setRecommendations] = useState<ReplenishmentRecommendation[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Modal states
  const [selectedForDetails, setSelectedForDetails] = useState<ReplenishmentRecommendation | null>(null);
  const [selectedForPo, setSelectedForPo] = useState<ReplenishmentRecommendation | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [orderQtyOverride, setOrderQtyOverride] = useState<number>(0);
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [converting, setConverting] = useState(false);

  // Fetch initial data
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, supRes] = await Promise.all([
        getRecommendations({ limit: 100 }),
        getSuppliers({ isActive: true }),
      ]);
      setRecommendations(recRes.data || []);
      setSuppliers(supRes.items || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load replenishment recommendations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Generate new recommendations
  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setSuccessBanner(null);
    try {
      const res = await generateRecommendations({ reviewPeriodDays: 1 });
      setFilterStatus('ALL');
      setSuccessBanner(
        res.supersededCount && res.supersededCount > 0
          ? `Successfully generated ${res.count} replenishment recommendations (superseded ${res.supersededCount} previous pending).`
          : `Successfully generated ${res.count} replenishment recommendations!`,
      );
      await fetchData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate recommendations');
    } finally {
      setGenerating(false);
    }
  };

  // Quick status update (Approve / Reject)
  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      await updateRecommendationStatus(id, newStatus);
      setRecommendations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: newStatus as any } : r)),
      );
      setSuccessBanner(`Recommendation marked as ${newStatus}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update status');
    }
  };

  // Convert recommendation to real purchase order
  const handleConvertPo = async () => {
    if (!selectedForPo || !selectedSupplierId) return;
    setConverting(true);
    setError(null);
    try {
      const res = await convertRecommendationToPo(selectedForPo.id, {
        supplierId: selectedSupplierId,
        overrideQtyKg: orderQtyOverride > 0 ? orderQtyOverride : undefined,
        notes: orderNotes,
      });
      setSuccessBanner(
        `Purchase Order ${res.purchaseOrder?.poNumber || ''} created successfully!`,
      );
      setSelectedForPo(null);
      await fetchData();
    } catch (err: any) {
      setError(err?.message || 'Failed to convert recommendation to Purchase Order');
    } finally {
      setConverting(false);
    }
  };

  // Filter recommendations
  const filteredRecommendations = recommendations.filter((r) => {
    if (filterStatus === 'ALL') return true;
    return r.status === filterStatus;
  });

  // Calculate summary metrics over the active actionable recommendation set (PENDING + APPROVED)
  const activeRecommendations = recommendations.filter(
    (r) => r.status === 'PENDING' || r.status === 'APPROVED',
  );
  const totalRecommendedKg = activeRecommendations.reduce(
    (acc, r) => acc + (Number(r.recommendedQtyKg) || 0),
    0,
  );
  const totalEstimatedCost = activeRecommendations.reduce(
    (acc, r) => acc + (Number(r.estimatedCostLkr) || 0),
    0,
  );
  const atRiskCount = new Set(
    activeRecommendations
      .filter((r) => (r.riskFlags && r.riskFlags.length > 0) || (r.formulaInputsJson?.E || 0) > 0)
      .map((r) => r.productId),
  ).size;
  const readyCount = activeRecommendations.length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Smart Replenishment Engine"
        description="Deterministic, shelf-life-aware order recommendations balancing day-ahead demand forecasts, expiring stock batches, and supplier lead times."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Smart Replenishment' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading || generating}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleGenerate}
              disabled={generating}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            >
              <Play className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Calculating Recommendations...' : 'Generate Recommendations'}
            </Button>
          </div>
        }
      />

      {/* Success & Error Banners */}
      {successBanner && (
        <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-emerald-800 dark:text-emerald-200 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-600 hover:text-emerald-800 p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-destructive text-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-destructive hover:opacity-80 p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Key Metric Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Recommended Order Total */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
            <span>Recommended Order Total</span>
            <Boxes className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {totalRecommendedKg.toFixed(2)}
            </span>
            <span className="text-xs text-muted-foreground font-medium">kg</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Net procurement quantity across all active vegetable items.
          </p>
        </div>

        {/* Estimated Purchase Cost */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
            <span>Estimated Procurement Cost</span>
            <Scale className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              LKR {totalEstimatedCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Calculated at current product purchase cost per kg.
          </p>
        </div>

        {/* Expiry Risk Items */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
            <span>Items with Expiry Risks</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {atRiskCount}
            </span>
            <span className="text-xs text-muted-foreground font-medium">unique products</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Distinct products with stock at risk of expiring before expected sale.
          </p>
        </div>

        {/* Actionable Recommendations */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
            <span>Ready for PO Conversion</span>
            <CheckCircle className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {readyCount}
            </span>
            <span className="text-xs text-muted-foreground font-medium">recommendations</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Ready to be 1-click converted into draft purchase orders.
          </p>
        </div>
      </div>

      {/* Main Recommendations Table Card */}
      <div className="rounded-xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <div className="p-5 border-b border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Boxes className="h-4 w-4 text-emerald-600" />
              Active Replenishment Recommendations
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review shelf-life-aware order quantities and click to inspect mathematical formulas or convert to Purchase Orders.
            </p>
          </div>

          {/* Filter Status Selector */}
          <div className="flex items-center gap-2">
            <label htmlFor="filterStatus" className="text-xs font-medium text-muted-foreground">
              Status Filter:
            </label>
            <select
              id="filterStatus"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs rounded-md border border-input bg-background px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">All Recommendations</option>
              <option value="PENDING">Pending Review</option>
              <option value="APPROVED">Approved</option>
              <option value="ORDERED">Converted to PO</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-emerald-600" />
            <span className="text-sm">Loading replenishment recommendations...</span>
          </div>
        ) : filteredRecommendations.length === 0 ? (
          recommendations.length > 0 ? (
            <EmptyState
              icon={<Boxes className="w-7 h-7" />}
              title="No recommendations match this status"
              description={`There are ${recommendations.length} recommendations in other statuses, but none match "${filterStatus}".`}
              actionLabel="Show All Recommendations"
              onAction={() => setFilterStatus('ALL')}
            />
          ) : (
            <EmptyState
              icon={<Boxes className="w-7 h-7" />}
              title="No replenishment recommendations found"
              description="Click 'Generate Recommendations' to compute shelf-life-aware purchase quantities based on the latest AI sales forecast."
              actionLabel="Generate Now"
              onAction={handleGenerate}
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border/80 font-semibold">
                <tr>
                  <th className="py-2.5 px-2.5 text-left">Vegetable Product</th>
                  <th className="py-2.5 px-2.5 text-right">Current Stock</th>
                  <th className="py-2.5 px-2.5 text-right">At-Risk Stock</th>
                  <th className="py-2.5 px-2.5 text-right">Lead Time</th>
                  <th className="py-2.5 px-2.5 text-right">Forecast Demand</th>
                  <th className="py-2.5 px-2.5 text-right">Recommended Order</th>
                  <th className="py-2.5 px-2.5 text-right">Estimated Cost</th>
                  <th className="py-2.5 px-2.5 text-center">Status</th>
                  <th className="py-2.5 px-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRecommendations.map((rec) => {
                  const inputs = rec.formulaInputsJson || {};
                  const isExpiring = (inputs.E || 0) > 0;

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      {/* Product details */}
                      <td className="py-2.5 px-2.5">
                        <div className="font-medium text-foreground">{rec.product.name}</div>
                        <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-1 gap-y-0.5 mt-0.5">
                          <span className="font-mono whitespace-nowrap">{rec.product.sku}</span>
                          <span>•</span>
                          <span className="whitespace-nowrap">SL: {rec.product.shelfLifeDays || 7}d</span>
                        </div>
                      </td>

                      {/* Current Stock */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums">
                        <div className="font-mono text-xs text-foreground font-medium">
                          {Number(rec.currentStockKg).toFixed(2)} kg
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Usable: {inputs.U !== undefined ? inputs.U.toFixed(2) : Number(rec.currentStockKg).toFixed(2)}
                        </div>
                      </td>

                      {/* At-Risk Stock */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums">
                        {isExpiring ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            {inputs.E.toFixed(2)} kg
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground font-mono">0.00 kg</span>
                        )}
                      </td>

                      {/* Lead Time */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{rec.leadTimeDays}</span>d
                      </td>

                      {/* Forecast Demand */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums font-mono text-xs text-foreground font-medium">
                        {inputs.F !== undefined ? inputs.F.toFixed(2) : '-'} kg
                      </td>

                      {/* Recommended Order */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums">
                        <span className={`font-mono font-bold text-xs sm:text-sm ${Number(rec.recommendedQtyKg) > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                          {Number(rec.recommendedQtyKg).toFixed(2)} kg
                        </span>
                        {inputs.R_raw !== undefined && inputs.R_raw > inputs.R_shelf && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400">
                            Capped
                          </div>
                        )}
                      </td>

                      {/* Estimated Cost */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums font-mono text-xs text-foreground">
                        LKR {(rec.estimatedCostLkr || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                            rec.status === 'ORDERED'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : rec.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : rec.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {rec.status === 'ORDERED'
                            ? 'Converted to PO'
                            : rec.status === 'PENDING'
                            ? 'Pending'
                            : rec.status}
                        </span>
                        {rec.approvedPo && (
                          <div className="text-[10px] text-blue-600 font-mono mt-0.5 whitespace-nowrap">
                            {rec.approvedPo.poNumber}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedForDetails(rec)}
                            title="View Mathematical Formula Breakdown"
                            className="h-7 px-2 text-xs"
                          >
                            <FileText className="h-3.5 w-3.5 mr-1" />
                            Formula
                          </Button>

                          {rec.status !== 'ORDERED' && Number(rec.recommendedQtyKg) > 0 && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedForPo(rec);
                                setOrderQtyOverride(Number(rec.recommendedQtyKg));
                                setSelectedSupplierId(suppliers[0]?.id || '');
                              }}
                              className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <ShoppingCart className="h-3.5 w-3.5 mr-1" />
                              Create PO
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Mathematical Formula Breakdown (Section 12.1) */}
      {selectedForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-card w-full max-w-xl rounded-xl border border-border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div>
                <h3 className="font-semibold text-lg text-foreground flex items-center gap-2">
                  <FileText className="h-5 w-5 text-emerald-600" />
                  Formula Breakdown: {selectedForDetails.product.name}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shelf-Life-Aware Replenishment Calculation (Section 12.1)
                </p>
              </div>
              <button
                onClick={() => setSelectedForDetails(null)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Forecast Method & Anchor Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs">
              <div>
                <span className="text-muted-foreground">Anchor Date: </span>
                <span className="font-mono font-medium text-foreground">
                  {selectedForDetails.formulaInputsJson?.forecastAnchorDate || 'N/A'}
                </span>
                {selectedForDetails.formulaInputsJson?.forecastRunDate && (
                  <span className="text-muted-foreground ml-2">
                    • Source Run:{' '}
                    <span className="font-mono text-foreground">
                      {selectedForDetails.formulaInputsJson.forecastRunDate}
                    </span>
                  </span>
                )}
                <span className="text-muted-foreground ml-2">
                  • Horizon (H): <strong className="text-foreground">{selectedForDetails.formulaInputsJson?.H ?? '-'} days</strong>
                </span>
              </div>
              <span
                className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded ${
                  selectedForDetails.formulaInputsJson?.forecastMethod === 'MULTI_DAY'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {selectedForDetails.formulaInputsJson?.forecastMethod || 'SINGLE_DAY'}
              </span>
            </div>

            {selectedForDetails.formulaInputsJson?.fallbackReason && (
              <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                <strong>Fallback Reason:</strong> {selectedForDetails.formulaInputsJson.fallbackReason}
              </div>
            )}

            {/* Math Formula Card */}
            <div className="bg-muted/40 p-3.5 rounded-lg border border-border/60 text-xs font-mono space-y-1.5">
              <div className="text-muted-foreground font-semibold uppercase text-[10px] tracking-wider mb-1">
                Deterministic Governing Formulas
              </div>
              <div>R_raw = max(0, F + SS - U - I) = {selectedForDetails.formulaInputsJson?.R_raw?.toFixed(3) ?? '-'} kg</div>
              <div>
                S_max = max(0, SellableWindow(L..L+SL-1: {selectedForDetails.formulaInputsJson?.sellableDemandBeforeExpiry?.toFixed(2) ?? '-'}) - StockAtArrival({selectedForDetails.formulaInputsJson?.survivingStock?.toFixed(2) ?? '0.00'})) = {selectedForDetails.formulaInputsJson?.S_max?.toFixed(3) ?? '-'} kg
              </div>
              <div>R_final = min(R_raw, S_max) = {selectedForDetails.formulaInputsJson?.R_final?.toFixed(3) ?? '-'} kg</div>
            </div>

            {/* Inputs breakdown grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Horizon Demand (F)</span>
                <span className="font-bold text-sm font-mono text-foreground">
                  {selectedForDetails.formulaInputsJson?.F?.toFixed(2) ?? '-'} kg
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Usable Stock (U)</span>
                <span className="font-bold text-sm font-mono text-foreground">
                  {selectedForDetails.formulaInputsJson?.U?.toFixed(2) ?? '-'} kg
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Expiring at Risk (E)</span>
                <span className="font-bold text-sm font-mono text-amber-600">
                  {selectedForDetails.formulaInputsJson?.E?.toFixed(2) ?? '0.00'} kg
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Incoming (I)</span>
                <span className="font-bold text-sm font-mono text-foreground">
                  {selectedForDetails.formulaInputsJson?.I?.toFixed(2) ?? '0.00'} kg
                </span>
                {selectedForDetails.formulaInputsJson?.incomingExpectedArrivalNote && (
                  <span className="text-[10px] text-muted-foreground block mt-0.5">
                    {selectedForDetails.formulaInputsJson.incomingExpectedArrivalNote}
                  </span>
                )}
              </div>
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Safety Stock (SS)</span>
                <span className="font-bold text-sm font-mono text-foreground">
                  {selectedForDetails.formulaInputsJson?.SS?.toFixed(2) ?? '-'} kg
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-muted/20 border border-border/60">
                <span className="text-muted-foreground text-[11px] block">Lead Time / Shelf Life</span>
                <span className="font-bold text-sm font-mono text-foreground">
                  {selectedForDetails.formulaInputsJson?.L ?? '-'}d / {selectedForDetails.formulaInputsJson?.SL ?? '-'}d
                </span>
              </div>
            </div>

            {/* Daily Forecasts Used */}
            {selectedForDetails.formulaInputsJson?.dailyForecasts &&
              selectedForDetails.formulaInputsJson.dailyForecasts.length > 0 && (
                <div className="rounded-lg border border-border/60 bg-background p-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Daily Forecasts Used ({selectedForDetails.formulaInputsJson.dailyForecasts.length} days)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedForDetails.formulaInputsJson.dailyForecasts.map((df) => (
                      <span
                        key={df.date}
                        className="font-mono text-[11px] px-2 py-0.5 rounded bg-muted/50 border border-border/60 text-foreground"
                      >
                        {df.date}: <strong>{df.qtyKg.toFixed(2)} kg</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* Plain English explanation */}
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5 rounded-lg text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
              <span className="font-semibold block mb-1">Generated Calculation Explanation:</span>
              {selectedForDetails.explanation || selectedForDetails.formulaInputsJson?.explanation}
            </div>

            {/* Risk Warnings if any */}
            {selectedForDetails.riskFlags && selectedForDetails.riskFlags.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 rounded-lg text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Operational Flags:
                </div>
                {selectedForDetails.riskFlags.map((flag) => (
                  <div key={flag} className="font-mono text-[11px] ml-5 list-disc">
                    • {flag}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-border/80">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedForDetails(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: 1-Click Convert to Purchase Order */}
      {selectedForPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-card w-full max-w-md rounded-xl border border-border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div>
                <h3 className="font-semibold text-lg text-foreground flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-emerald-600" />
                  Create Purchase Order Draft
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Item: {selectedForPo.product.name} ({selectedForPo.product.sku})
                </p>
              </div>
              <button
                onClick={() => setSelectedForPo(null)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Supplier Selection */}
              <div>
                <label className="font-medium text-foreground block mb-1">
                  Select Produce Supplier:
                </label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="w-full text-xs rounded-md border border-input bg-background p-2 focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code}) — Lead time: {s.leadTimeDays || 1}d
                    </option>
                  ))}
                </select>
              </div>

              {/* Order Quantity */}
              <div>
                <label className="font-medium text-foreground block mb-1">
                  Order Quantity (kg):
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={orderQtyOverride}
                  onChange={(e) => setOrderQtyOverride(parseFloat(e.target.value) || 0)}
                  className="w-full text-xs rounded-md border border-input bg-background p-2 font-mono focus:ring-1 focus:ring-emerald-500"
                />
                <span className="text-[10px] text-muted-foreground mt-0.5 block">
                  Recommended: {Number(selectedForPo.recommendedQtyKg).toFixed(2)} kg
                </span>
              </div>

              {/* Purchase Notes */}
              <div>
                <label className="font-medium text-foreground block mb-1">
                  Purchase Order Notes (Optional):
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="e.g. Expedited delivery requested for morning market intake"
                  className="w-full text-xs rounded-md border border-input bg-background p-2 focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* Estimated PO Line Cost */}
              <div className="bg-muted/40 p-3 rounded-md border border-border/60 flex items-center justify-between">
                <span className="text-muted-foreground">Estimated PO Line Cost:</span>
                <span className="font-bold text-foreground font-mono">
                  LKR {(orderQtyOverride * Number(selectedForPo.product.purchaseCost)).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedForPo(null)}
                disabled={converting}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConvertPo}
                disabled={converting || !selectedSupplierId || orderQtyOverride <= 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1.5"
              >
                <CheckCircle className={`h-4 w-4 ${converting ? 'animate-spin' : ''}`} />
                {converting ? 'Creating Order...' : 'Confirm & Create Draft PO'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
