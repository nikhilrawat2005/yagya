import { products as baselineProducts, type Product } from '@/data/products';
import { getFirebaseAuth } from '@/lib/firebase/config';
import { getSupabaseAdminClient, getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/config';
import {
  mergeCatalog,
  productRowToProduct,
  type ProductRow,
  type StoredOrder,
  type StoredOrderItem,
} from '@/lib/supabase/mappers';

export type { StoredOrder, StoredOrderItem };

async function resolveClientIdToken(explicitToken?: string): Promise<string> {
  if (explicitToken) return explicitToken;
  const currentUser = getFirebaseAuth()?.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in again.');
  }
  return currentUser.getIdToken();
}

/**
 * Fetches the live product catalog from Supabase Postgres (merged with compliant baseline).
 */
export async function fetchLiveCatalog(): Promise<Product[]> {
  if (!isSupabaseConfigured) {
    return [...baselineProducts];
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      if (!res.ok) return [...baselineProducts];
      const data = (await res.json()) as { products?: Product[] };
      return Array.isArray(data.products) && data.products.length > 0
        ? data.products
        : [...baselineProducts];
    } catch {
      return [...baselineProducts];
    }
  }

  try {
    const supabase = getSupabaseAdminClient() ?? getSupabaseClient();
    if (!supabase) return [...baselineProducts];

    const { data, error } = await supabase.from('products').select('*');
    if (error || !data) {
      return [...baselineProducts];
    }

    const remote = (data as ProductRow[]).map(productRowToProduct);
    return mergeCatalog(remote);
  } catch {
    return [...baselineProducts];
  }
}

export async function upsertCatalogProduct(
  product: Product,
  idToken?: string
): Promise<Product> {
  const token = await resolveClientIdToken(idToken);
  const res = await fetch('/api/admin/catalog', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ product }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    product?: Product;
    message?: string;
  };
  if (!res.ok || !data.ok || !data.product) {
    throw new Error(data.message || 'Unable to save product to Supabase.');
  }
  return data.product;
}

export async function updateVariantStock(
  product: Product,
  variantId: string,
  nextStock: number,
  idToken?: string
): Promise<Product> {
  const safeStock = Math.max(0, Math.floor(Number.isFinite(nextStock) ? nextStock : 0));
  const updatedProduct: Product = {
    ...product,
    variants: product.variants.map((v) =>
      v.id === variantId ? { ...v, stock: safeStock } : v
    ),
  };
  return upsertCatalogProduct(updatedProduct, idToken);
}

export async function seedBaselineCatalog(idToken?: string): Promise<number> {
  const token = await resolveClientIdToken(idToken);
  const res = await fetch('/api/admin/catalog/seed', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await res.json()) as {
    ok?: boolean;
    seededCount?: number;
    message?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.message || 'Unable to sync catalog to Supabase.');
  }
  return Number(data.seededCount ?? 0);
}

export interface ServerOrderRequest {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: string;
  items: Array<{
    productId: string;
    variantId: string;
    quantity: number;
  }>;
}

export interface ServerOrderResponse {
  ok: true;
  orderId: string;
  trackingNumber: string;
  totalInr: number | null;
  status?: string;
  requiresPayment?: boolean;
  razorpayOrderId?: string | null;
  razorpayKeyId?: string | null;
  amountPaise?: number | null;
  currency?: string;
  createdAt?: string;
  timestamp?: string;
}

export async function recordOrderAndSubtractStock(
  orderInput: ServerOrderRequest,
  options?: { idToken?: string; idempotencyKey?: string }
): Promise<ServerOrderResponse | null> {
  if (!isSupabaseConfigured) return null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token =
    options?.idToken ??
    (await getFirebaseAuth()?.currentUser?.getIdToken().catch(() => undefined));
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options?.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: orderInput.name,
      email: orderInput.email,
      phone: orderInput.phone,
      address: orderInput.address,
      city: orderInput.city,
      state: orderInput.state,
      pincode: orderInput.pincode,
      paymentMethod: orderInput.paymentMethod,
      items: orderInput.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ServerOrderResponse> & {
    message?: string;
  };
  if (!res.ok || !data.ok || !data.orderId || !data.trackingNumber) {
    throw new Error(data.message || 'Unable to record order in Supabase.');
  }
  return data as ServerOrderResponse;
}

export async function getAllOrders(idToken?: string): Promise<StoredOrder[]> {
  const token = await resolveClientIdToken(idToken);
  const res = await fetch('/api/admin/orders', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  const data = (await res.json()) as {
    ok?: boolean;
    orders?: StoredOrder[];
    message?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.message || 'Unable to load orders from Supabase.');
  }
  return data.orders ?? [];
}
