'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'green' | 'blue' | 'amber' | 'red' | 'slate';
  loading?: boolean;
}

const TONE_MAP = {
  green: 'bg-[#DCFCE7] text-[#166534]',
  blue: 'bg-blue-50 text-[#3B82F6]',
  amber: 'bg-amber-50 text-[#F59E0B]',
  red: 'bg-red-50 text-[#DC2626]',
  slate: 'bg-slate-100 text-[#64748B]',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'green',
  loading = false,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          {title}
        </span>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${TONE_MAP[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3">
        {loading ? (
          <div className="h-8 w-28 animate-pulse rounded-md bg-slate-100" />
        ) : (
          <div className="text-2xl font-semibold tracking-tight text-[#1E293B]">{value}</div>
        )}
        {subtitle && (
          <p className="mt-1 text-xs text-[#64748B] leading-relaxed">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
