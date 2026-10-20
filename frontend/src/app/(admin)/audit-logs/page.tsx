'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function AuditLogsPage() {
  return (
    <PlaceholderModule
      title="System Audit Logs"
      description="Immutable, append-only security event audit trail capturing user authentication, role changes, price revisions, label voids, and POS transactions."
      phase="Phase 12 (Reporting, Audit & Alerts)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Audit Logs' }]}
      features={[
        'Append-only AuditLog database query interface',
        'Filtering by entity (User, Product, Label, Sale, Batch), action, and operator',
        'IP address, user agent, and timestamp inspection',
        'Redacted security details (passwords, tokens, payment data never recorded)',
      ]}
    />
  );
}
