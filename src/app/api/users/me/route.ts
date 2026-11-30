import { NextResponse } from 'next/server';
import { getUserRole } from '@/lib/auth/roles';
import { verifyFirebaseUserRequest } from '@/lib/firebase/verifyToken';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import {
  userRowToUserProfile,
  type UserProfile,
  type UserRow,
} from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: 'Supabase database is not configured yet.' },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('uid', authResult.uid)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { ok: false, message: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ ok: true, profile: null });
  }

  return NextResponse.json({
    ok: true,
    profile: userRowToUserProfile(data as UserRow),
  });
}

export async function PUT(request: Request) {
  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: 'Supabase database is not configured yet.' },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { profile?: Partial<UserProfile> };
    const p = body?.profile;
    if (!p) {
      return NextResponse.json(
        { ok: false, message: 'Profile payload is required.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const normalizedEmail = authResult.email.trim().toLowerCase();
    const row: UserRow = {
      uid: authResult.uid,
      email: normalizedEmail,
      first_name: (p.firstName || '').trim(),
      last_name: (p.lastName || '').trim(),
      display_name: (p.displayName || '').trim(),
      phone: p.phone?.trim() || null,
      age: Number.isFinite(Number(p.age)) ? Math.floor(Number(p.age)) : 18,
      role: getUserRole(normalizedEmail),
      auth_providers: Array.isArray(p.authProviders) ? p.authProviders : [],
      photo_url: p.photoURL || null,
      profile_completed: Boolean(p.profileCompleted),
      created_at: p.createdAt || now,
      updated_at: p.updatedAt || now,
    };

    const { data, error } = await supabase
      .from('users')
      .upsert(row, { onConflict: 'uid' })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || 'Unable to save user profile to Supabase.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      profile: userRowToUserProfile(data as UserRow),
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid profile request payload.' },
      { status: 400 }
    );
  }
}
