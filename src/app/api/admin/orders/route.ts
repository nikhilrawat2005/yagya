import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { orderRowToStoredOrder, type OrderRow } from '@/lib/supabase/mappers';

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
