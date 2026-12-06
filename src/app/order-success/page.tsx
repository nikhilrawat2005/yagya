import { Suspense } from 'react';
import { Check } from 'lucide-react';
import { GlowButton } from '@/components/ui/GlowButton';
import { OatSheet } from '@/components/editorial/OatSheet';
import { PageBackgroundSet } from '@/components/editorial/PageBackgroundSet';
import { siteConfig } from '@/config/site';

function OrderSuccessContent({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string; total?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-aubergine text-center py-28 text-xs text-apricot">Loading order summary…</div>}>
      <OrderSuccessDetails searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderSuccessDetails({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string; total?: string }>;
}) {
  const resolved = await searchParams;
  const orderId = resolved.orderId || 'YAG-PENDING';
  const total = resolved.total && /^\d+$/.test(resolved.total) ? resolved.total : null;
  const dispatchInfo =
    siteConfig.operations.dispatchWindowText ?? 'Will be confirmed by email';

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
                    <Check className="w-8 h-8" aria-hidden="true" />
                  </div>

                  <span className="font-ui-label text-[11px] text-peach block mb-2">
                    Order Recorded
                  </span>
                  <h1 className="font-display text-4xl text-oat font-medium mb-3">
                    Order Confirmed
                  </h1>
                  <p className="text-sm text-apricot/95 max-w-sm mx-auto">
                    Thank you for your interest in {siteConfig.brandName}. Your request details have
                    been recorded.
                  </p>
                </div>

                <div className="rounded-[6px] bg-[#141C2B]/65 border border-white/15 p-5 text-left space-y-3 text-xs">
                  <div className="flex justify-between pb-3 border-b border-white/15">
                    <span className="text-apricot/90">Order Identifier</span>
                    <span className="font-semibold text-oat tabular-nums">{orderId}</span>
                  </div>
                  <div className="flex justify-between pb-3 border-b border-white/15">
                    <span className="text-apricot/90">Total Amount</span>
                    <span className="font-semibold text-peach tabular-nums">
                      {total ? `${siteConfig.currencySymbol}${total}` : 'Confirmed upon review'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-apricot/90">Dispatch Schedule</span>
                    <span className="font-medium text-oat">{dispatchInfo}</span>
                  </div>
                </div>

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
  searchParams: Promise<{ orderId?: string; total?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-aubergine text-center py-28 text-xs text-apricot">Loading order summary…</div>}>
      <OrderSuccessContent searchParams={searchParams} />
    </Suspense>
  );
}
