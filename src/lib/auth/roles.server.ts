import 'server-only';
import type { UserRole } from '@/lib/auth/roles';

export function getAdminEmails(): string[] {
  const envRaw = process.env.ADMIN_EMAILS || '';
  const fromEnv = envRaw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set(fromEnv));
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return getAdminEmails().includes(normalized);
}

export function getUserRole(email?: string | null): UserRole {
  return isAdminEmail(email) ? 'admin' : 'customer';
}
