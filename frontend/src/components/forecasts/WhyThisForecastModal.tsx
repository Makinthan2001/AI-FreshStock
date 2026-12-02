'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RunProductExplainResponse } from '@/lib/api/forecasts';

interface WhyThisForecastModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  productName: string | null;
  data: RunProductExplainResponse | null;
  onClose: () => void;
  onRetry: () => void;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function WhyThisForecastModal({
  open,
  loading,
  error,
  productName,
  data,
  onClose,
  onRetry,
}: WhyThisForecastModalProps) {
  const [showTechnical, setShowTechnical] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="why-forecast-title"
    >
      <div className="bg-card w-full max-w-xl rounded-xl border border-border p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/80 pb-2.5">
          <div className="min-w-0">
            <h3
              id="why-forecast-title"
              className="font-semibold text-base text-foreground flex items-center gap-2"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">
                Why This Forecast: {data?.productName || productName || 'Product'}
              </span>
            </h3>
            {data && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {formatDisplayDate(data.targetDate)} •{' '}
                <span className="font-mono">{data.modelVersion}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close forecast explanation"
            className="text-muted-foreground hover:text-foreground p-1 rounded-md shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-2.5">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
            <p className="text-sm font-medium text-foreground">
              Generating explanation...
            </p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50/80 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-rose-900 text-xs sm:text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <div>
                <p className="font-semibold">Unable to load explanation</p>
                <p className="text-rose-800">{error}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </div>
        )}

        {/* Loaded Content */}
        {!loading && !error && data && (
          <div className="space-y-3">
            {/* A. Forecast Summary */}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-foreground">
                  {data.aiExplanation.summary}
                </p>
                {data.lowerBoundKg !== null && data.upperBoundKg !== null && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Range: {data.lowerBoundKg.toFixed(1)}–{data.upperBoundKg.toFixed(1)} kg
                    {data.currentStockKg !== null &&
                      ` • Stock: ${data.currentStockKg.toFixed(1)} kg`}
                  </p>
                )}
              </div>
              <span className="font-mono font-bold text-lg text-emerald-700 shrink-0">
                {data.forecastedQtyKg.toFixed(2)} kg
              </span>
            </div>

            {/* Fallback Notice */}
            {data.aiExplanation.fallbackUsed && (
              <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                <span>AI phrasing unavailable — showing standard summary.</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRetry}
                  className="h-6 px-2 text-[11px] text-amber-900 hover:bg-amber-100"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Retry
                </Button>
              </div>
            )}

            {/* B. Simple AI Explanation */}
            <div className="rounded-lg border border-border bg-muted/25 px-3.5 py-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  Why do we expect this?
                </h4>
                <span className="text-[10px] text-muted-foreground">
                  {data.aiExplanation.source === 'openai' ? 'AI summary' : 'Standard summary'}
                </span>
              </div>
              <p className="text-xs text-foreground leading-relaxed">
                {data.aiExplanation.whyWeExpectThis}
              </p>
            </div>

            {/* C & D. Top Positive and Negative Factors */}
            {data.shapAvailable ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Increased Forecast
                  </h4>
                  {data.positiveFactors.length === 0 ? (
                    <p className="text-xs text-muted-foreground p-2.5 rounded-lg border">
                      None
                    </p>
                  ) : (
                    data.positiveFactors.slice(0, 3).map((f) => (
                      <div
                        key={f.feature}
                        className="px-2.5 py-2 rounded-lg border border-emerald-200/70 bg-background space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground truncate">
                            {f.simpleLabel}
                          </span>
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                            +{f.contributionKg.toFixed(2)} kg
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-snug">
                          {f.plainDescription}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-rose-800 flex items-center gap-1">
                    <ArrowDownRight className="h-3.5 w-3.5" />
                    Reduced Forecast
                  </h4>
                  {data.negativeFactors.length === 0 ? (
                    <p className="text-xs text-muted-foreground p-2.5 rounded-lg border">
                      None
                    </p>
                  ) : (
                    data.negativeFactors.slice(0, 3).map((f) => (
                      <div
                        key={f.feature}
                        className="px-2.5 py-2 rounded-lg border border-rose-200/70 bg-background space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground truncate">
                            {f.simpleLabel}
                          </span>
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 shrink-0">
                            {f.contributionKg.toFixed(2)} kg
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-snug">
                          {f.plainDescription}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border bg-background p-2.5 text-xs text-muted-foreground text-center">
                Feature breakdown unavailable for this product.
              </div>
            )}

            {/* E. Practical Interpretation */}
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3 py-2.5 flex items-start gap-2">
              <Lightbulb className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-950 leading-snug">
                {data.aiExplanation.practicalInterpretation}
              </p>
            </div>

            {/* Non-Causal Notice */}
            <p className="text-[11px] text-amber-900 bg-amber-50/80 border border-amber-200 rounded-md px-3 py-2 leading-snug">
              <strong>Non-Causal Notice:</strong> {data.nonCausalNotice}
            </p>

            {/* F. Expandable Technical Details */}
            <div className="border border-border rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTechnical((prev) => !prev)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-foreground bg-muted/30 hover:bg-muted/50 transition-colors"
              >
                <span>Technical Details (LightGBM &amp; TreeSHAP)</span>
                {showTechnical ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {showTechnical && (
                <div className="p-3 space-y-2.5 bg-background text-xs border-t border-border">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-muted-foreground">
                    <div>
                      <span className="font-medium text-foreground">Model:</span>{' '}
                      <span className="font-mono">{data.modelVersion}</span>
                    </div>
                    <div>
                      <span className="font-medium text-foreground">Method:</span> {data.method}
                    </div>
                    <div>
                      <span className="font-medium text-foreground">Baseline:</span>{' '}
                      <span className="font-mono">
                        {data.baseValueKg !== null ? `${data.baseValueKg.toFixed(3)} kg` : 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-foreground">Predicted:</span>{' '}
                      <span className="font-mono">{data.forecastedQtyKg.toFixed(3)} kg</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-relaxed bg-muted/40 p-2 rounded border">
                    {data.attributionNote}
                  </p>

                  {data.topFeatures.length > 0 && (
                    <div className="divide-y divide-border rounded border">
                      {data.topFeatures.map((f) => (
                        <div
                          key={f.feature}
                          className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-foreground">{f.label}</span>{' '}
                            <span className="font-mono text-[11px] text-muted-foreground">
                              ({f.feature}={f.value} {f.unit})
                            </span>
                          </div>
                          <span
                            className={`font-mono font-semibold ${
                              f.direction === 'positive'
                                ? 'text-emerald-700'
                                : f.direction === 'negative'
                                ? 'text-rose-700'
                                : 'text-muted-foreground'
                            }`}
                          >
                            {f.contributionKg > 0
                              ? `+${f.contributionKg.toFixed(3)}`
                              : f.contributionKg.toFixed(3)}{' '}
                            kg
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end pt-1 border-t border-border/80">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
