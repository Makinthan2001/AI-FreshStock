'use client';

import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  TrendingUp,
  RefreshCw,
  Play,
  Scale,
  Sparkles,
  ShieldAlert,
  AlertTriangle,
  Info,
  Calendar,
  DollarSign,
  ArrowRight,
  TrendingDown,
  BarChart3,
  Sliders,
  ShieldCheck,
  CheckCircle,
  X,
  Boxes,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  runSimulation,
  getLatestSimulation,
  SimulationResponse,
  StrategyResult,
} from '@/lib/api/simulation';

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
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-normal normal-case text-white shadow-xl text-center leading-relaxed pointer-events-none">
          {text}
          <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
        </span>
      )}
    </span>
  );
}

export default function ProfitOptimisationPage() {
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Simulation Controls
  const [horizonDays, setHorizonDays] = useState<number>(14);
  const [dailyBudget, setDailyBudget] = useState<number>(20000);

  // Fetch latest simulation on mount
  const fetchLatest = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLatestSimulation();
      if (data && data.results && data.results.length === 4) {
        // Reconstruct SimulationResponse format from DB model
        const stratA = data.results.find((r: any) => r.strategyName === 'A');
        const stratB = data.results.find((r: any) => r.strategyName === 'B');
        const stratC = data.results.find((r: any) => r.strategyName === 'C');
        const stratD = data.results.find((r: any) => r.strategyName === 'D');

        const params = data.parametersJson || {};

        setSimulation({
          id: data.id,
          name: data.name,
          simulationDate: data.simulationDate,
          isSimulated: true,
          simulationDisclaimer:
            params.disclaimer ||
            'SIMULATED SCENARIO ANALYSIS — All figures are deterministic mathematical estimates comparing purchasing policies over historical demand.',
          horizonDays: params.horizonDays || 14,
          productCount: params.productCount || 15,
          parameters: {
            horizonDays: params.horizonDays || 14,
            dailyBudgetLkr: params.dailyBudgetLkr || 20000,
            productsCount: params.productCount || 15,
          },
          strategies: {
            strategyA: {
              strategyName: 'A',
              strategyLabel: 'Strategy A: Static Min/Max Reorder',
              description: 'Traditional fixed rule ordering up to max stock when inventory drops below threshold.',
              isSimulated: true,
              totalRevenue: Number(stratA?.totalRevenue || 0),
              totalPurchaseCost: Number(stratA?.totalCost || 0),
              totalWastageCost: Number(stratA?.totalWastageCost || 0),
              grossProfit: Number(stratA?.grossProfit || 0),
              ...(stratA?.metricsJson || {}),
            },
            strategyB: {
              strategyName: 'B',
              strategyLabel: 'Strategy B: Demand Forecast Only',
              description: 'Orders based purely on predicted sales, oblivious to batch expiration schedules.',
              isSimulated: true,
              totalRevenue: Number(stratB?.totalRevenue || 0),
              totalPurchaseCost: Number(stratB?.totalCost || 0),
              totalWastageCost: Number(stratB?.totalWastageCost || 0),
              grossProfit: Number(stratB?.grossProfit || 0),
              ...(stratB?.metricsJson || {}),
            },
            strategyC: {
              strategyName: 'C',
              strategyLabel: 'Strategy C: AI FreshStock (Shelf-Life Aware)',
              description: 'Balances ML forecast, expiring stock discount, lead times, and shelf-life caps.',
              isSimulated: true,
              totalRevenue: Number(stratC?.totalRevenue || 0),
              totalPurchaseCost: Number(stratC?.totalCost || 0),
              totalWastageCost: Number(stratC?.totalWastageCost || 0),
              grossProfit: Number(stratC?.grossProfit || 0),
              ...(stratC?.metricsJson || {}),
            },
            strategyD: {
              strategyName: 'D',
              strategyLabel: 'Strategy D: Budget-Constrained AI FreshStock',
              description: 'Shelf-life-aware replenishment capped by strict daily cash expenditure limits.',
              isSimulated: true,
              totalRevenue: Number(stratD?.totalRevenue || 0),
              totalPurchaseCost: Number(stratD?.totalCost || 0),
              totalWastageCost: Number(stratD?.totalWastageCost || 0),
              grossProfit: Number(stratD?.grossProfit || 0),
              ...(stratD?.metricsJson || {}),
            },
          },
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load latest strategy simulation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLatest();
  }, []);

  // Run new simulation
  const handleRunSimulation = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await runSimulation({
        horizonDays,
        dailyBudgetLkr: dailyBudget,
      });
      setSimulation(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to execute strategy simulation');
    } finally {
      setRunning(false);
    }
  };

  const strategies = simulation?.strategies;

  // Max values for chart scaling
  const maxGrossProfit = strategies
    ? Math.max(
        1,
        strategies.strategyA.grossProfit,
        strategies.strategyB.grossProfit,
        strategies.strategyC.grossProfit,
        strategies.strategyD.grossProfit,
      )
    : 1;

  const maxWastage = strategies
    ? Math.max(
        1,
        strategies.strategyA.totalWastageCost,
        strategies.strategyB.totalWastageCost,
        strategies.strategyC.totalWastageCost,
        strategies.strategyD.totalWastageCost,
      )
    : 1;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Profit Optimisation & Strategy Simulator"
        description="Simulate and compare traditional static reorder rules against AI FreshStock shelf-life-aware policies with gross profit, spoilage reduction, and stockout metrics."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Profit Optimisation' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLatest}
              disabled={loading || running}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleRunSimulation}
              disabled={running}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            >
              <Play className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} />
              {running ? 'Simulating Strategies...' : 'Run Simulation'}
            </Button>
          </div>
        }
      />

      {/* MANDATORY SIMULATION DISCLAIMER BANNER */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 p-4 shadow-xs">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
            <span className="font-bold uppercase tracking-wider text-[11px] block text-amber-800 dark:text-amber-300">
              ⚠️ Simulated Scenario Analysis (Pure Deterministic Modeling)
            </span>
            <p className="leading-relaxed">
              All metrics on this page are <strong>strictly simulated mathematical comparisons</strong> evaluated across canonical historical demand data.
              They do <strong>not</strong> claim or guarantee realized real-world profits. Revenue, purchase costs, and estimated gross profits are reported separately to ensure transparent accounting.
            </p>
          </div>
        </div>
      </div>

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

      {/* Interactive Simulation Controls Bar */}
      <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-emerald-600" />
            <h2 className="text-sm font-semibold text-foreground">
              Simulation Scenario Parameters
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Horizon Days Selector */}
            <div className="flex items-center gap-2">
              <label htmlFor="simHorizon" className="text-xs font-medium text-muted-foreground flex items-center">
                Evaluation Window:
                <InfoTooltip text="The number of consecutive historical days over which customer sales, FEFO stock depletion, and batch expirations are simulated." />
              </label>
              <select
                id="simHorizon"
                value={horizonDays}
                onChange={(e) => setHorizonDays(parseInt(e.target.value, 10))}
                className="text-xs rounded-md border border-input bg-background px-3 py-1.5 focus:ring-1 focus:ring-emerald-500 font-medium"
              >
                <option value={7}>7 Days (1 Week)</option>
                <option value={14}>14 Days (2 Weeks)</option>
                <option value={30}>30 Days (1 Month)</option>
                <option value={60}>60 Days (2 Months)</option>
              </select>
            </div>

            {/* Daily Budget Cap */}
            <div className="flex items-center gap-2">
              <label htmlFor="simBudget" className="text-xs font-medium text-muted-foreground flex items-center">
                Daily Budget Cap (Strategy D):
                <InfoTooltip text="Maximum daily procurement expenditure allowed under Strategy D, simulating cash-flow constraints." />
              </label>
              <div className="flex items-center">
                <span className="text-xs text-muted-foreground mr-1.5 font-mono">LKR</span>
                <input
                  id="simBudget"
                  type="number"
                  step="5000"
                  min="5000"
                  max="100000"
                  value={dailyBudget}
                  onChange={(e) => setDailyBudget(parseFloat(e.target.value) || 20000)}
                  className="w-28 text-xs rounded-md border border-input bg-background px-2.5 py-1.5 font-mono focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <Button
              size="sm"
              onClick={handleRunSimulation}
              disabled={running}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5"
            >
              <Play className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
              {running ? 'Simulating...' : 'Apply & Run'}
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-16 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-emerald-600" />
          <span className="text-sm">Loading simulation results...</span>
        </div>
      ) : !simulation || !strategies ? (
        <EmptyState
          icon={<Scale className="w-7 h-7" />}
          title="No simulation run available"
          description="Click 'Run Simulation' above to evaluate and compare Strategies A, B, C, and D across historical demand."
          actionLabel="Run Simulation Now"
          onAction={handleRunSimulation}
        />
      ) : (
        <>
          {/* Strategy Comparison Cards (A, B, C, D) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Strategy A */}
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
                    Strategy A
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">SIMULATED</span>
                </div>
                <h3 className="font-semibold text-sm text-foreground">Static Min/Max Reorder</h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  Traditional fixed rule ordering up to max stock when inventory drops below threshold. No forecasting.
                </p>

                <div className="mt-4 pt-4 border-t border-border/60 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Gross Profit:</span>
                    <span className="font-mono font-bold text-foreground">
                      LKR {strategies.strategyA.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Revenue:</span>
                    <span className="font-mono text-foreground">
                      LKR {strategies.strategyA.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Spoilage / Wastage Cost:</span>
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      LKR {strategies.strategyA.totalWastageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Purchase Cost:</span>
                    <span className="font-mono text-muted-foreground">
                      LKR {strategies.strategyA.totalPurchaseCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Stockout Quantity:</span>
                    <span className="font-mono text-muted-foreground">
                      {strategies.strategyA.totalStockoutKg.toFixed(2)} kg
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Service Level:</span>
                    <span className="font-mono font-semibold text-foreground">
                      {strategies.strategyA.serviceLevelPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strategy B */}
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    Strategy B
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">SIMULATED</span>
                </div>
                <h3 className="font-semibold text-sm text-foreground">Demand Forecast Only</h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  Orders based purely on predicted sales, oblivious to existing batch expiration dates or shelf life.
                </p>

                <div className="mt-4 pt-4 border-t border-border/60 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Gross Profit:</span>
                    <span className="font-mono font-bold text-foreground">
                      LKR {strategies.strategyB.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Revenue:</span>
                    <span className="font-mono text-foreground">
                      LKR {strategies.strategyB.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Spoilage / Wastage Cost:</span>
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      LKR {strategies.strategyB.totalWastageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Purchase Cost:</span>
                    <span className="font-mono text-muted-foreground">
                      LKR {strategies.strategyB.totalPurchaseCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Stockout Quantity:</span>
                    <span className="font-mono text-muted-foreground">
                      {strategies.strategyB.totalStockoutKg.toFixed(2)} kg
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Service Level:</span>
                    <span className="font-mono font-semibold text-foreground">
                      {strategies.strategyB.serviceLevelPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strategy C (AI FreshStock) */}
            <div className="rounded-xl border-2 border-emerald-500/80 bg-card p-5 shadow-md flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-bl">
                Recommended
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Strategy C (AI FreshStock)
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground mr-14">SIMULATED</span>
                </div>
                <h3 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Shelf-Life-Aware Engine
                </h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  Balances ML forecast, expiring stock discount, supplier lead times, and batch shelf-life limits.
                </p>

                <div className="mt-4 pt-4 border-t border-border/60 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-medium">Simulated Gross Profit:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      LKR {strategies.strategyC.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Revenue:</span>
                    <span className="font-mono text-foreground font-medium">
                      LKR {strategies.strategyC.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Spoilage / Wastage Cost:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      LKR {strategies.strategyC.totalWastageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Purchase Cost:</span>
                    <span className="font-mono text-muted-foreground">
                      LKR {strategies.strategyC.totalPurchaseCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Stockout Quantity:</span>
                    <span className="font-mono text-muted-foreground">
                      {strategies.strategyC.totalStockoutKg.toFixed(2)} kg
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Service Level:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {strategies.strategyC.serviceLevelPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strategy D */}
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                    Strategy D
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">SIMULATED</span>
                </div>
                <h3 className="font-semibold text-sm text-foreground">Budget-Constrained AI</h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  Shelf-life-aware replenishment capped by strict daily cash expenditure limits.
                </p>

                <div className="mt-4 pt-4 border-t border-border/60 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Gross Profit:</span>
                    <span className="font-mono font-bold text-foreground">
                      LKR {strategies.strategyD.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Simulated Revenue:</span>
                    <span className="font-mono text-foreground">
                      LKR {strategies.strategyD.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Spoilage / Wastage Cost:</span>
                    <span className="font-mono font-semibold text-foreground">
                      LKR {strategies.strategyD.totalWastageCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Purchase Cost:</span>
                    <span className="font-mono text-muted-foreground">
                      LKR {strategies.strategyD.totalPurchaseCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Stockout Quantity:</span>
                    <span className="font-mono text-muted-foreground">
                      {strategies.strategyD.totalStockoutKg.toFixed(2)} kg
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Service Level:</span>
                    <span className="font-mono font-semibold text-foreground">
                      {strategies.strategyD.serviceLevelPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Visual Comparison Charts (Native Responsive Visualizations) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Gross Profit Comparison Bar Chart */}
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-emerald-600" />
                    Simulated Gross Profit Comparison (LKR)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Estimated Gross Profit (Revenue - COGS - Wastage) across the {horizonDays}-day evaluation window.
                  </p>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  SIMULATED
                </span>
              </div>

              {/* Native Bar Visualization */}
              <div className="space-y-4 pt-2">
                {[
                  {
                    key: 'A',
                    name: 'Strategy A: Static Min/Max',
                    val: strategies.strategyA.grossProfit,
                    color: 'bg-slate-500',
                    isTop: false,
                  },
                  {
                    key: 'B',
                    name: 'Strategy B: Demand Forecast Only',
                    val: strategies.strategyB.grossProfit,
                    color: 'bg-blue-500',
                    isTop: false,
                  },
                  {
                    key: 'C',
                    name: 'Strategy C: AI FreshStock (Shelf-Life Aware)',
                    val: strategies.strategyC.grossProfit,
                    color: 'bg-emerald-600',
                    isTop: true,
                  },
                  {
                    key: 'D',
                    name: 'Strategy D: Budget Constrained',
                    val: strategies.strategyD.grossProfit,
                    color: 'bg-purple-600',
                    isTop: false,
                  },
                ].map((item) => {
                  const pct = Math.max(5, Math.min(100, (item.val / maxGrossProfit) * 100));
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className={`font-medium ${item.isTop ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-foreground'}`}>
                          {item.name} {item.isTop && '★'}
                        </span>
                        <span className="font-mono font-bold text-foreground">
                          LKR {item.val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="w-full bg-muted/60 h-6 rounded-md overflow-hidden p-0.5 flex items-center">
                        <div
                          className={`h-full rounded transition-all duration-500 ${item.color} flex items-center justify-end pr-2`}
                          style={{ width: `${pct}%` }}
                        >
                          <span className="text-[10px] font-bold text-white font-mono">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Spoilage / Wastage Cost Tradeoff Chart */}
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-rose-600" />
                    Spoilage Cost Avoidance (LKR)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Financial cost of spoiled perishable stock. Lower is significantly better.
                  </p>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  SIMULATED
                </span>
              </div>

              {/* Native Bar Visualization */}
              <div className="space-y-4 pt-2">
                {[
                  {
                    key: 'A',
                    name: 'Strategy A: Static Min/Max',
                    val: strategies.strategyA.totalWastageCost,
                    color: 'bg-rose-500',
                  },
                  {
                    key: 'B',
                    name: 'Strategy B: Demand Forecast Only',
                    val: strategies.strategyB.totalWastageCost,
                    color: 'bg-rose-600',
                  },
                  {
                    key: 'C',
                    name: 'Strategy C: AI FreshStock (Shelf-Life Aware)',
                    val: strategies.strategyC.totalWastageCost,
                    color: 'bg-emerald-600',
                  },
                  {
                    key: 'D',
                    name: 'Strategy D: Budget Constrained',
                    val: strategies.strategyD.totalWastageCost,
                    color: 'bg-purple-600',
                  },
                ].map((item) => {
                  const pct = maxWastage > 0
                    ? Math.max(3, Math.min(100, (item.val / maxWastage) * 100))
                    : 0;
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-medium text-foreground">{item.name}</span>
                        <span className="font-mono font-bold text-foreground">
                          LKR {item.val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="w-full bg-muted/60 h-6 rounded-md overflow-hidden p-0.5 flex items-center">
                        <div
                          className={`h-full rounded transition-all duration-500 ${item.color} flex items-center justify-end pr-2`}
                          style={{ width: `${pct}%` }}
                        >
                          <span className="text-[10px] font-bold text-white font-mono">
                            {item.val === 0 ? '0' : `LKR ${Math.round(item.val)}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Transparent Simulation Methodology & Assumptions Card (Section 12.2) */}
          <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-3">
            <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Transparent Simulation Methodology & Rules
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-muted-foreground leading-relaxed">
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/20 border border-border/60">
                <span className="font-semibold text-foreground block">
                  1. Identical Demand Series & FEFO Order
                </span>
                <p>
                  All 4 policies are evaluated day-by-day across the exact same historical vegetable sales time-series.
                  Every strategy satisfies customer sales using First-Expired, First-Out (FEFO) batch allocation.
                </p>
              </div>
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/20 border border-border/60">
                <span className="font-semibold text-foreground block">
                  2. Objective Accounting Distinction
                </span>
                <p>
                  Revenue is units sold × selling price. Wastage cost is units expired × batch unit cost.
                  Gross profit is calculated as <em>Revenue − Cost of Goods Sold − Spoilage Cost</em>, avoiding double-counting of ending inventory.
                </p>
              </div>
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/20 border border-border/60">
                <span className="font-semibold text-foreground block">
                  3. Deterministic Execution
                </span>
                <p>
                  Calculations contain zero stochastic random seeds. Re-running the simulation with identical parameters
                  yields exact byte-for-byte identical results every time.
                </p>
              </div>
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/20 border border-border/60">
                <span className="font-semibold text-foreground block">
                  4. Regulatory Disclaimer
                </span>
                <p>
                  Simulation results depend on dataset assumptions and do not constitute a guarantee of real-world profit.
                  AI FreshStock clearly labels all comparative outputs as <strong>SIMULATED</strong>.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
