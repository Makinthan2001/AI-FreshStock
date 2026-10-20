'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function ReplenishmentPage() {
  return (
    <PlaceholderModule
      title="Smart Replenishment Engine"
      description="Shelf-life-aware order recommendations balancing forecast demand, current batch expiry schedules, supplier lead times, and safety stock buffers."
      phase="Phase 10 (Replenishment & Profit Optimisation)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Smart Replenishment' }]}
      features={[
        'Shelf-life-adjusted order quantity calculations',
        'Direct 1-click purchase order draft generation',
        'Stockout prevention vs. spoilage risk tradeoffs',
        'Transparent mathematical explanations for every quantity recommended',
      ]}
    />
  );
}
