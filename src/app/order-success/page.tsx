import { Suspense } from 'react';
import { Check, Clock, AlertCircle } from 'lucide-react';
import { GlowButton } from '@/components/ui/GlowButton';
import { OatSheet } from '@/components/editorial/OatSheet';
import { PageBackgroundSet } from '@/components/editorial/PageBackgroundSet';
import { siteConfig } from '@/config/site';
import { getSupabaseAdminClient } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

interface VerifiedOrderSummary {
  orderId: string;
  trackingNumber: string | null;
  totalInr: number | null;
  status: string;
  paymentMethod: string | null;
}

async function fetchVerifiedOrderSummary(orderIdParam?: string): Promise<VerifiedOrderSummary | null> {
  const cleanId = orderIdParam?.trim();
  if (!cleanId || !/^YAG-[A-Z0-9-]{4,32}$/i.test(cleanId)) {
    return null;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      orderId: cleanId,
      trackingNumber: null,
      totalInr: null,
      status: 'recorded',
      paymentMethod: null,
    };
  }

  const { data } = await supabase
    .from('orders')
    .select('order_id, tracking_number, total_inr, status, payment_method')
    .eq('order_id', cleanId)
    .maybeSingle();

  if (!data) {
    return null;
  }

  return {
    orderId: data.order_id,
    trackingNumber: data.tracking_number,
    totalInr: data.total_inr != null ? Number(data.total_inr) : null,
    status: data.status,
    paymentMethod: data.payment_method,
  };
}

function OrderSuccessContent({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-aubergine text-center py-28 text-xs text-apricot">
          Loading order summary…
        </div>
      }
    >
      <OrderSuccessDetails searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderSuccessDetails({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const resolved = await searchParams;
  const summary = await fetchVerifiedOrderSummary(resolved.orderId);
  const dispatchInfo =
    siteConfig.operations.dispatchWindowText ?? 'Will be confirmed by email';

  const isFailed = summary?.status === 'failed' || summary?.status === 'cancelled';
  const isPendingPayment = summary?.status === 'pending_payment';
  const badgeText = !summary
    ? 'Order Reference'
    : isFailed
    ? 'Payment Incomplete'
    : isPendingPayment
    ? siteConfig.featureFlags.showPrices
      ? 'Awaiting Payment'
      : 'Enquiry Recorded'
    : 'Order Confirmed';

  const headingText = !summary
    ? 'Order Not Found'
    : isFailed
    ? 'Payment Not Completed'
    : isPendingPayment
    ? siteConfig.featureFlags.showPrices
      ? 'Payment Pending'
      : 'Request Recorded'
    : 'Order Confirmed';

  return (
    <PageBackgroundSet
      page="signature"
      chapters={[
        {
          id: 'order-success-01',
          chapterNumber: '01',
          chapterLabel: 'Confirmation',
          compact: true,
          content: (
            <div className="max-w-lg mx-auto w-full py-6 text-center">
              <OatSheet tone="warm" interactive={false} className="p-7 sm:p-9 space-y-6">
                <div>
                  <div className="w-16 h-16 mx-auto rounded-[6px] bg-oat/[0.14] border border-white/25 text-peach flex items-center justify-center mb-5">
                    {isFailed || !summary ? (
                      <AlertCircle className="w-8 h-8" aria-hidden="true" />
                    ) : isPendingPayment ? (
                      <Clock className="w-8 h-8" aria-hidden="true" />
                    ) : (
                      <Check className="w-8 h-8" aria-hidden="true" />
                    )}
                  </div>

                  <span className="font-ui-label text-[11px] text-peach block mb-2">
                    {badgeText}
                  </span>
                  <h1 className="font-display text-4xl text-oat font-medium mb-3">
                    {headingText}
                  </h1>
                  <p className="text-sm text-apricot/95 max-w-sm mx-auto">
                    {!summary
                      ? 'We could not verify this order identifier. Check your email confirmation or contact support.'
                      : isFailed
                      ? 'Your payment could not be completed. No charge was confirmed.'
                      : isPendingPayment
                      ? `Thank you for your interest in ${siteConfig.brandName}. Your request is logged for verification.`
                      : `Thank you for ordering from ${siteConfig.brandName}. A confirmation has been sent to your email.`}
                  </p>
                </div>

                {summary && (
                  <div className="rounded-[6px] bg-[#141C2B]/65 border border-white/15 p-5 text-left space-y-3 text-xs">
                    <div className="flex justify-between gap-3 pb-3 border-b border-white/15">
                      <span className="text-apricot/90">Order Identifier</span>
                      <span className="font-semibold text-oat tabular-nums">{summary.orderId}</span>
                    </div>
                    {summary.trackingNumber && (
                      <div className="flex justify-between gap-3 pb-3 border-b border-white/15">
                        <span className="text-apricot/90">Tracking Reference</span>
                        <span className="font-semibold text-oat tabular-nums">
                          {summary.trackingNumber}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-3 pb-3 border-b border-white/15">
                      <span className="text-apricot/90">Total Amount</span>
                      <span className="font-semibold text-peach tabular-nums">
                        {summary.totalInr !== null
                          ? `${siteConfig.currencySymbol}${summary.totalInr}`
                          : 'Confirmed upon review'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-apricot/90">Dispatch Schedule</span>
                      <span className="font-medium text-oat text-right">{dispatchInfo}</span>
                    </div>
                  </div>
                )}

                <div className="relative flex flex-col sm:flex-row gap-3 justify-center items-center">
                  <GlowButton href="/shop" variant="cta" magnetic>
                    Explore Collection
                  </GlowButton>
                  <GlowButton href="/" variant="secondary">
                    Return Home
                  </GlowButton>
                </div>
              </OatSheet>
            </div>
          ),
        },
      ]}
    />
  );
}

export default function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-aubergine text-center py-28 text-xs text-apricot">
          Loading order summary…
        </div>
      }
    >
      <OrderSuccessContent searchParams={searchParams} />
    </Suspense>
  );
}
