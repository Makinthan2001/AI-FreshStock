import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from '../page';
import * as authContext from '@/lib/auth/auth-context';
import { ApiError, Role } from '@/lib/api/types';

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  usePathname: () => '/login',
}));

describe('LoginPage Form Component', () => {
  const mockLogin = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      error: null,
      login: mockLogin,
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasRole: vi.fn(),
      hasAnyRole: vi.fn(),
    });
  });

  it('renders clean branding, login form, side vegetable image, show/hide toggle, and no demo credentials', () => {
    render(<LoginPage />);

    expect(screen.getByText('AI FreshStock')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Welcome Back$/i })).toBeInTheDocument();
    expect(screen.getByText('Sign in to continue to your dashboard.')).toBeInTheDocument();
    expect(screen.getByText('Freshness Meets Intelligence')).toBeInTheDocument();

    const sideImg = screen.getByRole('img', { name: /AI FreshStock fresh vegetables/i });
    expect(sideImg).toBeInTheDocument();
    expect(sideImg.getAttribute('src')).toContain('hero.png');

    const loginContainer = screen.getByTestId('login-page-container');
    expect(loginContainer.style.backgroundImage).toBe('');

    const homeLogoLinks = screen.getAllByRole('link', { name: /Back to AI FreshStock home/i });
    expect(homeLogoLinks.length).toBeGreaterThanOrEqual(1);
    homeLogoLinks.forEach((link) => expect(link).toHaveAttribute('href', '/'));

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();

    // Ensure no hardcoded demo credentials appear on the page
    expect(screen.queryByText(/Standard Test Role Accounts/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Admin@FreshStock2026!/i)).not.toBeInTheDocument();
  });

  it('toggles password visibility when show/hide password button is clicked', () => {
    render(<LoginPage />);

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput.type).toBe('password');
  });

  it('displays client-side validation errors when submitting empty form', async () => {
    render(<LoginPage />);

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });

    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('submits form with entered email and password and prevents duplicate submissions while loading', async () => {
    let resolveLogin!: (value: any) => void;
    mockLogin.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'TestSecretValue!1' },
    });

    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /signing in\.\.\./i })).toBeDisabled();
    });

    // Attempting a second click while loading does not call login again
    fireEvent.click(screen.getByRole('button', { name: /signing in\.\.\./i }));
    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(mockLogin).toHaveBeenCalledWith({
      username: 'user@example.com',
      password: 'TestSecretValue!1',
    });

    resolveLogin({
      id: 'admin-1',
      username: 'user@example.com',
      fullName: 'System Admin',
      role: 'ADMIN',
      isActive: true,
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).not.toBeDisabled();
    });
  });

  it('displays "Invalid credentials." banner when API returns 401', async () => {
    mockLogin.mockRejectedValueOnce(
      new ApiError(401, 'Unauthorized', 'Invalid credentials.'),
    );

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'WrongPassword' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials.');
    });
  });

  it('displays "Too many attempts. Try again later." banner when API returns 429', async () => {
    mockLogin.mockRejectedValueOnce(
      new ApiError(429, 'Too Many Requests', 'ThrottlerException: Too Many Requests'),
    );

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'SomePass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Too many attempts. Try again later.',
      );
    });
  });

  it.each<[Role, string]>([
    ['ADMIN', '/dashboard'],
    ['WEIGHER', '/weighing'],
    ['CASHIER', '/pos'],
  ])('redirects authenticated %s user to %s', async (role, expectedRoute) => {
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: {
        id: 'u1',
        username: 'user@example.com',
        fullName: 'Role User',
        role,
        isActive: true,
      },
      isLoading: false,
      isAuthenticated: true,
      error: null,
      login: mockLogin,
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasRole: vi.fn(),
      hasAnyRole: vi.fn(),
    });

    render(<LoginPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(expectedRoute);
    });
  });
});
