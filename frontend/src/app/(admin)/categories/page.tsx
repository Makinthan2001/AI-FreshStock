'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function CategoriesPage() {
  return (
    <PlaceholderModule
      title="Category Management"
      description="Organize vegetable varieties, default shelf-life parameters, and storage guidelines."
      phase="Phase 5 (Products, Categories & Suppliers)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Categories' }]}
      features={[
        'Category name & description',
        'Default storage temperature and humidity',
        'Tax classification setup',
        'Deactivation safeguards',
      ]}
    />
  );
}
