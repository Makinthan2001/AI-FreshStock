'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  TrendingUp,
  ClipboardList,
  BarChart3,
  CheckCircle2,
  Leaf,
  Scale,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { getDefaultHomeRouteForRole } from '@/lib/navigation';
import { LandingNavbar } from '@/components/landing/LandingNavbar';

const KEY_BENEFITS = [
  {
    title: 'Smart Inventory Management',
    description:
      'Monitor stock levels and batch availability across produce categories while applying First-Expired, First-Out (FEFO) inventory management.',
    bullets: ['Real-time batch availability', 'FEFO shelf-life priority'],
    icon: Boxes,
  },
  {
    title: 'AI Demand Forecasting',
    description:
      'Forecast future vegetable demand using historical sales patterns and display estimated sales ranges to guide daily planning.',
    bullets: ['Expected daily demand (kg)', 'Lower & upper sales ranges'],
    icon: TrendingUp,
  },
  {
    title: 'Smart Replenishment',
    description:
      'Calculate recommended order quantities that balance projected customer demand, supplier lead times, and produce shelf life.',
    bullets: ['Lead-time aware quantities', 'Shelf-life spoilage guardrails'],
    icon: ClipboardList,
  },
  {
    title: 'Profit Optimisation',
    description:
      'Compare inventory strategies side by side to analyse simulated profit, wastage, and stockout scenarios before placing orders.',
    bullets: ['Strategy scenario comparison', 'Wastage & stockout visibility'],
    icon: BarChart3,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Manage Inventory',
    description:
      'Record incoming produce batches with expiry dates and track available quantities across every lot.',
    icon: Boxes,
  },
  {
    step: '02',
    title: 'Monitor Sales',
    description:
      'Capture weighing-station QR labels and POS checkout transactions to keep stock levels accurate.',
    icon: Scale,
  },
  {
    step: '03',
    title: 'Forecast Demand',
    description:
      'Generate multi-day vegetable demand projections with confidence ranges tailored to store history.',
    icon: TrendingUp,
  },
  {
    step: '04',
    title: 'Optimise Replenishment',
    description:
      'Review shelf-life-aware order recommendations and simulated profit trade-offs before restocking.',
    icon: Sparkles,
  },
];

const WHY_POINTS = [
  {
    title: 'Reduce vegetable wastage',
    detail: 'Prioritise older batches with FEFO tracking and avoid over-ordering perishable stock.',
  },
  {
    title: 'Improve stock visibility',
    detail: 'See batch quantities, weighing-station output, and POS deductions in one unified system.',
  },
  {
    title: 'Make data-driven purchasing decisions',
    detail: 'Use demand forecasts and scenario simulations instead of guesswork when ordering.',
  },
  {
    title: 'Monitor product expiry',
    detail: 'Spot batches nearing their shelf-life window early so teams can act in time.',
  },
  {
    title: 'Improve operational efficiency',
    detail: 'Connect Admin, Weighing Station, and Cashier POS workflows with role-based access.',
  },
];

