import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import type { Product } from '@/data/products';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import {
  normalizeProduct,
  productRowToProduct,
  productToProductRow,
  type ProductRow,
} from '@/lib/supabase/mappers';
import { adminProductSchema, zodErrorsToRecord } from '@/lib/validation/schemas';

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
    const rawBody = sanitizeNoSqlKeys(await request.json()) as { product?: unknown };
    const parsed = adminProductSchema.safeParse(rawBody?.product);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Invalid product payload.',
        },
        { status: 400 }
      );
    }

    const normalized = normalizeProduct(parsed.data as Product);
    const row = productToProductRow(normalized);

    const { data, error } = await supabase
      .from('products')
      .upsert(row, { onConflict: 'id' })
      .select('*')
      .single();

    if (error || !data) {
      return safeJsonError(500, 'Unable to save product to Supabase.', error);
    }

    revalidatePath('/');
    revalidatePath('/shop');
    revalidatePath(`/product/${normalized.slug}`);

    return NextResponse.json({
      ok: true,
      product: productRowToProduct(data as ProductRow),
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid product request payload.', err);
  }
}
