-- Run this in Supabase Dashboard -> SQL Editor to provision Yagya's database tables,
-- Row-Level Security (RLS) policies, and atomic checkout stock-subtraction RPC.

-- 1. Products Catalog Table
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  short_description TEXT NOT NULL,
  description TEXT NOT NULL,
  provenance TEXT,
  origin TEXT,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  zero_added_sugar BOOLEAN NOT NULL DEFAULT false,
  needs_fssai_review BOOLEAN NOT NULL DEFAULT false,
  coming_soon BOOLEAN NOT NULL DEFAULT false,
  rating NUMERIC,
  review_count INTEGER,
  serving_size TEXT,
  nutrition_facts JSONB,
  nutrition_footnote TEXT,
  ingredients TEXT,
  allergen_advice TEXT,
  how_to_use JSONB,
  storage TEXT,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_bestseller BOOLEAN NOT NULL DEFAULT false,
  related_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_category_slug ON public.products (category_slug);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products (slug);

-- 2. Users Profile Table (linked by Firebase Auth UID)
CREATE TABLE IF NOT EXISTS public.users (
  uid TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  age INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
  auth_providers JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_url TEXT,
  profile_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (email);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON public.users (created_at DESC);

-- 3. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  order_id TEXT PRIMARY KEY,
  tracking_number TEXT UNIQUE NOT NULL,
  user_id TEXT,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  pincode TEXT NOT NULL,
  state TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_inr NUMERIC,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'confirmed', 'packed', 'dispatched', 'shipped', 'delivered', 'failed', 'cancelled')),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  payment_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Safe idempotent migration for existing deployments
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMPTZ;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending_payment', 'confirmed', 'packed', 'dispatched', 'shipped', 'delivered', 'failed', 'cancelled'));

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON public.orders (razorpay_order_id);

-- 3b. Contact & Grievance Messages Table
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON public.contact_messages (created_at DESC);

-- 4. Enable Row-Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Public storefront read access for products; all writes & sensitive reads go through
-- Next.js API routes using SUPABASE_SERVICE_ROLE_KEY after Firebase Auth verification.
DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products"
ON public.products
FOR SELECT
USING (true);

-- Explicit schema, table, and RPC grants (required on Supabase projects with tightened default privileges)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT ALL ON TABLE public.products TO service_role;
GRANT ALL ON TABLE public.users TO service_role;
GRANT ALL ON TABLE public.orders TO service_role;
GRANT ALL ON TABLE public.contact_messages TO service_role;

