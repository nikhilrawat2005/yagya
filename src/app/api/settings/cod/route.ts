import { NextResponse } from 'next/server';
import { isDelhiCodEnabled } from '@/lib/settings/storeSettings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const delhiCodEnabled = await isDelhiCodEnabled();
  return NextResponse.json({
    ok: true,
    delhiCodEnabled,
  });
}
