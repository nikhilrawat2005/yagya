import { redirect } from 'next/navigation';
import { UserDashboardClient } from '@/components/auth/UserDashboardClient';
import { getServerSessionClaims } from '@/lib/firebase/verifyToken';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const claims = await getServerSessionClaims();
  if (!claims) {
    redirect('/login?next=/dashboard');
  }

  return <UserDashboardClient />;
}
