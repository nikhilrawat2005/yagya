import { redirect } from 'next/navigation';
import { getProducts, getCategories } from '@/lib/services/productService';
import { AdminDashboardClient } from '@/components/auth/AdminDashboardClient';
import { getServerSessionClaims, requireAdminSession } from '@/lib/firebase/verifyToken';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const adminClaims = await requireAdminSession();
  if (!adminClaims) {
    const userClaims = await getServerSessionClaims();
    redirect(userClaims ? '/dashboard' : '/login?next=/admin');
  }

  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories(),
  ]);

  return <AdminDashboardClient products={products} categories={categories} />;
}
