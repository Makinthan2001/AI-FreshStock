'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { Button } from '@/components/ui/button';
import {
  Camera,
  X,
  Upload,
  AlertCircle,
  RefreshCw,
  Image as ImageIcon,
  CheckCircle2,
  ScanLine,
} from 'lucide-react';

interface CameraScannerModalProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

export function CameraScannerModal({ onScan, onClose }: CameraScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [decodingFile, setDecodingFile] = useState<boolean>(false);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);

  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleScanSuccess = useCallback(
    (rawCode: string) => {
      // Clean any accidental -full-label suffixes or extra spaces
      const cleaned = rawCode.trim().replace(/-full-label.*$/i, '');
      setDetectedCode(cleaned);

      // Brief visual indicator before closing
      setTimeout(() => {
        onScan(cleaned);
        onClose();
      }, 400);
    },
    [onScan, onClose],
  );

  // Initialize camera stream
  useEffect(() => {
    let isMounted = true;

    async function startCamera() {
      try {
        setError(null);
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Camera access is not supported by your browser.');
        }

        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (!isMounted) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = s;
        setStreamActive(true);

        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch((playErr) => {
              console.warn('Video play warning:', playErr);
            });
          };
        }
      } catch (err: any) {
        console.warn('Camera access error:', err);
        if (isMounted) {
          setError(
            err.name === 'NotAllowedError'
              ? 'Camera permission denied. Click the camera icon in your address bar to allow access, or use the "Upload Label Image" option below.'
              : 'Webcam not detected or in use. You can upload your downloaded label image below or enter the code manually.',
          );
        }
      }
    }

    startCamera();

    return () => {
      isMounted = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Frame processing loop using jsQR
  useEffect(() => {
    if (!streamActive || detectedCode) return;

    if (!offscreenCanvasRef.current) {
      offscreenCanvasRef.current = document.createElement('canvas');
    }
    const canvas = offscreenCanvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let scanning = true;

    function processFrame() {
      if (!scanning || detectedCode) return;

      const video = videoRef.current;
      if (video && video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (code && code.data && code.data.trim()) {
          scanning = false;
          handleScanSuccess(code.data.trim());
          return;
        }
      }

      animationFrameRef.current = requestAnimationFrame(processFrame);
    }

    animationFrameRef.current = requestAnimationFrame(processFrame);

    return () => {
      scanning = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [streamActive, detectedCode, handleScanSuccess]);

  // Decode from uploaded or dropped image file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setDecodingFile(true);
      setError(null);

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image file'));
      });

      // Decode using jsQR from image canvas
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        URL.revokeObjectURL(objectUrl);

        if (decoded && decoded.data && decoded.data.trim()) {
          handleScanSuccess(decoded.data.trim());
          return;
        }
      }

      // Fallback: extract clean Label Code from filename (stripping -full-label)
      const cleanMatch = file.name.match(/LBL-\d{8}-\d+/i);
      if (cleanMatch) {
        handleScanSuccess(cleanMatch[0].toUpperCase());
        return;
      }

      setError(
        'Could not detect QR code in this image. Please upload a clear label image or type the label code manually.',
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to process image');
    } finally {
      setDecodingFile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in-50 duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAF5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#166534] text-[#DCFCE7] flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1E293B]">Camera QR Scanner</h3>
              <p className="text-xs text-[#64748B]">Hold QR code to camera or upload label image</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#1E293B] hover:bg-black/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder area */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {detectedCode && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono font-bold flex items-center gap-2 animate-in zoom-in-95">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Detected: {detectedCode} • Adding to cart...</span>
            </div>
          )}

          {/* Camera Viewfinder */}
          <div className="relative aspect-video rounded-2xl bg-black overflow-hidden flex items-center justify-center shadow-inner">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Target Reticle Overlay */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div
                className={`w-56 h-56 border-2 ${
                  detectedCode ? 'border-emerald-400 bg-emerald-500/10' : 'border-[#DCFCE7]'
                } rounded-2xl relative shadow-lg transition-colors`}
              >
                <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-[#DCFCE7] -mt-1 -ml-1 rounded-tl" />
                <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-[#DCFCE7] -mt-1 -mr-1 rounded-tr" />
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-[#DCFCE7] -mb-1 -ml-1 rounded-bl" />
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-[#DCFCE7] -mb-1 -mr-1 rounded-br" />

                {/* Animated scanning laser */}
                {!detectedCode && (
                  <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent absolute top-1/2 -translate-y-1/2 animate-pulse" />
                )}
              </div>
            </div>

            <div className="absolute bottom-3 left-0 right-0 text-center pointer-events-none">
              <span className="text-[11px] font-mono text-white/90 bg-black/60 px-3 py-1 rounded-full backdrop-blur-xs">
                {streamActive ? 'Point camera directly at the QR code' : 'Starting camera...'}
              </span>
            </div>
          </div>

          {/* Upload Downloaded Image Option */}
          <div className="pt-2 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-[#64748B]">
              Have a downloaded thermal label file?
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <Button
              type="button"
              variant="outline"
              disabled={decodingFile}
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto border-[#CBD5E1] text-[#166534] hover:bg-[#F8FAF5] text-xs font-bold flex items-center justify-center gap-2"
            >
              {decodingFile ? (
                <RefreshCw className="w-4 h-4 animate-spin text-[#166534]" />
              ) : (
                <Upload className="w-4 h-4 text-[#166534]" />
              )}
              Upload Label Image
            </Button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F8FAF5] border-t border-[#E2E8F0] flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-[#CBD5E1] text-[#64748B] hover:text-[#1E293B] font-bold"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
