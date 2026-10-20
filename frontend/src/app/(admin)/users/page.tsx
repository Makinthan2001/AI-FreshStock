'use client';

import React from 'react';
import { PlaceholderModule } from '@/components/shared/placeholder-module';

export default function UserManagementPage() {
  return (
    <PlaceholderModule
      title="User Management"
      description="Create, update, deactivate staff user accounts, and assign roles (ADMIN, WEIGHER, CASHIER strictly — no Manager role)."
      phase="Phase 3 & Phase 12 (Authentication, RBAC & Administration)"
      allowedRoles={['ADMIN']}
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'User Management' }]}
      features={[
        'Create staff accounts with initial temporary passwords',
        'Role assignment: ADMIN, WEIGHER, or CASHIER strictly',
        'Deactivate user accounts (soft deactivation preserves audit trail)',
        'Force password reset upon next login',
      ]}
    />
  );
}
