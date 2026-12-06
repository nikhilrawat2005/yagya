import { NextResponse } from 'next/server';
import { siteConfig } from '@/config/site';
import { verifyUnsubscribeToken } from '@/lib/email/unsubscribe';
import { getSupabaseAdminClient } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

async function markOptOut(email: string): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return;

  await supabase
    .from('users')
    .update({ marketing_opt_out: true })
    .eq('email', email)
    .then(() => {});
}

function buildHtmlResponse(title: string, message: string, status = 200) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | ${siteConfig.brandName}</title>
</head>
<body style="margin:0;padding:24px;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#141C2B;color:#FAF5EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:460px;width:100%;padding:32px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(250,245,234,0.06);text-align:center;">
    <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#FBC98A;margin-bottom:8px;">${siteConfig.brandName}</div>
    <h1 style="margin:0 0 12px;font-size:26px;font-weight:600;">${title}</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#E8D8C3;">${message}</p>
    <a href="${siteConfig.siteUrl}" style="display:inline-block;padding:10px 22px;border-radius:6px;background:#DF7F25;color:#141C2B;font-size:13px;font-weight:700;text-decoration:none;">Return to ${siteConfig.brandName}</a>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const email = verifyUnsubscribeToken(token);

  if (!email) {
    return buildHtmlResponse(
      'Invalid Unsubscribe Link',
      'This unsubscribe link is invalid or expired. You can contact us anytime to update your email preferences.',
      400
    );
  }

  await markOptOut(email);
  return buildHtmlResponse(
    'Unsubscribed Successfully',
    'You have been removed from YAGYA promotional announcements and newsletter broadcasts.'
  );
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const email = verifyUnsubscribeToken(token);

  if (!email) {
    return NextResponse.json({ ok: false, message: 'Invalid token.' }, { status: 400 });
  }

  await markOptOut(email);
  return NextResponse.json({ ok: true });
}
