'use client';

import React, { useEffect, useState, useRef } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  CreditCard,
  QrCode,
  ShoppingCart,
  Banknote,
  ShieldAlert,
  Camera,
  X,
  Trash2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getActiveCheckout,
  openCheckout,
  addItemToCart,
  removeItemFromCart,
  cancelCheckout,
  completePayment,
} from '@/lib/api/pos';
import { Sale, SaleItem } from '@/lib/api/types';
import { ReceiptModal } from '@/components/pos/receipt-modal';
import { CashPaymentModal } from '@/components/pos/cash-payment-modal';
import { SimulatedCardModal } from '@/components/pos/simulated-card-modal';
import { CameraScannerModal } from '@/components/pos/camera-scanner-modal';

export default function PosCheckoutPage() {
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanCode, setScanCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals state
  const [showCashModal, setShowCashModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);
  const [cashTendered, setCashTendered] = useState<number | undefined>(undefined);
  const [changeAmount, setChangeAmount] = useState<number | undefined>(undefined);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Initialize active checkout
  const loadActiveCheckout = async () => {
    try {
      setLoading(true);
      setError(null);
      let active = await getActiveCheckout();
      if (!active) {
        active = await openCheckout();
      }
      setSale(active);
    } catch (err: any) {
      setError(err?.message || 'Failed to initialize checkout session');
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  useEffect(() => {
    loadActiveCheckout();
  }, []);

  // Handle Scanning or Code Entry
  const handleScanSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = scanCode
      .trim()
      .replace(/\.png$/i, '')
      .replace(/-full-label$/i, '');
    if (!code || !sale) return;

    try {
      setScanning(true);
      setError(null);
      setSuccessMsg(null);

      const updatedSale = await addItemToCart(sale.id, code);
      setSale(updatedSale);
      setScanCode('');
      setSuccessMsg(`Added label ${code} to checkout`);
    } catch (err: any) {
      setError(err?.message || `Failed to add label "${code}" to checkout`);
    } finally {
      setScanning(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  // Handle Scan from Camera or Uploaded QR image
  const handleCameraScan = async (scannedCode: string) => {
    setShowCameraModal(false);
    const cleanScanned = scannedCode
      .trim()
      .replace(/\.png$/i, '')
      .replace(/-full-label$/i, '');
    setScanCode(cleanScanned);
    if (!sale) return;

    try {
      setScanning(true);
      setError(null);
      const updatedSale = await addItemToCart(sale.id, cleanScanned);
      setSale(updatedSale);
      setScanCode('');
      setSuccessMsg(`Scanned: Added label ${cleanScanned} to cart`);
    } catch (err: any) {
      setError(err?.message || `Failed to add scanned label "${cleanScanned}"`);
    } finally {
      setScanning(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  // Handle item removal
  const handleRemoveItem = async (itemId: string) => {
    if (!sale) return;
    try {
      setRemovingItemId(itemId);
      setError(null);
      const updated = await removeItemFromCart(sale.id, itemId);
      setSale(updated);
      setSuccessMsg('Item removed from cart');
    } catch (err: any) {
      setError(err?.message || 'Failed to remove item');
    } finally {
      setRemovingItemId(null);
      inputRef.current?.focus();
    }
  };

  // Handle checkout cancellation
  const handleCancelCheckout = async () => {
    if (!sale) return;
    const confirmCancel = window.confirm(
      'Are you sure you want to cancel this checkout? All reserved labels will be released back to the sales floor.',
    );
    if (!confirmCancel) return;

    try {
      setCancelling(true);
      setError(null);
      await cancelCheckout(sale.id);
      // Open fresh checkout session
      const freshSale = await openCheckout();
      setSale(freshSale);
      setSuccessMsg('Checkout cancelled and labels released');
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel checkout');
    } finally {
      setCancelling(false);
      inputRef.current?.focus();
    }
  };

  // Process Cash Payment
  const handleCashPayment = async (data: {
    amount: number;
    idempotencyKey: string;
    cashTendered: number;
    changeAmount: number;
  }) => {
    if (!sale) return;
    setPaying(true);
    try {
      const result = await completePayment(sale.id, {
        paymentMethod: 'CASH',
        amount: data.amount,
        idempotencyKey: data.idempotencyKey,
      });

      setCompletedSale(result);
      setCashTendered(data.cashTendered);
      setChangeAmount(data.changeAmount);
      setShowCashModal(false);
    } finally {
      setPaying(false);
    }
  };

  // Process Simulated Card Payment
  const handleSimulatedPayment = async (data: {
    amount: number;
    idempotencyKey: string;
    referenceNumber: string;
    notes: string;
  }) => {
    if (!sale) return;
    setPaying(true);
    try {
      const result = await completePayment(sale.id, {
        paymentMethod: 'SIMULATED',
        amount: data.amount,
        idempotencyKey: data.idempotencyKey,
        referenceNumber: data.referenceNumber,
        notes: data.notes,
      });

      setCompletedSale(result);
      setCashTendered(undefined);
      setChangeAmount(undefined);
      setShowCardModal(false);
    } finally {
      setPaying(false);
    }
  };

  // When receipt modal is closed after completion, open a new checkout
  const handleCloseReceipt = async () => {
    setCompletedSale(null);
    setCashTendered(undefined);
    setChangeAmount(undefined);
    await loadActiveCheckout();
  };

  const totalPayable = sale ? Number(sale.totalAmount) : 0;
  const itemsCount = sale?.items?.length || 0;
  const totalWeight = sale?.items
    ? sale.items.reduce((acc, it) => acc + Number(it.weightKg), 0)
    : 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      <PageHeader
        title="POS Cashier Terminal"
        description="Scan weighing QR labels, verify server-calculated items, accept cash or simulated card payments, issue receipts."
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FFE2C3] border border-[#E8D4C6] text-[#4A3B2C] font-mono font-bold">
            CASHIER POS
          </span>
        }
      />

      {/* Notifications */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-[#CDD5C6]/30 border border-[#CDD5C6] text-[#2B382D] text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#2B382D]" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-[#2B382D] hover:underline font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* POS Touch Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: QR Scanner & Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {/* Scanner / Code Entry Bar */}
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-4 sm:p-5 space-y-3 shadow-xs">
            <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <QrCode className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2B382D] pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  disabled={loading || scanning}
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  placeholder="Scan QR barcode or enter Label Code (e.g. LBL-20261123-123456)..."
                  className="w-full pl-11 pr-4 py-3 text-base rounded-xl border border-[#E8D4C6] bg-white text-[#22262A] font-mono focus:border-[#2B382D] focus:ring-1 focus:ring-[#2B382D] focus:outline-none placeholder:text-[#B7BCBF]"
                  autoComplete="off"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => setShowCameraModal(true)}
                  disabled={loading || scanning}
                  size="lg"
                  variant="outline"
                  className="min-h-[48px] px-4 border-[#B7BCBF] bg-[#FBF2ED]/50 hover:bg-[#FBF2ED] text-[#2B382D] rounded-xl flex items-center justify-center gap-2 font-bold shadow-xs"
                  title="Scan using your webcam or upload label QR image"
                >
                  <Camera className="w-5 h-5 text-[#2B382D]" />
                  <span className="hidden sm:inline">Camera</span>
                </Button>

                <Button
                  type="submit"
                  disabled={loading || scanning || !scanCode.trim()}
                  size="lg"
                  className="min-h-[48px] px-6 bg-[#2B382D] text-[#FBF2ED] hover:bg-[#3d4f40] rounded-xl flex items-center justify-center gap-2 font-bold shadow-xs"
                >
                  {scanning ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-[#FFE2C3]" />
                  ) : (
                    <>
                      <ShoppingCart className="w-5 h-5 text-[#FFE2C3]" />
                      <span>Add Item</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
            <div className="text-[11px] text-[#636D74] flex items-center justify-between font-mono">
              <span>Ready for barcode scanner input (Enter/Return terminated)</span>
              <span className="font-bold text-[#2B382D]">Station #01</span>
            </div>
          </div>

          {/* Cart Table or Empty State */}
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-4 sm:p-6 min-h-[350px] flex flex-col shadow-xs overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-[#E8D4C6]">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#2B382D]" />
                <h3 className="font-bold text-sm text-[#22262A] uppercase tracking-wider">
                  Checkout Cart ({itemsCount} {itemsCount === 1 ? 'item' : 'items'})
                </h3>
              </div>
              {totalWeight > 0 && (
                <span className="text-xs font-mono text-[#636D74]">
                  Total Weight: <strong className="text-[#2B382D]">{totalWeight.toFixed(3)} kg</strong>
                </span>
              )}
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center py-12">
                <RefreshCw className="w-8 h-8 animate-spin text-[#2B382D]" />
              </div>
            ) : !sale || sale.items.length === 0 ? (
              <div className="flex-1 flex flex-col justify-center py-10">
                <EmptyState
                  icon={<ShoppingCart className="w-8 h-8 text-[#2B382D]" />}
                  title="Cart is empty"
                  description="Scan a weighing QR label or enter an active label code to begin customer checkout."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#E8D4C6] overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="text-[#636D74] uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-2">Produce Item</th>
                      <th className="py-3 px-2 text-right">Weight</th>
                      <th className="py-3 px-2 text-right">Unit Price</th>
                      <th className="py-3 px-2 text-right">Line Total</th>
                      <th className="py-3 px-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8D4C6]/60">
                    {sale.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FBF2ED]/40 transition-colors">
                        <td className="py-3.5 px-2">
                          <div className="font-bold text-sm text-[#22262A] font-sans">
                            {item.product?.name || 'Produce Item'}
                          </div>
                          <div className="text-[11px] text-[#636D74] flex items-center gap-2">
                            <span>SKU: {item.product?.sku}</span>
                            <span>•</span>
                            <span className="font-mono text-[#2B382D]">{item.label?.labelCode}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-2 text-right font-bold text-[#22262A]">
                          {Number(item.weightKg).toFixed(3)} kg
                        </td>
                        <td className="py-3.5 px-2 text-right text-[#636D74]">
                          LKR {Number(item.unitPrice).toFixed(2)}/kg
                        </td>
                        <td className="py-3.5 px-2 text-right font-bold text-sm text-[#2B382D]">
                          LKR {Number(item.lineAmount).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-2 text-center">
                          <button
                            type="button"
                            disabled={removingItemId === item.id}
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
                            title="Remove item from checkout"
                          >
                            {removingItemId === item.id ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Checkout Summary & Payment Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E8D4C6] bg-white p-6 space-y-6 shadow-xs">
            <h2 className="text-sm font-bold text-[#22262A] uppercase tracking-wider border-b border-[#E8D4C6] pb-3">
              Payment Summary
            </h2>

            {/* Total Display */}
            <div className="rounded-2xl bg-[#2B382D] text-[#FBF2ED] p-5 text-right space-y-1 shadow-inner">
              <span className="text-xs uppercase tracking-wider text-[#CDD5C6] font-mono block">
                Total Payable (LKR)
              </span>
              <div className="text-4xl font-mono font-black text-[#FFE2C3]">
                {totalPayable.toFixed(2)}
              </div>
              <span className="text-[10px] text-[#B7BCBF] font-mono block pt-1">
                Server Authoritative • Zero Client Calculation
              </span>
            </div>

            {/* Subtotal & Breakdown */}
            <div className="space-y-2 text-xs font-mono text-[#636D74] border-b border-[#E8D4C6] pb-4">
              <div className="flex justify-between">
                <span>Subtotal ({itemsCount} items):</span>
                <span className="font-bold text-[#22262A]">LKR {totalPayable.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT / Tax (0% Exempt):</span>
                <span>LKR 0.00</span>
              </div>
              <div className="flex justify-between">
                <span>Total Net Weight:</span>
                <span>{totalWeight.toFixed(3)} kg</span>
              </div>
            </div>

            {/* Payment Method Touch Buttons */}
            <div className="space-y-3 pt-1">
              <Button
                disabled={itemsCount === 0 || paying || cancelling}
                onClick={() => setShowCashModal(true)}
                size="lg"
                className="w-full min-h-[52px] text-base font-bold bg-[#CDD5C6] text-[#2B382D] hover:bg-[#BCC4B5] border border-[#B7BCBF] rounded-xl flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
              >
                <Banknote className="w-5 h-5" />
                Cash Payment
              </Button>

              <Button
                disabled={itemsCount === 0 || paying || cancelling}
                onClick={() => setShowCardModal(true)}
                variant="outline"
                size="lg"
                className="w-full min-h-[52px] text-base font-bold border-[#E8D4C6] bg-[#FFE2C3]/40 text-[#4A3B2C] hover:bg-[#FFE2C3]/70 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CreditCard className="w-5 h-5 text-[#4A3B2C]" />
                SIMULATED Card Payment
              </Button>

              <Button
                disabled={itemsCount === 0 || paying || cancelling}
                onClick={handleCancelCheckout}
                variant="ghost"
                size="sm"
                className="w-full text-[#636D74] hover:text-rose-600 font-medium"
              >
                {cancelling ? (
                  <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <X className="w-4 h-4 mr-1" />
                )}
                Cancel Checkout
              </Button>
            </div>

            {/* Architecture Banner */}
            <div className="p-3.5 rounded-xl bg-[#FBF2ED] border border-[#E8D4C6] text-xs text-[#636D74] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#2B382D] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#22262A]">Double-Scan Guard:</strong> Labels are atomically verified and locked via database row-level locking. Cannot be scanned twice or after expiry.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cash Payment Modal */}
      {showCashModal && (
        <CashPaymentModal
          totalAmount={totalPayable}
          onClose={() => setShowCashModal(false)}
          onComplete={handleCashPayment}
          processing={paying}
        />
      )}

      {/* Simulated Card Payment Modal */}
      {showCardModal && (
        <SimulatedCardModal
          totalAmount={totalPayable}
          onClose={() => setShowCardModal(false)}
          onComplete={handleSimulatedPayment}
          processing={paying}
        />
      )}

      {/* Printable Receipt Modal */}
      {completedSale && (
        <ReceiptModal
          sale={completedSale}
          onClose={handleCloseReceipt}
          cashTendered={cashTendered}
          changeAmount={changeAmount}
        />
      )}

      {/* Camera QR Scanner Modal */}
      {showCameraModal && (
        <CameraScannerModal
          onScan={handleCameraScan}
          onClose={() => setShowCameraModal(false)}
        />
      )}
    </div>
  );
}
