'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, Home, LogOut } from 'lucide-react';
import { useAuth } from '../../lib/auth/auth-context';
import { getDefaultHomeRouteForRole } from '../../lib/navigation';
import { Button, buttonVariants } from '../../components/ui/button';

export default function AccessDeniedPage() {
  const { user, logout } = useAuth();
  const homeRoute = user ? getDefaultHomeRouteForRole(user.role) : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8FAF5] text-[#1E293B]">
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#DCFCE7] text-[#166534] border border-[#E2E8F0] flex items-center justify-center mx-auto shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E293B]">
            403 — Access Denied
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            You do not have the required permissions to access this page or perform this action.
          </p>
        </div>

        {user && (
          <div className="p-4 rounded-xl bg-[#F8FAF5] border border-[#E2E8F0] text-xs text-left space-y-1.5 font-mono">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Authenticated User:</span>
              <span className="font-bold text-[#1E293B]">{user.fullName || user.username}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Assigned Role:</span>
              <span className="font-extrabold text-[#166534]">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Enforcement:</span>
              <span className="text-[#166534] font-bold">NestJS Backend RolesGuard (Authoritative)</span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={homeRoute}
            className={buttonVariants({
              variant: 'default',
              className: 'w-full sm:w-auto flex items-center gap-2 bg-[#166534] hover:bg-[#15803D] text-[#F8FAF5] font-bold',
            })}
          >
            <Home className="w-4 h-4 text-[#DCFCE7]" />
            Go to My Workspace
          </Link>

          {user && (
            <Button
              variant="outline"
              onClick={() => logout()}
              className="w-full sm:w-auto flex items-center gap-2 text-[#64748B] border-[#E2E8F0] hover:bg-rose-50 hover:text-rose-600 font-semibold"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
