import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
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

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(docObj) {
  if (!docObj?.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docObj.fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const firebaseProjectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const firebaseApiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (firebaseProjectId && firebaseApiKey) {
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/products?pageSize=100&key=${firebaseApiKey}`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      const docs = (json.documents || []).map(decodeFirestoreDoc).filter((d) => d?.id && d?.slug);
      if (docs.length > 0) {
        const rows = docs.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          category: p.category || 'Seeds & Grains',
          category_slug: p.categorySlug || 'seeds-and-grains',
          short_description: p.shortDescription || '',
          description: p.description || '',
          provenance: p.provenance ?? null,
          origin: p.origin ?? null,
          images: Array.isArray(p.images) ? p.images : [],
          variants: Array.isArray(p.variants) ? p.variants : [],
          badges: Array.isArray(p.badges) ? p.badges : [],
          zero_added_sugar: Boolean(p.zeroAddedSugar),
          needs_fssai_review: Boolean(p.needsFssaiReview),
          coming_soon: Boolean(p.comingSoon),
          rating: p.rating ?? null,
          review_count: p.reviewCount ?? null,
          serving_size: p.servingSize ?? null,
          nutrition_facts: Array.isArray(p.nutritionFacts) ? p.nutritionFacts : null,
          nutrition_footnote: p.nutritionFootnote ?? null,
          ingredients: p.ingredients ?? null,
          allergen_advice: p.allergenAdvice ?? null,
          how_to_use: Array.isArray(p.howToUse) ? p.howToUse : null,
          storage: p.storage ?? null,
          tags: Array.isArray(p.tags) ? p.tags : [],
          is_featured: Boolean(p.isFeatured),
          is_bestseller: Boolean(p.isBestseller),
          related_slugs: Array.isArray(p.relatedSlugs) ? p.relatedSlugs : [],
          updated_at: new Date().toISOString(),
        }));

        const { error } = await supabase.from('products').upsert(rows, { onConflict: 'id' });
        if (error) {
          console.error('Supabase products upsert error:', error.message);
          console.error('Make sure you have executed supabase/database-setup.sql in Supabase SQL Editor first.');
          process.exit(1);
        }
        console.log(`Transferred ${rows.length} product(s) from Firestore to Supabase.`);
      } else {
        console.log('No Firestore products found to transfer.');
      }
    } else {
      console.warn('Firestore products fetch skipped (status ' + res.status + ').');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
