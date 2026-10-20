'use client';

import React from 'react';
import { PageHeader, BreadcrumbItem } from './page-header';
import { Layers, ShieldCheck, ArrowRight, Construction } from 'lucide-react';

interface PlaceholderModuleProps {
  title: string;
  description: string;
  phase: string;
  allowedRoles: string[];
  breadcrumbs?: BreadcrumbItem[];
  features?: string[];
}

export function PlaceholderModule({
  title,
  description,
  phase,
  allowedRoles,
  breadcrumbs,
  features,
}: PlaceholderModuleProps) {
  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary font-mono font-medium">
            {phase}
          </span>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-dashed border-border bg-card/60 p-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[360px]">
          <div className="w-16 h-16 rounded-2xl bg-muted/80 text-muted-foreground flex items-center justify-center">
            <Construction className="w-8 h-8 text-amber-500" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h3 className="text-lg font-bold text-foreground">
              Module Foundation Ready
            </h3>
            <p className="text-sm text-muted-foreground">
              This module’s routes, layouts, and role-based permissions are active. The full business logic, database mutations, and server-authoritative workflows are scheduled for <strong className="text-foreground">{phase}</strong>.
            </p>
          </div>
          {features && (
            <div className="w-full max-w-md pt-4 text-left border-t border-border/80">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                Upcoming Phase Deliverables:
              </span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-foreground/80">
                {features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Architectural Safeguards Card */}
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-foreground font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Security Boundaries</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              In accordance with AI FreshStock architectural rules, all business calculations (prices, batch expiry validation, weight deductions) are strictly executed on the server.
            </p>
            <div className="space-y-2 pt-2 border-t border-border text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Authorized Roles:</span>
                <span className="font-mono font-medium text-foreground">
                  {allowedRoles.join(', ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Enforcement:</span>
                <span className="text-emerald-500 font-mono">Backend RolesGuard</span>
              </div>
            </div>
          </div>

          {/* Foundation Info Card */}
          <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-foreground font-semibold text-sm">
              <Layers className="w-4 h-4 text-primary" />
              <span>Active Foundation</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Navigation shell, responsive layouts, CSRF protection, and HttpOnly session validation are active.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
