import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT_DIR = process.cwd();
const ASSET_SUBDIRS = ['brand', 'backgrounds', 'products'];
const EXT_TO_MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.avif': 'image/avif',
};

function loadEnvLocal() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (!fs.existsSync(envPath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(envPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const idx = line.indexOf('=');
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      })
  );
}

function collectImageFiles(dirPath, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectImageFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ext in EXT_TO_MIME) {
        out.push(full);
      }
    }
  }
  return out;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'yagya-media').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const files = [];
  for (const sub of ASSET_SUBDIRS) {
    collectImageFiles(path.join(ROOT_DIR, 'public', 'assets', sub), files);
  }

  console.log(`Found ${files.length} image asset(s) to sync to bucket "${bucket}"...`);

  let uploadedCount = 0;
  for (const filePath of files) {
    const relFromPublic = path
      .relative(path.join(ROOT_DIR, 'public'), filePath)
      .replace(/\\/g, '/');
    const ext = path.extname(filePath).toLowerCase();
    const contentType = EXT_TO_MIME[ext];
    const buffer = fs.readFileSync(filePath);

    const { error } = await supabase.storage.from(bucket).upload(relFromPublic, buffer, {
      contentType,
      cacheControl: '31536000',
      upsert: true,
    });

    if (error) {
      console.error(`Failed uploading ${relFromPublic}:`, error.message);
      process.exit(1);
    }
    uploadedCount += 1;
  }

  console.log(`Uploaded/synced ${uploadedCount} image(s) to Supabase Storage.`);

  // Update any /assets/... image paths in public.products to full Supabase Storage public URLs
  const { data: rows, error: fetchErr } = await supabase
    .from('products')
    .select('id, images');

  if (fetchErr) {
    console.error('Could not read products table:', fetchErr.message);
    process.exit(1);
  }

  let updatedProducts = 0;
  for (const row of rows || []) {
    if (!Array.isArray(row.images)) continue;
    let changed = false;
    const nextImages = row.images.map((img) => {
      if (img && typeof img.src === 'string' && img.src.startsWith('/assets/')) {
        changed = true;
        return {
          ...img,
          src: `${supabaseUrl}/storage/v1/object/public/${bucket}${img.src}`,
        };
      }
      return img;
    });

    if (changed) {
      const { error: updErr } = await supabase
        .from('products')
        .update({ images: nextImages, updated_at: new Date().toISOString() })
        .eq('id', row.id);
      if (updErr) {
        console.error(`Failed updating images for product ${row.id}:`, updErr.message);
        process.exit(1);
      }
      updatedProducts += 1;
    }
  }

  console.log(`Updated image URLs in ${updatedProducts} Supabase product row(s).`);

  // Verify sample public URLs across brand, backgrounds, and products
  const samplePaths = [
    'assets/brand/logo-primary.png',
    'assets/backgrounds/home/home-bg-01-navy-blueberries.webp',
    'assets/products/berries/sea-buckthorn.webp',
  ];
  for (const p of samplePaths) {
    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${p}`;
    const res = await fetch(publicUrl);
    if (!res.ok) {
      console.error(`Verification fetch failed for ${publicUrl}: HTTP ${res.status}`);
      process.exit(1);
    }
    console.log(`Verified HTTP ${res.status}: ${publicUrl}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
