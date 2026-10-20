'use client';

import React from 'react';
import { RoleGuard } from '@/components/shared/role-guard';
import { AppShell } from '@/components/shared/app-shell';

export default function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard allowedRoles={['CASHIER', 'ADMIN']}>
      <AppShell variant="touch">{children}</AppShell>
    </RoleGuard>
  );
}
