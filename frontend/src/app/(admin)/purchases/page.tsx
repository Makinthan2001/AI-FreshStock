'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function PurchasesPage() {
  return (
    <PlaceholderModule
      title="Purchases & Deliveries"
      description="Create purchase orders, receive supplier deliveries, and generate traceable FEFO inventory batches with expiry dates."
      phase="Phase 6 (Purchases, Receiving & FEFO)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Purchases' }]}
      features={[
        'Purchase order creation with cost validation',
        'Receiving workflow with lot/batch creation',
        'Mandatory expiry dates on receiving',
        'Over-receive warnings & status lifecycle',
      ]}
    />
  );
}
