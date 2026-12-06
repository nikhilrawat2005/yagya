import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { orderRowToStoredOrder, type OrderRow } from '@/lib/supabase/mappers';

const updateOrderStatusSchema = z
  .object({
    orderId: z.string().trim().min(3).max(60),
    status: z.enum(['confirmed', 'packed', 'shipped', 'delivered', 'cancelled']),
  })
  .strict();

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Supabase database is not configured yet.');
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      'order_id, tracking_number, user_id, customer_name, email, phone, address, city, pincode, state, payment_method, items, total_inr, status, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    return safeJsonError(500, 'Unable to load orders right now.', error);
  }

  return NextResponse.json({
    ok: true,
    orders: ((data || []) as OrderRow[]).map(orderRowToStoredOrder),
  });
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Cross-origin request rejected.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Supabase database is not configured yet.');
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = updateOrderStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeJsonError(400, 'Invalid order status update payload.');
    }

    const { data, error } = await supabase
      .from('orders')
      .update({ status: parsed.data.status })
      .eq('order_id', parsed.data.orderId)
      .select(
        'order_id, tracking_number, user_id, customer_name, email, phone, address, city, pincode, state, payment_method, items, total_inr, status, created_at'
      )
      .maybeSingle();

    if (error) {
      return safeJsonError(500, 'Unable to update order status right now.', error);
    }
    if (!data) {
      return safeJsonError(404, 'Order not found.');
    }

    return NextResponse.json({
      ok: true,
      order: orderRowToStoredOrder(data as OrderRow),
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid request payload.', err);
  }
}
