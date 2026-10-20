'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function SettingsPage() {
  return (
    <PlaceholderModule
      title="Store & System Settings"
      description="Configure store operating parameters, default tax percentages, label dimensions, and ML service connectivity."
      phase="Phase 12 (Reporting, Audit & Alerts)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }]}
      features={[
        'Store profile & currency formatting (LKR / USD)',
        'QR label dimensions (58 × 40 mm default) and barcode format',
        'FEFO batch threshold preferences',
        'FastAPI ML service connection timeout parameters',
      ]}
    />
  );
}
