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
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] truncate">
          {title}
        </span>
        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${TONE_MAP[tone]}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="mt-1.5">
        {loading ? (
          <div className="h-6 w-24 animate-pulse rounded-md bg-slate-100" />
        ) : (
          <div className="text-lg font-semibold tracking-tight text-[#1E293B] truncate">{value}</div>
        )}
        {subtitle && (
          <p className="mt-0.5 text-[11px] text-[#64748B] truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
