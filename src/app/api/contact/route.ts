import { NextResponse } from 'next/server';
import { sendContactNotificationEmail } from '@/lib/email/mailer';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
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

    let persisted = false;
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { error: dbError } = await supabase.from('contact_messages').insert({
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone || null,
        subject: parsed.data.subject,
        message: parsed.data.message,
        ip_address: ip,
      });
      if (!dbError) {
        persisted = true;
      }
    }

    const emailed = await sendContactNotificationEmail({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });

    if (!persisted && !emailed) {
      return safeJsonError(
        503,
        'Contact submission is temporarily unavailable. Please email info@yagyafoods.com directly.'
      );
    }

    return NextResponse.json({
      ok: true,
      persisted,
      emailed,
      receivedAt: new Date().toISOString(),
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid request payload.', err);
  }
}
