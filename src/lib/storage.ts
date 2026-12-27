import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';
import { supabase } from '@/lib/supabase';

export type StorageBucket = 'assets' | 'categories' | 'avatars' | 'customer-documents';

const MAX_BYTES: Record<StorageBucket, number> = {
  assets: 5 * 1024 * 1024,
  categories: 5 * 1024 * 1024,
  avatars: 5 * 1024 * 1024,
  'customer-documents': 10 * 1024 * 1024,
};

const ALLOWED_TYPES: Record<StorageBucket, string[]> = {
  assets: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  categories: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  avatars: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  'customer-documents': ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
};

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9.\-_]/g, '-').slice(-64);
}

const PRIVATE_DOC_ALLOWED_EXT_REGEX = /\.(jpe?g|png|webp|pdf)$/i;

/**
 * Returns true strictly for tenant-scoped private storage file paths returned by
 * uploadTenantFile('customer-documents', file). Rejects any external URL string.
 */
export function isValidPrivateDocumentPath(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(https?|data|javascript|file|blob):/i.test(trimmed) || trimmed.includes('://')) {
    return false;
  }
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('?') || trimmed.includes('#')) {
    return false;
  }
  const parts = trimmed.split('/');
  return parts.length === 2 && Boolean(parts[0]) && PRIVATE_DOC_ALLOWED_EXT_REGEX.test(parts[1]);
}

/**
 * Extracts a clean display name from a stored private document path.
 */
export function getPrivateDocumentDisplayName(storagePath: string): string {
  const base = storagePath.split('/').pop() || storagePath;
  return base.replace(/^\d{10,}-/, '');
}

/**
 * Validates and uploads a file into the current user's isolated `<auth.uid()>/` folder
 * inside the target Supabase Storage bucket.
 *
 * Returns a public URL for public catalog/avatar buckets, or the storage path for private buckets.
 */
export async function uploadTenantFile(bucket: StorageBucket, file: File): Promise<string> {
  if (isDemoSessionActive()) {
    throw new Error(DEMO_READ_ONLY_MESSAGE);
  }

  const maxSize = MAX_BYTES[bucket];
  if (file.size > maxSize) {
    throw new Error(`File exceeds maximum size of ${Math.round(maxSize / (1024 * 1024))} MB.`);
  }

  const allowed = ALLOWED_TYPES[bucket];
  if (!allowed.includes(file.type)) {
    throw new Error(
      bucket === 'customer-documents'
        ? 'Only JPEG, PNG, WebP images or PDF files are allowed.'
        : 'Only JPEG, PNG, WebP, or GIF images are allowed.',
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('You must be signed in to upload files.');
  }

  const filePath = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;

  const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: true,
    contentType: file.type,
  });

  if (uploadError) {
    throw new Error(uploadError.message || 'Upload failed. Please ensure Storage buckets are configured.');
  }

  if (bucket === 'customer-documents') {
    return filePath;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}
