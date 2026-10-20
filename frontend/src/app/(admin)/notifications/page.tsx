'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function NotificationsPage() {
  return (
    <PlaceholderModule
      title="System Notifications & Alerts"
      description="Configure critical operational alerts for expiring batches, safety stock breaches, weighing anomalies, and forecast discrepancies."
      phase="Phase 12 (Reporting, Audit & Alerts)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Notifications' }]}
      features={[
        'Shelf-life expiry warning thresholds',
        'Out-of-stock and safety stock threshold notifications',
        'Weighing station label void alerts',
        'Mark notifications as read and recipient targeting',
      ]}
    />
  );
}
