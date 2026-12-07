import 'server-only';
import nodemailer from 'nodemailer';
import { siteConfig } from '@/config/site';
import { renderBroadcastEmail } from '@/lib/email/broadcastTemplate';
import { buildUnsubscribeUrl } from '@/lib/email/unsubscribe';

export interface SmtpConfigStatus {
  configured: boolean;
  host: string;
  port: number;
  senderEmail: string | null;
  fromName: string;
  dailyLimit: number;
}

export function getSmtpConfig(): {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
} | null {
  const host = process.env.SMTP_HOST?.trim() || 'smtp.hostinger.com';
  const rawPort = Number(process.env.SMTP_PORT?.trim() || '465');
  const port = Number.isInteger(rawPort) && (rawPort === 465 || rawPort === 587) ? rawPort : 465;
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const fromName = process.env.SMTP_FROM_NAME?.trim() || siteConfig.brandName;

  if (!user || !pass) {
    return null;
  }

  return { host, port, user, pass, fromName };
}

export function getSmtpStatus(): SmtpConfigStatus {
  const cfg = getSmtpConfig();
  return {
    configured: Boolean(cfg),
    host: cfg?.host || process.env.SMTP_HOST?.trim() || 'smtp.hostinger.com',
    port: cfg?.port || 465,
    senderEmail: cfg?.user || null,
    fromName: cfg?.fromName || siteConfig.brandName,
    dailyLimit: 1000,
  };
}

