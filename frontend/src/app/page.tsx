'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { HealthResponse } from '@/lib/api/types';

export default function Home() {
  const [backendHealth, setBackendHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function checkHealth() {
      try {
        const health = await apiClient<HealthResponse>('/health');
        setBackendHealth(health);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to reach backend API');
      } finally {
        setLoading(false);
      }
    }
    checkHealth();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-black text-white flex flex-col justify-between p-6 sm:p-12 font-sans selection:bg-emerald-500 selection:text-black">
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-emerald-900/40 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-xl shadow-lg shadow-emerald-950">
            🌱
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              AI FreshStock
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-mono font-medium">
                v1.0.0 (Foundation)
              </span>
            </h1>
            <p className="text-xs text-emerald-400/80">
              Smart Inventory & Profit Optimisation for Fresh Vegetable Retailers
            </p>
          </div>
        </div>

        {/* Backend Status indicator */}
        <div className="flex items-center gap-3 bg-slate-900/80 border border-slate-800 rounded-lg px-3.5 py-1.5 text-xs">
          <span className="text-slate-400">Backend API:</span>
          {loading ? (
            <span className="inline-flex items-center gap-1.5 text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
              Checking...
            </span>
          ) : backendHealth?.status === 'ok' ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400"></span>
              Connected (:4000/v1)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              Offline ({error || 'Port 4000'})
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto my-12 w-full flex flex-col gap-10">
        <div className="text-center sm:text-left space-y-3">
          <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
            Enterprise Fresh Produce Automation
          </div>
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            Zero Waste. Maximum Profit. <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Precision Supermarket Operations.
            </span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            AI FreshStock combines server-authoritative QR weighing labels, FEFO batch tracking,
            day-ahead ML forecasting, and deterministic replenishment simulations to eliminate spoilage and stockouts.
          </p>
        </div>

        {/* Roles Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Admin Role */}
          <div className="group relative rounded-2xl bg-slate-900/60 border border-slate-800 p-6 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-emerald-950/40">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-xl mb-4 text-purple-400 group-hover:scale-105 transition-transform">
              📊
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Admin Command</h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Full financial oversight, inventory batches, FEFO audits, pricing controls, ML demand forecasts, and profit simulations.
            </p>
            <div className="text-xs text-purple-400 font-mono bg-purple-950/40 border border-purple-800/40 rounded px-2.5 py-1 inline-block">
              Role: ADMIN
            </div>
          </div>

          {/* Weigher Role */}
          <div className="group relative rounded-2xl bg-slate-900/60 border border-slate-800 p-6 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-emerald-950/40">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-xl mb-4 text-emerald-400 group-hover:scale-105 transition-transform">
              ⚖️
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Weighing Station</h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Product lookup, precision weight input, server-authoritative pricing snapshot, and high-entropy QR label generation.
            </p>
            <div className="text-xs text-emerald-400 font-mono bg-emerald-950/40 border border-emerald-800/40 rounded px-2.5 py-1 inline-block">
              Role: WEIGHER
            </div>
          </div>

          {/* Cashier Role */}
          <div className="group relative rounded-2xl bg-slate-900/60 border border-slate-800 p-6 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-emerald-950/40">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-xl mb-4 text-cyan-400 group-hover:scale-105 transition-transform">
              💳
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Cashier POS</h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Camera QR scanning or manual fallback, atomic cart claim, idempotent payments, and transactional FEFO batch deduction.
            </p>
            <div className="text-xs text-cyan-400 font-mono bg-cyan-950/40 border border-cyan-800/40 rounded px-2.5 py-1 inline-block">
              Role: CASHIER
            </div>
          </div>
        </div>

        {/* System Architecture Pillars */}
        <div className="rounded-2xl bg-slate-900/40 border border-slate-800/80 p-6">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
            System Architectural Guarantees
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-emerald-400 font-semibold block">Server Authority</span>
              <p className="text-slate-400">QR labels carry opaque UUIDs only; zero client price trust.</p>
            </div>
            <div className="space-y-1">
              <span className="text-emerald-400 font-semibold block">FEFO Consumption</span>
              <p className="text-slate-400">Strict batch FIFO fallback; expired lots are never sold.</p>
            </div>
            <div className="space-y-1">
              <span className="text-emerald-400 font-semibold block">Race-Free POS</span>
              <p className="text-slate-400">Row-level locking with atomic conditional status transitions.</p>
            </div>
            <div className="space-y-1">
              <span className="text-emerald-400 font-semibold block">No Data Leakage</span>
              <p className="text-slate-400">Chronological ML splits, pure deterministic simulations.</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500">
        <div>
          AI FreshStock System • NestJS 12.x • Next.js 16.4.x • Prisma 7.x • PostgreSQL 16+
        </div>
        <div className="font-mono text-emerald-400/70">
          Strict Deny-by-Default RBAC • No Secrets Committed
        </div>
      </footer>
    </div>
  );
}
