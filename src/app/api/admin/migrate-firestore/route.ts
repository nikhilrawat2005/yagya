import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { Product } from '@/data/products';
import { getUserRole } from '@/lib/auth/roles.server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import {
  normalizeProduct,
  productToProductRow,
  type OrderRow,
  type StoredOrder,
  type UserProfile,
  type UserRow,
} from '@/lib/supabase/mappers';

const migratePayloadSchema = z
  .object({
    products: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
    orders: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
    users: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
  })
  .strict();

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Cross-origin request rejected.');
  }

  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Supabase database is not configured yet.');
  }

  try {
    const rawBody = await request.json();
    const parsed = migratePayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeJsonError(400, 'Invalid Firestore migration payload.');
    }

    const incomingProducts = (parsed.data.products || []) as unknown as Product[];
    const incomingOrders = (parsed.data.orders || []) as unknown as StoredOrder[];
    const incomingUsers = (parsed.data.users || []) as unknown as UserProfile[];

    let productsCount = 0;
    let ordersCount = 0;
    let usersCount = 0;

    if (incomingProducts.length > 0) {
      const productRows = incomingProducts
        .filter((p) => p && p.id && p.slug && p.name)
        .map((p) => productToProductRow(normalizeProduct(p)));

      if (productRows.length > 0) {
        const { error } = await supabase
          .from('products')
          .upsert(productRows, { onConflict: 'id' });
        if (error) {
          return safeJsonError(500, 'Products migration failed.', error);
        }
        productsCount = productRows.length;
      }
    }

    if (incomingOrders.length > 0) {
      const orderRows: OrderRow[] = incomingOrders
        .filter((o) => o && o.orderId && o.trackingNumber)
        .map((o) => ({
          order_id: o.orderId,
          tracking_number: o.trackingNumber,
          user_id: o.userId ?? null,
          customer_name: o.customerName || 'Guest',
          email: o.email || '',
          phone: o.phone || '',
          address: o.address || '',
          city: o.city || '',
          pincode: o.pincode || '',
          state: o.state || '',
          payment_method: o.paymentMethod || 'upi',
          items: Array.isArray(o.items) ? o.items : [],
          total_inr: o.totalInr ?? null,
          status: o.status || 'confirmed',
          created_at: o.createdAt || new Date().toISOString(),
        }));

      if (orderRows.length > 0) {
        const { error } = await supabase
          .from('orders')
          .upsert(orderRows, { onConflict: 'order_id' });
        if (error) {
          return safeJsonError(500, 'Orders migration failed.', error);
        }
        ordersCount = orderRows.length;
      }
    }

    if (incomingUsers.length > 0) {
      const now = new Date().toISOString();
      const userRows: UserRow[] = incomingUsers
        .filter((u) => u && u.uid && u.email)
        .map((u) => {
          const email = u.email.trim().toLowerCase();
          return {
            uid: u.uid,
            email,
            first_name: u.firstName || '',
            last_name: u.lastName || '',
            display_name: u.displayName || '',
            phone: u.phone ?? null,
            age: Number.isFinite(Number(u.age)) ? Math.floor(Number(u.age)) : 18,
            role: getUserRole(email),
            auth_providers: Array.isArray(u.authProviders) ? u.authProviders : [],
            photo_url: u.photoURL ?? null,
            profile_completed: Boolean(u.profileCompleted),
            created_at: u.createdAt || now,
            updated_at: u.updatedAt || now,
          };
        });

      if (userRows.length > 0) {
        const { error } = await supabase
          .from('users')
          .upsert(userRows, { onConflict: 'uid' });
        if (error) {
          return safeJsonError(500, 'Users migration failed.', error);
        }
        usersCount = userRows.length;
      }
    }

    return NextResponse.json({
      ok: true,
      productsCount,
      ordersCount,
      usersCount,
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid Firestore migration payload.' },
      { status: 400 }
    );
  }
}
