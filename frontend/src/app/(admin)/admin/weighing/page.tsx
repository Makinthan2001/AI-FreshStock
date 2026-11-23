'use client';

import React from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Scale, QrCode, ShieldCheck, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function AdminWeighingPage() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Weighing Station (Admin Monitoring)"
        description="Administrative supervision of weighing terminals, label generation protocols, and zero-client-trust compliance."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Weighing Station' },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-4 shadow-xs">
          <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Live Weighing Terminal
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Open the touch-enabled operator terminal to weigh fresh produce and print QR labels.
            </p>
          </div>
          <Link href="/weighing" className="inline-block">
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
              Launch Terminal
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>

        <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-4 shadow-xs">
          <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              QR Labels Registry
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Inspect all server-issued labels, monitor operator reprints to detect shrink, and void labels with mandatory reasons.
            </p>
          </div>
          <Link href="/admin/labels" className="inline-block">
            <Button variant="outline" size="sm">
              View Labels Registry
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
