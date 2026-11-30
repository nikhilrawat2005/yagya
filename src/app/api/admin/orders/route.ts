import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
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
    return NextResponse.json(
      { ok: false, message: 'Supabase database is not configured yet.' },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { ok: false, message: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    orders: ((data || []) as OrderRow[]).map(orderRowToStoredOrder),
  });
}
