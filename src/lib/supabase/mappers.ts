import { products as baselineProducts, type NutritionFact, type Product, type ProductImage, type ProductVariant } from '@/data/products';
import type { UserRole } from '@/lib/auth/roles';
import type { CategorySlug } from '@/lib/data/categories';

export interface StoredOrderItem {
  productId: string;
  variantId: string;
  quantity: number;
  priceInr: number | null;
}

export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'shipped'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export interface StoredOrder {
  orderId: string;
  trackingNumber: string;
  userId?: string | null;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  state: string;
  paymentMethod: string;
  items: StoredOrderItem[];
  totalInr: number | null;
  status: OrderStatus;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  phone?: string | null;
  age: number;
  role: UserRole;
  authProviders: string[];
  photoURL?: string | null;
  profileCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  category: string;
  category_slug: string;
  short_description: string;
  description: string;
  provenance: string | null;
  origin: string | null;
  images: ProductImage[] | null;
  variants: ProductVariant[] | null;
  badges: string[] | null;
  zero_added_sugar: boolean;
  needs_fssai_review: boolean | null;
  coming_soon: boolean | null;
  rating: number | null;
  review_count: number | null;
  serving_size: string | null;
  nutrition_facts: NutritionFact[] | null;
  nutrition_footnote: string | null;
  ingredients: string | null;
  allergen_advice: string | null;
  how_to_use: string[] | null;
  storage: string | null;
  tags: string[] | null;
  is_featured: boolean | null;
  is_bestseller: boolean | null;
  related_slugs: string[] | null;
  created_at?: string;
  updated_at?: string;
}

