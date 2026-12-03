import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WeighingStationPage from '../page';
import * as weighingApi from '@/lib/api/weighing';

vi.mock('@/lib/api/weighing', () => ({
  getWeighableProducts: vi.fn(),
  generateLabel: vi.fn(),
  reprintLabel: vi.fn(),
}));

const sampleProducts: weighingApi.WeighableProduct[] = [
  {
    id: 'prod-1',
    name: 'Tomatoes',
    sku: 'VEG-TOM-004',
    categoryId: 'cat-1',
    sellingPrice: '450.00',
    purchaseCost: '300.00',
    shelfLifeDays: 5,
    safetyStockKg: '5.000',
    minStockKg: '2.000',
    imageUrl: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    totalStockKg: 5.0,
    expiredStockKg: 2.0,
    unexpiredStockKg: 3.0,
    reservedLabelStockKg: 0.5,
    availableStockKg: 2.5,
    stockStatus: 'IN_STOCK',
  },
  {
    id: 'prod-2',
    name: 'Beans',
    sku: 'VEG-BEN-008',
    categoryId: 'cat-1',
    sellingPrice: '480.00',
    purchaseCost: '320.00',
    shelfLifeDays: 4,
    safetyStockKg: '5.000',
    minStockKg: '2.000',
    imageUrl: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    totalStockKg: 3.0,
    expiredStockKg: 3.0,
    unexpiredStockKg: 0,
    reservedLabelStockKg: 0,
    availableStockKg: 0,
    stockStatus: 'OUT_OF_STOCK',
  },
];

describe('WeighingStationPage (Stock-Aware Validation)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(weighingApi.getWeighableProducts).mockResolvedValue({
      items: sampleProducts,
    });
    vi.mocked(weighingApi.generateLabel).mockResolvedValue({
      id: 'lbl-1',
      labelCode: 'LBL-20261203-100001',
      productId: 'prod-1',
      weightKg: '1.000',
      unitPrice: '450.00',
      totalAmount: '450.00',
      status: 'ACTIVE',
      printCount: 1,
      printedAt: '2026-12-03T10:00:00.000Z',
      expiresAt: '2026-12-05T10:00:00.000Z',
      createdById: 'u-1',
    });
  });

  it('displays stock breakdown, disables Out of Stock products, and blocks overweight label generation', async () => {
    render(<WeighingStationPage />);

    await waitFor(() => {
      expect(screen.getByText('In Stock')).toBeInTheDocument();
      expect(screen.getByText('Out of Stock')).toBeInTheDocument();
    });

    // Out of Stock product button is disabled
    const beansButton = screen.getByRole('button', { name: /Beans/i });
    expect(beansButton).toBeDisabled();

    // Enter 5.000 kg (> 2.500 kg available for Tomatoes)
    fireEvent.click(screen.getByRole('button', { name: '+5kg' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Requested weight \(5\.000 kg\) exceeds available unexpired stock \(2\.500 kg\)/),
      ).toBeInTheDocument();
    });

    const generateBtn = screen.getByRole('button', { name: /Generate & Print QR Label/i });
    expect(generateBtn).toBeDisabled();
    expect(weighingApi.generateLabel).not.toHaveBeenCalled();

    // Clear weight, add 1 kg (<= 2.500 kg), and generate
    fireEvent.click(screen.getByRole('button', { name: /Clear Weight/i }));
    fireEvent.click(screen.getByRole('button', { name: '+1kg' }));

    await waitFor(() => {
      expect(generateBtn).not.toBeDisabled();
    });

    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(weighingApi.generateLabel).toHaveBeenCalledWith({
        productId: 'prod-1',
        weightKg: 1,
      });
      // Refreshes stock after successful weighing
      expect(weighingApi.getWeighableProducts).toHaveBeenCalledTimes(2);
    });
  });
});
