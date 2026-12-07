import { NextResponse } from 'next/server';
import { sendOrderConfirmationEmail } from '@/lib/email/mailer';
import { verifyRazorpayWebhookSignature } from '@/lib/payments/razorpay';
import { safeJsonError } from '@/lib/security/http';
import { fetchLiveCatalog } from '@/lib/supabase/catalog';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import type { StoredOrderItem } from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
        amount?: number;
        notes?: Record<string, string>;
      };
    };
  };
}

/**
 * Cryptographically verified Razorpay webhook handler.
 * Never trusts unverified client callbacks; requires RAZORPAY_WEBHOOK_SECRET HMAC-SHA256 verification.
 */
export async function POST(request: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
    return safeJsonError(503, 'Payment webhook is not configured.');
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature');

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return safeJsonError(401, 'Invalid webhook signature.');
  }

  try {
    const parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
    const event = parsed?.event || '';
    const paymentEntity = parsed?.payload?.payment?.entity;
    const noteOrderId = paymentEntity?.notes?.yagyaOrderId;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return safeJsonError(503, 'Database unavailable.');
    }

    // Look up matching order by notes.yagyaOrderId or razorpay_order_id
    let orderQuery = supabase
      .from('orders')
      .select(
        'order_id, tracking_number, customer_name, email, payment_method, items, total_inr, status, razorpay_order_id'
      );
    if (noteOrderId && /^YAG-[A-Z0-9-]{4,32}$/i.test(noteOrderId)) {
      orderQuery = orderQuery.eq('order_id', noteOrderId);
    } else if (razorpayOrderId) {
      orderQuery = orderQuery.eq('razorpay_order_id', razorpayOrderId);
    } else {
      return NextResponse.json({ ok: true });
    }

    const { data: orderRow } = await orderQuery.maybeSingle();
    if (!orderRow) {
      return NextResponse.json({ ok: true });
    }

    if (
      (event === 'payment.captured' || event === 'order.paid') &&
      razorpayPaymentId &&
      razorpayOrderId
    ) {
      const expectedPaise =
        orderRow.total_inr != null ? Math.round(Number(orderRow.total_inr) * 100) : null;
      if (
        expectedPaise !== null &&
        typeof paymentEntity?.amount === 'number' &&
        paymentEntity.amount !== expectedPaise
      ) {
        return safeJsonError(400, 'Captured amount does not match authoritative order total.');
      }

      const wasPending = orderRow.status === 'pending_payment';
      const { data: confirmed } = await supabase.rpc('confirm_paid_order_and_subtract_stock', {
        p_order_id: orderRow.order_id,
        p_razorpay_order_id: razorpayOrderId,
        p_razorpay_payment_id: razorpayPaymentId,
      });

      if (confirmed && wasPending) {
        const catalog = await fetchLiveCatalog().catch(() => []);
        const nameById = new Map(catalog.map((p) => [p.id, p.name]));
        const items = Array.isArray(orderRow.items) ? (orderRow.items as StoredOrderItem[]) : [];
        void sendOrderConfirmationEmail({
          orderId: orderRow.order_id,
          trackingNumber: orderRow.tracking_number,
          customerName: orderRow.customer_name,
          email: orderRow.email,
          paymentMethod: orderRow.payment_method,
          totalInr: orderRow.total_inr != null ? Number(orderRow.total_inr) : null,
          status: 'confirmed',
          itemsSummary: items.map((i) => ({
            label: `${nameById.get(i.productId) || i.productId} (${i.variantId})`,
            quantity: i.quantity,
            lineTotalInr: i.priceInr !== null ? i.priceInr * i.quantity : null,
          })),
        });
      }
    } else if (event === 'payment.failed' && orderRow.status === 'pending_payment') {
      await supabase
        .from('orders')
        .update({ status: 'failed' })
        .eq('order_id', orderRow.order_id)
        .eq('status', 'pending_payment');
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return safeJsonError(400, 'Malformed webhook payload.', err);
  }
}
