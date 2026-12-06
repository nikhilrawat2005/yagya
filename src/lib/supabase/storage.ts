import { getFirebaseAuth } from '@/lib/firebase/config';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/avif',
] as const;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif',
};

export interface UploadImageResult {
  bucket: string;
  path: string;
  publicUrl: string;
}

export interface StorageStatusResult {
  configured: boolean;
  bucket: string;
}

export function getImageExtension(mimeType: string): string | null {
  return MIME_TO_EXTENSION[mimeType.toLowerCase()] ?? null;
}

export function validateClientImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return 'Unsupported file format. Please upload a WebP, JPG, PNG, or AVIF image.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image exceeds the 5 MB size limit. Please compress or resize it first.';
  }
  return null;
}

export async function fetchStorageStatus(
  firebaseIdToken?: string
): Promise<StorageStatusResult> {
  const token =
    firebaseIdToken ??
    (await getFirebaseAuth()?.currentUser?.getIdToken().catch(() => undefined));
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch('/api/storage/upload', {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    return { configured: false, bucket: 'yagya-media' };
  }
  return (await res.json()) as StorageStatusResult;
}

export async function uploadProductImage(
  file: File,
  firebaseIdToken: string,
  slug?: string
): Promise<UploadImageResult> {
  const validationError = validateClientImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', 'products');
  if (slug?.trim()) {
    formData.append('slug', slug.trim());
  }

  const res = await fetch('/api/storage/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: formData,
  });

  const data = (await res.json()) as {
    ok?: boolean;
    message?: string;
    bucket?: string;
    path?: string;
    publicUrl?: string;
  };

  if (!res.ok || !data.ok || !data.publicUrl || !data.path) {
    throw new Error(data.message || 'Unable to upload product image to Supabase Storage.');
  }

  return {
    bucket: data.bucket || 'yagya-media',
    path: data.path,
    publicUrl: data.publicUrl,
  };
}

export async function deleteProductImage(
  pathOrUrl: string,
  firebaseIdToken: string
): Promise<void> {
  const res = await fetch('/api/storage/upload', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ pathOrUrl }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message || 'Unable to remove image from Supabase Storage.');
  }
}
