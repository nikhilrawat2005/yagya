import { NextResponse } from 'next/server';
import { getUserRole } from '@/lib/auth/roles.server';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError } from '@/lib/security/http';
import { getSupabaseAdminClient } from '@/lib/supabase/config';
import { userRowToUserProfile, type UserRow } from '@/lib/supabase/mappers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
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

  const { data, error } = await supabase
    .from('users')
    .select(
      'uid, email, first_name, last_name, display_name, phone, age, role, auth_providers, photo_url, profile_completed, created_at, updated_at'
    )
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    return safeJsonError(500, 'Unable to load users right now.', error);
  }

  return NextResponse.json({
    ok: true,
    users: ((data || []) as UserRow[]).map((row) =>
      userRowToUserProfile(row, getUserRole(row.email))
    ),
  });
}
