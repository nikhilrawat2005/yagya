import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { siteConfig } from '@/config/site';
import { sendOrderConfirmationEmail } from '@/lib/email/mailer';
import { verifyFirebaseUserRequest } from '@/lib/firebase/verifyToken';
import {
  computeAuthoritativeOrder,
  OrderValidationError,
} from '@/lib/orders/serverPricing';
import { createRazorpayOrderServerSide } from '@/lib/payments/razorpay';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { orderRowToStoredOrder, type OrderRow } from '@/lib/supabase/mappers';
import { checkoutPayloadSchema, zodErrorsToRecord } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

interface CachedOrderResponse {
  orderId: string;
  trackingNumber: string;
  totalInr: number | null;
  status: string;
  requiresPayment?: boolean;
  razorpayOrderId?: string | null;
  razorpayKeyId?: string | null;
  amountPaise?: number | null;
  expiresAt: number;
}

const globalIdemStore = globalThis as unknown as {
  __yagyaOrderIdempotency?: Map<string, CachedOrderResponse>;
};

function getIdempotencyStore(): Map<string, CachedOrderResponse> {
  if (!globalIdemStore.__yagyaOrderIdempotency) {
    globalIdemStore.__yagyaOrderIdempotency = new Map<string, CachedOrderResponse>();
  }
  return globalIdemStore.__yagyaOrderIdempotency;
}

/**
 * Lists orders strictly belonging to the authenticated caller (prevents IDOR).
 */
export async function GET(request: Request) {
  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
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
    .eq('user_id', authResult.uid)
    .order('created_at', { ascending: false });

  if (error) {
    return safeJsonError(500, 'Unable to load your orders right now.', error);
  }

  return NextResponse.json({
    ok: true,
    orders: ((data || []) as OrderRow[]).map(orderRowToStoredOrder),
  });
}

