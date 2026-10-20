'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function ProfitOptimisationPage() {
  return (
    <PlaceholderModule
      title="Profit Optimisation & Strategy Simulator"
      description="Simulate and compare traditional static reorder rules against AI FreshStock shelf-life-aware policies with gross profit, spoilage reduction, and stockout metrics."
      phase="Phase 10 (Replenishment & Profit Optimisation)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Profit Optimisation' }]}
      features={[
        'Simulated profit comparison (labeled SIMULATED)',
        'What-if scenario modeling (lead time disruptions, demand surges)',
        'Spoilage cost avoided vs. lost sales opportunity charts',
        'Deterministic calculation verification without data tampering',
      ]}
    />
  );
}
