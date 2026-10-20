'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function BatchesAndExpiryPage() {
  return (
    <PlaceholderModule
      title="Batches and Expiry Tracking"
      description="FEFO (First-Expired, First-Out) shelf-life monitoring, lot expiration countdowns, and automated markdown warnings."
      phase="Phase 6 (Purchases, Receiving & FEFO)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Batches and Expiry' }]}
      features={[
        'Visual FEFO batch queue per product',
        'Expiring lot alerts (< 48 hours / < 24 hours)',
        'Zero-trust validation: expired batches cannot be sold at POS',
        'Automatic lot deduction on POS checkout finalisation',
      ]}
    />
  );
}