/**
 * Authoritative server-side order creation:
 * - Ignores any client-supplied price, total, status, orderId, or userId
 * - Enforces Zod `.strict()` schema, rate limits (including COD abuse protection), and idempotency
 * - Recomputes every line item price, shipping fee, COD handling fee, and stock check on the server
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const ip = getClientIp(request);
  const generalRl = await checkRateLimit(`orders:ip:${ip}`, {
    id: 'orders_create',
    limit: 10,
    windowSeconds: 10 * 60,
  });
  if (!generalRl.allowed) {
    return rateLimitExceededResponse(generalRl.retryAfterSeconds);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Order service is temporarily unavailable.');
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = checkoutPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Please correct the highlighted order fields.',
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Strict COD abuse prevention (IP + phone rate limit)
    if (input.paymentMethod === 'cod') {
      const codIpRl = await checkRateLimit(`cod:ip:${ip}`, {
        id: 'orders_cod_ip',
        limit: 3,
        windowSeconds: 15 * 60,
      });
      if (!codIpRl.allowed) {
        return rateLimitExceededResponse(codIpRl.retryAfterSeconds);
      }

      const codPhoneRl = await checkRateLimit(`cod:phone:${input.phone}`, {
        id: 'orders_cod_phone',
        limit: 3,
        windowSeconds: 15 * 60,
      });
      if (!codPhoneRl.allowed) {
        return rateLimitExceededResponse(codPhoneRl.retryAfterSeconds);
      }
    }

    // Derive userId strictly from verified auth token/session if provided; reject forged auth headers
    let verifiedUid: string | null = null;
    const hasAuthHeader = Boolean(request.headers.get('authorization'));
    const authResult = await verifyFirebaseUserRequest(request);
    if (hasAuthHeader && !authResult.ok) {
      return safeJsonError(401, 'Invalid or expired authentication session.');
    }
    if (authResult.ok) {
      verifiedUid = authResult.uid;
    }

    // Idempotency check to block concurrent double-submit or replay attacks
    const idempotencyKey = request.headers.get('idempotency-key')?.trim().slice(0, 128);
    const idemStore = getIdempotencyStore();
    if (idempotencyKey) {
      const scopeKey = `${verifiedUid ?? ip}:${idempotencyKey}`;
      const existing = idemStore.get(scopeKey);
      if (existing && existing.expiresAt > Date.now()) {
        return NextResponse.json(
          {
            ok: true,
            orderId: existing.orderId,
            trackingNumber: existing.trackingNumber,
            totalInr: existing.totalInr,
            status: existing.status,
            requiresPayment: Boolean(existing.requiresPayment),
            razorpayOrderId: existing.razorpayOrderId ?? null,
            razorpayKeyId: existing.razorpayKeyId ?? null,
            amountPaise: existing.amountPaise ?? null,
            currency: 'INR',
            idempotentReplay: true,
          },
          { status: 200 }
        );
      }
    }

    // Authoritative server-side catalog lookup, stock verification, and pricing computation
    const computed = await computeAuthoritativeOrder(
      input.items,
      input.paymentMethod,
      input.state
    );

    const isPrepaidMethod = input.paymentMethod === 'upi' || input.paymentMethod === 'card';
    const hasPricedPrepaidTotal =
      isPrepaidMethod &&
      siteConfig.featureFlags.showPrices &&
      computed.totalInr !== null &&
      computed.totalInr > 0;

    // Never mark prepaid UPI/Card orders as 'confirmed' before Razorpay verification.
    // When showPrices is false (enquiry mode), record as 'pending_payment' without subtracting stock.
    const initialStatus = input.paymentMethod === 'cod' ? 'confirmed' : 'pending_payment';

    // Server-generated unpredictable order & tracking identifiers
    const orderId = `YAG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const trackingNumber = `YAG-IN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    let razorpayOrder: { id: string; amount: number; currency: string } | null = null;
    if (hasPricedPrepaidTotal && computed.totalInr !== null) {
      try {
        razorpayOrder = await createRazorpayOrderServerSide({
          amountInr: computed.totalInr,
          receiptId: orderId,
        });
      } catch (err) {
        return safeJsonError(
          503,
          'Online payment gateway is not configured yet. Please try Delhi COD or contact us.',
          err
        );
      }
    }

    const { error } = await supabase.rpc('place_order_and_subtract_stock', {
      p_order_id: orderId,
      p_tracking_number: trackingNumber,
      p_user_id: verifiedUid,
      p_customer_name: input.name,
      p_email: input.email.toLowerCase(),
      p_phone: input.phone,
      p_address: input.address,
      p_city: input.city,
      p_pincode: input.pincode,
      p_state: input.state,
      p_payment_method: input.paymentMethod,
      p_items: computed.items,
      p_total_inr: computed.totalInr,
      p_status: initialStatus,
      p_created_at: createdAt,
    });

    if (error) {
      return safeJsonError(500, 'Unable to place your order right now.', error);
    }

    if (razorpayOrder) {
      await supabase
        .from('orders')
        .update({ razorpay_order_id: razorpayOrder.id })
        .eq('order_id', orderId);
    }

    // Send confirmation email immediately for verified Delhi COD orders (prepaid sends after capture/verify)
    if (initialStatus === 'confirmed') {
      void sendOrderConfirmationEmail({
        orderId,
        trackingNumber,
        customerName: input.name,
        email: input.email.toLowerCase(),
        paymentMethod: input.paymentMethod,
        totalInr: computed.totalInr,
        status: initialStatus,
        itemsSummary: computed.itemsSummary,
      });
    }

    const razorpayKeyId =
      process.env.RAZORPAY_KEY_ID?.trim() ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
      null;

    if (idempotencyKey) {
      const scopeKey = `${verifiedUid ?? ip}:${idempotencyKey}`;
      idemStore.set(scopeKey, {
        orderId,
        trackingNumber,
        totalInr: computed.totalInr,
        status: initialStatus,
        requiresPayment: Boolean(razorpayOrder),
        razorpayOrderId: razorpayOrder?.id ?? null,
        razorpayKeyId: razorpayOrder ? razorpayKeyId : null,
        amountPaise: razorpayOrder?.amount ?? null,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      if (idemStore.size > 2000) {
        const now = Date.now();
        for (const [k, v] of idemStore.entries()) {
          if (v.expiresAt <= now) idemStore.delete(k);
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        orderId,
        trackingNumber,
        subtotalInr: computed.subtotalInr,
        shippingFeeInr: computed.shippingFeeInr,
        codHandlingFeeInr: computed.codHandlingFeeInr,
        totalInr: computed.totalInr,
        status: initialStatus,
        requiresPayment: Boolean(razorpayOrder),
        razorpayOrderId: razorpayOrder?.id ?? null,
        razorpayKeyId: razorpayOrder ? razorpayKeyId : null,
        amountPaise: razorpayOrder?.amount ?? null,
        currency: 'INR',
        timestamp: createdAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return safeJsonError(err.status, err.message);
    }
    return safeJsonError(400, 'Invalid order request payload.', err);
  }
}
