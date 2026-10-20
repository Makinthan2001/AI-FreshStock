'use client';

/**
 * AI FreshStock — RoleGuard
 * 
 * IMPORTANT ARCHITECTURAL NOTE:
 * Frontend routing guards and checks are a UX convenience only to guide users
 * to role-appropriate interfaces. The NestJS backend guards (AuthGuard, RolesGuard,
 * and CsrfGuard) are strictly authoritative for all data access and operations.
 */

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Role } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/auth-context';
import { LoadingSkeleton } from './loading-skeleton';
import { ErrorBoundary } from './error-boundary';

interface RoleGuardProps {
  allowedRoles?: Role[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      } else if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        router.push('/access-denied');
      }
    }
  }, [isLoading, isAuthenticated, user, allowedRoles, router, pathname]);

  if (isLoading) {
    return <LoadingSkeleton type="page" />;
  }

  if (!isAuthenticated) {
    return null;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return null;
  }

  return <ErrorBoundary>{children}</ErrorBoundary>;
}
