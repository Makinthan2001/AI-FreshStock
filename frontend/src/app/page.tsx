'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api/client';
import { HealthResponse } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { getDefaultHomeRouteForRole } from '@/lib/navigation';
import { ArrowRight, LogIn, LayoutDashboard, Scale, CreditCard, ShieldCheck } from 'lucide-react';

export default function Home() {
  const [backendHealth, setBackendHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();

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

  const homeRoute = user ? getDefaultHomeRouteForRole(user.role) : '/login';

  return (
    <div className="min-h-screen bg-[#F8FAF5] text-[#1E293B] flex flex-col justify-between p-6 sm:p-12 font-sans selection:bg-[#DCFCE7] selection:text-[#1E293B]">
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#DCFCE7] border border-[#CBD5E1] flex items-center justify-center text-2xl shadow-sm">
            🌱
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1E293B] flex items-center gap-2.5">
              AI FreshStock
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#E2E8F0] text-[#166534] font-mono font-semibold">
                v1.0.0
              </span>
            </h1>
            <p className="text-xs text-[#64748B] font-medium">
              Smart Inventory, Weighing & POS Optimisation for Fresh Produce Retail
            </p>
          </div>
        </div>

        {/* Right Header: Backend Status & Direct Sign In Button */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs shadow-xs">
            <span className="text-[#64748B] font-medium">Backend API:</span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                Checking...
              </span>
            ) : backendHealth?.status === 'ok' ? (
              <span className="inline-flex items-center gap-1.5 text-[#166534] font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCFCE7] border border-[#166534]"></span>
                Connected (:4000/v1)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                Offline ({error || 'Port 4000'})
              </span>
            )}
          </div>

          {!isAuthLoading && (
            <Link
              href={homeRoute}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#15803D] text-[#F8FAF5] font-bold text-xs sm:text-sm transition-all shadow-sm hover:shadow-md"
            >
              {isAuthenticated && user ? (
                <>
                  <span>Open {user.role} Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-[#DCFCE7]" />
                  <span>Sign In / Login</span>
                </>
              )}
            </Link>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto my-12 w-full flex flex-col gap-10">
        <div className="text-center sm:text-left space-y-4">
          <div className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#DCFCE7]/60 border border-[#CBD5E1] text-[#166534]">
            Enterprise Fresh Produce Automation
          </div>
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1E293B] leading-tight">
            Zero Waste. Maximum Profit. <br />
            <span className="bg-gradient-to-r from-[#166534] via-[#4A5D4D] to-[#8C6D4F] bg-clip-text text-transparent">
              Precision Supermarket Operations.
            </span>
          </h2>
          <p className="text-base text-[#64748B] max-w-2xl leading-relaxed font-normal">
            AI FreshStock combines server-authoritative QR weighing labels, FEFO batch tracking,
            day-ahead ML forecasting, and deterministic replenishment simulations to eliminate spoilage and stockouts.
          </p>

          <div className="pt-2 flex items-center gap-3">
            <Link
              href={homeRoute}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#DCFCE7] hover:bg-[#FCD4AC] text-[#1E293B] font-extrabold text-sm border border-[#E2E8F0] transition-all shadow-sm hover:shadow"
            >
              <LogIn className="w-4 h-4" />
              <span>{isAuthenticated ? 'Go to Active Workspace' : 'Sign in to Terminal'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Roles Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Admin Role */}
          <div className="group relative rounded-2xl bg-white border border-[#E2E8F0] p-6 hover:border-[#CBD5E1] transition-all duration-200 hover:shadow-lg flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#DCFCE7] border border-[#E2E8F0] flex items-center justify-center text-xl mb-4 text-[#166534] group-hover:scale-105 transition-transform">
                <LayoutDashboard className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#1E293B] mb-1">Admin Command</h3>
              <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
                Full financial oversight, inventory batches, FEFO audits, pricing controls, ML demand forecasts, and profit simulations.
              </p>
            </div>
            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs text-[#1E293B] font-mono font-semibold bg-[#DCFCE7]/60 border border-[#E2E8F0] rounded-lg px-2.5 py-1 inline-block">
                Role: ADMIN
              </span>
              <Link
                href="/login"
                className="text-xs font-bold text-[#166534] hover:underline inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform"
              >
                Enter Portal <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Weigher Role */}
          <div className="group relative rounded-2xl bg-white border border-[#E2E8F0] p-6 hover:border-[#CBD5E1] transition-all duration-200 hover:shadow-lg flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#DCFCE7] border border-[#CBD5E1] flex items-center justify-center text-xl mb-4 text-[#166534] group-hover:scale-105 transition-transform">
                <Scale className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#1E293B] mb-1">Weighing Station</h3>
              <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
                Product lookup, precision weight input, server-authoritative pricing snapshot, and high-entropy QR label generation.
              </p>
            </div>
            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs text-[#166534] font-mono font-semibold bg-[#DCFCE7]/60 border border-[#CBD5E1] rounded-lg px-2.5 py-1 inline-block">
                Role: WEIGHER
              </span>
              <Link
                href="/login"
                className="text-xs font-bold text-[#166534] hover:underline inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform"
              >
                Open Terminal <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Cashier Role */}
          <div className="group relative rounded-2xl bg-white border border-[#E2E8F0] p-6 hover:border-[#CBD5E1] transition-all duration-200 hover:shadow-lg flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#E2E8F0] border border-[#CBD5E1] flex items-center justify-center text-xl mb-4 text-[#1E293B] group-hover:scale-105 transition-transform">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#1E293B] mb-1">Cashier POS</h3>
              <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
                Camera QR scanning or manual fallback, atomic cart claim, idempotent payments, and transactional FEFO batch deduction.
              </p>
            </div>
            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs text-[#1E293B] font-mono font-semibold bg-[#E2E8F0]/60 border border-[#CBD5E1] rounded-lg px-2.5 py-1 inline-block">
                Role: CASHIER
              </span>
              <Link
                href="/login"
                className="text-xs font-bold text-[#166534] hover:underline inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform"
              >
                Launch Register <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* System Architecture Pillars */}
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="w-4 h-4 text-[#166534]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              System Architectural Guarantees
            </h4>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-[#166534] font-bold block">Server Authority</span>
              <p className="text-[#64748B]">QR labels carry opaque UUIDs only; zero client price trust.</p>
            </div>
            <div className="space-y-1">
              <span className="text-[#166534] font-bold block">FEFO Consumption</span>
              <p className="text-[#64748B]">Strict batch FIFO fallback; expired lots are never sold.</p>
            </div>
            <div className="space-y-1">
              <span className="text-[#166534] font-bold block">Race-Free POS</span>
              <p className="text-[#64748B]">Row-level locking with atomic conditional status transitions.</p>
            </div>
            <div className="space-y-1">
              <span className="text-[#166534] font-bold block">No Data Leakage</span>
              <p className="text-[#64748B]">Chronological ML splits, pure deterministic simulations.</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B]">
        <div>
          AI FreshStock System • NestJS 12.x • Next.js 16.4.x • Prisma 7.x • PostgreSQL 16+
        </div>
        <div className="font-mono text-[#166534] font-semibold">
          Strict Deny-by-Default RBAC • Palette: #DCFCE7 • #E2E8F0 • #CBD5E1 • #F8FAF5 • #DCFCE7
        </div>
      </footer>
    </div>
  );
}
