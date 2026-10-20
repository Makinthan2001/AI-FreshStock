'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Tags,
  Truck,
  ShoppingBag,
  Boxes,
  Clock,
  Trash2,
  Scale,
  QrCode,
  CreditCard,
  RotateCcw,
  TrendingUp,
  Sparkles,
  BarChart3,
  Bot,
  FileText,
  Bell,
  Users,
  ShieldCheck,
  Settings,
  History,
  Activity,
  Receipt,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../lib/auth/auth-context';
import { getNavItemsForRole, NavItem } from '../../lib/navigation';
import { Button } from '../ui/button';

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  Package,
  Tags,
  Truck,
  ShoppingBag,
  Boxes,
  Clock,
  Trash2,
  Scale,
  QrCode,
  CreditCard,
  RotateCcw,
  TrendingUp,
  Sparkles,
  BarChart3,
  Bot,
  FileText,
  Bell,
  Users,
  ShieldCheck,
  Settings,
  History,
  Activity,
  Receipt,
};

const SIDEBAR_STORAGE_KEY = 'freshstock_sidebar_collapsed';

interface AppShellProps {
  children: React.ReactNode;
  variant?: 'standard' | 'touch';
}

export function AppShell({ children, variant = 'standard' }: AppShellProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Load non-sensitive UI preference from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored !== null) {
        setIsCollapsed(stored === 'true');
      }
    } catch {
      // Ignore if localStorage unavailable
    }
  }, []);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const role = user?.role || 'WEIGHER';
  const navItems = getNavItemsForRole(role);

  // Group nav items by section for Admin
  const sections = {
    operations: navItems.filter((i) => i.section === 'operations'),
    management: navItems.filter((i) => i.section === 'management'),
    intelligence: navItems.filter((i) => i.section === 'intelligence'),
    system: navItems.filter((i) => i.section === 'system'),
  };

  const isTouch = variant === 'touch' || role === 'WEIGHER' || role === 'CASHIER';

  // Role badges using user custom palette
  const roleBadgeStyle = {
    ADMIN: 'bg-[#FFE2C3] text-[#4A3B2C] border-[#E8D4C6]',
    WEIGHER: 'bg-[#CDD5C6] text-[#2B382D] border-[#B7BCBF]',
    CASHIER: 'bg-[#E8D4C6] text-[#22262A] border-[#B7BCBF]',
  }[role];

  const renderNavGroup = (items: NavItem[], groupLabel?: string, forceExpanded = false) => {
    if (items.length === 0) return null;
    const collapsed = isCollapsed && !forceExpanded;

    return (
      <div className="space-y-1 mb-3">
        {groupLabel && (
          collapsed ? (
            <div className="my-2 border-t border-[#E8D4C6]/80" title={groupLabel} aria-hidden="true" />
          ) : (
            <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#636D74] select-none">
              {groupLabel}
            </div>
          )
        )}
        {items.map((item) => {
          const Icon = ICON_MAP[item.iconName] || LayoutDashboard;
          const isActive = pathname === item.href;

          return (
            <div key={item.href + item.title} className="relative group">
              <Link
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-label={item.title}
                className={`flex items-center rounded-xl font-medium transition-all duration-200 ${
                  collapsed
                    ? 'justify-center w-12 h-12 mx-auto'
                    : isTouch
                    ? 'px-3.5 py-3 text-base min-h-[48px] gap-3'
                    : 'px-3 py-2 text-sm min-h-[38px] gap-3'
                } ${
                  isActive
                    ? 'bg-[#2B382D] text-[#FBF2ED] shadow-xs font-bold'
                    : 'text-[#636D74] hover:text-[#22262A] hover:bg-[#E8D4C6]/40'
                }`}
              >
                <Icon
                  className={`${
                    isTouch || collapsed ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0'
                  } transition-transform duration-200 group-hover:scale-110`}
                />

                {/* Visible label in expanded state; screen-reader only in collapsed state */}
                <span className={collapsed ? 'sr-only' : 'truncate'}>
                  {item.title}
                </span>

                {!collapsed && item.badge && (
                  <span className="ml-auto text-xs px-2 py-0.5 rounded-md bg-[#FFE2C3] text-[#22262A] font-semibold">
                    {item.badge}
                  </span>
                )}
              </Link>

              {/* Accessible Floating Tooltip on Hover / Focus (Collapsed Mode Only) */}
              {collapsed && (
                <div
                  role="tooltip"
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-lg bg-[#22262A] text-[#FBF2ED] text-xs font-semibold whitespace-nowrap shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 z-50 flex items-center gap-2 border border-[#B7BCBF]/30"
                >
                  <span>{item.title}</span>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#FFE2C3] text-[#22262A]">
                      {item.badge}
                    </span>
                  )}
                  {/* Tooltip Arrow */}
                  <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[#22262A]" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-[#FBF2ED] text-[#22262A] overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 z-40 border-b border-[#E8D4C6] bg-white/95 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          {/* Mobile Menu Button */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-[#636D74] hover:text-[#22262A] hover:bg-[#F3EAE3]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#CDD5C6] border border-[#B7BCBF] flex items-center justify-center text-lg font-bold shadow-xs">
              🌱
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold tracking-tight text-[#22262A] text-sm sm:text-base leading-none">
                AI FreshStock
              </span>
              <span className="text-[10px] text-[#636D74] font-mono font-medium">
                Retail Intelligence
              </span>
            </div>
          </Link>

          {/* Role Badge */}
          <div
            className={`hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${roleBadgeStyle}`}
          >
            {role}
          </div>
        </div>

        {/* User Info & Logout */}
        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-bold text-[#22262A] leading-tight">
                {user.fullName || user.username}
              </span>
              <span className="text-xs text-[#636D74] font-mono">
                @{user.username}
              </span>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => logout()}
            className="flex items-center gap-2 text-[#636D74] hover:text-rose-600 hover:bg-rose-50 rounded-xl"
            aria-label="Log out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline font-semibold">Logout</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Stationary Collapsible Sidebar */}
        <aside
          aria-label="Sidebar navigation"
          className={`hidden md:flex flex-col border-r border-[#E8D4C6] bg-[#F5EBE4]/80 shrink-0 h-full transition-all duration-300 ease-in-out overflow-hidden z-20 ${
            isCollapsed ? 'w-20 px-2 py-3' : 'w-64 lg:w-72 p-3'
          }`}
        >
          {/* Collapse / Expand Toggle Button Header */}
          <div
            className={`flex items-center pb-3 mb-2 border-b border-[#E8D4C6] shrink-0 ${
              isCollapsed ? 'justify-center' : 'justify-between px-2'
            }`}
          >
            {!isCollapsed && (
              <span className="text-xs font-bold uppercase tracking-wider text-[#636D74]">
                Navigation
              </span>
            )}
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isCollapsed}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-xl text-[#636D74] hover:text-[#22262A] hover:bg-[#E8D4C6]/60 transition-colors focus:outline-none focus:ring-2 focus:ring-[#CDD5C6]"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-5 h-5" />
              ) : (
                <PanelLeftClose className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Navigation Links Scroll Container - no-scrollbar in collapsed mode prevents Windows scrollbar overlap */}
          <div
            className={`flex-1 overflow-x-hidden ${
              isCollapsed ? 'overflow-y-auto no-scrollbar py-1' : 'overflow-y-auto thin-scrollbar pr-1'
            }`}
          >
            {role === 'ADMIN' ? (
              <>
                {renderNavGroup(sections.operations, 'Operations')}
                {renderNavGroup(sections.management, 'Management')}
                {renderNavGroup(sections.intelligence, 'AI & Intelligence')}
                {renderNavGroup(sections.system, 'System Administration')}
              </>
            ) : (
              renderNavGroup(navItems, `${role} Station`)
            )}
          </div>
        </aside>

        {/* Mobile Navigation Drawer (Always Expanded for Touch) */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 md:hidden bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="fixed inset-y-0 left-0 w-72 bg-[#FBF2ED] border-r border-[#E8D4C6] p-4 shadow-xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#E8D4C6] mb-4">
                <span className="font-extrabold text-base text-[#22262A]">Navigation</span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[#636D74] hover:text-[#22262A]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {role === 'ADMIN' ? (
                <>
                  {renderNavGroup(sections.operations, 'Operations', true)}
                  {renderNavGroup(sections.management, 'Management', true)}
                  {renderNavGroup(sections.intelligence, 'AI & Intelligence', true)}
                  {renderNavGroup(sections.system, 'System Administration', true)}
                </>
              ) : (
                renderNavGroup(navItems, `${role} Station`, true)
              )}
            </div>
          </div>
        )}

        {/* Independent Scrollable Content Area - Only this scrolls when user scrolls */}
        <div className="flex-1 flex flex-col h-full overflow-y-auto overflow-x-hidden thin-scrollbar">
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-[#E8D4C6] py-3 px-6 text-xs text-[#636D74] flex flex-col sm:flex-row items-center justify-between gap-2 bg-white/50 shrink-0 mt-auto">
            <div>AI FreshStock • Server-Authoritative POS & Weighing</div>
            <div className="font-mono text-[11px] font-semibold text-[#2B382D]">
              Backend Enforcement: Strict Deny-by-Default
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
