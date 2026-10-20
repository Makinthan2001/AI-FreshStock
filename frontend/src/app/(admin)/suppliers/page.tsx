'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function SuppliersPage() {
  return (
    <PlaceholderModule
      title="Supplier Management"
      description="Manage fresh produce growers, wholesale distributors, contact agreements, and lead times."
      phase="Phase 5 (Products, Categories & Suppliers)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Suppliers' }]}
      features={[
        'Supplier contact & lead time profiles',
        'Performance tracking & delivery records',
        'Active status control',
      ]}
    />
  );
}
