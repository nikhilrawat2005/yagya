import 'server-only';
import { getSupabaseAdminClient } from '@/lib/supabase/config';

export const HOSTINGER_DAILY_MAIL_LIMIT = 1000;

export interface DailyMailQuota {
  quotaDate: string;
  dailyLimit: number;
  sentToday: number;
  remainingToday: number;
}

const globalQuotaStore = globalThis as unknown as {
  __yagyaMailQuota?: { date: string; sent: number };
};

/**
 * Returns today's date string (YYYY-MM-DD) in IST (Asia/Kolkata)
 * so the daily counter resets cleanly at midnight IST.
 */
export function getTodayIstKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function getMemorySentCount(dayKey: string): number {
  if (!globalQuotaStore.__yagyaMailQuota || globalQuotaStore.__yagyaMailQuota.date !== dayKey) {
    globalQuotaStore.__yagyaMailQuota = { date: dayKey, sent: 0 };
  }
  return globalQuotaStore.__yagyaMailQuota.sent;
}

export async function getDailyMailQuota(): Promise<DailyMailQuota> {
  const quotaDate = getTodayIstKey();
  let sentToday = getMemorySentCount(quotaDate);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('broadcast_daily_usage')
      .select('sent_count')
      .eq('day_key', quotaDate)
      .maybeSingle();

    if (!error && data && typeof data.sent_count === 'number') {
      sentToday = Math.max(0, data.sent_count);
      globalQuotaStore.__yagyaMailQuota = { date: quotaDate, sent: sentToday };
    }
  }

  return {
    quotaDate,
    dailyLimit: HOSTINGER_DAILY_MAIL_LIMIT,
    sentToday,
    remainingToday: Math.max(0, HOSTINGER_DAILY_MAIL_LIMIT - sentToday),
  };
}

export async function incrementDailyMailQuota(delta: number): Promise<DailyMailQuota> {
  const quotaDate = getTodayIstKey();
  const safeDelta = Math.max(0, Math.floor(delta));
  const current = await getDailyMailQuota();
  const nextSent = current.sentToday + safeDelta;

  globalQuotaStore.__yagyaMailQuota = { date: quotaDate, sent: nextSent };

  if (safeDelta > 0) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      await supabase
        .from('broadcast_daily_usage')
        .upsert(
          {
            day_key: quotaDate,
            sent_count: nextSent,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'day_key' }
        )
        .then(() => {});
    }
  }

  return {
    quotaDate,
    dailyLimit: HOSTINGER_DAILY_MAIL_LIMIT,
    sentToday: nextSent,
    remainingToday: Math.max(0, HOSTINGER_DAILY_MAIL_LIMIT - nextSent),
  };
}
