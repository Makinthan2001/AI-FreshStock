'use client';

import React from 'react';
import { RoleGuard } from '@/components/shared/role-guard';
import { AppShell } from '@/components/shared/app-shell';

export default function WeigherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard allowedRoles={['WEIGHER', 'ADMIN']}>
      <AppShell variant="touch">{children}</AppShell>
    </RoleGuard>
  );
}
