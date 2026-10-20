'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function CashierReceiptsPage() {
  return (
    <PlaceholderModule
      title="POS Receipts & Reprint"
      description="View recent customer receipts issued at this register terminal. Thermal reprint support with clear SIMULATED payment markers."
      phase="Phase 8 (Cashier POS & Sales)"
      allowedRoles={['CASHIER']}
      breadcrumbs={[{ label: 'POS Terminal', href: '/pos' }, { label: 'Receipts' }]}
      features={[
        'Thermal receipt lookup by receipt number or time',
        'Reprint receipt capability for active register',
        'Prominent SIMULATED badge on mock test payments',
        'Items breakdown with server-calculated VAT/taxes',
      ]}
    />
  );
}
