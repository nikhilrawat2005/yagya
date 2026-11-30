import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_STORAGE_BUCKET = 'yagya-media';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export function getSupabaseBucketName(): string {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET?.trim();
  return configured || DEFAULT_STORAGE_BUCKET;
}

export function isSupabaseAdminConfigured(): boolean {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  return Boolean(supabaseUrl && serviceRoleKey);
}

let cachedPublicClient: SupabaseClient | null = null;
let cachedAdminClient: SupabaseClient | null = null;

/**
 * Browser-safe Supabase client (uses public anon key).
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!cachedPublicClient) {
    cachedPublicClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedPublicClient;
}

/**
 * Server-only Supabase client with service role privileges for verified admin storage operations.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    return null;
  }
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdminClient;
}

/**
 * Checks whether a URL points to the configured Supabase Storage project and bucket.
 */
export function isSupabaseStorageUrl(url: string): boolean {
  if (!supabaseUrl || !url) return false;
  try {
    const parsedUrl = new URL(url);
    const parsedBase = new URL(supabaseUrl);
    const bucket = getSupabaseBucketName();
    return (
      parsedUrl.origin === parsedBase.origin &&
      parsedUrl.pathname.startsWith(`/storage/v1/object/public/${bucket}/`)
    );
  } catch {
    return false;
  }
}

/**
 * Extracts a safe relative object path inside the configured Supabase bucket from a path or public URL.
 */
export function extractSupabaseStoragePath(
  pathOrUrl: string,
  bucket = getSupabaseBucketName()
): string | null {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (!supabaseUrl) return null;
    try {
      const parsedUrl = new URL(trimmed);
      const parsedBase = new URL(supabaseUrl);
      const prefix = `/storage/v1/object/public/${bucket}/`;
      if (parsedUrl.origin !== parsedBase.origin || !parsedUrl.pathname.startsWith(prefix)) {
        return null;
      }
      candidate = decodeURIComponent(parsedUrl.pathname.slice(prefix.length));
    } catch {
      return null;
    }
  }

  const normalized = candidate.replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\\')) {
    return null;
  }
  return normalized;
}
