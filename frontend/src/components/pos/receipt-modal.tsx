'use client';

import React, { useRef } from 'react';
import { Sale } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Printer, X, CheckCircle2, ShoppingBag, Receipt, AlertTriangle } from 'lucide-react';

interface ReceiptModalProps {
  sale: Sale;
  onClose: () => void;
  cashTendered?: number;
  changeAmount?: number;
}

export function ReceiptModal({
  sale,
  onClose,
  cashTendered,
  changeAmount,
}: ReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement | null>(null);

  const handlePrint = () => {
    window.print();
  };

  const primaryPayment = sale.payments && sale.payments.length > 0 ? sale.payments[0] : null;
  const isSimulated = primaryPayment?.paymentMethod === 'SIMULATED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E8D4C6] flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E8D4C6] flex items-center justify-between bg-[#FBF2ED]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2B382D] text-[#FFE2C3] flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#22262A]">Customer Receipt</h3>
              <p className="text-xs text-[#636D74] font-mono">{sale.saleNumber || 'SALE-IN-PROGRESS'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#636D74] hover:text-[#22262A] hover:bg-black/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Paper Container */}
        <div className="p-6 overflow-y-auto flex-1 bg-[#F9F6F0]">
          <div
            ref={receiptRef}
            className="bg-white p-6 rounded-xl border border-dashed border-[#B7BCBF] font-mono text-xs text-[#22262A] space-y-4 shadow-sm"
          >
            {/* Store Banner */}
            <div className="text-center space-y-1 border-b border-dashed border-[#B7BCBF] pb-4">
              <h2 className="font-black text-sm tracking-widest text-[#2B382D] uppercase">
                AI FreshStock
              </h2>
              <p className="text-[11px] text-[#636D74]">Fresh Vegetable Retailer</p>
              <p className="text-[10px] text-[#636D74]">123 Produce Market Ave, Colombo</p>
              <p className="text-[10px] text-[#636D74]">Tel: +94 11 234 5678</p>
            </div>

            {/* Transaction Metadata */}
            <div className="text-[11px] space-y-1 border-b border-dashed border-[#B7BCBF] pb-3">
              <div className="flex justify-between">
                <span className="text-[#636D74]">Receipt #:</span>
                <span className="font-bold">{sale.saleNumber || 'SALE-DRAFT'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636D74]">Date & Time:</span>
                <span>
                  {sale.completedAt
                    ? new Date(sale.completedAt).toLocaleString()
                    : new Date(sale.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636D74]">Cashier:</span>
                <span>{sale.cashier?.fullName || sale.cashier?.username || 'Cashier #01'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636D74]">Station:</span>
                <span>POS Register #01</span>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2 border-b border-dashed border-[#B7BCBF] pb-4">
              <div className="flex justify-between font-bold text-[11px] text-[#636D74] border-b border-[#E8D4C6] pb-1">
                <span>ITEM / WEIGHT</span>
                <span>AMOUNT</span>
              </div>

              {sale.items.map((item, idx) => (
                <div key={item.id || idx} className="space-y-0.5">
                  <div className="flex justify-between font-bold">
                    <span>{item.product?.name || 'Produce Item'}</span>
                    <span>LKR {Number(item.lineAmount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-[#636D74]">
                    <span>
                      {Number(item.weightKg).toFixed(3)} kg @ LKR {Number(item.unitPrice).toFixed(2)}/kg
                    </span>
                    <span className="text-[9px]">{item.label?.labelCode}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="space-y-1.5 text-xs pt-1 border-b border-dashed border-[#B7BCBF] pb-3">
              <div className="flex justify-between">
                <span className="text-[#636D74]">Subtotal:</span>
                <span>LKR {Number(sale.subtotalAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636D74]">VAT / Tax (0% Exempt):</span>
                <span>LKR {Number(sale.taxAmount || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm font-black text-[#2B382D] pt-1 border-t border-[#E8D4C6]">
                <span>TOTAL PAYABLE:</span>
                <span className="text-[#2B382D]">LKR {Number(sale.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method Details */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-[#B7BCBF] pb-3">
              <div className="flex justify-between font-bold">
                <span>PAYMENT METHOD:</span>
                <span className="uppercase">
                  {isSimulated ? 'SIMULATED CARD' : primaryPayment?.paymentMethod || 'CASH'}
                </span>
              </div>

              {primaryPayment?.paymentMethod === 'CASH' && cashTendered !== undefined && (
                <>
                  <div className="flex justify-between text-[#636D74]">
                    <span>Cash Tendered:</span>
                    <span>LKR {Number(cashTendered).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#2B382D]">
                    <span>Change Due:</span>
                    <span>LKR {Number(changeAmount || 0).toFixed(2)}</span>
                  </div>
                </>
              )}

              {isSimulated && (
                <>
                  <div className="flex justify-between text-[#636D74]">
                    <span>Ref Number:</span>
                    <span>{primaryPayment?.referenceNumber || 'SIM-AUTH-APPROVED'}</span>
                  </div>
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>SIMULATED PAYMENT • No real financial account charged</span>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="text-center text-[10px] text-[#636D74] space-y-1 pt-2">
              <p className="font-bold">Items Sold: {sale.items.length}</p>
              <p>Thank you for shopping at AI FreshStock!</p>
              <p>Please retain receipt for exchanges or returns within 24h.</p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="p-4 bg-[#FBF2ED] border-t border-[#E8D4C6] flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrint}
            className="flex-1 border-[#B7BCBF] text-[#2B382D] hover:bg-[#E8D4C6]/40 font-bold flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </Button>

          <Button
            type="button"
            onClick={onClose}
            className="flex-1 bg-[#2B382D] text-[#FBF2ED] hover:bg-[#3d4f40] font-bold flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#FFE2C3]" />
            New Customer
          </Button>
        </div>
      </div>
    </div>
  );
}

