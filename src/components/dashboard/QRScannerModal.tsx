import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, QrCode, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Modal } from '@/components/ui';
import { getAssetDetailsRoute } from '@/constants';
import type { Asset } from '@/types';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: Asset[];
}

function extractAssetToken(raw: string): string {
  const trimmed = raw.trim();
  const assetRouteMatch = trimmed.match(/\/inventory\/asset\/([^/?#]+)/i);
  if (assetRouteMatch?.[1]) {
    return decodeURIComponent(assetRouteMatch[1]).toLowerCase();
  }
  if (trimmed.toLowerCase().startsWith('rentive:asset:')) {
    return trimmed.slice('rentive:asset:'.length).trim().toLowerCase();
  }
  return trimmed.toLowerCase();
}

const READER_ELEMENT_ID = 'rentive-live-qr-reader';

export function QRScannerModal({ isOpen, onClose, assets }: QRScannerModalProps) {
  const navigate = useNavigate();
  const [skuInput, setSkuInput] = useState('');
  const [scannedResult, setScannedResult] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const handledScanRef = useRef(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);
    setCameraStarting(false);
    if (instance) {
      try {
        await instance.stop();
      } catch {
        // Ignore if scanner already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      void stopCamera();
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      void stopCamera();
    };
  }, [isOpen, stopCamera]);

  const handleClose = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    handledScanRef.current = false;
    setScannedResult(null);
    setCameraError(null);
    setSkuInput('');
    void stopCamera();
    onClose();
  }, [onClose, stopCamera]);

  const resolveAndNavigate = useCallback(
    (rawValue: string) => {
      const token = extractAssetToken(rawValue);
      if (!token) return;

      const match = assets.find(
        (a) => a.sku.toLowerCase() === token || a.id.toLowerCase() === token,
      );

      if (match) {
        handledScanRef.current = true;
        void stopCamera();
        setScannedResult({
          type: 'success',
          message: `Found: ${match.name} (${match.sku})`,
        });
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          handleClose();
          navigate(getAssetDetailsRoute(match.id));
        }, 700);
      } else {
        setScannedResult({
          type: 'error',
          message: `No asset matched "${rawValue.trim()}".`,
        });
      }
    },
    [assets, handleClose, navigate, stopCamera],
  );

  const startCamera = async () => {
    if (cameraStarting || cameraActive) return;
    setCameraError(null);
    setScannedResult(null);
    handledScanRef.current = false;
    setCameraStarting(true);

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode(READER_ELEMENT_ID);
      scannerRef.current = instance;

      await instance.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const size = Math.min(220, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72));
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          if (handledScanRef.current) return;
          resolveAndNavigate(decodedText);
        },
        () => {
          // Per-frame decode miss is expected
        },
      );

      setCameraActive(true);
    } catch (err) {
      await stopCamera();
      const message =
        err instanceof Error
          ? err.message
          : 'Camera access was denied or unavailable on this device.';
      setCameraError(message);
    } finally {
      setCameraStarting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resolveAndNavigate(skuInput);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="QR & SKU Asset Scanner" size="md">
      <div className="space-y-5">
        <div className="border-edge-strong bg-surface-field relative overflow-hidden rounded-2xl border p-3">
          <div
            id={READER_ELEMENT_ID}
            className={`mx-auto w-full overflow-hidden rounded-xl ${
              cameraActive || cameraStarting ? 'min-h-60 bg-black' : 'hidden'
            }`}
          />

          {!cameraActive && !cameraStarting && (
            <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-4 text-center">
              <div className="bg-brand-tint text-brand flex h-14 w-14 items-center justify-center rounded-2xl">
                <QrCode className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <p className="text-ink text-sm font-bold">Scan Asset QR Label</p>
                <p className="text-ink-muted text-xs">
                  Use your device camera or type the SKU / asset ID below.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<Camera className="h-4 w-4" />}
                onClick={() => {
                  void startCamera();
                }}
              >
                Start Camera
              </Button>
            </div>
          )}

          {cameraActive && (
            <div className="mt-2.5 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<CameraOff className="h-4 w-4" />}
                onClick={() => {
                  void stopCamera();
                }}
              >
                Stop Camera
              </Button>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{cameraError} You can still look up the asset manually below.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Manual SKU / Asset ID lookup"
            required
            value={skuInput}
            onChange={(e) => setSkuInput(e.target.value)}
            placeholder="e.g. CAM-A74-001"
          />

          {scannedResult && (
            <div
              className={`flex items-center gap-2 rounded-xl p-3 text-xs font-semibold ${
                scannedResult.type === 'success'
                  ? 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {scannedResult.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              )}
              <span className="min-w-0 break-words">{scannedResult.message}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Find Asset
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
