'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function ReportsPage() {
  return (
    <PlaceholderModule
      title="Financial & Operational Reports"
      description="Comprehensive reports on sales velocity, wastage costs, supplier reliability, and inventory turnover with streaming CSV data export."
      phase="Phase 12 (Reporting, Audit & Alerts)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Reports' }]}
      features={[
        'Sales revenue and gross margin reports',
        'FEFO spoilage breakdown by category and supplier',
        'Streaming CSV exports with server-side pagination limits',
        'Date range filtering and parameter validation',
      ]}
    />
  );
}
