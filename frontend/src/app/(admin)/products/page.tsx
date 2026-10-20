'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function ProductsPage() {
  return (
    <PlaceholderModule
      title="Product Management"
      description="Create, edit, soft-deactivate products, configure shelf life, and manage audit-trailed selling price revisions."
      phase="Phase 5 (Products, Categories & Suppliers)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Products' }]}
      features={[
        'Name, Category, Unit, Shelf-life days',
        'Selling price change with mandatory reason',
        'PriceHistory append-only audit trail',
        'Search & filter active catalog',
      ]}
    />
  );
}