export interface UserRow {
  uid: string;
  email: string;
  first_name: string;
  last_name: string;
  display_name: string;
  phone: string | null;
  age: number;
  role: UserRole;
  auth_providers: string[] | null;
  photo_url: string | null;
  profile_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderRow {
  order_id: string;
  tracking_number: string;
  user_id: string | null;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  state: string;
  payment_method: string;
  items: StoredOrderItem[] | null;
  total_inr: number | null;
  status: OrderStatus;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  created_at: string;
}

export function normalizeVariant(raw: Record<string, unknown>): ProductVariant {
  return {
    id: String(raw.id ?? ''),
    label: String(raw.label ?? raw.weight ?? ''),
    weight: String(raw.weight ?? raw.label ?? ''),
    priceInr: typeof raw.priceInr === 'number' ? raw.priceInr : raw.priceInr != null ? Number(raw.priceInr) : null,
    mrpInr: typeof raw.mrpInr === 'number' ? raw.mrpInr : raw.mrpInr != null ? Number(raw.mrpInr) : null,
    sku: typeof raw.sku === 'string' ? raw.sku : null,
    stock: typeof raw.stock === 'number' ? raw.stock : Number(raw.stock ?? 0) || 0,
  };
}

export function normalizeProduct(raw: Product): Product {
  return {
    ...raw,
    provenance: raw.provenance ?? null,
    origin: raw.origin ?? null,
    images: Array.isArray(raw.images) ? raw.images : [],
    badges: Array.isArray(raw.badges) ? raw.badges : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    relatedSlugs: Array.isArray(raw.relatedSlugs) ? raw.relatedSlugs : [],
    zeroAddedSugar: Boolean(raw.zeroAddedSugar),
    needsFssaiReview: Boolean(raw.needsFssaiReview),
    comingSoon: Boolean(raw.comingSoon),
    rating: typeof raw.rating === 'number' ? raw.rating : raw.rating != null ? Number(raw.rating) : null,
    reviewCount: typeof raw.reviewCount === 'number' ? raw.reviewCount : raw.reviewCount != null ? Number(raw.reviewCount) : null,
    servingSize: raw.servingSize ?? null,
    nutritionFacts: Array.isArray(raw.nutritionFacts) && raw.nutritionFacts.length > 0
      ? raw.nutritionFacts
      : null,
    nutritionFootnote: raw.nutritionFootnote ?? null,
    ingredients: raw.ingredients ?? null,
    allergenAdvice: raw.allergenAdvice ?? null,
    howToUse: Array.isArray(raw.howToUse) && raw.howToUse.length > 0 ? raw.howToUse : null,
    storage: raw.storage ?? null,
    variants: Array.isArray(raw.variants)
      ? raw.variants.map((v) => normalizeVariant(v as unknown as Record<string, unknown>))
      : [],
  };
}

const DEPRECATED_PRODUCT_IDS = new Set([
  'prod-hazelnuts',
  'prod-haleel',
  'prod-seed-mix',
  'prod-dry-fruit-mixture',
  'prod-all-in-one',
]);

export function mergeCatalog(remoteProducts: Product[]): Product[] {
  const map = new Map<string, Product>();
  for (const base of baselineProducts) {
    map.set(base.id, base);
  }
  for (const remote of remoteProducts) {
    if (!remote || !remote.id || DEPRECATED_PRODUCT_IDS.has(remote.id) || remote.slug === 'hazelnuts') {
      continue;
    }
    const base = map.get(remote.id);
    if (base) {
      // Keep compliant baseline copy/nutrition while allowing stock and image overrides
      map.set(remote.id, {
        ...base,
        images: Array.isArray(remote.images) && remote.images.length > 0 ? remote.images : base.images,
        variants: base.variants.map((bv) => {
          const rv = remote.variants.find((v) => v.id === bv.id);
          return rv ? { ...bv, stock: rv.stock } : bv;
        }),
      });
    } else {
      map.set(remote.id, normalizeProduct(remote));
    }
  }
  return Array.from(map.values());
}

export function productRowToProduct(row: ProductRow): Product {
  return normalizeProduct({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    categorySlug: row.category_slug as CategorySlug,
    shortDescription: row.short_description,
    description: row.description,
    provenance: row.provenance,
    origin: row.origin,
    images: Array.isArray(row.images) ? row.images : [],
    variants: Array.isArray(row.variants) ? row.variants : [],
    badges: Array.isArray(row.badges) ? row.badges : [],
    zeroAddedSugar: Boolean(row.zero_added_sugar),
    needsFssaiReview: Boolean(row.needs_fssai_review),
    comingSoon: Boolean(row.coming_soon),
    rating: row.rating != null ? Number(row.rating) : null,
    reviewCount: row.review_count != null ? Number(row.review_count) : null,
    servingSize: row.serving_size,
    nutritionFacts: row.nutrition_facts,
    nutritionFootnote: row.nutrition_footnote,
    ingredients: row.ingredients,
    allergenAdvice: row.allergen_advice,
    howToUse: row.how_to_use,
    storage: row.storage,
    tags: Array.isArray(row.tags) ? row.tags : [],
    isFeatured: Boolean(row.is_featured),
    isBestseller: Boolean(row.is_bestseller),
    relatedSlugs: Array.isArray(row.related_slugs) ? row.related_slugs : [],
  });
}

export function productToProductRow(product: Product): ProductRow {
  const normalized = normalizeProduct(product);
  return {
    id: normalized.id,
    slug: normalized.slug,
    name: normalized.name,
    category: normalized.category,
    category_slug: normalized.categorySlug,
    short_description: normalized.shortDescription,
    description: normalized.description,
    provenance: normalized.provenance,
    origin: normalized.origin,
    images: normalized.images,
    variants: normalized.variants,
    badges: normalized.badges,
    zero_added_sugar: normalized.zeroAddedSugar,
    needs_fssai_review: Boolean(normalized.needsFssaiReview),
    coming_soon: Boolean(normalized.comingSoon),
    rating: normalized.rating,
    review_count: normalized.reviewCount,
    serving_size: normalized.servingSize,
    nutrition_facts: normalized.nutritionFacts,
    nutrition_footnote: normalized.nutritionFootnote,
    ingredients: normalized.ingredients,
    allergen_advice: normalized.allergenAdvice,
    how_to_use: normalized.howToUse,
    storage: normalized.storage,
    tags: normalized.tags,
    is_featured: Boolean(normalized.isFeatured),
    is_bestseller: Boolean(normalized.isBestseller),
    related_slugs: normalized.relatedSlugs,
    updated_at: new Date().toISOString(),
  };
}

export function userRowToUserProfile(row: UserRow, roleOverride?: UserRole): UserProfile {
  return {
    uid: row.uid,
    email: row.email,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    displayName: row.display_name || '',
    phone: row.phone ?? null,
    age: Number(row.age),
    role: roleOverride ?? (row.role === 'admin' ? 'admin' : 'customer'),
    authProviders: Array.isArray(row.auth_providers) ? row.auth_providers : [],
    photoURL: row.photo_url ?? null,
    profileCompleted: Boolean(row.profile_completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function orderRowToStoredOrder(row: OrderRow): StoredOrder {
  return {
    orderId: row.order_id,
    trackingNumber: row.tracking_number,
    userId: row.user_id,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    state: row.state,
    paymentMethod: row.payment_method,
    items: Array.isArray(row.items) ? row.items : [],
    totalInr: row.total_inr != null ? Number(row.total_inr) : null,
    status: row.status || 'confirmed',
    razorpayOrderId: row.razorpay_order_id ?? null,
    razorpayPaymentId: row.razorpay_payment_id ?? null,
    createdAt: row.created_at,
  };
}
