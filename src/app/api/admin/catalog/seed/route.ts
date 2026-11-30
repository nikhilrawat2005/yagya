import { NextResponse } from 'next/server';
import { products as baselineProducts } from '@/data/products';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { productToProductRow } from '@/lib/supabase/mappers';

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
    const { data: existingRows, error: fetchError } = await supabase
      .from('products')
      .select('id');

    if (fetchError) {
      return NextResponse.json(
        { ok: false, message: fetchError.message },
        { status: 500 }
      );
    }

    const existingIds = new Set((existingRows || []).map((r: { id: string }) => r.id));
    const missingRows = baselineProducts
      .filter((prod) => !existingIds.has(prod.id))
      .map((prod) => productToProductRow(prod));

    if (missingRows.length > 0) {
      const { error: insertError } = await supabase
        .from('products')
        .insert(missingRows);

      if (insertError) {
        return NextResponse.json(
          { ok: false, message: insertError.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      seededCount: missingRows.length,
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Unable to seed baseline catalog to Supabase.' },
      { status: 500 }
    );
  }
}
