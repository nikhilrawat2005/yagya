import { NextResponse } from 'next/server';
import { verifyFirebaseUserRequest } from '@/lib/firebase/verifyToken';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import type { StoredOrder } from '@/lib/supabase/mappers';

export async function POST(request: Request) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: 'Supabase database is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { order?: StoredOrder };
    const order = body?.order;

    if (
      !order ||
      !order.orderId ||
      !order.trackingNumber ||
      !order.customerName ||
      !order.email ||
      !Array.isArray(order.items) ||
      order.items.length === 0
    ) {
      return NextResponse.json(
        { ok: false, message: 'Invalid order payload.' },
        { status: 400 }
      );
    }

    let verifiedUid: string | null = order.userId || null;
    if (request.headers.get('authorization')) {
      const userAuth = await verifyFirebaseUserRequest(request);
      if (userAuth.ok) {
        verifiedUid = userAuth.uid;
      }
    }

    const { error } = await supabase.rpc('place_order_and_subtract_stock', {
      p_order_id: order.orderId,
      p_tracking_number: order.trackingNumber,
      p_user_id: verifiedUid,
      p_customer_name: order.customerName,
      p_email: order.email,
      p_phone: order.phone,
      p_address: order.address,
      p_city: order.city,
      p_pincode: order.pincode,
      p_state: order.state,
      p_payment_method: order.paymentMethod,
      p_items: order.items,
      p_total_inr: order.totalInr,
      p_status: order.status || 'confirmed',
      p_created_at: order.createdAt || new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, orderId: order.orderId }, { status: 201 });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid order request payload.' },
      { status: 400 }
    );
  }
}
