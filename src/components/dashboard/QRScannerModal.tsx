import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, QrCode, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Modal } from '@/components/ui';
import { getAssetDetailsRoute } from '@/constants';
import type { Asset } from '@/types';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: Asset[];
}

export function QRScannerModal({ isOpen, onClose, assets }: QRScannerModalProps) {
  const navigate = useNavigate();
  const [skuInput, setSkuInput] = useState('');
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClose = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setScannedResult(null);
    setSkuInput('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const query = skuInput.trim().toLowerCase();
    if (!query) return;

    const match = assets.find((a) => a.sku.toLowerCase() === query || a.id.toLowerCase() === query);

    if (match) {
      setScannedResult(`Found Asset: ${match.name} (${match.id})`);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        handleClose();
        navigate(getAssetDetailsRoute(match.id));
      }, 1500);
    } else {
      setScannedResult('No asset found with that SKU or Serial Number.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="QR Code Scanner Simulator" size="md">
      <div className="space-y-6">
        <div className="border-edge-strong bg-surface-field relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-xl border-4 border-dashed p-8 text-center">
          <QrCode className="text-brand/60 dark:text-brand-accent/70 mb-2 h-16 w-16 animate-pulse" />
          <p className="text-ink-muted text-xs font-medium">Position asset code inside framework</p>
          <div className="border-brand absolute top-0 left-0 h-4 w-4 border-t-4 border-l-4" />
          <div className="border-brand absolute top-0 right-0 h-4 w-4 border-t-4 border-r-4" />
          <div className="border-brand absolute bottom-0 left-0 h-4 w-4 border-b-4 border-l-4" />
          <div className="border-brand absolute right-0 bottom-0 h-4 w-4 border-r-4 border-b-4" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Simulate scan by entering Asset SKU / ID:"
            required
            value={skuInput}
            onChange={(e) => setSkuInput(e.target.value)}
            placeholder="e.g. CAM-7829 or CAM-A74-001"
          />

          {scannedResult && (
            <div
              className={`flex items-center gap-2 rounded-xl p-3 text-xs font-semibold ${
                scannedResult.startsWith('Found')
                  ? 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {scannedResult.startsWith('Found') ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {scannedResult}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simulate Scan
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
