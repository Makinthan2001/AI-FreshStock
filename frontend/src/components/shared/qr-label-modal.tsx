'use client';

import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import { WeighingLabel } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import {
  Printer,
  X,
  QrCode,
  Download,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';

interface QrLabelModalProps {
  label: WeighingLabel;
  onClose: () => void;
  onReprint?: () => void;
  reprinting?: boolean;
}

export function QrLabelModal({
  label,
  onClose,
  onReprint,
  reprinting,
}: QrLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isReprint = label.printCount > 1;

  // Generate real, scannable QR Code using QRCode library
  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(label.labelCode, {
      width: 256,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (isMounted) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Failed to generate QR code data URL', err);
      });

    return () => {
      isMounted = false;
    };
  }, [label.labelCode]);

  const handlePrint = () => {
    window.print();
  };

  // Download standalone QR Code image (PNG)
  const handleDownloadQrOnly = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${label.labelCode}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Download Full Thermal Scale Label (PNG)
  const handleDownloadFullLabel = async () => {
    try {
      setDownloading(true);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scale = 2; // 2x resolution for crisp high-DPI rendering
      const width = 440;
      const height = 620;
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);

      // Background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Outer border
      ctx.strokeStyle = '#D1D5DB';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, width - 20, height - 20);

      // Store Header
      ctx.fillStyle = '#065F46'; // Emerald 800
      ctx.font = 'bold 20px "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AI FRESHSTOCK', width / 2, 42);

      ctx.fillStyle = '#6B7280';
      ctx.font = '600 11px "Segoe UI", Roboto, sans-serif';
      ctx.fillText('FRESH VEGETABLE RETAILER', width / 2, 58);

      // Divider line
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(25, 70);
      ctx.lineTo(width - 25, 70);
      ctx.stroke();

      // Product Title & SKU
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 22px "Segoe UI", Roboto, sans-serif';
      ctx.fillText(label.product?.name || 'Fresh Produce', width / 2, 102);

      ctx.fillStyle = '#6B7280';
      ctx.font = '12px monospace';
      ctx.fillText(`SKU: ${label.product?.sku || 'N/A'}`, width / 2, 120);

      // Net Weight & Unit Price Box
      ctx.fillStyle = '#F9FAFB';
      ctx.fillRect(25, 134, width - 50, 70);
      ctx.strokeStyle = '#E5E7EB';
      ctx.strokeRect(25, 134, width - 50, 70);

      // Left: Net Weight
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6B7280';
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.fillText('NET WEIGHT', 125, 154);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(`${Number(label.weightKg).toFixed(3)} kg`, 125, 186);

      // Vertical separator
      ctx.beginPath();
      ctx.moveTo(width / 2, 142);
      ctx.lineTo(width / 2, 196);
      ctx.stroke();

      // Right: Unit Price
      ctx.fillStyle = '#6B7280';
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.fillText('UNIT PRICE', width - 125, 154);
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`Rs. ${Number(label.unitPrice).toFixed(2)}/kg`, width - 125, 184);

      // Total Price Highlight Banner
      ctx.fillStyle = '#064E3B'; // Emerald 900
      ctx.fillRect(25, 216, width - 50, 64);

      ctx.fillStyle = '#A7F3D0'; // Emerald 200
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.fillText('TOTAL PAYABLE AMOUNT', width / 2, 235);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(`Rs. ${Number(label.totalAmount).toFixed(2)}`, width / 2, 267);

      // Render QR Code Image
      const qrImg = new Image();
      qrImg.crossOrigin = 'anonymous';
      qrImg.src = qrDataUrl;

      await new Promise((resolve) => {
        qrImg.onload = resolve;
      });

      const qrSize = 180;
      const qrX = (width - qrSize) / 2;
      const qrY = 296;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Opaque Label Code
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(label.labelCode, width / 2, qrY + qrSize + 18);

      ctx.fillStyle = '#9CA3AF';
      ctx.font = '10px "Segoe UI", sans-serif';
      ctx.fillText('Server Authoritative QR Code', width / 2, qrY + qrSize + 32);

      // Footer Timestamps & Provenance
      ctx.beginPath();
      ctx.moveTo(25, 550);
      ctx.lineTo(width - 25, 550);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = '11px monospace';
      ctx.fillText(`Packed: ${new Date(label.printedAt).toLocaleDateString()}`, 30, 574);
      ctx.fillText(`Expires: ${new Date(label.expiresAt).toLocaleDateString()}`, 30, 592);

      ctx.textAlign = 'right';
      if (isReprint) {
        ctx.fillStyle = '#B45309'; // Amber 700
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.fillText(`COPY #${label.printCount} (REPRINT)`, width - 30, 582);
      } else {
        ctx.fillStyle = '#065F46'; // Emerald 800
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.fillText('ORIGINAL LABEL', width - 30, 582);
      }

      // Convert to blob and download
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${label.labelCode}-full-label.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to download full label', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in-50 duration-200">
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Printable Scale Label
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600 p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 58mm x 40mm Thermal Label Representation */}
        <div className="bg-[#FAF8F5] text-zinc-900 border-2 border-dashed border-zinc-300 rounded-xl p-5 shadow-xs font-sans space-y-3 mx-auto max-w-sm">
          {/* Header */}
          <div className="text-center border-b border-zinc-300 pb-2">
            <div className="text-[11px] font-black uppercase tracking-widest text-emerald-800">
              AI FRESHSTOCK
            </div>
            <div className="text-[9px] text-zinc-500 uppercase tracking-wider">
              Fresh Vegetable Retailer
            </div>
          </div>

          {/* Product & Weight Info */}
          <div className="text-center space-y-1">
            <div className="text-base font-black text-zinc-900 leading-tight">
              {label.product?.name || 'Fresh Produce'}
            </div>
            <div className="text-[10px] text-zinc-500 font-mono">
              SKU: {label.product?.sku}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-lg border border-zinc-200 text-center">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-500 font-semibold">
                Net Weight
              </div>
              <div className="text-xl font-black font-mono text-zinc-900">
                {Number(label.weightKg).toFixed(3)}{' '}
                <span className="text-xs font-bold text-zinc-500">kg</span>
              </div>
            </div>
            <div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-500 font-semibold">
                Unit Price
              </div>
              <div className="text-sm font-bold font-mono text-zinc-700">
                Rs. {Number(label.unitPrice).toFixed(2)} / kg
              </div>
            </div>
          </div>

          {/* Total Payable Amount */}
          <div className="bg-emerald-950 text-emerald-100 p-2.5 rounded-lg text-center">
            <div className="text-[9px] uppercase tracking-widest text-emerald-300 font-semibold">
              Total Amount
            </div>
            <div className="text-2xl font-black font-mono text-white">
              Rs. {Number(label.totalAmount).toFixed(2)}
            </div>
          </div>

          {/* Real Camera-Scannable QR Code */}
          <div className="flex flex-col items-center justify-center py-2 space-y-1">
            <div className="p-2 bg-white rounded-lg border border-zinc-300 shadow-2xs">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={label.labelCode}
                  className="w-28 h-28 object-contain"
                />
              ) : (
                <div className="w-28 h-28 flex items-center justify-center text-xs text-zinc-400">
                  Generating QR...
                </div>
              )}
            </div>
            <div className="font-mono text-[11px] font-bold text-zinc-800 tracking-wider">
              {label.labelCode}
            </div>
            <div className="text-[8px] text-zinc-400 font-mono">
              Opaque QR ID (Zero Client Trust)
            </div>
          </div>

          {/* Footer Metadata */}
          <div className="border-t border-zinc-300 pt-2 text-[9px] text-zinc-500 font-mono flex justify-between items-center">
            <div>
              <span>Packed: {new Date(label.printedAt).toLocaleDateString()}</span>
              <br />
              <span>Expires: {new Date(label.expiresAt).toLocaleDateString()}</span>
            </div>
            <div className="text-right">
              {isReprint ? (
                <span className="font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                  COPY #{label.printCount}
                </span>
              ) : (
                <span className="font-bold text-emerald-700">ORIGINAL</span>
              )}
            </div>
          </div>
        </div>

        {/* Download & Print Actions */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadFullLabel}
              disabled={downloading || !qrDataUrl}
              className="w-full text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              {downloading ? 'Rendering...' : 'Download Full Label'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadQrOnly}
              disabled={!qrDataUrl}
              className="w-full text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <QrCode className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
              Download QR Only
            </Button>
          </div>

          <div className="flex items-center justify-between pt-1">
            {onReprint && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReprint}
                disabled={reprinting}
                className="text-amber-700 hover:text-amber-800 text-xs"
              >
                <Printer className="h-3.5 w-3.5 mr-1" />
                {reprinting ? 'Reprinting...' : `Reprint (Copy #${label.printCount + 1})`}
              </Button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handlePrint}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Printer className="h-3.5 w-3.5 mr-1.5" />
                Print Label
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
