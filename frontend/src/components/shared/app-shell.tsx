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
  Leaf,
} from 'lucide-react';
import { useAuth } from '../../lib/auth/auth-context';
import { getNavItemsForRole, NavItem } from '../../lib/navigation';
import { Button } from '../ui/button';
import { NotificationBell } from './NotificationBell';
import { ConfirmationDialog } from './confirmation-dialog';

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
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
  const activeNav = navItems.find((item) => item.href === pathname);

  // Group nav items by section for Admin
  const sections = {
    operations: navItems.filter((i) => i.section === 'operations'),
    management: navItems.filter((i) => i.section === 'management'),
    intelligence: navItems.filter((i) => i.section === 'intelligence'),
    system: navItems.filter((i) => i.section === 'system'),
  };

  const isTouch = variant === 'touch' || role === 'WEIGHER' || role === 'CASHIER';

  const roleBadgeStyle = {
    ADMIN: 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]',
    WEIGHER: 'bg-blue-50 text-[#3B82F6] border-blue-200',
    CASHIER: 'bg-amber-50 text-amber-800 border-amber-200',
  }[role];

  const renderNavGroup = (items: NavItem[], groupLabel?: string, forceExpanded = false) => {
    if (items.length === 0) return null;
    const collapsed = isCollapsed && !forceExpanded;

    return (
      <div className="space-y-1 mb-4">
        {groupLabel && (
          collapsed ? (
            <div className="my-2 border-t border-[#E2E8F0]" title={groupLabel} aria-hidden="true" />
          ) : (
            <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] select-none">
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
                className={`flex items-center rounded-xl font-medium transition-all duration-150 ${
                  collapsed
                    ? 'justify-center w-11 h-11 mx-auto'
                    : isTouch
                    ? 'px-3 py-2.5 text-sm min-h-[42px] gap-3'
                    : 'px-3 py-2 text-sm min-h-[38px] gap-3'
                } ${
                  isActive
                    ? 'bg-[#166534] text-white shadow-xs font-semibold'
                    : 'text-[#64748B] hover:text-[#166534] hover:bg-[#F0FDF4]'
                }`}
              >
                <Icon
                  className={`${
                    collapsed ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0'
                  }`}
                />

                <span className={collapsed ? 'sr-only' : 'truncate'}>
                  {item.title}
                </span>

                {!collapsed && item.badge && (
                  <span className="ml-auto text-xs px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#166534] font-semibold">
                    {item.badge}
                  </span>
                )}
              </Link>

              {collapsed && (
                <div
                  role="tooltip"
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-lg bg-[#1E293B] text-white text-xs font-semibold whitespace-nowrap shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50 flex items-center gap-2"
                >
                  <span>{item.title}</span>
                  <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[#1E293B]" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF5] text-[#1E293B]">
      {/* Top SaaS Header */}
      <header className="sticky top-0 shrink-0 z-40 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Mobile Menu Button */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-[#F0FDF4]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center shadow-xs">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold tracking-tight text-[#1E293B] text-sm sm:text-base leading-none">
                AI FreshStock
              </span>
              <span className="text-[11px] text-[#64748B] font-medium">
                {activeNav?.title || 'Retail Management'}
              </span>
            </div>
          </Link>

          {/* Role Badge */}
          <div
            className={`hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${roleBadgeStyle}`}
          >
            {role}
          </div>
        </div>

        {/* Notifications, User Info & Logout */}
        <div className="flex items-center gap-2 sm:gap-3">
          {role === 'ADMIN' && <NotificationBell />}

          {user && (
            <div className="hidden sm:flex flex-col text-right pr-2 border-r border-[#E2E8F0]">
              <span className="text-sm font-semibold text-[#1E293B] leading-tight">
                {user.fullName || user.username}
              </span>
              <span className="text-xs text-[#64748B]">
                {user.username}
              </span>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLogoutConfirmOpen(true)}
            className="flex items-center gap-2 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-xl"
            aria-label="Log out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline font-medium">Logout</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex">
        {/* Desktop Collapsible Sidebar */}
        <aside
          aria-label="Sidebar navigation"
          className={`hidden md:flex flex-col border-r border-[#E2E8F0] bg-white shrink-0 sticky top-16 h-[calc(100vh-4rem)] transition-all duration-300 ease-in-out overflow-hidden z-20 ${
            isCollapsed ? 'w-20 px-2 py-3' : 'w-64 p-3'
          }`}
        >
          <div
            className={`flex items-center pb-3 mb-3 border-b border-[#E2E8F0] shrink-0 ${
              isCollapsed ? 'justify-center' : 'justify-between px-2'
            }`}
          >
            {!isCollapsed && (
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Menu
              </span>
            )}
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isCollapsed}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#166534] hover:bg-[#F0FDF4] transition-colors focus:outline-none focus:ring-2 focus:ring-[#DCFCE7]"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-5 h-5" />
              ) : (
                <PanelLeftClose className="w-5 h-5" />
              )}
            </button>
          </div>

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
              renderNavGroup(navItems, `${role} Workspace`)
            )}
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 md:hidden bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="fixed inset-y-0 left-0 w-72 bg-white border-r border-[#E2E8F0] p-4 shadow-xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] mb-4">
                <span className="font-semibold text-base text-[#1E293B]">Navigation</span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B]"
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
                renderNavGroup(navItems, `${role} Workspace`, true)
              )}
            </div>
          </div>
        )}

        {/* Natural Document Flow Content Area (scrolls only when content overflows) */}
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>

      <ConfirmationDialog
        open={logoutConfirmOpen}
        title="Confirm Logout"
        description="Are you sure you want to log out of AI FreshStock?"
        confirmLabel="Logout"
        cancelLabel="Cancel"
        destructive
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={async () => {
          setLoggingOut(true);
          try {
            await logout();
          } finally {
            setLoggingOut(false);
            setLogoutConfirmOpen(false);
          }
        }}
      />
    </div>
  );
}
