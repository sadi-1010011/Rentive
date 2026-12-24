import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import { assetsApi } from '@/api';
import { Button, Modal } from '@/components/ui';
import { DEFAULT_ASSET_IMAGE, DEFAULT_REPLACEMENT_MULTIPLIER } from '@/constants';
import { toast } from '@/hooks/useToast';
import type { Category } from '@/types';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries';

interface ParsedRow {
  line: number;
  name: string;
  sku: string;
  category: string;
  dailyRate: number;
  replacementValue: number;
  error?: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function downloadTemplate() {
  const csv = [
    'name,sku,category,daily_rate,replacement_value',
    'Sony A7 IV Kit,CAM-A74-001,Cameras,2200,220000',
    'DJI Mavic 3 Pro,DRN-M3P-002,Drones,3500,190000',
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rentive-assets-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  existingSkus: Set<string>;
}

export function CsvImportModal({
  isOpen,
  onClose,
  categories,
  existingSkus,
}: CsvImportModalProps) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const handleClose = () => {
    setRows([]);
    setProgress(null);
    setImporting(false);
    onClose();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      toast.error('CSV must include a header row and at least one asset row.');
      return;
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idxName = headers.indexOf('name');
    const idxSku = headers.indexOf('sku');
    const idxCategory = headers.indexOf('category');
    const idxRate = headers.indexOf('daily_rate');
    const idxReplacement = headers.indexOf('replacement_value');

    if (idxName === -1 || idxSku === -1 || idxRate === -1) {
      toast.error('Required CSV columns: name, sku, daily_rate.');
      return;
    }

    const seenSkus = new Set<string>();
    const parsed: ParsedRow[] = lines.slice(1).map((line, i) => {
      const cols = parseCsvLine(line);
      const name = cols[idxName] || '';
      const sku = cols[idxSku] || '';
      const category = idxCategory >= 0 ? cols[idxCategory] || '' : '';
      const dailyRate = Number(cols[idxRate]);
      const replacementRaw = idxReplacement >= 0 ? Number(cols[idxReplacement]) : NaN;
      const replacementValue =
        Number.isFinite(replacementRaw) && replacementRaw >= 0
          ? replacementRaw
          : (Number.isFinite(dailyRate) ? dailyRate : 0) * DEFAULT_REPLACEMENT_MULTIPLIER;

      let error: string | undefined;
      if (!name) error = 'Missing name';
      else if (!sku) error = 'Missing SKU';
      else if (!Number.isFinite(dailyRate) || dailyRate <= 0) error = 'Invalid daily_rate';
      else if (existingSkus.has(sku.toLowerCase())) error = 'SKU already exists';
      else if (seenSkus.has(sku.toLowerCase())) error = 'Duplicate SKU in CSV';

      if (sku) seenSkus.add(sku.toLowerCase());

      return { line: i + 2, name, sku, category, dailyRate, replacementValue, error };
    });

    setRows(parsed);
    if (fileRef.current) fileRef.current.value = '';
  };

  const validRows = rows.filter((r) => !r.error);
  const errorCount = rows.length - validRows.length;

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setProgress({ done: 0, total: validRows.length });

    let successCount = 0;
    for (let i = 0; i < validRows.length; i += 1) {
      const row = validRows[i];
      const matchedCat = categories.find(
        (c) => c.title.toLowerCase() === row.category.toLowerCase(),
      );
      try {
        await assetsApi.create({
          name: row.name,
          sku: row.sku,
          category_id: matchedCat?.id || '',
          daily_rate: row.dailyRate,
          replacement_value: row.replacementValue,
          image_url: DEFAULT_ASSET_IMAGE,
        });
        successCount += 1;
      } catch {
        // Continue importing remaining rows
      }
      setProgress({ done: i + 1, total: validRows.length });
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.assets });
    await queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    toast.success(`Imported ${successCount} of ${validRows.length} assets!`);
    setImporting(false);
    handleClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Import Assets (CSV)"
      subtitle="Upload dozens or hundreds of rental items in one go."
      size="lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={downloadTemplate}
            className="text-brand hover:underline inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" />
            Download sample CSV template
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFile}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Upload className="h-3.5 w-3.5" />}
            onClick={() => fileRef.current?.click()}
          >
            Choose CSV File
          </Button>
        </div>

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {validRows.length} ready
              </span>
              {errorCount > 0 && (
                <span className="text-danger inline-flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errorCount} skipped
                </span>
              )}
            </div>

            <div className="border-edge max-h-60 overflow-auto rounded-xl border">
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead className="bg-surface-field text-ink-muted sticky top-0 border-b text-[10px] uppercase">
                  <tr>
                    <th className="px-3 py-2 whitespace-nowrap">Line</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Rate</th>
                    <th className="px-3 py-2 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-edge divide-y">
                  {rows.map((r) => (
                    <tr key={`${r.line}-${r.sku}`}>
                      <td className="text-ink-muted px-3 py-2 whitespace-nowrap tabular-nums">
                        {r.line}
                      </td>
                      <td className="text-ink px-3 py-2 font-medium">{r.name || '—'}</td>
                      <td className="text-ink-secondary px-3 py-2 font-mono">{r.sku || '—'}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {Number.isFinite(r.dailyRate) ? r.dailyRate : '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {r.error ? (
                          <span className="text-danger font-semibold">{r.error}</span>
                        ) : (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {progress && (
          <div className="space-y-1.5">
            <div className="bg-surface-subtle h-2 overflow-hidden rounded-full">
              <div
                className="bg-brand h-full transition-all"
                style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
              />
            </div>
            <p className="text-ink-muted text-center text-[11px] tabular-nums">
              Importing {progress.done} / {progress.total}...
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={importing}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={importing}
            disabled={validRows.length === 0}
            onClick={handleImport}
          >
            Import {validRows.length} Asset{validRows.length === 1 ? '' : 's'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
