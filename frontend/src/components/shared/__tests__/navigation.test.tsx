import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { getNavItemsForRole } from '@/lib/navigation';
import { AppShell } from '../app-shell';
import * as authContext from '@/lib/auth/auth-context';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

describe('Role-Based Navigation Specifications (Chapter 16)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('Navigation item generation per role', () => {
    it('generates exact Cashier navigation items and denies Admin items', () => {
      const cashierItems = getNavItemsForRole('CASHIER');
      const cashierTitles = cashierItems.map((i) => i.title);

      expect(cashierTitles).toContain('POS Checkout');
      expect(cashierTitles).toContain('Scan QR Label');
      expect(cashierTitles).toContain('Cart and Payment');
      expect(cashierTitles).toContain('Receipts');
      expect(cashierTitles).toContain('My Sales');
      expect(cashierTitles).toContain('Shift Summary');

      expect(cashierTitles).not.toContain('User Management');
      expect(cashierTitles).not.toContain('Audit Logs');
      expect(cashierTitles).not.toContain('Products');
      expect(cashierTitles).not.toContain('Suppliers');
      expect(cashierTitles).not.toContain('Purchases');
      expect(cashierTitles).not.toContain('Inventory');
      expect(cashierTitles).not.toContain('Demand Forecasts');
      expect(cashierTitles).not.toContain('Smart Replenishment');
      expect(cashierTitles).not.toContain('Profit Optimisation');
      expect(cashierTitles).not.toContain('AI Assistant');
      expect(cashierTitles).not.toContain('Weighing Station');
    });

    it('generates exact Weigher navigation items and denies Admin/Cashier items', () => {
      const weigherItems = getNavItemsForRole('WEIGHER');
      const weigherTitles = weigherItems.map((i) => i.title);

      expect(weigherTitles).toContain('Weighing Station');
      expect(weigherTitles).toContain('Generate Label');
      expect(weigherTitles).toContain('Label History');
      expect(weigherTitles).toContain('My Activity');

      expect(weigherTitles).not.toContain('User Management');
      expect(weigherTitles).not.toContain('Audit Logs');
      expect(weigherTitles).not.toContain('POS Checkout');
      expect(weigherTitles).not.toContain('Receipts');
      expect(weigherTitles).not.toContain('Demand Forecasts');
    });

    it('generates full Admin navigation items as defined in Chapter 16.1', () => {
      const adminItems = getNavItemsForRole('ADMIN');
      const adminTitles = adminItems.map((i) => i.title);

      expect(adminTitles).toContain('Dashboard');
      expect(adminTitles).toContain('Products');
      expect(adminTitles).toContain('Categories');
      expect(adminTitles).toContain('Suppliers');
      expect(adminTitles).toContain('Purchases');
      expect(adminTitles).toContain('Inventory');
      expect(adminTitles).toContain('Batches and Expiry');
      expect(adminTitles).toContain('Wastage');
      expect(adminTitles).toContain('Demand Forecasts');
      expect(adminTitles).toContain('Smart Replenishment');
      expect(adminTitles).toContain('Profit Optimisation');
      expect(adminTitles).toContain('AI Assistant');
      expect(adminTitles).toContain('Reports');
      expect(adminTitles).toContain('Notifications');
      expect(adminTitles).toContain('User Management');
      expect(adminTitles).toContain('Audit Logs');
      expect(adminTitles).toContain('Settings');
    });
  });

  describe('AppShell UI rendering per session', () => {
    it('renders ONLY Cashier links when session is CASHIER', () => {
      vi.spyOn(authContext, 'useAuth').mockReturnValue({
        user: {
          id: 'cashier-1',
          username: 'cashier1',
          fullName: 'Jane Cashier',
          role: 'CASHIER',
          isActive: true,
        },
        isLoading: false,
        isAuthenticated: true,
        error: null,
        login: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        hasRole: (r) => r === 'CASHIER',
        hasAnyRole: (roles) => roles.includes('CASHIER'),
      });

      render(
        <AppShell>
          <div>POS Content</div>
        </AppShell>,
      );

      // Verify Cashier navigation links are rendered
      expect(screen.getAllByText('POS Checkout').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Receipts').length).toBeGreaterThan(0);
      expect(screen.getAllByText('My Sales').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Shift Summary').length).toBeGreaterThan(0);

      // Verify Admin navigation items are NOT rendered
      expect(screen.queryByText('User Management')).not.toBeInTheDocument();
      expect(screen.queryByText('Audit Logs')).not.toBeInTheDocument();
      expect(screen.queryByText('Demand Forecasts')).not.toBeInTheDocument();
    });

    it('renders Admin sections when session is ADMIN', () => {
      vi.spyOn(authContext, 'useAuth').mockReturnValue({
        user: {
          id: 'admin-1',
          username: 'admin',
          fullName: 'System Administrator',
          role: 'ADMIN',
          isActive: true,
        },
        isLoading: false,
        isAuthenticated: true,
        error: null,
        login: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        hasRole: (r) => r === 'ADMIN',
        hasAnyRole: (roles) => roles.includes('ADMIN'),
      });

      render(
        <AppShell>
          <div>Admin Content</div>
        </AppShell>,
      );

      expect(screen.getAllByText('Operations').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Management').length).toBeGreaterThan(0);
      expect(screen.getAllByText('AI & Intelligence').length).toBeGreaterThan(0);
      expect(screen.getAllByText('System Administration').length).toBeGreaterThan(0);

      expect(screen.getAllByText('User Management').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Audit Logs').length).toBeGreaterThan(0);
    });
  });

  describe('Collapsible Sidebar Feature', () => {
    beforeEach(() => {
      vi.spyOn(authContext, 'useAuth').mockReturnValue({
        user: {
          id: 'admin-1',
          username: 'admin',
          fullName: 'System Administrator',
          role: 'ADMIN',
          isActive: true,
        },
        isLoading: false,
        isAuthenticated: true,
        error: null,
        login: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        hasRole: (r) => r === 'ADMIN',
        hasAnyRole: (roles) => roles.includes('ADMIN'),
      });
    });

    it('starts expanded by default with aria-expanded="true"', () => {
      render(
        <AppShell>
          <div>Dashboard Body</div>
        </AppShell>,
      );

      const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
      expect(toggleBtn).toBeInTheDocument();
      expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

      const aside = screen.getByLabelText('Sidebar navigation');
      expect(aside.className).toContain('w-64');
    });

    it('toggles to collapsed state when clicked and updates aria-expanded to "false"', () => {
      render(
        <AppShell>
          <div>Dashboard Body</div>
        </AppShell>,
      );

      const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
      fireEvent.click(toggleBtn);

      const aside = screen.getByLabelText('Sidebar navigation');
      expect(aside.className).toContain('w-20');
      expect(aside.className).not.toContain('w-64');

      const expandBtn = screen.getByRole('button', { name: /expand sidebar/i });
      expect(expandBtn).toHaveAttribute('aria-expanded', 'false');

      // Check localStorage persistence
      expect(localStorage.getItem('freshstock_sidebar_collapsed')).toBe('true');
    });

    it('renders tooltips in collapsed state for navigation links', () => {
      render(
        <AppShell>
          <div>Dashboard Body</div>
        </AppShell>,
      );

      // Collapse sidebar
      const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
      fireEvent.click(toggleBtn);

      // Verify tooltips exist in DOM
      const tooltips = screen.getAllByRole('tooltip');
      expect(tooltips.length).toBeGreaterThan(0);
      expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
    });

    it('expands back when clicked again', () => {
      render(
        <AppShell>
          <div>Dashboard Body</div>
        </AppShell>,
      );

      const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
      fireEvent.click(toggleBtn); // Collapse

      const expandBtn = screen.getByRole('button', { name: /expand sidebar/i });
      fireEvent.click(expandBtn); // Expand

      const aside = screen.getByLabelText('Sidebar navigation');
      expect(aside.className).toContain('w-64');
      expect(localStorage.getItem('freshstock_sidebar_collapsed')).toBe('false');
    });
  });
});
