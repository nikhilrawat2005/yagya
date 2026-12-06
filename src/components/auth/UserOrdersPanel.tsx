'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  Package,
  Receipt,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { StoredOrder } from '@/lib/supabase/mappers';
import { siteConfig } from '@/config/site';
import { OatSheet } from '@/components/editorial/OatSheet';
import { GlowButton } from '@/components/ui/GlowButton';
import { Skeleton } from '@/components/ui/Skeleton';

interface UserOrdersPanelProps {
  user: User;
}

const TRACKING_STEPS = [
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'packed', label: 'Packed', icon: Package },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: MapPin },
] as const;

function getStepIndex(status: string): number {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'delivered') return 3;
  if (normalized === 'shipped' || normalized === 'in_transit') return 2;
  if (normalized === 'packed' || normalized === 'processing') return 1;
  return 0;
}

function formatOrderDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function UserOrdersPanel({ user }: UserOrdersPanelProps) {
  const [orders, setOrders] = useState<StoredOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedTracking, setCopiedTracking] = useState<string | null>(null);

  const fetchOrdersFromApi = useCallback(async () => {
    const token = await user.getIdToken();
    const res = await fetch('/api/orders', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      orders?: StoredOrder[];
      message?: string;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.message || 'Unable to load your orders.');
    }
    return data.orders ?? [];
  }, [user]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchOrdersFromApi();
      setOrders(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your orders.');
    } finally {
      setLoading(false);
    }
  }, [fetchOrdersFromApi]);

  useEffect(() => {
    let active = true;
    fetchOrdersFromApi()
      .then((rows) => {
        if (active) {
          setOrders(rows);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load your orders.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchOrdersFromApi]);

  const handleCopyTracking = async (trackingNumber: string) => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTracking(trackingNumber);
      setTimeout(() => setCopiedTracking(null), 1800);
    } catch {
      // Clipboard write unavailable
    }
  };

  return (
    <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <Receipt className="w-5 h-5 text-peach" aria-hidden="true" />
          <div>
            <h2 className="font-display text-2xl text-oat font-medium leading-none">
              My Orders &amp; Tracking
            </h2>
            <p className="text-xs text-sand mt-1">
              Track live dispatch status and review your past Yagya orders.
            </p>
          </div>
        </div>

        <GlowButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </GlowButton>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-[6px] border border-flame/60 bg-flame/20 text-xs text-oat"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : orders.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-sand">
            You have not placed any orders on this account yet.
          </p>
          <GlowButton href="/shop" variant="cta" size="sm">
            Explore Collection
          </GlowButton>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const isCancelled = ord.status.trim().toLowerCase() === 'cancelled';
            const stepIndex = getStepIndex(ord.status);

            return (
              <div
                key={ord.orderId}
                className="p-4 sm:p-5 rounded-[8px] bg-[#141C2B]/65 border border-white/15 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-ui-label text-[11px] text-peach font-semibold">
                        {ord.orderId}
                      </span>
                      <span className="text-[11px] text-sand/85">
                        · Placed {formatOrderDate(ord.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-sand">
                      <span>Tracking ID:</span>
                      <code className="px-2 py-0.5 rounded-[4px] bg-oat/10 text-oat font-mono text-[11px]">
                        {ord.trackingNumber}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyTracking(ord.trackingNumber)}
                        className="inline-flex items-center gap-1 text-[11px] text-peach hover:text-oat cursor-pointer"
                        aria-label={`Copy tracking number ${ord.trackingNumber}`}
                      >
                        {copiedTracking === ord.trackingNumber ? (
                          <>
                            <Check className="w-3 h-3 text-sage" aria-hidden="true" />
                            <span className="text-sage">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <span className="font-display text-2xl text-peach font-semibold block leading-none">
                      {ord.totalInr !== null
                        ? `${siteConfig.currencySymbol}${ord.totalInr}`
                        : 'Pending'}
                    </span>
                    <span className="font-ui-label text-[10px] text-sand uppercase mt-1 inline-block">
                      {ord.paymentMethod}
                    </span>
                  </div>
                </div>

                {/* Live Tracking Progress */}
                {isCancelled ? (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-[6px] bg-flame/20 border border-flame/50 text-xs text-oat">
                    <XCircle className="w-4 h-4 text-peach shrink-0" aria-hidden="true" />
                    <span>Order Cancelled</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {TRACKING_STEPS.map((step, idx) => {
                      const StepIcon = step.icon;
                      const reached = idx <= stepIndex;
                      return (
                        <div
                          key={step.key}
                          className={`p-2.5 rounded-[6px] border text-center transition-colors ${
                            reached
                              ? 'bg-flame/20 border-flame/60 text-oat'
                              : 'bg-oat/[0.04] border-white/10 text-sand/60'
                          }`}
                        >
                          <StepIcon
                            className={`w-4 h-4 mx-auto mb-1 ${
                              reached ? 'text-peach' : 'text-sand/50'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="font-ui-label text-[9px] block">{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items & Address */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
                  <div className="space-y-1">
                    <span className="font-ui-label text-[10px] text-peach block">
                      Items ({ord.items.length})
                    </span>
                    <ul className="space-y-1 text-sand">
                      {ord.items.map((item, idx) => (
                        <li key={`${item.productId}-${item.variantId}-${idx}`} className="flex justify-between gap-2 tabular-nums">
                          <span className="truncate">
                            {item.productId} ({item.variantId}) × {item.quantity}
                          </span>
                          {item.priceInr !== null && (
                            <span className="text-oat font-medium shrink-0">
                              {siteConfig.currencySymbol}{item.priceInr * item.quantity}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1">
                    <span className="font-ui-label text-[10px] text-peach block">
                      Delivery Address
                    </span>
                    <p className="text-sand leading-relaxed">
                      {ord.customerName} · {ord.phone}
                      <br />
                      {ord.address}, {ord.city}, {ord.state} {ord.pincode}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </OatSheet>
  );
}
