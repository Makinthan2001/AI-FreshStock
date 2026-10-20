'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function WastagePage() {
  return (
    <PlaceholderModule
      title="Wastage & Spoilage Logging"
      description="Record spoiled, damaged, or expired produce with cause classification, batch linkage, and cost impact accounting."
      phase="Phase 6 (Purchases, Receiving & FEFO)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Wastage' }]}
      features={[
        'Wastage logging with reason (Spoilage, Damage, Trimming, Expiry)',
        'Direct batch linkage to deduct specific perishable lots',
        'Financial loss calculation based on purchase cost',
        'Wastage trend insights to feed ML replenishment model',
      ]}
    />
  );
}
