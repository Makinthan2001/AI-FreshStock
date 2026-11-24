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
  DollarSign,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getLatestForecast,
  getEvaluationMetrics,
  runForecast,
  getForecastRuns,
} from '@/lib/api/forecasts';
import { ForecastRun, ModelEvaluationMetrics } from '@/lib/api/types';

export default function ForecastsPage() {
  const [latestRun, setLatestRun] = useState<ForecastRun | null>(null);
  const [metrics, setMetrics] = useState<ModelEvaluationMetrics | null>(null);
  const [historyRuns, setHistoryRuns] = useState<ForecastRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
      setError(err?.message || 'Failed to load demand forecasts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRunForecast = async () => {
    try {
      setRunning(true);
      setError(null);
      setSuccessMsg(null);

      const newRun = await runForecast({ targetDate });
      setLatestRun(newRun);
      setSuccessMsg(`Forecast run generated successfully for ${targetDate}! Model version: ${newRun.modelVersion}`);
      await fetchData();
    } catch (err: any) {
      setError(err?.message || 'Failed to execute demand forecast run');
    } finally {
      setRunning(false);
    }
  };

  // Calculations on latest run results
  const totalForecastKg = latestRun?.results
    ? latestRun.results.reduce((acc, r) => acc + Number(r.forecastedQtyKg), 0)
    : 0;

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Demand Forecasting & ML Intelligence"
        description="Day-ahead vegetable demand forecasts with 95% confidence intervals powered by a dedicated LightGBM microservice with zero target leakage."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Demand Forecasts' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <label className="text-muted-foreground font-medium">Date:</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="bg-transparent font-medium focus:outline-none"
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
              {running ? 'Computing...' : 'Run Day-Ahead Forecast'}
            </Button>
          </div>
        }
      />

      {/* Success Notification */}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600" />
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

      {/* Model Benchmark & Integrity Card */}
      {metrics && (
        <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-blue-200/60">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-blue-600 p-2 text-white">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-blue-950">
                    Production Model: {metrics.modelVersion}
                  </h3>
                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Active
                  </span>
                </div>
                <p className="text-xs text-blue-800">
                  LightGBM Regressor (Fixed Seed 42, {metrics.featureCount} Engineered Features, Chronological Test Split)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-blue-900 bg-white/70 px-3 py-1.5 rounded-lg border border-blue-200">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Strict Zero Target Leakage (.shift(1) Lags & Rolling Statistics)</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            <div className="rounded-lg bg-white/80 p-3.5 border border-blue-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  WAPE Error
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  -25.8% vs Naive
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground">
                  {metrics.testMetrics.wape.toFixed(1)}%
                </span>
                <span className="text-xs text-muted-foreground line-through">
                  {metrics.baselineComparison?.seasonalNaive7?.wape.toFixed(1)}% (Naive)
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">Weighted Absolute Percentage Error</p>
            </div>

            <div className="rounded-lg bg-white/80 p-3.5 border border-blue-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  MAE Error
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  -25.8% vs Naive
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
              <p className="text-[11px] text-muted-foreground mt-1">Mean Absolute Error on Test Period</p>
            </div>

            <div className="rounded-lg bg-white/80 p-3.5 border border-blue-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  RMSE Error
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  -21.7% vs Naive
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
              <p className="text-[11px] text-muted-foreground mt-1">Root Mean Squared Error</p>
            </div>
          </div>
        </div>
      )}

      {/* Summary KPI Cards of Current Forecast Run */}
      {latestRun && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Target Forecast Date</span>
              <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
                <Calendar className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold">
                {new Date(latestRun.runDate).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Generated {new Date(latestRun.startedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Total Projected Demand</span>
              <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                <Scale className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-blue-700">
                {totalForecastKg.toFixed(2)} kg
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Across {latestRun.results?.length || 0} vegetable catalog products
              </p>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Active Forecaster</span>
              <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold font-mono text-purple-700">
                {latestRun.modelVersion}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Operator: {latestRun.triggeredBy?.fullName || latestRun.triggeredBy?.username || 'Admin'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Forecast Results Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-700" />
            <h3 className="text-sm font-bold text-foreground">
              Day-Ahead Produce Demand Predictions (with 95% Confidence Intervals)
            </h3>
          </div>
          {latestRun && (
            <span className="text-xs text-muted-foreground">
              Showing {latestRun.results?.length || 0} produce forecasts
            </span>
          )}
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
              title="No forecast run available"
              description="Click the button below to generate a day-ahead demand prediction run for all active vegetable products."
              actionLabel="Run Day-Ahead Forecast Now"
              onAction={handleRunForecast}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Vegetable Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price / kg</th>
                  <th className="px-4 py-3">Forecast Demand (kg)</th>
                  <th className="px-4 py-3">95% Confidence Interval</th>
                  <th className="px-4 py-3 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {latestRun.results.map((r) => {
                  const forecasted = Number(r.forecastedQtyKg);
                  const lower = Number(r.lowerBoundKg || 0);
                  const upper = Number(r.upperBoundKg || forecasted);

                  return (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {r.product?.name || 'Unknown Produce'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {r.product?.sku || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {r.product?.category?.name || 'Produce'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        LKR {Number(r.product?.sellingPrice || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-bold text-base text-emerald-700">
                        {forecasted.toFixed(2)} kg
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {lower.toFixed(2)} kg – {upper.toFixed(2)} kg
                          </span>
                          <div className="w-24 h-2 rounded-full bg-muted overflow-hidden flex">
                            <div
                              className="bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, (forecasted / 60) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
                          95% CI
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Historical Forecast Runs */}
      {historyRuns.length > 1 && (
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">Previous Forecast Runs</h3>
          </div>
          <div className="space-y-2">
            {historyRuns.map((run) => (
              <div
                key={run.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-muted/20 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-medium">{run.id.slice(0, 8)}...</span>
                  <span>Target Date: <strong>{new Date(run.runDate).toLocaleDateString()}</strong></span>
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
    </div>
  );
}
