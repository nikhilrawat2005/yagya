import { NextResponse } from 'next/server';
import {
  computeAuthoritativeOrder,
  OrderValidationError,
} from '@/lib/orders/serverPricing';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { checkoutPayloadSchema, zodErrorsToRecord } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`checkout:${ip}`, {
    id: 'checkout_validate',
    limit: 15,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = checkoutPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Please correct the highlighted checkout fields.',
        },
        { status: 400 }
      );
    }

    const pricing = await computeAuthoritativeOrder(
      parsed.data.items,
      parsed.data.paymentMethod,
      parsed.data.state
    );

    return NextResponse.json({
      ok: true,
      pricing: {
        subtotalInr: pricing.subtotalInr,
        shippingFeeInr: pricing.shippingFeeInr,
        codHandlingFeeInr: pricing.codHandlingFeeInr,
        totalInr: pricing.totalInr,
      },
    });
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.status }
      );
    }
    return safeJsonError(400, 'Invalid checkout request payload.', err);
  }
}
