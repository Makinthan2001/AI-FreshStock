'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function WeigherActivityPage() {
  return (
    <PlaceholderModule
      title="My Station Activity"
      description="Personal shift statistics, total labels issued today, total produce weighed (kg), and terminal calibration check logs."
      phase="Phase 7 (Weighing Station & QR Labels)"
      allowedRoles={['WEIGHER']}
      breadcrumbs={[{ label: 'Weighing Station', href: '/weighing' }, { label: 'My Activity' }]}
      features={[
        'Shift total labels generated count',
        'Total weight processed (kg) summary',
        'Reprint count and void request tracking',
        'Scoped strictly to current logged-in operator',
      ]}
    />
  );
}
