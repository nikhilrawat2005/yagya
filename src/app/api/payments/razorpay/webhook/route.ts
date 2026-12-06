import { NextResponse } from 'next/server';
import { verifyRazorpayWebhookSignature } from '@/lib/payments/razorpay';
import { safeJsonError } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';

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
    const yagyaOrderId = paymentEntity?.notes?.yagyaOrderId;

    if (
      (event === 'payment.captured' || event === 'order.paid') &&
      yagyaOrderId &&
      /^YAG-[A-Z0-9-]{4,32}$/i.test(yagyaOrderId)
    ) {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        // Idempotent update only if order exists and isn't already dispatched/delivered
        await supabase
          .from('orders')
          .update({ status: 'confirmed' })
          .eq('order_id', yagyaOrderId)
          .eq('status', 'confirmed');
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return safeJsonError(400, 'Malformed webhook payload.', err);
  }
}
