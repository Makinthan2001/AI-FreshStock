import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RoleGuard } from '../role-guard';
import * as authContext from '@/lib/auth/auth-context';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
  usePathname: () => '/products',
}));

describe('RoleGuard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading skeleton while session is resolving', () => {
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: null,
      isLoading: true,
      isAuthenticated: false,
      error: null,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasRole: vi.fn(),
      hasAnyRole: vi.fn(),
    });

    render(
      <RoleGuard allowedRoles={['ADMIN']}>
        <div>Secret Admin Content</div>
      </RoleGuard>,
    );

    expect(screen.getByLabelText('Loading page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Admin Content')).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated session to /login with redirect query param', () => {
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      error: null,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasRole: vi.fn(),
      hasAnyRole: vi.fn(),
    });

    render(
      <RoleGuard allowedRoles={['ADMIN']}>
        <div>Secret Admin Content</div>
      </RoleGuard>,
    );

    expect(screen.queryByText('Secret Admin Content')).not.toBeInTheDocument();
    expect(mockPush).toHaveBeenCalledWith('/login?redirect=%2Fproducts');
  });

  it('redirects unauthorized role (e.g. CASHIER accessing ADMIN) to /access-denied', () => {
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
      <RoleGuard allowedRoles={['ADMIN']}>
        <div>Secret Admin Content</div>
      </RoleGuard>,
    );

    expect(screen.queryByText('Secret Admin Content')).not.toBeInTheDocument();
    expect(mockPush).toHaveBeenCalledWith('/access-denied');
  });

  it('renders children when session has authorized role', () => {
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
      <RoleGuard allowedRoles={['ADMIN']}>
        <div>Secret Admin Content</div>
      </RoleGuard>,
    );

    expect(screen.getByText('Secret Admin Content')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
