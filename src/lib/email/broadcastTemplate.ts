import { siteConfig } from '@/config/site';
import { isSafeHttpOrRelativeUrl } from '@/lib/security/sanitize';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface BroadcastTemplateInput {
  headline: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl: string;
}

export function renderBroadcastEmail(input: BroadcastTemplateInput): {
  html: string;
  text: string;
} {
  const safeHeadline = escapeHtml(input.headline.trim());
  const paragraphs = input.message
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const safeParagraphHtml = paragraphs
    .map(
      (para) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#273142;">${escapeHtml(para).replace(/\n/g, '<br />')}</p>`
    )
    .join('');

  let resolvedCtaUrl = '';
  if (input.ctaUrl?.trim() && isSafeHttpOrRelativeUrl(input.ctaUrl.trim())) {
    const raw = input.ctaUrl.trim();
    resolvedCtaUrl = raw.startsWith('/') ? `${siteConfig.siteUrl}${raw}` : raw;
  }

  const safeCtaLabel = input.ctaLabel?.trim() ? escapeHtml(input.ctaLabel.trim()) : '';
  const ctaBlock =
    resolvedCtaUrl && safeCtaLabel
      ? `<div style="margin:26px 0 8px;">
          <a href="${escapeHtml(resolvedCtaUrl)}" style="display:inline-block;padding:12px 24px;background-color:#DF7F25;color:#141C2B;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;border-radius:6px;">
            ${safeCtaLabel}
          </a>
        </div>`
      : '';

  const safeUnsubUrl = escapeHtml(input.unsubscribeUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeadline}</title>
</head>
<body style="margin:0;padding:0;background-color:#F3ECE0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141C2B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F3ECE0;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FAF5EA;border:1px solid #E5D7C1;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#141C2B;padding:24px 28px;border-bottom:3px solid #DF7F25;">
              <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#FBC98A;font-weight:600;margin-bottom:6px;">
                ${escapeHtml(siteConfig.brandName)}
              </div>
              <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FAF5EA;font-weight:600;">
                ${safeHeadline}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${safeParagraphHtml}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="background-color:#EFE5D4;padding:20px 28px;border-top:1px solid #E5D7C1;font-size:12px;line-height:1.55;color:#525C6E;">
              <div style="font-weight:600;color:#141C2B;margin-bottom:4px;">
                ${escapeHtml(siteConfig.brandName)} · ${escapeHtml(siteConfig.legalEntityName)}
              </div>
              <div>${escapeHtml(siteConfig.registeredAddress)}</div>
              <div style="margin-top:4px;">GSTIN: ${escapeHtml(siteConfig.gstin)}</div>
              <div style="margin-top:12px;padding-top:12px;border-top:1px solid #DDD0BA;">
                You received this email because you registered on ${escapeHtml(siteConfig.siteUrl)}.
                <a href="${safeUnsubUrl}" style="color:#9A4B0E;text-decoration:underline;">Unsubscribe from promotional emails</a>.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${siteConfig.brandName} - ${input.headline.trim()}`,
    '',
    input.message.trim(),
    ...(resolvedCtaUrl && input.ctaLabel?.trim()
      ? ['', `${input.ctaLabel.trim()}: ${resolvedCtaUrl}`]
      : []),
    '',
    '---',
    `${siteConfig.brandName} (${siteConfig.legalEntityName})`,
    siteConfig.registeredAddress,
    `Unsubscribe: ${input.unsubscribeUrl}`,
  ].join('\n');

  return { html, text };
}