export default function Home() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const getStartedHref =
    !isLoading && isAuthenticated && user ? getDefaultHomeRouteForRole(user.role) : '/login';

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A] flex flex-col font-sans selection:bg-[#DCFCE7] selection:text-[#166534]">
      <LandingNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="home"
          data-testid="hero-section"
          style={{ backgroundImage: "url('/hero.png')" }}
          className="relative overflow-hidden border-b border-[#E2E8F0]/70 bg-[#F8FAF5] bg-cover bg-center lg:bg-right bg-no-repeat lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center"
        >
          {/* Subtle white / light-green gradient overlay for crisp text readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/95 via-[#F8FAF5]/90 to-[#F0FDF4]/55 lg:from-white/95 lg:via-[#F8FAF5]/85 lg:to-transparent"
          />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="max-w-2xl space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#DCFCE7]/85 px-3.5 py-1.5 text-xs font-semibold text-[#166534]">
                <Leaf className="h-3.5 w-3.5" />
                <span>Intelligent Fresh Produce Retail Platform</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#0C2340] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                Smarter Inventory.{' '}
                <span className="text-[#166534]">Fresher Products.</span>{' '}
                Better Profits.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#334155] sm:text-lg">
                AI FreshStock helps vegetable retailers manage inventory, monitor product
                freshness, forecast demand, reduce wastage, and make smarter purchasing
                decisions.
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                <Link
                  href={getStartedHref}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#15803D] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white/95 px-6 py-3.5 text-sm font-semibold text-[#0C2340] transition-colors hover:border-[#166534]/40 hover:bg-[#F0FDF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                >
                  <span>Explore Features</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#166534]" />
                  Role-Based Access (Admin, Weigher, Cashier)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#166534]" />
                  FEFO Expiry Tracking
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Key Benefits Section */}
        <section id="features" className="scroll-mt-16 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                Key Capabilities
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
                Built for Perishable Produce Operations
              </h2>
              <p className="mt-3 text-base text-[#475569]">
                Every module works together to keep shelves fresh, stock accurate, and purchasing
                decisions grounded in store data.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {KEY_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#BBF7D0] hover:shadow-lg hover:shadow-[#166534]/5"
                  >
                    <div>
                      <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#166534] border border-[#DCFCE7] transition-transform group-hover:scale-105">
                        <Icon className="h-6 w-6" />
                      </div>
                      <h3 className="text-lg font-bold text-[#0F172A]">{benefit.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        {benefit.description}
                      </p>
                    </div>
                    <ul className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4 text-xs font-medium text-[#1E293B]">
                      {benefit.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-y border-[#E2E8F0] bg-[#F8FAF5] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                How It Works
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
                Four Steps from Receiving to Replenishment
              </h2>
              <p className="mt-3 text-base text-[#475569]">
                A structured daily workflow connecting back-of-house inventory, weighing stations,
                cashier checkout, and purchasing.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="relative rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs transition-shadow hover:shadow-md"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCFCE7] font-mono text-xs font-bold text-[#166534]">
                        {item.step}
                      </span>
                      <Icon className="h-5 w-5 text-[#64748B]" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why AI FreshStock? Section */}
        <section id="about" className="scroll-mt-16 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                  Why AI FreshStock?
                </span>
                <h2 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
                  Designed Around Fresh Produce Realities
                </h2>
                <p className="text-base leading-relaxed text-[#475569]">
                  Fresh vegetables have short shelf lives and fluctuating daily demand. AI
                  FreshStock brings batch-level expiry discipline, demand forecasting, and
                  scenario analysis into one cohesive platform.
                </p>
                <div className="rounded-2xl border border-[#DCFCE7] bg-[#F0FDF4] p-5">
                  <p className="text-sm font-semibold text-[#166534]">
                    Decision-Support First
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1E293B]">
                    Forecasts and simulations assist store teams with transparent ranges and
                    assumptions—never automated blind ordering or unverified promises.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                {WHY_POINTS.map((point) => (
                  <div
                    key={point.title}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAF5]/60 p-5 transition-colors hover:border-[#BBF7D0] hover:bg-[#F0FDF4]/50"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#166534]" />
                      <div>
                        <h3 className="text-sm font-bold text-[#0F172A]">{point.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                          {point.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-gradient-to-br from-[#166534] to-[#14532D] px-6 py-12 text-center text-white shadow-xl sm:px-12 sm:py-16">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                Take Control of Your Fresh Inventory.
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-base text-[#DCFCE7]">
                Bring inventory visibility, demand forecasting, and smarter replenishment together
                with AI FreshStock.
              </p>
              <div className="mt-8 flex justify-center">
                <Link
                  href={getStartedHref}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-[#166534] shadow-sm transition-all hover:bg-[#F0FDF4] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#166534]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact" className="scroll-mt-16 border-t border-[#E2E8F0] bg-[#F8FAF5]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#166534] text-white">
                  <Leaf className="h-4 w-4" />
                </div>
                <span className="text-base font-bold text-[#0F172A]">AI FreshStock</span>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#475569]">
                Intelligent inventory management, weighing-station QR labelling, cashier POS,
                demand forecasting, and replenishment optimisation for fresh vegetable retail.
              </p>
            </div>

            <div className="space-y-3 md:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Navigation
              </h3>
              <ul className="space-y-2 text-xs text-[#475569]">
                <li>
                  <a href="#home" className="hover:text-[#166534] transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#166534] transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#166534] transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#166534] transition-colors">
                    About
                  </a>
                </li>
                <li>
                  <Link href="/login" className="font-semibold text-[#166534] hover:underline">
                    Login
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 md:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Store Access &amp; Support
              </h3>
              <p className="text-xs leading-relaxed text-[#475569]">
                Staff accounts and role permissions (Admin, Weigher, Cashier) are managed by
                your store administrator within the AI FreshStock portal.
              </p>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] hover:underline"
              >
                <span>Go to Staff Login</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row">
            <p>© 2026 AI FreshStock. All rights reserved.</p>
            <p>Intelligent Inventory Management &amp; Profit Optimisation System</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
