import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdminRequest } from '@/lib/firebase/verifyToken';
import { safeJsonError, verifySameOrigin } from '@/lib/security/http';
import { sanitizeNoSqlKeys } from '@/lib/security/sanitize';
import { isDelhiCodEnabled, setDelhiCodEnabled } from '@/lib/settings/storeSettings';

export const dynamic = 'force-dynamic';

const codToggleSchema = z
  .object({
    delhiCodEnabled: z.boolean(),
  })
  .strict();

export async function GET(request: Request) {
  const authResult = await verifyAdminRequest(request);
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, message: authResult.message },
      { status: authResult.status }
    );
  }

  const delhiCodEnabled = await isDelhiCodEnabled();
  return NextResponse.json({
    ok: true,
    delhiCodEnabled,
  });
}

export async function PUT(request: Request) {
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

  try {
    const rawBody = sanitizeNoSqlKeys(await request.json());
    const parsed = codToggleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeJsonError(400, 'Invalid COD toggle payload.');
    }

    const updated = await setDelhiCodEnabled(parsed.data.delhiCodEnabled);
    return NextResponse.json({
      ok: true,
      delhiCodEnabled: updated,
    });
  } catch (err) {
    return safeJsonError(400, 'Unable to update COD availability.', err);
  }
}
