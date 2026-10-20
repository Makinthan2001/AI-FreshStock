'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function RefundsPage() {
  return (
    <PlaceholderModule
      title="Refund Management & Approval"
      description="Review cashier-initiated customer refund requests, inspect original receipts, verify produce return condition, and approve/reject with audit reasons."
      phase="Phase 8 (Cashier POS & Sales)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Refunds' }]}
      features={[
        'Pending refund request inbox with receipt lookups',
        'Mandatory reason and approval workflows (Admin authority only)',
        'Automatic batch restoration option for uncompromised produce',
        'Customer refund payment reversal tracking',
      ]}
    />
  );
}
