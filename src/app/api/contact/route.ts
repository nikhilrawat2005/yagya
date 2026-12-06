import { NextResponse } from 'next/server';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { contactPayloadSchema, zodErrorsToRecord } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`contact:${ip}`, {
    id: 'contact_submit',
    limit: 3,
    windowSeconds: 10 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = contactPayloadSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Please correct the highlighted fields.',
        },
        { status: 400 }
      );
    }

    // Silent honeypot drop: bots filling hidden `website` field receive a fake 200 without processing
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        receivedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      receivedAt: new Date().toISOString(),
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid request payload.', err);
  }
}
