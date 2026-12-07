import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendOrderConfirmationEmail } from '@/lib/email/mailer';
import { verifyRazorpayPaymentSignature } from '@/lib/payments/razorpay';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { fetchLiveCatalog } from '@/lib/supabase/catalog';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import type { StoredOrderItem } from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

const verifySchema = z
  .object({
    orderId: z.string().trim().regex(/^YAG-[A-Z0-9-]{4,32}$/i),
    razorpayOrderId: z.string().trim().min(6).max(80),
    razorpayPaymentId: z.string().trim().min(6).max(80),
    razorpaySignature: z.string().trim().min(16).max(200),
  })
  .strict();

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`rzp-verify:${ip}`, {
    id: 'razorpay_verify',
    limit: 20,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Order verification service is temporarily unavailable.');
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = verifySchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeJsonError(400, 'Invalid payment verification payload.');
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

    const validSignature = verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });
    if (!validSignature) {
      return safeJsonError(401, 'Invalid Razorpay payment signature.');
    }

    const { data: orderRow, error: fetchError } = await supabase
      .from('orders')
      .select(
        'order_id, tracking_number, customer_name, email, payment_method, items, total_inr, status, razorpay_order_id'
      )
      .eq('order_id', orderId)
      .maybeSingle();

    if (fetchError || !orderRow) {
      return safeJsonError(404, 'Order not found.', fetchError);
    }

    if (orderRow.razorpay_order_id && orderRow.razorpay_order_id !== razorpayOrderId) {
      return safeJsonError(400, 'Payment order mismatch.');
    }

    const wasPending = orderRow.status === 'pending_payment';
    const { data: confirmed, error: rpcError } = await supabase.rpc(
      'confirm_paid_order_and_subtract_stock',
      {
        p_order_id: orderId,
        p_razorpay_order_id: razorpayOrderId,
        p_razorpay_payment_id: razorpayPaymentId,
      }
    );

    if (rpcError || !confirmed) {
      return safeJsonError(409, 'Order could not be confirmed.', rpcError);
    }

    if (wasPending) {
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

    return NextResponse.json({
      ok: true,
      orderId: orderRow.order_id,
      trackingNumber: orderRow.tracking_number,
      totalInr: orderRow.total_inr != null ? Number(orderRow.total_inr) : null,
      status: 'confirmed',
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid payment verification request.', err);
  }
}
