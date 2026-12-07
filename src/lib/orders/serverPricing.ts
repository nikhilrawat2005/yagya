import 'server-only';
import { siteConfig } from '@/config/site';
import { isDelhiCodEnabled } from '@/lib/settings/storeSettings';
import { fetchLiveCatalog } from '@/lib/supabase/catalog';
import type { StoredOrderItem } from '@/lib/supabase/mappers';

export interface RequestedOrderItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface ComputedOrderPricing {
  items: StoredOrderItem[];
  itemsSummary: Array<{ label: string; quantity: number; lineTotalInr: number | null }>;
  subtotalInr: number | null;
  shippingFeeInr: number | null;
  codHandlingFeeInr: number | null;
  totalInr: number | null;
}

export class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Recomputes line item prices, shipping, COD handling fee, and grand total
 * strictly on the server from authoritative catalog data.
 * Any client-supplied prices or totals are ignored.
 */
export async function computeAuthoritativeOrder(
  requestedItems: RequestedOrderItem[],
  paymentMethod: 'upi' | 'card' | 'cod',
  state: string
): Promise<ComputedOrderPricing> {
  if (paymentMethod === 'cod') {
    const codEnabled = await isDelhiCodEnabled();
    if (!codEnabled) {
      throw new OrderValidationError(
        'Cash on Delivery (COD) is currently unavailable. Please pay online via UPI or Card.',
        400
      );
    }
    if (state.trim().toLowerCase() !== 'delhi') {
      throw new OrderValidationError(
        'Cash on Delivery (COD) is available for delivery addresses in Delhi only.',
        400
      );
    }
  }

  // Merge duplicate productId+variantId entries to prevent split-quantity limit bypasses
  const mergedCounts = new Map<string, RequestedOrderItem>();
  for (const item of requestedItems) {
    const key = `${item.productId}::${item.variantId}`;
    const existing = mergedCounts.get(key);
    const nextQty = (existing?.quantity ?? 0) + item.quantity;
    if (nextQty > 20) {
      throw new OrderValidationError('Maximum 20 units allowed per product variant.', 400);
    }
    mergedCounts.set(key, {
      productId: item.productId,
      variantId: item.variantId,
      quantity: nextQty,
    });
  }

  const catalog = await fetchLiveCatalog();
  const productMap = new Map(catalog.map((p) => [p.id, p]));

  const authoritativeItems: StoredOrderItem[] = [];
  const itemsSummary: Array<{ label: string; quantity: number; lineTotalInr: number | null }> = [];
  let subtotal = 0;
  let allPricesAvailable = siteConfig.featureFlags.showPrices;

  for (const reqItem of mergedCounts.values()) {
    const product = productMap.get(reqItem.productId);
    if (!product) {
      throw new OrderValidationError('One or more selected products do not exist.', 400);
    }
    if (product.comingSoon) {
      throw new OrderValidationError(`"${product.name}" is not available for order yet.`, 400);
    }

    const variant = product.variants.find((v) => v.id === reqItem.variantId);
    if (!variant) {
      throw new OrderValidationError(
        `Invalid pack variant selected for "${product.name}".`,
        400
      );
    }
    if (variant.stock < reqItem.quantity) {
      throw new OrderValidationError(
        `Insufficient stock for "${product.name}" (${variant.weight}).`,
        409
      );
    }

    const authoritativeUnitPrice =
      allPricesAvailable && variant.priceInr !== null ? variant.priceInr : null;

    if (authoritativeUnitPrice === null) {
      allPricesAvailable = false;
    } else {
      subtotal += authoritativeUnitPrice * reqItem.quantity;
    }

    authoritativeItems.push({
      productId: product.id,
      variantId: variant.id,
      quantity: reqItem.quantity,
      priceInr: authoritativeUnitPrice,
    });
    itemsSummary.push({
      label: `${product.name} (${variant.weight})`,
      quantity: reqItem.quantity,
      lineTotalInr: authoritativeUnitPrice !== null ? authoritativeUnitPrice * reqItem.quantity : null,
    });
  }

  if (!allPricesAvailable) {
    return {
      items: authoritativeItems,
      itemsSummary,
      subtotalInr: null,
      shippingFeeInr: null,
      codHandlingFeeInr: null,
      totalInr: null,
    };
  }

  const freeThreshold = siteConfig.operations.freeShippingThresholdInr ?? 499;
  const standardShipping = siteConfig.operations.standardShippingFeeInr ?? 99;
  const shippingFeeInr = subtotal >= freeThreshold ? 0 : standardShipping;
  const codHandlingFeeInr =
    paymentMethod === 'cod'
      ? subtotal >= freeThreshold
        ? siteConfig.operations.codHandlingFeeAboveThresholdInr
        : siteConfig.operations.codHandlingFeeBelowThresholdInr
      : 0;

  return {
    items: authoritativeItems,
    itemsSummary,
    subtotalInr: subtotal,
    shippingFeeInr,
    codHandlingFeeInr,
    totalInr: subtotal + shippingFeeInr + codHandlingFeeInr,
  };
}
