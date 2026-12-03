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
  Leaf,
} from 'lucide-react';

const PRODUCE_EMOJI_MAP: Array<[RegExp, string]> = [
  [/tomato/i, '🍅'],
  [/carrot/i, '🥕'],
  [/bean/i, '🫛'],
  [/beet/i, '🟣'],
  [/brinjal|eggplant|aubergine/i, '🍆'],
  [/cabbage|gotukola|mukunuwenna|spinach|greens|kale/i, '🥬'],
  [/capsicum|bell pepper/i, '🫑'],
  [/cauliflower|broccoli/i, '🥦'],
  [/chicken|meat/i, '🍗'],
  [/cucumber/i, '🥒'],
  [/chilli|chili|pepper/i, '🌶️'],
  [/onion|leek/i, '🧅'],
  [/potato/i, '🥔'],
  [/pumpkin|squash/i, '🎃'],
  [/corn/i, '🌽'],
  [/garlic/i, '🧄'],
  [/ginger/i, '🫚'],
  [/okra|ladies/i, '🌿'],
];

function getProduceEmoji(name: string): string | null {
  for (const [pattern, emoji] of PRODUCE_EMOJI_MAP) {
    if (pattern.test(name)) return emoji;
  }
  return null;
}

function ProductThumbnail({
  product,
  size = 'md',
}: {
  product: Product;
  size?: 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const emoji = getProduceEmoji(product.name);
  const dim = size === 'lg' ? 'w-12 h-12 rounded-xl text-2xl' : 'w-11 h-11 rounded-xl text-xl';

  if (product.imageUrl && !imgError) {
    return (
      <div className={`${dim} shrink-0 overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/40 select-none`}
      aria-hidden="true"
    >
      {emoji ? (
        <span>{emoji}</span>
      ) : (
        <Leaf className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
      )}
    </div>
  );
}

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
        title="Weighing Station"
        
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
            ACTIVE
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const isSelected = selectedProduct?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/60 hover:border-emerald-300 hover:bg-zinc-50/60'
                    }`}
                  >
                    <ProductThumbnail product={p} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                        {p.name}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-zinc-400 text-[11px] truncate">
                          {p.sku}
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                          Rs. {Number(p.sellingPrice).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Selected Item + Scale Weight Entry & QR Label Generation */}
        <div className="lg:col-span-5 space-y-3">
          {selectedProduct && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/60 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <ProductThumbnail product={selectedProduct} size="md" />
                <div className="min-w-0">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 uppercase tracking-wider font-semibold">
                    Selected Item
                  </div>
                  <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {selectedProduct.name}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                    {selectedProduct.sku}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-zinc-500 dark:text-zinc-400">Unit Price</div>
                <div className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  Rs. {Number(selectedProduct.sellingPrice).toFixed(2)}
                  <span className="text-[11px] text-zinc-500 font-normal"> / kg</span>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
              <h2 className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-emerald-600" />
                Scale Interface (0.001 - 50 kg)
              </h2>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-bold">
                USB Scale OK
              </span>
            </div>

            {/* Stable Net Weight Display */}
            <div className="rounded-xl bg-zinc-950 text-white p-2.5 text-center space-y-0.5 shadow-inner">
              <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-mono font-semibold">
                Stable Net Weight
              </div>
              <div className="text-3xl font-mono font-black text-amber-300 tracking-tight">
                {currentWeightNum.toFixed(3)}{' '}
                <span className="text-sm font-normal text-zinc-400">kg</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                Computed Total:{' '}
                <strong className="text-white text-xs">
                  Rs. {calculatedTotal.toFixed(2)}
                </strong>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleGenerateLabel}
                  disabled={submitting || currentWeightNum <= 0}
                  className="flex-1 h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <QrCode className="w-4 h-4" />
                  {submitting ? 'Generating...' : 'Generate & Print QR Label'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClear}
                  disabled={currentWeightNum <= 0}
                  className="h-9 px-3 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 text-zinc-700 dark:text-zinc-300 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Weight
                </Button>
              </div>

              {lastGeneratedLabel && (
                <Button
                  onClick={handleReprintLast}
                  disabled={reprinting}
                  variant="outline"
                  size="sm"
                  className="w-full h-8 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 text-zinc-700 dark:text-zinc-300"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {reprinting ? 'Reprinting...' : `Reprint Last (${lastGeneratedLabel.labelCode})`}
                </Button>
              )}
            </div>

            {/* Quick Weight Presets */}
            <div className="grid grid-cols-5 gap-1">
              {[0.25, 0.5, 1.0, 2.0, 5.0].map((kg) => (
                <button
                  key={kg}
                  type="button"
                  onClick={() => handleAddPreset(kg)}
                  className="py-1 px-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md text-[11px] font-mono font-semibold transition-colors"
                >
                  +{kg}kg
                </button>
              ))}
            </div>

            {/* Touch Keypad */}
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadPress(digit)}
                  className="h-8 rounded-lg bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 font-mono font-bold text-xs text-zinc-900 dark:text-zinc-100 transition-colors active:scale-95"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBackspace}
                className="h-8 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 font-mono font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors active:scale-95"
              >
                <Delete className="h-3.5 w-3.5" />
              </button>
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