-- 5. Atomic Order Creation & Stock Subtraction RPC
CREATE OR REPLACE FUNCTION public.place_order_and_subtract_stock(
  p_order_id TEXT,
  p_tracking_number TEXT,
  p_user_id TEXT,
  p_customer_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_address TEXT,
  p_city TEXT,
  p_pincode TEXT,
  p_state TEXT,
  p_payment_method TEXT,
  p_items JSONB,
  p_total_inr NUMERIC,
  p_status TEXT DEFAULT 'confirmed',
  p_created_at TIMESTAMPTZ DEFAULT now()
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product RECORD;
  v_current_variants JSONB;
  v_updated_variants JSONB;
BEGIN
  INSERT INTO public.orders (
    order_id,
    tracking_number,
    user_id,
    customer_name,
    email,
    phone,
    address,
    city,
    pincode,
    state,
    payment_method,
    items,
    total_inr,
    status,
    created_at
  ) VALUES (
    p_order_id,
    p_tracking_number,
    p_user_id,
    p_customer_name,
    p_email,
    p_phone,
    p_address,
    p_city,
    p_pincode,
    p_state,
    p_payment_method,
    COALESCE(p_items, '[]'::jsonb),
    p_total_inr,
    COALESCE(p_status, 'confirmed'),
    COALESCE(p_created_at, now())
  );

  -- Only subtract inventory immediately for confirmed orders (e.g. verified COD).
  -- Prepaid orders start in 'pending_payment' and subtract stock via confirm_paid_order_and_subtract_stock.
  IF COALESCE(p_status, 'confirmed') = 'confirmed' THEN
    PERFORM public._subtract_stock_for_order_items(COALESCE(p_items, '[]'::jsonb));
  END IF;
END;
$$;

-- Shared internal helper for atomic stock subtraction (not exposed to anon/authenticated)
CREATE OR REPLACE FUNCTION public._subtract_stock_for_order_items(p_items JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product RECORD;
  v_current_variants JSONB;
  v_updated_variants JSONB;
BEGIN
  FOR v_product IN
    SELECT DISTINCT item->>'productId' AS product_id
    FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) AS item
    WHERE COALESCE(item->>'productId', '') <> ''
  LOOP
    SELECT variants INTO v_current_variants
    FROM public.products
    WHERE id = v_product.product_id
    FOR UPDATE;

    IF FOUND AND jsonb_typeof(v_current_variants) = 'array' THEN
      SELECT COALESCE(
        jsonb_agg(
          CASE
            WHEN ordered.qty > 0 THEN
              jsonb_set(
                variant_elem,
                '{stock}',
                to_jsonb(GREATEST(0, COALESCE((variant_elem->>'stock')::int, 0) - ordered.qty))
              )
            ELSE variant_elem
          END
          ORDER BY ord
        ),
        '[]'::jsonb
      )
      INTO v_updated_variants
      FROM jsonb_array_elements(v_current_variants) WITH ORDINALITY AS t(variant_elem, ord)
      LEFT JOIN (
        SELECT
          item->>'variantId' AS variant_id,
          SUM(GREATEST(0, COALESCE((item->>'quantity')::int, 0)))::int AS qty
        FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) AS item
        WHERE item->>'productId' = v_product.product_id
        GROUP BY item->>'variantId'
      ) AS ordered
      ON ordered.variant_id = variant_elem->>'id';

      UPDATE public.products
      SET variants = v_updated_variants,
          updated_at = now()
      WHERE id = v_product.product_id;
    END IF;
  END LOOP;
END;
$$;

-- 6. Atomic Paid Order Confirmation & Stock Subtraction RPC (idempotent)
CREATE OR REPLACE FUNCTION public.confirm_paid_order_and_subtract_stock(
  p_order_id TEXT,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
BEGIN
  SELECT order_id, status, items, razorpay_order_id
  INTO v_order
  FROM public.orders
  WHERE order_id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- Already confirmed/fulfilled: idempotent success without double-subtracting stock
  IF v_order.status IN ('confirmed', 'packed', 'dispatched', 'shipped', 'delivered') THEN
    RETURN TRUE;
  END IF;

  IF v_order.status <> 'pending_payment' THEN
    RETURN FALSE;
  END IF;

  IF v_order.razorpay_order_id IS NOT NULL
     AND p_razorpay_order_id IS NOT NULL
     AND v_order.razorpay_order_id <> p_razorpay_order_id THEN
    RETURN FALSE;
  END IF;

  UPDATE public.orders
  SET status = 'confirmed',
      razorpay_order_id = COALESCE(razorpay_order_id, p_razorpay_order_id),
      razorpay_payment_id = p_razorpay_payment_id,
      payment_verified_at = now()
  WHERE order_id = p_order_id;

  PERFORM public._subtract_stock_for_order_items(COALESCE(v_order.items, '[]'::jsonb));
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_and_subtract_stock(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, NUMERIC, TEXT, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.place_order_and_subtract_stock(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, NUMERIC, TEXT, TIMESTAMPTZ
) TO service_role;

REVOKE ALL ON FUNCTION public._subtract_stock_for_order_items(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._subtract_stock_for_order_items(JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.confirm_paid_order_and_subtract_stock(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_paid_order_and_subtract_stock(TEXT, TEXT, TEXT) TO service_role;
