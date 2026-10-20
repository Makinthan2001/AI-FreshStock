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
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#FBF2ED] text-[#22262A]">
      <div className="w-full max-w-lg rounded-2xl border border-[#E8D4C6] bg-white p-8 shadow-sm text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#FFE2C3] text-[#4A3B2C] border border-[#E8D4C6] flex items-center justify-center mx-auto shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#22262A]">
            403 — Access Denied
          </h1>
          <p className="text-sm text-[#636D74] leading-relaxed">
            You do not have the required permissions to access this page or perform this action.
          </p>
        </div>

        {user && (
          <div className="p-4 rounded-xl bg-[#FBF2ED] border border-[#E8D4C6] text-xs text-left space-y-1.5 font-mono">
            <div className="flex justify-between">
              <span className="text-[#636D74]">Authenticated User:</span>
              <span className="font-bold text-[#22262A]">{user.fullName || user.username}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#636D74]">Assigned Role:</span>
              <span className="font-extrabold text-[#2B382D]">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#636D74]">Enforcement:</span>
              <span className="text-[#2B382D] font-bold">NestJS Backend RolesGuard (Authoritative)</span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={homeRoute}
            className={buttonVariants({
              variant: 'default',
              className: 'w-full sm:w-auto flex items-center gap-2 bg-[#2B382D] hover:bg-[#3B4A3D] text-[#FBF2ED] font-bold',
            })}
          >
            <Home className="w-4 h-4 text-[#FFE2C3]" />
            Go to My Workspace
          </Link>

          {user && (
            <Button
              variant="outline"
              onClick={() => logout()}
              className="w-full sm:w-auto flex items-center gap-2 text-[#636D74] border-[#E8D4C6] hover:bg-rose-50 hover:text-rose-600 font-semibold"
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
