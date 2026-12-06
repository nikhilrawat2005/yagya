'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  Search,
  Send,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserProfile } from '@/lib/supabase/users';
import { OatSheet } from '@/components/editorial/OatSheet';
import { GlowInput, GlowTextarea } from '@/components/ui/GlowInput';
import { GlowButton } from '@/components/ui/GlowButton';

interface AdminBroadcastPanelProps {
  user: User;
  usersList: UserProfile[];
  usersLoading: boolean;
}

type AudienceMode = 'all' | 'customers' | 'selective';

interface SmtpStatusResponse {
  configured: boolean;
  host: string;
  port: number;
  senderEmail: string | null;
  dailyLimit: number;
  sentToday: number;
  remainingToday: number;
  quotaDate: string;
}

const BATCH_SIZE = 20;

export function AdminBroadcastPanel({
  user,
  usersList,
  usersLoading,
}: AdminBroadcastPanelProps) {
  const [smtpStatus, setSmtpStatus] = useState<SmtpStatusResponse | null>(null);
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('all');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);

  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [message, setMessage] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Collection');
  const [ctaUrl, setCtaUrl] = useState('https://yagyafoods.com/shop');

  const [sending, setSending] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/broadcast', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<SmtpStatusResponse> & { ok?: boolean };
        if (active && data.ok) {
          const limit = Number(data.dailyLimit || 1000);
          const sentToday = Number(data.sentToday ?? 0);
          const remainingToday =
            typeof data.remainingToday === 'number'
              ? data.remainingToday
              : Math.max(0, limit - sentToday);
          setSmtpStatus({
            configured: Boolean(data.configured),
            host: data.host || 'smtp.hostinger.com',
            port: Number(data.port || 465),
            senderEmail: data.senderEmail ?? null,
            dailyLimit: limit,
            sentToday,
            remainingToday,
            quotaDate: data.quotaDate || '',
          });
        }
      } catch {
        // Ignore silent status probe error
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const uniqueUsers = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of usersList) {
      const normalized = u.email?.trim().toLowerCase();
      if (normalized && !map.has(normalized)) {
        map.set(normalized, u);
      }
    }
    return Array.from(map.values());
  }, [usersList]);

  const filteredSelectiveUsers = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return uniqueUsers;
    return uniqueUsers.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q)
    );
  }, [uniqueUsers, recipientQuery]);

  const resolvedRecipients = useMemo(() => {
    if (audienceMode === 'all') {
      return uniqueUsers.map((u) => u.email.trim().toLowerCase());
    }
    if (audienceMode === 'customers') {
      return uniqueUsers
        .filter((u) => u.role === 'customer')
        .map((u) => u.email.trim().toLowerCase());
    }
    return selectedEmails;
  }, [audienceMode, uniqueUsers, selectedEmails]);

  const toggleEmailSelection = (email: string) => {
    const normalized = email.trim().toLowerCase();
    setSelectedEmails((prev) =>
      prev.includes(normalized)
        ? prev.filter((item) => item !== normalized)
        : [...prev, normalized]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredSet = new Set(
      filteredSelectiveUsers.map((u) => u.email.trim().toLowerCase())
    );
    setSelectedEmails((prev) => Array.from(new Set([...prev, ...filteredSet])));
  };

  const handleClearSelection = () => {
    setSelectedEmails([]);
  };

  const validateComposer = (): string | null => {
    if (subject.trim().length < 3) return 'Subject must be at least 3 characters.';
    if (headline.trim().length < 2) return 'Headline must be at least 2 characters.';
    if (message.trim().length < 10) return 'Message body must be at least 10 characters.';
    return null;
  };

  const dispatchBatch = async (
    token: string,
    mode: 'test' | 'broadcast',
    emails: string[]
  ) => {
    const res = await fetch('/api/admin/broadcast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode,
        subject: subject.trim(),
        headline: headline.trim(),
        message: message.trim(),
        ctaLabel: ctaLabel.trim(),
        ctaUrl: ctaUrl.trim(),
        recipientEmails: emails,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      sentCount?: number;
      failedCount?: number;
      skippedCount?: number;
      sentToday?: number;
      remainingToday?: number;
      dailyLimit?: number;
      quotaDate?: string;
    };

    if (!res.ok || !data.ok) {
      throw new Error(data.message || 'Unable to send broadcast batch.');
    }

    if (typeof data.sentToday === 'number' || typeof data.remainingToday === 'number') {
      setSmtpStatus((prev) => {
        const limit = Number(data.dailyLimit ?? prev?.dailyLimit ?? 1000);
        const sentToday = Number(data.sentToday ?? prev?.sentToday ?? 0);
        const remainingToday =
          typeof data.remainingToday === 'number'
            ? data.remainingToday
            : Math.max(0, limit - sentToday);
        return {
          configured: prev?.configured ?? true,
          host: prev?.host ?? 'smtp.hostinger.com',
          port: prev?.port ?? 465,
          senderEmail: prev?.senderEmail ?? null,
          dailyLimit: limit,
          sentToday,
          remainingToday,
          quotaDate: data.quotaDate || prev?.quotaDate || '',
        };
      });
    }

    return {
      sentCount: Number(data.sentCount ?? 0),
      failedCount: Number(data.failedCount ?? 0),
      skippedCount: Number(data.skippedCount ?? 0),
    };
  };

  const handleSendTest = async () => {
    setFeedback(null);
    if (!user.email) {
      setFeedback({ type: 'error', text: 'Admin email not found on current session.' });
      return;
    }
    const validationErr = validateComposer();
    if (validationErr) {
      setFeedback({ type: 'error', text: validationErr });
      return;
    }

    setSendingTest(true);
    try {
      const token = await user.getIdToken();
      const res = await dispatchBatch(token, 'test', [user.email]);
      setFeedback({
        type: res.sentCount > 0 ? 'success' : 'error',
        text:
          res.sentCount > 0
            ? `Test email sent to ${user.email}. Check your inbox (and spam folder).`
            : 'Test email failed to deliver. Verify Hostinger SMTP credentials.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send test email.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setProgressText(null);

    const validationErr = validateComposer();
    if (validationErr) {
      setFeedback({ type: 'error', text: validationErr });
      return;
    }

    if (resolvedRecipients.length === 0) {
      setFeedback({ type: 'error', text: 'Select at least one recipient first.' });
      return;
    }

    if (resolvedRecipients.length > 900) {
      setFeedback({
        type: 'error',
        text: 'Selection exceeds safe 900/batch cap under Hostinger 1,000 emails/24h quota. Use selective targeting.',
      });
      return;
    }

    setSending(true);
    try {
      const token = await user.getIdToken();
      const chunks: string[][] = [];
      for (let i = 0; i < resolvedRecipients.length; i += BATCH_SIZE) {
        chunks.push(resolvedRecipients.slice(i, i + BATCH_SIZE));
      }

      let totalSent = 0;
      let totalFailed = 0;
      let totalSkipped = 0;

      for (let i = 0; i < chunks.length; i += 1) {
        setProgressText(`Sending batch ${i + 1} of ${chunks.length}...`);
        const res = await dispatchBatch(token, 'broadcast', chunks[i]);
        totalSent += res.sentCount;
        totalFailed += res.failedCount;
        totalSkipped += res.skippedCount;
      }

      setFeedback({
        type: totalSent > 0 || totalSkipped > 0 ? 'success' : 'error',
        text: `Broadcast complete: ${totalSent} sent, ${totalSkipped} unsubscribed skipped, ${totalFailed} failed.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Broadcast stopped due to a server error.',
      });
    } finally {
      setSending(false);
      setProgressText(null);
    }
  };

  return (
    <div className="space-y-4">
      <OatSheet tone="subtle" interactive={false} className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-ui-label text-[10px] text-peach block mb-0.5">
              Hostinger Business Mailer
            </span>
            <h1 className="font-display text-3xl text-oat font-medium leading-none">
              Email Broadcast Studio
            </h1>
          </div>
          <span
            className={`font-ui-label text-[10px] px-2.5 py-1 rounded-[4px] border ${
              smtpStatus?.configured
                ? 'border-sage/50 bg-[#252905]/80 text-sage'
                : 'border-flame/50 bg-flame/15 text-peach'
            }`}
          >
            {smtpStatus === null
              ? 'Checking SMTP...'
              : smtpStatus.configured
              ? `SMTP Connected (${smtpStatus.senderEmail})`
              : 'SMTP Env Vars Required'}
          </span>
        </div>

        {smtpStatus && !smtpStatus.configured && (
          <div className="p-3.5 rounded-[6px] border border-flame/50 bg-flame/15 text-xs text-oat space-y-1.5">
            <p className="font-semibold text-peach">
              Configure Hostinger SMTP in Environment Variables:
            </p>
            <p className="text-sand">
              Add <code className="text-oat">SMTP_HOST=smtp.hostinger.com</code>,{' '}
              <code className="text-oat">SMTP_PORT=465</code>,{' '}
              <code className="text-oat">SMTP_USER=your-mail@yagyafoods.com</code>, and{' '}
              <code className="text-oat">SMTP_PASS</code> in Hostinger Environment Variables &amp;{' '}
              <code className="text-oat">.env.local</code>, then redeploy.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
          <button
            type="button"
            onClick={() => setAudienceMode('all')}
            className={`p-3 rounded-[6px] border text-left transition-colors cursor-pointer ${
              audienceMode === 'all'
                ? 'bg-flame text-navy border-flame font-semibold'
                : 'bg-oat/[0.06] text-oat border-white/15 hover:bg-oat/[0.12]'
            }`}
          >
            <span className="block font-ui-label text-[10px] opacity-80">Audience</span>
            <span className="text-sm font-semibold">All Users ({uniqueUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAudienceMode('customers')}
            className={`p-3 rounded-[6px] border text-left transition-colors cursor-pointer ${
              audienceMode === 'customers'
                ? 'bg-flame text-navy border-flame font-semibold'
                : 'bg-oat/[0.06] text-oat border-white/15 hover:bg-oat/[0.12]'
            }`}
          >
            <span className="block font-ui-label text-[10px] opacity-80">Audience</span>
            <span className="text-sm font-semibold">
              Customers Only ({uniqueUsers.filter((u) => u.role === 'customer').length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAudienceMode('selective')}
            className={`p-3 rounded-[6px] border text-left transition-colors cursor-pointer ${
              audienceMode === 'selective'
                ? 'bg-flame text-navy border-flame font-semibold'
                : 'bg-oat/[0.06] text-oat border-white/15 hover:bg-oat/[0.12]'
            }`}
          >
            <span className="block font-ui-label text-[10px] opacity-80">Audience</span>
            <span className="text-sm font-semibold">
              Selective ({selectedEmails.length} picked)
            </span>
          </button>
        </div>

        {audienceMode === 'selective' && (
          <div className="rounded-[6px] border border-white/15 bg-[#141C2B]/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-sand/70 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recipientQuery}
                  onChange={(e) => setRecipientQuery(e.target.value)}
                  placeholder="Search user name or email..."
                  className="w-full h-9 pl-9 pr-3 rounded-[6px] bg-oat/[0.07] border border-white/20 text-xs text-oat placeholder:text-sand/60 focus:outline-none focus:border-peach"
                />
              </div>
              <div className="flex items-center gap-2">
                <GlowButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleSelectAllFiltered}
                >
                  Select Filtered
                </GlowButton>
                <GlowButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleClearSelection}
                >
                  Clear
                </GlowButton>
              </div>
            </div>

            {usersLoading ? (
              <p className="text-xs text-sand py-3">Loading registered users...</p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredSelectiveUsers.map((account) => {
                  const normalized = account.email.trim().toLowerCase();
                  const checked = selectedEmails.includes(normalized);
                  return (
                    <label
                      key={account.uid}
                      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-[6px] border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-flame/20 border-flame/60 text-oat'
                          : 'bg-oat/[0.04] border-white/10 text-sand hover:bg-oat/[0.08]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEmailSelection(normalized)}
                          className="accent-[#DF7F25] w-4 h-4 rounded shrink-0 cursor-pointer"
                        />
                        <span className="truncate">
                          <strong className="text-oat font-medium">
                            {account.displayName || 'Customer'}
                          </strong>{' '}
                          <span className="text-sand/85">({account.email})</span>
                        </span>
                      </span>
                      <span className="font-ui-label text-[9px] px-2 py-0.5 rounded-[4px] bg-oat/10 text-peach shrink-0">
                        {account.role}
                      </span>
                    </label>
                  );
                })}
                {filteredSelectiveUsers.length === 0 && (
                  <p className="text-xs text-sand py-3 text-center">No matching users found.</p>
                )}
              </div>
            )}
          </div>
        )}
      </OatSheet>

      <OatSheet tone="subtle" interactive={false} className="p-5 sm:p-6">
        <form onSubmit={handleSendBroadcast} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/15">
            <h2 className="font-display text-xl text-oat font-medium flex items-center gap-2">
              <Mail className="w-4 h-4 text-peach" aria-hidden="true" />
              <span>Compose Promotional Email</span>
            </h2>
            <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-sand tabular-nums">
              <Users className="w-3.5 h-3.5 text-peach" aria-hidden="true" />
              <span>
                <strong className="text-oat">{resolvedRecipients.length}</strong> recipient(s) ·{' '}
                <strong
                  className={
                    smtpStatus && smtpStatus.remainingToday <= 50 ? 'text-flame' : 'text-peach'
                  }
                >
                  {smtpStatus ? smtpStatus.remainingToday.toLocaleString('en-IN') : '1,000'}
                </strong>{' '}
                / {smtpStatus ? smtpStatus.dailyLimit.toLocaleString('en-IN') : '1,000'} left today
                {smtpStatus ? ` (${smtpStatus.sentToday.toLocaleString('en-IN')} sent)` : ''}
              </span>
            </span>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-[6px] border p-3.5 text-xs flex items-start gap-2.5 ${
                feedback.type === 'success'
                  ? 'border-sage/50 bg-[#252905]/80 text-oat'
                  : 'border-flame/60 bg-flame/20 text-oat'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-sage shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 text-peach shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <GlowInput
              name="subject"
              label="Email Subject *"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Fresh Harvest Sale: 15% Off Premium Makhana & Nuts"
              maxLength={160}
            />
            <GlowInput
              name="headline"
              label="Email Banner Headline *"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Seasonal Harvest Arrivals at YAGYA"
              maxLength={160}
            />
          </div>

          <GlowTextarea
            name="message"
            label="Message Content *"
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your announcement or offer details here. Separate paragraphs with a blank line."
            maxLength={5000}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <GlowInput
              name="ctaLabel"
              label="Button Text (Optional)"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Explore Collection"
              maxLength={40}
            />
            <GlowInput
              name="ctaUrl"
              label="Button Link (Optional)"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="https://yagyafoods.com/shop"
              maxLength={300}
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/15">
            <p className="text-[11px] text-sand/85">
              Sent individually 1-to-1 via Hostinger SMTP with an automatic Unsubscribe link in the footer.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <GlowButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={sending || sendingTest}
                onClick={handleSendTest}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sendingTest ? 'Sending Test...' : 'Send Test to Me'}</span>
              </GlowButton>

              <GlowButton
                type="submit"
                variant="cta"
                size="sm"
                disabled={sending || sendingTest || resolvedRecipients.length === 0}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {sending
                    ? progressText || 'Sending...'
                    : `Send Broadcast (${resolvedRecipients.length})`}
                </span>
              </GlowButton>
            </div>
          </div>
        </form>
      </OatSheet>
    </div>
  );
}
