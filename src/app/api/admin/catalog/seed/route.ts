import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { products as baselineProducts } from '@/data/products';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { productToProductRow } from '@/lib/supabase/mappers';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Database service is temporarily unavailable.');
  }

  try {
    const { data: existingRows, error: fetchError } = await supabase
      .from('products')
      .select('id');

    if (fetchError) {
      return safeJsonError(500, 'Unable to check existing catalog rows.', fetchError);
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
        return safeJsonError(500, 'Unable to insert baseline catalog rows.', insertError);
      }
    }

    revalidatePath('/');
    revalidatePath('/shop');

    return NextResponse.json({
      ok: true,
      seededCount: missingRows.length,
    });
  } catch (err) {
    return safeJsonError(500, 'Unable to seed baseline catalog to Supabase.', err);
  }
}
