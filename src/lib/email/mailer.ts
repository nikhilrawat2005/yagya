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
