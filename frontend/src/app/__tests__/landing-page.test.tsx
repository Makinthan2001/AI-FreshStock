import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Home from '../page';
import { useAuth } from '@/lib/auth/auth-context';

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: vi.fn(),
}));

describe('AI FreshStock Landing Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useAuth as any).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
  });

  it('renders navigation, hero headline, CTAs, benefits, workflow, interactive product preview, and footer', () => {
    render(<Home />);

    // Hero headline & description
    expect(
      screen.getByRole('heading', {
        name: /Smarter Inventory\.\s*Fresher Products\.\s*Better Profits\./i,
      }),
    ).toBeInTheDocument();

    // Get Started & Login point to /login for unauthenticated users
    const getStartedLinks = screen.getAllByRole('link', { name: /Get Started/i });
    expect(getStartedLinks.length).toBeGreaterThanOrEqual(2);
    getStartedLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', '/login');
    });

    const loginLinks = screen.getAllByRole('link', { name: /^Login$/i });
    expect(loginLinks.length).toBeGreaterThanOrEqual(1);
    expect(loginLinks[0]).toHaveAttribute('href', '/login');

    expect(screen.getByRole('link', { name: /Explore Features/i })).toHaveAttribute(
      'href',
      '#features',
    );

    // Key benefits
    expect(screen.getByText('Smart Inventory Management')).toBeInTheDocument();
    expect(screen.getByText('AI Demand Forecasting')).toBeInTheDocument();
    expect(screen.getByText('Smart Replenishment')).toBeInTheDocument();
    expect(screen.getByText('Profit Optimisation')).toBeInTheDocument();

    // 4-step workflow
    expect(screen.getByText('Manage Inventory')).toBeInTheDocument();
    expect(screen.getByText('Monitor Sales')).toBeInTheDocument();
    expect(screen.getByText('Forecast Demand')).toBeInTheDocument();
    expect(screen.getByText('Optimise Replenishment')).toBeInTheDocument();

    // Removed Product Preview section should not be rendered
    expect(
      screen.queryByText('Explore the Operations Workspace'),
    ).not.toBeInTheDocument();

    // Hero section uses /hero.png as CSS background image (not a separate <img> element)
    const heroSection = screen.getByTestId('hero-section');
    expect(heroSection).toHaveStyle({ backgroundImage: "url('/hero.png')" });
    expect(heroSection.className).toContain('bg-cover');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    // Final CTA
    expect(screen.getByText('Take Control of Your Fresh Inventory.')).toBeInTheDocument();
  });

  it('toggles mobile navigation menu cleanly', () => {
    render(<Home />);
    const toggleBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(screen.getByRole('navigation', { name: 'Mobile Navigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(
      screen.queryByRole('navigation', { name: 'Mobile Navigation' }),
    ).not.toBeInTheDocument();
  });

  it('routes Get Started to the user role workspace when already authenticated', () => {
    (useAuth as any).mockReturnValue({
      user: { id: 'u1', username: 'admin', role: 'ADMIN' },
      isAuthenticated: true,
      isLoading: false,
    });

    render(<Home />);
    const getStartedLinks = screen.getAllByRole('link', { name: /Get Started/i });
    getStartedLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', '/dashboard');
    });
  });
});
