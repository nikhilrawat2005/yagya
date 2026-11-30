import { NextResponse } from 'next/server';
import type { Product } from '@/data/products';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import {
  normalizeProduct,
  productRowToProduct,
  productToProductRow,
  type ProductRow,
} from '@/lib/supabase/mappers';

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
      { ok: false, message: 'Supabase database is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { product?: Product };
    if (!body?.product || !body.product.id || !body.product.slug || !body.product.name) {
      return NextResponse.json(
        { ok: false, message: 'Valid product payload with id, slug, and name is required.' },
        { status: 400 }
      );
    }

    const normalized = normalizeProduct(body.product);
    const row = productToProductRow(normalized);

    const { data, error } = await supabase
      .from('products')
      .upsert(row, { onConflict: 'id' })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || 'Unable to save product to Supabase.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      product: productRowToProduct(data as ProductRow),
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid product request payload.' },
      { status: 400 }
    );
  }
}
