'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function AdminDashboardPage() {
  return (
    <PlaceholderModule
      title="Admin Command Dashboard"
      description="Full financial overview, real-time inventory valuations, active weighing labels, and day-ahead forecast summaries."
      phase="Phase 13 (Analytics & Dashboard)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Dashboard' }]}
      features={[
        'Financial turnover & gross margin KPIs',
        'FEFO batch expiry alert summary',
        'Weighing station label throughput',
        'Simulated profit optimization comparisons',
      ]}
    />
  );
}
