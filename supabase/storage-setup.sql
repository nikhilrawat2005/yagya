-- Run this in Supabase Dashboard -> SQL Editor to create the public product media bucket.
-- Writes are handled server-side by Next.js (/api/storage/upload) using SUPABASE_SERVICE_ROLE_KEY
-- after verifying the admin's Firebase Auth token, so no public insert/update/delete policies are needed.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'yagya-media',
  'yagya-media',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public buckets serve /storage/v1/object/public/yagya-media/... URLs automatically
-- without needing a broad SELECT policy on storage.objects (which would allow listing all files).
DROP POLICY IF EXISTS "Public read yagya-media" ON storage.objects;
