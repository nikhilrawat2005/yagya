import { NextResponse } from 'next/server';
import { getUserRole, isAdminEmail } from '@/lib/auth/roles.server';
import { verifyFirebaseUserRequest } from '@/lib/firebase/verifyToken';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { userRowToUserProfile, type UserRow } from '@/lib/supabase/mappers';
import { userProfileUpdateSchema, zodErrorsToRecord } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

const USER_SELECT_COLUMNS =
  'uid, email, first_name, last_name, display_name, phone, age, role, auth_providers, photo_url, profile_completed, created_at, updated_at';

export async function GET(request: Request) {
  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const role = getUserRole(authResult.email);
  const isAdmin = isAdminEmail(authResult.email);

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({
      ok: true,
      profile: null,
      role,
      isAdmin,
    });
  }

  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT_COLUMNS)
    .eq('uid', authResult.uid)
    .maybeSingle();

  if (error) {
    return safeJsonError(500, 'Unable to load your profile right now.', error);
  }

  if (!data) {
    return NextResponse.json({ ok: true, profile: null, role, isAdmin });
  }

  const profile = userRowToUserProfile(data as UserRow, role);
  return NextResponse.json({
    ok: true,
    profile,
    role,
    isAdmin,
  });
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const authResult = await verifyFirebaseUserRequest(request);
  if (!authResult.ok) {
    return safeJsonError(authResult.status, authResult.message);
  }

  const rl = await checkRateLimit(`profile:${authResult.uid}`, {
    id: 'profile_update',
    limit: 20,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return safeJsonError(503, 'Database service is temporarily unavailable.');
  }

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json()) as { profile?: unknown };
    const parsed = userProfileUpdateSchema.safeParse(rawBody?.profile);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errors: zodErrorsToRecord(parsed.error),
          message: 'Invalid profile details provided.',
        },
        { status: 400 }
      );
    }

    const p = parsed.data;
    const now = new Date().toISOString();
    const normalizedEmail = authResult.email.trim().toLowerCase();
    const role = getUserRole(normalizedEmail);

    const { data: existingRow } = await supabase
      .from('users')
      .select('created_at')
      .eq('uid', authResult.uid)
      .maybeSingle();

    const fullName =
      p.displayName?.trim() || `${p.firstName.trim()} ${p.lastName.trim()}`.trim();

    const row: UserRow = {
      uid: authResult.uid,
      email: normalizedEmail,
      first_name: p.firstName.trim(),
      last_name: p.lastName.trim(),
      display_name: fullName,
      phone: p.phone ? p.phone.trim() : null,
      age: p.age,
      role,
      auth_providers: p.authProviders ?? [],
      photo_url: p.photoURL ?? null,
      profile_completed: Boolean(p.profileCompleted),
      created_at: (existingRow as { created_at?: string } | null)?.created_at || now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from('users')
      .upsert(row, { onConflict: 'uid' })
      .select(USER_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      return safeJsonError(500, 'Unable to save user profile right now.', error);
    }

    return NextResponse.json({
      ok: true,
      profile: userRowToUserProfile(data as UserRow, role),
      role,
      isAdmin: isAdminEmail(normalizedEmail),
    });
  } catch (err) {
    return safeJsonError(400, 'Invalid profile request payload.', err);
  }
}