function createTransporter(cfg: NonNullable<ReturnType<typeof getSmtpConfig>>) {
  if (cfg.port === 587) {
    return nodemailer.createTransport({
      host: cfg.host,
      port: 587,
      secure: false,
      requireTLS: true,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      tls: {
        minVersion: 'TLSv1.2',
      },
    });
  }

  return nodemailer.createTransport({
    host: cfg.host,
    port: 465,
    secure: true,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface BroadcastSendInput {
  recipients: string[];
  subject: string;
  headline: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export interface BroadcastSendResult {
  sentCount: number;
  failedCount: number;
  failedEmails: string[];
}

export async function sendIndividualBroadcastBatch(
  input: BroadcastSendInput
): Promise<BroadcastSendResult> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    throw new Error('Hostinger SMTP credentials (SMTP_USER / SMTP_PASS) are not configured.');
  }

  const transporter = createTransporter(cfg);
  let sentCount = 0;
  const failedEmails: string[] = [];

  for (let i = 0; i < input.recipients.length; i += 1) {
    const recipient = input.recipients[i];
    const unsubscribeUrl = buildUnsubscribeUrl(recipient);
    const { html, text } = renderBroadcastEmail({
      headline: input.headline,
      message: input.message,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
      unsubscribeUrl,
    });

    try {
      await transporter.sendMail({
        from: `"${cfg.fromName}" <${cfg.user}>`,
        to: recipient,
        replyTo: cfg.user,
        subject: input.subject,
        text,
        html,
        headers: {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      sentCount += 1;
    } catch {
      failedEmails.push(recipient);
    }

    // Gentle pacing to respect Hostinger shared SMTP burst rules
    if (i < input.recipients.length - 1) {
      await sleep(120);
    }
  }

  return {
    sentCount,
    failedCount: failedEmails.length,
    failedEmails,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CONTACT_SUBJECT_LABELS: Record<string, string> = {
  general: 'General Enquiry',
  'order-claim': 'Order Support / 48h Claim',
  'bulk-enquiry': 'Bulk & Corporate Gifting Enquiry',
  'dpdp-privacy': 'Privacy / Data Request (DPDP Act 2023)',
};

export async function sendContactNotificationEmail(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const cfg = getSmtpConfig();
  if (!cfg) return false;

  const transporter = createTransporter(cfg);
  const categoryLabel = CONTACT_SUBJECT_LABELS[input.subject] || 'General Enquiry';
  const recipient = siteConfig.contactEmail || cfg.user;

  try {
    await transporter.sendMail({
      from: `"${cfg.fromName} Support" <${cfg.user}>`,
      to: recipient,
      replyTo: input.email,
      subject: `[${siteConfig.brandName}] ${categoryLabel} from ${input.name}`,
      text: [
        `Category: ${categoryLabel}`,
        `Name: ${input.name}`,
        `Email: ${input.email}`,
        input.phone ? `Phone: ${input.phone}` : null,
        '',
        'Message:',
        input.message,
      ]
        .filter(Boolean)
        .join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; color: #141C2B; line-height: 1.5; max-width: 600px;">
          <h2 style="margin: 0 0 12px;">${escapeHtml(categoryLabel)}</h2>
          <p style="margin: 4px 0;"><strong>Name:</strong> ${escapeHtml(input.name)}</p>
          <p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(input.email)}</p>
          ${input.phone ? `<p style="margin: 4px 0;"><strong>Phone:</strong> ${escapeHtml(input.phone)}</p>` : ''}
          <hr style="border: none; border-top: 1px solid #ddd; margin: 14px 0;" />
          <p style="white-space: pre-wrap;">${escapeHtml(input.message)}</p>
        </div>
      `,
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendOrderConfirmationEmail(input: {
  orderId: string;
  trackingNumber: string;
  customerName: string;
  email: string;
  paymentMethod: string;
  totalInr: number | null;
  status: string;
  itemsSummary: Array<{ label: string; quantity: number; lineTotalInr: number | null }>;
}): Promise<boolean> {
  const cfg = getSmtpConfig();
  if (!cfg) return false;

  const transporter = createTransporter(cfg);
  const amountText =
    input.totalInr !== null ? `${siteConfig.currencySymbol}${input.totalInr}` : 'Confirmed on review';
  const linesText = input.itemsSummary
    .map(
      (i) =>
        `- ${i.label} × ${i.quantity}${i.lineTotalInr !== null ? ` (${siteConfig.currencySymbol}${i.lineTotalInr})` : ''}`
    )
    .join('\n');
  const linesHtml = input.itemsSummary
    .map(
      (i) =>
        `<li>${escapeHtml(i.label)} &times; ${i.quantity}${
          i.lineTotalInr !== null ? ` &mdash; <strong>${siteConfig.currencySymbol}${i.lineTotalInr}</strong>` : ''
        }</li>`
    )
    .join('');

  try {
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.user}>`,
      to: input.email,
      bcc: siteConfig.contactEmail || undefined,
      replyTo: siteConfig.contactEmail || cfg.user,
      subject: `${siteConfig.brandName} Order ${input.orderId} Confirmed`,
      text: [
        `Namaste ${input.customerName},`,
        '',
        `Thank you for your order with ${siteConfig.brandName}.`,
        `Order ID: ${input.orderId}`,
        `Tracking Ref: ${input.trackingNumber}`,
        `Payment Method: ${input.paymentMethod.toUpperCase()}`,
        `Total: ${amountText}`,
        `Dispatch: ${siteConfig.operations.dispatchWindowText}`,
        '',
        'Items:',
        linesText,
        '',
        `Need help? Reply to ${siteConfig.contactEmail} or call ${siteConfig.contactPhone}.`,
      ].join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; color: #141C2B; line-height: 1.6; max-width: 600px;">
          <h2 style="margin: 0 0 8px;">Order Confirmed &mdash; ${escapeHtml(input.orderId)}</h2>
          <p>Namaste ${escapeHtml(input.customerName)},</p>
          <p>Thank you for choosing ${escapeHtml(siteConfig.brandName)}. Your order details are below:</p>
          <p style="margin: 4px 0;"><strong>Order ID:</strong> ${escapeHtml(input.orderId)}</p>
          <p style="margin: 4px 0;"><strong>Tracking Reference:</strong> ${escapeHtml(input.trackingNumber)}</p>
          <p style="margin: 4px 0;"><strong>Payment Method:</strong> ${escapeHtml(input.paymentMethod.toUpperCase())}</p>
          <p style="margin: 4px 0;"><strong>Total:</strong> ${escapeHtml(amountText)}</p>
          <p style="margin: 4px 0;"><strong>Dispatch Window:</strong> ${escapeHtml(siteConfig.operations.dispatchWindowText)}</p>
          <h3 style="margin: 16px 0 6px;">Items</h3>
          <ul>${linesHtml}</ul>
          <p style="font-size: 12px; color: #555; margin-top: 18px;">
            For support or 48-hour unboxing-video claims, write to ${escapeHtml(siteConfig.contactEmail)} or call ${escapeHtml(siteConfig.contactPhone)}.
          </p>
        </div>
      `,
    });
    return true;
  } catch {
    return false;
  }
}
