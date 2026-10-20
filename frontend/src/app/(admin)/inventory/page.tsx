'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function InventoryPage() {
  return (
    <PlaceholderModule
      title="Inventory Levels"
      description="Real-time stock on hand, safety stock monitoring, reorder alerts, and physical stock adjustments."
      phase="Phase 6 (Purchases, Receiving & FEFO)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Inventory' }]}
      features={[
        'Real-time aggregated stock levels (kg/units)',
        'Safety stock and reorder point threshold indicators',
        'Stock adjustment logs with mandatory reasons',
        'FEFO lot allocation visibility',
      ]}
    />
  );
}
