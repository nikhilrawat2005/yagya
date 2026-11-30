import { NextResponse } from 'next/server';
import { products as baselineProducts } from '@/data/products';
import { getSupabaseAdminClient, getSupabaseClient } from '@/lib/supabase/config';
import { mergeCatalog, productRowToProduct, type ProductRow } from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = getSupabaseAdminClient() ?? getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, source: 'baseline', products: baselineProducts });
  }

  try {
    const { data, error } = await supabase.from('products').select('*');
    if (error || !data) {
      return NextResponse.json({ ok: true, source: 'baseline', products: baselineProducts });
    }

    const remote = (data as ProductRow[]).map(productRowToProduct);
    return NextResponse.json({
      ok: true,
      source: 'supabase',
      products: mergeCatalog(remote),
    });
  } catch {
    return NextResponse.json({ ok: true, source: 'baseline', products: baselineProducts });
  }
}
