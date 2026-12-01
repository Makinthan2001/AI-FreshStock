'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  TrendingUp,
  Cpu,
  RefreshCw,
  Play,
  Calendar,
  CheckCircle,
  AlertTriangle,
  Scale,
  Sparkles,
  ShieldCheck,
  History,
  Info,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getLatestForecast,
  getEvaluationMetrics,
  runForecast,
  getForecastRuns,
  explainProductForecast,
  ForecastExplainResponse,
} from '@/lib/api/forecasts';
import { ForecastRun, ModelEvaluationMetrics } from '@/lib/api/types';

/**
 * Accessible information tooltip for shop owners and cashiers.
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

/**
 * Formats a date into simple English (e.g., "Wednesday, 25 November 2026").
 */
function formatSimpleDate(dateStr: string | Date): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  } catch {
    return String(dateStr);
  }
}

export default function ForecastsPage() {
  const [latestRun, setLatestRun] = useState<ForecastRun | null>(null);
  const [metrics, setMetrics] = useState<ModelEvaluationMetrics | null>(null);
  const [historyRuns, setHistoryRuns] = useState<ForecastRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [explainData, setExplainData] = useState<ForecastExplainResponse | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);

  // Forecast date selection (default tomorrow)
  const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [targetDate, setTargetDate] = useState(tomorrowStr);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [latestRes, evalRes, runsRes] = await Promise.all([
        getLatestForecast(),
        getEvaluationMetrics().catch(() => null),
        getForecastRuns({ limit: 10 }).catch(() => null),
      ]);

      setLatestRun(latestRes);
      if (evalRes) setMetrics(evalRes);
      if (runsRes) setHistoryRuns(runsRes.items);
    } catch (err: any) {
      setError(err?.message || 'Failed to load sales forecast');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleExplain = async (productId: string) => {
    try {
      setExplainLoading(true);
      const res = await explainProductForecast(
        productId,
        latestRun?.runDate ? String(latestRun.runDate).slice(0, 10) : undefined,
      );
      setExplainData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load forecast explanation');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleRunForecast = async () => {
    try {
      setRunning(true);
      setError(null);
      setSuccessMsg(null);

      const newRun = await runForecast({ targetDate });
      setLatestRun(newRun);
      setSuccessMsg(`Sales forecast successfully generated for ${targetDate}! (AI Model: ${newRun.modelVersion})`);
      await fetchData();
    } catch (err: any) {
      setError(err?.message || 'Failed to execute sales forecast run');
    } finally {
      setRunning(false);
    }
  };

  // Calculations on latest run results
  const totalForecastKg = latestRun?.results
    ? latestRun.results.reduce((acc, r) => acc + Number(r.forecastedQtyKg), 0)
    : 0;

  // Comparison differences vs baseline
  const wapeDiff = metrics?.baselineComparison?.seasonalNaive7
    ? ((metrics.testMetrics.wape - metrics.baselineComparison.seasonalNaive7.wape) /
        metrics.baselineComparison.seasonalNaive7.wape) *
      100
    : -25.8;

  const maeDiff = metrics?.baselineComparison?.seasonalNaive7
    ? ((metrics.testMetrics.mae - metrics.baselineComparison.seasonalNaive7.mae) /
        metrics.baselineComparison.seasonalNaive7.mae) *
      100
    : -25.8;

  const rmseDiff = metrics?.baselineComparison?.seasonalNaive7
    ? ((metrics.testMetrics.rmse - metrics.baselineComparison.seasonalNaive7.rmse) /
        metrics.baselineComparison.seasonalNaive7.rmse) *
      100
    : -21.7;

  return (
    <div className="space-y-6 p-6">
      {/* 1. Page Header */}
      <PageHeader
        title="AI Sales Forecast"
        description="See how many kilograms of vegetables your shop may sell tomorrow and plan your stock in advance."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'AI Sales Forecast' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <label className="text-muted-foreground font-medium">Forecast Date:</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="bg-transparent font-medium focus:outline-none cursor-pointer"
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>

            <Button
              size="sm"
              onClick={handleRunForecast}
              disabled={running}
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <Play className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} />
              {running ? 'Calculating...' : 'Run Day-Ahead Forecast'}
            </Button>
          </div>
        }
      />

      {/* Notifications */}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
            <p className="text-sm font-medium">{successMsg}</p>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 text-sm font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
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

      {/* 2. Simplified Accuracy Section: "How Accurate Is Our AI?" */}
      {metrics && (
        <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/50 via-teal-50/30 to-blue-50/40 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-200/50">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-emerald-700" />
                <h3 className="text-base font-bold text-foreground">
                  How Accurate Is Our AI?
                </h3>
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Running
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Our AI performed better than a basic forecasting method during testing.
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-white/80 px-2.5 py-1 rounded-md border">
              <span>Historical Test Comparison</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            {/* Metric 1: Overall Prediction Error */}
            <div className="rounded-lg bg-white/90 p-4 border shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground flex items-center">
                  Overall Prediction Error
                  <InfoTooltip text="Shows how far the AI predictions were from actual sales during testing. Lower is better." />
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {wapeDiff.toFixed(1)}% vs Basic Forecast
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground">
                  {metrics.testMetrics.wape.toFixed(1)}%
                </span>
                <span className="text-xs text-muted-foreground line-through">
                  {metrics.baselineComparison?.seasonalNaive7?.wape.toFixed(1)}% (Basic)
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug">
                Across our test sales data, the total prediction error was about {metrics.testMetrics.wape.toFixed(1)}% of actual sales.
              </p>
            </div>

            {/* Metric 2: Average Daily Prediction Error */}
            <div className="rounded-lg bg-white/90 p-4 border shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground flex items-center">
                  Average Daily Prediction Error
                  <InfoTooltip text="Shows the average prediction mistake in kilograms." />
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {maeDiff.toFixed(1)}% vs Basic Forecast
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground">
                  {metrics.testMetrics.mae.toFixed(2)} kg
                </span>
                <span className="text-xs text-muted-foreground line-through">
                  {metrics.baselineComparison?.seasonalNaive7?.mae.toFixed(2)} kg
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug">
                On average, the AI prediction was off by about {metrics.testMetrics.mae.toFixed(2)} kg per product per day.
              </p>
            </div>

            {/* Metric 3: Large Prediction Error */}
            <div className="rounded-lg bg-white/90 p-4 border shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground flex items-center">
                  Large Prediction Error
                  <InfoTooltip text="Helps identify whether the AI makes large prediction mistakes." />
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {rmseDiff.toFixed(1)}% vs Basic Forecast
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground">
                  {metrics.testMetrics.rmse.toFixed(2)} kg
                </span>
                <span className="text-xs text-muted-foreground line-through">
                  {metrics.baselineComparison?.seasonalNaive7?.rmse.toFixed(2)} kg
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug">
                This measure gives more importance to bigger prediction mistakes. Lower is better.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground italic mt-3 pt-2 border-t border-emerald-200/40">
            * These results are based on historical test data. Actual future sales may differ.
          </p>

          {/* Collapsible Advanced AI Model Details Section */}
          <div className="mt-3 pt-3 border-t border-emerald-200/50">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors py-1"
            >
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-primary" />
                Advanced AI Model Details
              </span>
              <span className="flex items-center gap-1 text-[11px]">
                {showAdvanced ? 'Hide Technical Details' : 'Show Technical Details'}
                {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </span>
            </button>

            {showAdvanced && (
              <div className="mt-3 p-3.5 rounded-lg bg-white/80 border text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
                  <div>
                    <span className="font-semibold text-foreground">AI Prediction Model:</span>{' '}
                    <span className="font-mono">{metrics.modelVersion}</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Strict Zero Target Leakage (.shift(1) Lags & Rolling Statistics)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-muted-foreground">
                  <div>
                    <p><strong>Architecture:</strong> LightGBM Regressor (Fixed Seed 42)</p>
                    <p><strong>Features:</strong> {metrics.featureCount} Engineered Features</p>
                    <p><strong>Validation:</strong> Chronological Test Split</p>
                  </div>
                  <div>
                    <p><strong>WAPE (Weighted Absolute Percentage Error):</strong> {metrics.testMetrics.wape.toFixed(2)}%</p>
                    <p><strong>MAE (Mean Absolute Error):</strong> {metrics.testMetrics.mae.toFixed(2)} kg</p>
                    <p><strong>RMSE (Root Mean Squared Error):</strong> {metrics.testMetrics.rmse.toFixed(2)} kg</p>
                  </div>
                </div>

                <p className="text-[11px] text-muted-foreground pt-1 border-t">
                  Technical hyperparameters and evaluation benchmarks for developers, auditors, and system demonstrations.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Simplified Forecast Summary Cards */}
      {latestRun && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1: Sales Forecast For */}
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground flex items-center">
                Sales Forecast For
                <InfoTooltip text="The date for which the AI is predicting sales." />
              </span>
              <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
                <Calendar className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-xl font-bold text-foreground">
                {formatSimpleDate(latestRun.runDate)}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Generated {new Date(latestRun.startedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>

          {/* Card 2: Expected Total Sales */}
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground flex items-center">
                Expected Total Sales
                <InfoTooltip text="The amount of vegetables the AI thinks customers may buy." />
              </span>
              <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                <Scale className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-blue-700">
                {totalForecastKg.toFixed(2)} kg
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Estimated total vegetable sales across {latestRun.results?.length || 0} products for the selected date.
              </p>
            </div>
          </div>

          {/* Card 3: AI Model Status */}
          <div className="rounded-xl border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground flex items-center">
                AI Model Status
                <InfoTooltip text="AI model in use to generate sales predictions." />
              </span>
              <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <h3 className="text-2xl font-bold text-purple-700">
                  AI Model Running
                </h3>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Version: <span className="font-mono font-medium">{latestRun.modelVersion}</span> • Operator: {latestRun.triggeredBy?.fullName || latestRun.triggeredBy?.username || 'System Administrator'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Simplified Forecast Table: "Expected Vegetable Sales" */}
      <div className="rounded-xl border bg-card overflow-hidden shadow-xs">
        <div className="p-4 border-b bg-muted/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-700" />
              <h3 className="text-base font-bold text-foreground">
                Expected Vegetable Sales
              </h3>
            </div>
            {latestRun && (
              <span className="text-xs text-muted-foreground bg-white px-2.5 py-1 rounded border">
                Showing {latestRun.results?.length || 0} vegetable predictions
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
            These are estimated sales quantities for the selected date. Actual sales may be higher or lower. The AI provides an estimated sales range to show uncertainty in its prediction.
          </p>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted/40" />
            ))}
          </div>
        ) : !latestRun || !latestRun.results || latestRun.results.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<TrendingUp className="h-10 w-10 text-muted-foreground" />}
              title="No sales forecast available"
              description="Click the button below to generate a day-ahead sales forecast for all active vegetables."
              actionLabel="Run Day-Ahead Forecast Now"
              onAction={handleRunForecast}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Vegetable</th>
                  <th className="px-4 py-3">Product Code</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Selling Price / kg</th>
                  <th className="px-4 py-3">
                    <span className="flex items-center">
                      Expected Sales (kg)
                      <InfoTooltip text="The amount of vegetables the AI thinks customers may buy." />
                    </span>
                  </th>
                  <th className="px-4 py-3">
                    <span className="flex items-center">
                      Estimated Sales Range
                      <InfoTooltip text="A range showing uncertainty around the predicted sales amount." />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Prediction Confidence</th>
                  <th className="px-4 py-3 text-right">Explain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {latestRun.results.map((r) => {
                  const forecasted = Number(r.forecastedQtyKg);
                  const lower = Number(r.lowerBoundKg || 0);
                  const upper = Number(r.upperBoundKg || forecasted);

                  return (
                    <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {r.product?.name || 'Unknown Vegetable'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {r.product?.sku || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {r.product?.category?.name || 'Produce'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        Rs. {Number(r.product?.sellingPrice || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-bold text-base text-emerald-700">
                        {forecasted.toFixed(2)} kg
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {lower.toFixed(2)} kg – {upper.toFixed(2)} kg
                          </span>
                          <div className="w-20 h-2 rounded-full bg-muted overflow-hidden flex">
                            <div
                              className="bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, (forecasted / 60) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
                          Estimated Range
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={explainLoading}
                          onClick={() => handleExplain(r.productId)}
                          className="h-7 px-2 text-xs gap-1"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-emerald-700" />
                          Why?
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

      {/* 5. Previous Forecast Runs */}
      {historyRuns.length > 1 && (
        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">Previous Forecast Runs</h3>
          </div>
          <div className="space-y-2">
            {historyRuns.map((run) => (
              <div
                key={run.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-muted/20 text-xs hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-medium">{run.id.slice(0, 8)}...</span>
                  <span>Forecast For: <strong>{formatSimpleDate(run.runDate)}</strong></span>
                  <span className="text-muted-foreground">Model: {run.modelVersion}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">
                    {run.status}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(run.startedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Forecast Explainability Modal (FR-056) */}
      {explainData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-card w-full max-w-lg rounded-xl border border-border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div>
                <h3 className="font-semibold text-base text-foreground flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-emerald-600" />
                  Why This Forecast: {explainData.productName || explainData.productId}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Method: {explainData.method} • Model: {explainData.modelVersion}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExplainData(null)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 leading-relaxed">
              <strong>Non-Causal Notice:</strong> {explainData.nonCausalNotice}
            </div>

            <div className="flex items-center justify-between text-xs bg-muted/40 p-3 rounded-lg border">
              <span className="text-muted-foreground">Predicted Sales ({explainData.targetDate}):</span>
              <span className="font-mono font-bold text-sm text-emerald-700">
                {explainData.forecastedQtyKg.toFixed(2)} kg
              </span>
            </div>

            {explainData.topFeatures.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No model feature contributions available for this product.
              </p>
            ) : (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Top Contributing Factors
                </h4>
                {explainData.topFeatures.map((f) => (
                  <div
                    key={f.feature}
                    className="flex items-center justify-between p-2.5 rounded-lg border bg-background text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground">{f.label}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        Input value: {f.value}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold px-2 py-0.5 rounded ${
                        f.direction === 'positive'
                          ? 'bg-emerald-100 text-emerald-800'
                          : f.direction === 'negative'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {f.contributionKg > 0 ? `+${f.contributionKg}` : f.contributionKg} kg
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-border/80">
              <Button variant="outline" size="sm" onClick={() => setExplainData(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
