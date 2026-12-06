import { NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/auth/roles.server';
import { verifyFirebaseUserRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { orderRowToStoredOrder, type OrderRow } from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

/**
 * Single-order endpoint with strict IDOR / ownership enforcement.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const { orderId } = await context.params;
  if (!orderId || !/^YAG-[A-Z0-9-]{4,32}$/i.test(orderId.trim())) {
    return safeJsonError(400, 'Invalid order identifier.');
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Order service is temporarily unavailable.');
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      'order_id, tracking_number, user_id, customer_name, email, phone, address, city, pincode, state, payment_method, items, total_inr, status, created_at'
    )
    .eq('order_id', orderId.trim())
    .maybeSingle();

  if (error) {
    return safeJsonError(500, 'Unable to load order details.', error);
  }

  if (!data) {
    return safeJsonError(404, 'Order not found.');
  }

  const row = data as OrderRow;
  const isOwner = Boolean(row.user_id && row.user_id === authResult.uid);
  const isAdmin = isAdminEmail(authResult.email);

  if (!isOwner && !isAdmin) {
    return safeJsonError(403, 'You are not authorized to view this order.');
  }

  return NextResponse.json({
    ok: true,
    order: orderRowToStoredOrder(row),
  });
}
