import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { getSmtpStatus, sendIndividualBroadcastBatch } from '@/lib/email/mailer';
import { getDailyMailQuota, incrementDailyMailQuota } from '@/lib/email/quota';
import { rateLimitExceededResponse, safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { isSafeHttpOrRelativeUrl, sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { zodErrorsToRecord } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

const broadcastSchema = z
  .object({
    mode: z.enum(['test', 'broadcast']),
    subject: z.string().trim().min(3, 'Enter an email subject (min 3 characters).').max(160),
    headline: z.string().trim().min(2, 'Enter a headline (min 2 characters).').max(160),
    message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(5000),
    ctaLabel: z.string().trim().max(40).optional().or(z.literal('')),
    ctaUrl: z
      .string()
      .trim()
      .max(300)
      .refine((v) => !v || isSafeHttpOrRelativeUrl(v), 'CTA URL must be an https:// URL or /path.')
      .optional()
      .or(z.literal('')),
    recipientEmails: z
      .array(z.string().trim().email('Invalid recipient email address.').max(254))
      .min(1, 'Select at least one recipient.')
      .max(50, 'Maximum 50 recipients per API batch.'),
  })
  .strict();

export async function GET(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const quota = await getDailyMailQuota();

  return NextResponse.json({
    ok: true,
    ...getSmtpStatus(),
    ...quota,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Cross-origin request rejected.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const rl = await checkRateLimit(`admin:broadcast:${authResult.uid}`, {
    id: 'admin_broadcast',
    limit: 30,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const smtpStatus = getSmtpStatus();
  if (!smtpStatus.configured) {
    return safeJsonError(
      503,
      'Hostinger SMTP is not configured yet. Set SMTP_USER and SMTP_PASS in your server environment variables.'
    );
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = broadcastSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Please correct the highlighted broadcast fields.',
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const uniqueRecipients = Array.from(
      new Set(input.recipientEmails.map((e) => e.trim().toLowerCase()))
    );

    let eligibleRecipients = uniqueRecipients;
    let skippedCount = 0;

    if (input.mode === 'broadcast') {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('users')
          .select('email, marketing_opt_out')
          .in('email', uniqueRecipients)
          .eq('marketing_opt_out', true);

        if (!error && Array.isArray(data) && data.length > 0) {
          const optedOutSet = new Set(
            data.map((row) => String(row.email || '').trim().toLowerCase())
          );
          eligibleRecipients = uniqueRecipients.filter((email) => !optedOutSet.has(email));
          skippedCount = uniqueRecipients.length - eligibleRecipients.length;
        }
      }
    }

    const currentQuota = await getDailyMailQuota();

    if (eligibleRecipients.length === 0) {
      return NextResponse.json({
        ok: true,
        sentCount: 0,
        failedCount: 0,
        skippedCount,
        failedEmails: [],
        ...currentQuota,
      });
    }

    if (eligibleRecipients.length > currentQuota.remainingToday) {
      return safeJsonError(
        429,
        `Daily Hostinger limit reached: ${currentQuota.remainingToday} email(s) remaining today out of ${currentQuota.dailyLimit}.`
      );
    }

    const result = await sendIndividualBroadcastBatch({
      recipients: eligibleRecipients,
      subject: input.subject,
      headline: input.headline,
      message: input.message,
      ctaLabel: input.ctaLabel || undefined,
      ctaUrl: input.ctaUrl || undefined,
    });

    const updatedQuota = await incrementDailyMailQuota(result.sentCount);

    return NextResponse.json({
      ok: true,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      skippedCount,
      failedEmails: result.failedEmails,
      ...updatedQuota,
    });
  } catch (err) {
    return safeJsonError(500, 'Unable to dispatch broadcast email batch right now.', err);
  }
}
