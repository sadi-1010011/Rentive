import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { toast } from '@/hooks/useToast';
import { uploadTenantFile, type StorageBucket } from '@/lib/storage';

interface FileUploadButtonProps {
  bucket: StorageBucket;
  accept?: string;
  label?: string;
  onUploaded: (urlOrPath: string) => void;
  className?: string;
}

export function FileUploadButton({
  bucket,
  accept,
  label = 'Upload',
  onUploaded,
  className = '',
}: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const defaultAccept =
    bucket === 'customer-documents'
      ? 'image/jpeg,image/png,image/webp,application/pdf'
      : 'image/jpeg,image/png,image/webp,image/gif';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await uploadTenantFile(bucket, file);
      onUploaded(result);
      toast.success('File uploaded successfully!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload file.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept ?? defaultAccept}
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className={`border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Upload className="text-brand h-3.5 w-3.5" />
        )}
        <span>{uploading ? 'Uploading...' : label}</span>
      </button>
    </>
  );
}
