'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Product, WeighingLabel } from '@/lib/api/types';
import { getProducts } from '@/lib/api/master-data';
import { generateLabel, reprintLabel } from '@/lib/api/weighing';
import { QrLabelModal } from '@/components/shared/qr-label-modal';
import {
  Scale,
  QrCode,
  Search,
  Printer,
  AlertCircle,
  CheckCircle2,
  Delete,
  RotateCcw,
} from 'lucide-react';

export default function WeighingStationPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [weightInput, setWeightInput] = useState<string>('0.000');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Active Label Modal
  const [activeModalLabel, setActiveModalLabel] = useState<WeighingLabel | null>(null);
  const [lastGeneratedLabel, setLastGeneratedLabel] = useState<WeighingLabel | null>(null);
  const [reprinting, setReprinting] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getProducts({ isActive: true, limit: 100 });
      setProducts(res.items);
      if (res.items.length > 0 && !selectedProduct) {
        setSelectedProduct(res.items[0]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [selectedProduct]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const currentWeightNum = parseFloat(weightInput) || 0;
  const unitPriceNum = selectedProduct ? Number(selectedProduct.sellingPrice) : 0;
  const calculatedTotal = Math.round(currentWeightNum * unitPriceNum * 100) / 100;

  // Touch Keypad Handlers
  const handleKeypadPress = (val: string) => {
    if (weightInput === '0.000' || weightInput === '0') {
      if (val === '.') {
        setWeightInput('0.');
      } else {
        setWeightInput(val);
      }
      return;
    }

    if (val === '.') {
      if (!weightInput.includes('.')) {
        setWeightInput((prev) => prev + '.');
      }
      return;
    }

    // Limit to 3 decimal places
    const parts = weightInput.split('.');
    if (parts.length > 1 && parts[1].length >= 3) {
      return;
    }

    const newVal = weightInput + val;
    if (parseFloat(newVal) <= 50) {
      setWeightInput(newVal);
    }
  };

  const handleBackspace = () => {
    if (weightInput.length <= 1) {
      setWeightInput('0.000');
    } else {
      setWeightInput((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setWeightInput('0.000');
  };

  const handleAddPreset = (addKg: number) => {
    const cur = parseFloat(weightInput) || 0;
    const next = Math.min(50, Math.round((cur + addKg) * 1000) / 1000);
    setWeightInput(next.toFixed(3));
  };

  const handleGenerateLabel = async () => {
    if (!selectedProduct) {
      setError('Please select a product first');
      return;
    }
    if (currentWeightNum <= 0) {
      setError('Scale weight must be greater than 0 kg');
      return;
    }
    if (currentWeightNum > 50) {
      setError('Scale weight cannot exceed 50.000 kg');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const label = await generateLabel({
        productId: selectedProduct.id,
        weightKg: currentWeightNum,
      });

      setLastGeneratedLabel(label);
      setActiveModalLabel(label);
      setSuccessMessage(`QR Label ${label.labelCode} generated successfully.`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to generate label');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReprintLast = async () => {
    if (!lastGeneratedLabel) return;
    try {
      setReprinting(true);
      const updated = await reprintLabel(lastGeneratedLabel.id, {
        reason: 'Immediate re-print from station terminal',
      });
      setLastGeneratedLabel(updated);
      setActiveModalLabel(updated);
      setSuccessMessage(`Label ${updated.labelCode} reprinted (Copy #${updated.printCount}).`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to reprint label');
    } finally {
      setReprinting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="Weighing Station Terminal"
        description="Touch terminal for fresh vegetable weighing, live server-authoritative price snapshot, and opaque QR label printing."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
            STATION ACTIVE
          </span>
        }
      />

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Product Selection & Catalog */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-600" />
                Select Fresh Produce
              </h2>
              <span className="text-xs text-zinc-400">
                {filteredProducts.length} items available
              </span>
            </div>

            {/* Touch Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by vegetable name or SKU..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Quick Touch Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const isSelected = selectedProduct?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className={`min-h-[76px] p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/60 hover:border-zinc-300'
                    }`}
                  >
                    <div className="font-bold text-xs text-zinc-900 dark:text-zinc-100 line-clamp-1">
                      {p.name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-zinc-100 dark:border-zinc-700/50">
                      <span className="font-mono text-zinc-400 text-[10px]">{p.sku}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        Rs. {Number(p.sellingPrice).toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Product Banner */}
          {selectedProduct && (
            <div className="p-4 rounded-xl bg-zinc-900 text-white dark:bg-zinc-800 flex items-center justify-between shadow-xs">
              <div>
                <div className="text-xs text-zinc-400 uppercase font-medium">Selected Item</div>
                <div className="text-lg font-bold">{selectedProduct.name}</div>
                <div className="text-xs font-mono text-zinc-400">SKU: {selectedProduct.sku}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-zinc-400">Authoritative Price</div>
                <div className="text-xl font-bold font-mono text-emerald-400">
                  Rs. {Number(selectedProduct.sellingPrice).toFixed(2)}{' '}
                  <span className="text-xs text-zinc-400">/ kg</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Scale Weight Entry & QR Label Generation */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h2 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-600" />
                Scale Interface (0.001 - 50 kg)
              </h2>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-bold">
                USB Scale OK
              </span>
            </div>

            {/* Stable Net Weight Display */}
            <div className="rounded-2xl bg-zinc-950 text-white p-5 text-center space-y-1 shadow-inner">
              <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-mono font-semibold">
                Stable Net Weight
              </div>
              <div className="text-5xl font-mono font-black text-amber-300 tracking-tight">
                {currentWeightNum.toFixed(3)}{' '}
                <span className="text-lg font-normal text-zinc-400">kg</span>
              </div>
              <div className="text-xs font-mono text-zinc-400 pt-1">
                Computed Total:{' '}
                <strong className="text-white text-sm">
                  Rs. {calculatedTotal.toFixed(2)}
                </strong>
              </div>
            </div>

            {/* Quick Weight Presets */}
            <div className="grid grid-cols-5 gap-1.5">
              {[0.25, 0.5, 1.0, 2.0, 5.0].map((kg) => (
                <button
                  key={kg}
                  type="button"
                  onClick={() => handleAddPreset(kg)}
                  className="py-1.5 px-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-mono font-semibold transition-colors"
                >
                  +{kg}kg
                </button>
              ))}
            </div>

            {/* Touch Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadPress(digit)}
                  className="h-11 rounded-xl bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 font-mono font-bold text-base text-zinc-900 dark:text-zinc-100 transition-colors active:scale-95"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBackspace}
                className="h-11 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 font-mono font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors active:scale-95"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 flex items-center gap-1 font-mono"
              >
                <RotateCcw className="h-3 w-3" />
                Clear Weight
              </button>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <Button
                onClick={handleGenerateLabel}
                disabled={submitting || currentWeightNum <= 0}
                size="lg"
                className="w-full h-12 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-2 shadow-sm"
              >
                <QrCode className="w-5 h-5" />
                {submitting ? 'Generating...' : 'Generate & Print QR Label'}
              </Button>

              {lastGeneratedLabel && (
                <Button
                  onClick={handleReprintLast}
                  disabled={reprinting}
                  variant="outline"
                  size="sm"
                  className="w-full h-9 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 text-zinc-700 dark:text-zinc-300"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {reprinting ? 'Reprinting...' : `Reprint Last (${lastGeneratedLabel.labelCode})`}
                </Button>
              )}
            </div>

            {/* Zero Client Trust Notice */}
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 text-xs text-zinc-500 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-zinc-900 dark:text-zinc-200">Zero Client Trust:</strong> Unit prices and total amounts are determined authoritatively by the NestJS backend upon POST.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Printable QR Label Modal */}
      {activeModalLabel && (
        <QrLabelModal
          label={activeModalLabel}
          onClose={() => setActiveModalLabel(null)}
          onReprint={() => handleReprintLast()}
          reprinting={reprinting}
        />
      )}
    </div>
  );
}
