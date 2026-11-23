'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { WeigherActivitySummary } from '@/lib/api/types';
import { getActivitySummary } from '@/lib/api/weighing';
import {
  Scale,
  QrCode,
  RefreshCw,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ShoppingBag,
  Ban,
  Hourglass,
} from 'lucide-react';
import Link from 'next/link';

export default function WeigherActivityPage() {
  const [activity, setActivity] = useState<WeigherActivitySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchActivity = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getActivitySummary();
      setActivity(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load activity summary');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="My Station Activity"
        description="Shift statistics, total labels issued today, total produce weighed, and reprint frequencies."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
            SHIFT METRICS
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchActivity} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link href="/weighing">
              <Button size="sm">
                <Scale className="h-4 w-4 mr-2" />
                Go to Weighing Station
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Shift Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-zinc-500 font-medium flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-emerald-600" />
            Labels Issued Today
          </div>
          <div className="text-3xl font-bold font-mono mt-2 text-zinc-900 dark:text-zinc-100">
            {activity?.totalLabelsCount ?? 0}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
            <Scale className="h-3.5 w-3.5" />
            Total Weighed (kg)
          </div>
          <div className="text-3xl font-bold font-mono mt-2 text-emerald-600 dark:text-emerald-400">
            {Number(activity?.totalWeightKg || 0).toFixed(3)}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5" />
            Total Value Issued
          </div>
          <div className="text-2xl font-bold font-mono mt-2 text-blue-600 dark:text-blue-400">
            Rs. {Number(activity?.totalAmount || 0).toFixed(2)}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5">
            <Printer className="h-3.5 w-3.5" />
            Total Reprints Logged
          </div>
          <div className="text-3xl font-bold font-mono mt-2 text-amber-600 dark:text-amber-400">
            {activity?.totalReprints ?? 0}
          </div>
        </div>
      </div>

      {/* Status Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-4">
          <h3 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
            Today&apos;s Label Lifecycle Distribution
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
              <div className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active (In Store)
              </div>
              <div className="text-2xl font-black font-mono text-emerald-900 dark:text-emerald-100 mt-1">
                {activity?.activeCount ?? 0}
              </div>
            </div>

            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-800/60">
              <div className="text-xs text-blue-800 dark:text-blue-300 font-semibold flex items-center gap-1">
                <ShoppingBag className="h-3.5 w-3.5" />
                Sold (Checked Out)
              </div>
              <div className="text-2xl font-black font-mono text-blue-900 dark:text-blue-100 mt-1">
                {activity?.soldCount ?? 0}
              </div>
            </div>

            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-lg border border-rose-200 dark:border-rose-800/60">
              <div className="text-xs text-rose-800 dark:text-rose-300 font-semibold flex items-center gap-1">
                <Ban className="h-3.5 w-3.5" />
                Voided
              </div>
              <div className="text-2xl font-black font-mono text-rose-900 dark:text-rose-100 mt-1">
                {activity?.voidCount ?? 0}
              </div>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800/60">
              <div className="text-xs text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1">
                <Hourglass className="h-3.5 w-3.5" />
                Expired
              </div>
              <div className="text-2xl font-black font-mono text-amber-900 dark:text-amber-100 mt-1">
                {activity?.expiredCount ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Security & Operational Rules Card */}
        <div className="p-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-3">
          <h3 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-600" />
            Weighing Compliance Protocol
          </h3>
          <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-2 list-disc list-inside">
            <li>
              <strong>Authoritative Pricing:</strong> Product prices are locked on the server; scale terminals cannot modify unit prices.
            </li>
            <li>
              <strong>Reprint Tracking:</strong> Reprinting a label increments the print count on the original label record to audit shrink.
            </li>
            <li>
              <strong>IDOR Protection:</strong> Operator history is strictly scoped to your own account session.
            </li>
            <li>
              <strong>Label Expiry:</strong> All generated produce labels expire automatically within 48 hours.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
