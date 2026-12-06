import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit } from '@/lib/security/rateLimit';
import {
  extractSupabaseStoragePath,
  getSupabaseAdminClient,
  getSupabaseBucketName,
  isSupabaseAdminConfigured,
} from '@/lib/supabase/config';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  getImageExtension,
  MAX_IMAGE_BYTES,
} from '@/lib/supabase/storage';

const ALLOWED_FOLDERS = new Set(['products']);

function sanitizeSlugSegment(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || 'harvest';
}

/**
 * Inspects file magic bytes so spoofed Content-Type headers (.svg/.html/.js disguised as image/webp)
 * are rejected at the server boundary.
 */
function hasValidImageMagicBytes(buf: Buffer, declaredMime: string): boolean {
  const mime = declaredMime.toLowerCase();
  if (mime === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'image/avif') {
    return (
      buf.length >= 12 &&
      buf.subarray(4, 8).toString('ascii') === 'ftyp' &&
      (buf.subarray(8, 12).toString('ascii') === 'avif' ||
        buf.subarray(8, 12).toString('ascii') === 'avis')
    );
  }
  return false;
}

export async function GET(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  return NextResponse.json({
    configured: isSupabaseAdminConfigured(),
    bucket: getSupabaseBucketName(),
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const rl = await checkRateLimit(`upload:${authResult.uid}`, {
    id: 'admin_upload',
    limit: 30,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Storage service is temporarily unavailable.');
  }

  try {
    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const folderEntry = String(formData.get('folder') ?? 'products').trim().toLowerCase();
    const slugEntry = String(formData.get('slug') ?? '').trim();

    if (!(fileEntry instanceof File)) {
      return safeJsonError(400, 'No image file was provided.');
    }

    if (!ALLOWED_FOLDERS.has(folderEntry)) {
      return safeJsonError(400, 'Invalid storage folder.');
    }

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        fileEntry.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      return safeJsonError(
        400,
        'Unsupported image format. Allowed formats: WebP, JPG, PNG, AVIF.'
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_IMAGE_BYTES) {
      return safeJsonError(400, 'Image file must be non-empty and 5 MB or smaller.');
    }

    const ext = getImageExtension(fileEntry.type);
    if (!ext) {
      return safeJsonError(400, 'Unable to determine image file extension.');
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    if (!hasValidImageMagicBytes(fileBuffer, fileEntry.type)) {
      return safeJsonError(
        400,
        'File contents do not match the declared image format.'
      );
    }

    const baseName = sanitizeSlugSegment(slugEntry || fileEntry.name.replace(/\.[^.]+$/, ''));
    const uniqueUuid = crypto.randomUUID();
    const storagePath = `${folderEntry}/${baseName}-${uniqueUuid}.${ext}`;
    const bucket = getSupabaseBucketName();

    const uploadOptions = {
      contentType: fileEntry.type,
      cacheControl: '31536000',
      upsert: false,
    };

    let { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, fileBuffer, uploadOptions);

    if (uploadError && /bucket.*not found/i.test(uploadError.message)) {
      const { error: bucketError } = await supabase.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: MAX_IMAGE_BYTES,
        allowedMimeTypes: [...ALLOWED_IMAGE_MIME_TYPES],
      });
      if (!bucketError || /already exists/i.test(bucketError.message)) {
        const retry = await supabase.storage
          .from(bucket)
          .upload(storagePath, fileBuffer, uploadOptions);
        uploadError = retry.error;
      }
    }

    if (uploadError) {
      return safeJsonError(500, 'Unable to upload image to storage.', uploadError);
    }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);

    return NextResponse.json(
      {
        ok: true,
        bucket,
        path: storagePath,
        publicUrl: urlData.publicUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    return safeJsonError(400, 'Invalid multipart upload request.', err);
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Storage service is temporarily unavailable.');
  }

  try {
    const body = (await request.json()) as { pathOrUrl?: string };
    const bucket = getSupabaseBucketName();
    const storagePath = extractSupabaseStoragePath(String(body?.pathOrUrl ?? ''), bucket);

    if (!storagePath || !storagePath.startsWith('products/')) {
      return safeJsonError(400, 'Invalid Supabase Storage product image path.');
    }

    const { error } = await supabase.storage.from(bucket).remove([storagePath]);
    if (error) {
      return safeJsonError(500, 'Unable to delete image from storage.', error);
    }

    return NextResponse.json({ ok: true, path: storagePath });
  } catch (err) {
    return safeJsonError(400, 'Invalid delete request payload.', err);
  }
}
