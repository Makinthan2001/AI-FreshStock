'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function AdminPosPage() {
  return (
    <PlaceholderModule
      title="POS & Sales Oversight"
      description="Supervise active checkout lanes, review storewide sales transactions, monitor simulated card payments, and inspect cash drawer tallies."
      phase="Phase 8 (Cashier POS & Sales)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'POS and Sales' }]}
      features={[
        'Real-time register lanes monitoring',
        'Storewide checkout transactions & receipts',
        'Payment method audit (Cash vs. SIMULATED Card)',
        'Cashier shift balance reconciliations',
      ]}
    />
  );
}
