'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Leaf, Menu, X, LogIn, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { getDefaultHomeRouteForRole } from '@/lib/navigation';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

export function LandingNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, isLoading } = useAuth();

  const workspaceHref =
    isAuthenticated && user ? getDefaultHomeRouteForRole(user.role) : '/login';

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E2E8F0]/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="#home"
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded-lg"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#166534] text-white shadow-xs">
            <Leaf className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-[#0F172A] leading-none">
              AI FreshStock
            </span>
            <span className="text-[11px] font-medium text-[#64748B] mt-0.5 hidden sm:block">
              Fresh Produce Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#475569] transition-colors hover:text-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded-md px-1 py-0.5"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          {!isLoading && isAuthenticated && user && (
            <Link
              href={workspaceHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534] transition-colors hover:bg-[#DCFCE7]"
            >
              <span>Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
          >
            <LogIn className="h-4 w-4 text-[#DCFCE7]" />
            <span>Login</span>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#1E293B] transition-colors hover:bg-[#F8FAF5] md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E2E8F0] bg-white px-4 pb-5 pt-3 shadow-lg md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#1E293B] transition-colors hover:bg-[#F0FDF4] hover:text-[#166534]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#E2E8F0] pt-4">
            {!isLoading && isAuthenticated && user && (
              <Link
                href={workspaceHref}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F0FDF4] px-4 py-2.5 text-sm font-semibold text-[#166534]"
              >
                <span>Open {user.role} Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              <LogIn className="h-4 w-4 text-[#DCFCE7]" />
              <span>Login</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
