import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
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

export async function GET() {
  return NextResponse.json({
    configured: isSupabaseAdminConfigured(),
    bucket: getSupabaseBucketName(),
  });
}

export async function POST(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        message:
          'Supabase Storage is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const folderEntry = String(formData.get('folder') ?? 'products').trim().toLowerCase();
    const slugEntry = String(formData.get('slug') ?? '').trim();

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { ok: false, message: 'No image file was provided.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_FOLDERS.has(folderEntry)) {
      return NextResponse.json(
        { ok: false, message: 'Invalid storage folder.' },
        { status: 400 }
      );
    }

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        fileEntry.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Unsupported image format. Allowed formats: WebP, JPG, PNG, AVIF.',
        },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Image file must be non-empty and 5 MB or smaller.',
        },
        { status: 400 }
      );
    }

    const ext = getImageExtension(fileEntry.type);
    if (!ext) {
      return NextResponse.json(
        { ok: false, message: 'Unable to determine image file extension.' },
        { status: 400 }
      );
    }

    const baseName = sanitizeSlugSegment(slugEntry || fileEntry.name.replace(/\.[^.]+$/, ''));
    const uniqueId = crypto.randomBytes(4).toString('hex');
    const storagePath = `${folderEntry}/${baseName}-${Date.now()}-${uniqueId}.${ext}`;
    const bucket = getSupabaseBucketName();

    const arrayBuffer = await fileEntry.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const uploadOptions = {
      contentType: fileEntry.type,
      cacheControl: '31536000',
      upsert: false,
    };

    let { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, fileBuffer, uploadOptions);

    // Auto-provision the public product media bucket if it has not been created yet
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
      return NextResponse.json(
        { ok: false, message: uploadError.message },
        { status: 500 }
      );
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
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid multipart upload request.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: 'Supabase Storage is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { pathOrUrl?: string };
    const bucket = getSupabaseBucketName();
    const storagePath = extractSupabaseStoragePath(String(body?.pathOrUrl ?? ''), bucket);

    if (!storagePath || !storagePath.startsWith('products/')) {
      return NextResponse.json(
        { ok: false, message: 'Invalid Supabase Storage product image path.' },
        { status: 400 }
      );
    }

    const { error } = await supabase.storage.from(bucket).remove([storagePath]);
    if (error) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, path: storagePath });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid delete request payload.' },
      { status: 400 }
    );
  }
}
