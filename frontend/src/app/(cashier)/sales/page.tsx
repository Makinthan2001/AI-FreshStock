'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function CashierSalesPage() {
  return (
    <PlaceholderModule
      title="My Sales History"
      description="Inspect your checkout transactions from today’s shift. Scoped strictly to your own cashier ID (IDOR protected; no storewide financial leaks)."
      phase="Phase 8 (Cashier POS & Sales)"
      allowedRoles={['CASHIER']}
      breadcrumbs={[{ label: 'POS Terminal', href: '/pos' }, { label: 'My Sales' }]}
      features={[
        'Chronological list of sales processed by you',
        'Customer receipt linkage and item counts',
        'Payment split: Total Cash vs. Total Simulated Card',
        'Request refund button (forwards to Admin approval queue)',
      ]}
    />
  );
}
