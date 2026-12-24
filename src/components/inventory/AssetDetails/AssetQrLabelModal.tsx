import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { Button, Modal } from '@/components/ui';
import { getAssetDetailsRoute } from '@/constants';
import { formatCurrency } from '@/lib/utils';
import type { Asset } from '@/types';

interface AssetQrLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset;
  businessName: string;
  currencySymbol: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function AssetQrLabelModal({
  isOpen,
  onClose,
  asset,
  businessName,
  currencySymbol,
}: AssetQrLabelModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const assetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${getAssetDetailsRoute(asset.id)}`
      : getAssetDetailsRoute(asset.id);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(assetUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#1a1c1a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, assetUrl]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr-${asset.sku.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    a.click();
  };

  const handlePrint = () => {
    if (!dataUrl) return;
    const printWin = window.open('', '_blank', 'width=420,height=520');
    if (!printWin) return;
    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>QR Label - ${escapeHtml(asset.sku)}</title>
  <style>
    body { margin: 0; padding: 24px; font-family: system-ui, -apple-system, sans-serif; display: flex; justify-content: center; background: #fff; color: #1a1c1a; }
    .label { width: 280px; border: 2px solid #1a1c1a; border-radius: 14px; padding: 18px; text-align: center; }
    .biz { font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #735c00; margin-bottom: 8px; }
    .qr { width: 190px; height: 190px; display: block; margin: 0 auto 10px; }
    .name { font-size: 15px; font-weight: 800; margin: 0 0 4px; }
    .sku { font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; color: #5f5e5e; margin: 0 0 6px; }
    .rate { font-size: 11px; color: #7f7663; margin: 0; }
    @media print { body { padding: 8px; } }
  </style>
</head>
<body>
  <div class="label">
    <div class="biz">${escapeHtml(businessName || 'Rentive')}</div>
    <img class="qr" src="${dataUrl}" alt="${escapeHtml(asset.sku)}" />
    <p class="name">${escapeHtml(asset.name)}</p>
    <p class="sku">${escapeHtml(asset.sku)}</p>
    <p class="rate">${escapeHtml(`${formatCurrency(asset.rate, currencySymbol)}/day`)}</p>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
    printWin.document.close();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Printable Asset QR Label"
      subtitle={`Sticker label for ${asset.sku}`}
      size="sm"
    >
      <div className="space-y-5">
        <div className="mx-auto max-w-[260px] rounded-2xl border-2 border-[#1a1c1a] bg-white p-5 text-center text-[#1a1c1a] shadow-sm">
          <p className="mb-2 truncate text-[10px] font-extrabold tracking-[0.14em] text-[#735c00] uppercase">
            {businessName || 'Rentive'}
          </p>
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code for ${asset.name}`}
              className="mx-auto mb-2.5 h-44 w-44"
            />
          ) : (
            <div className="mx-auto mb-2.5 h-44 w-44 animate-pulse rounded-xl bg-gray-100" />
          )}
          <p className="truncate text-sm font-bold">{asset.name}</p>
          <p className="font-mono text-xs font-semibold break-all text-gray-500">{asset.sku}</p>
          <p className="mt-1 text-[11px] text-gray-500 tabular-nums">
            {formatCurrency(asset.rate, currencySymbol)}/day
          </p>
        </div>

        <p className="text-ink-muted text-center text-[11px]">
          Scanning this sticker with Rentive&apos;s camera scanner jumps straight to this asset.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1"
            icon={<Download className="h-4 w-4" />}
            disabled={!dataUrl}
            onClick={handleDownload}
          >
            Download PNG
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="flex-1"
            icon={<Printer className="h-4 w-4" />}
            disabled={!dataUrl}
            onClick={handlePrint}
          >
            Print Label
          </Button>
        </div>
      </div>
    </Modal>
  );
}
