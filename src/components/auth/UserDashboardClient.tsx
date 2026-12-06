'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Minus,
  Plus,
  Receipt,
  Shield,
  ShoppingBag,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  EmailAuthProvider,
  linkWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { useAuth } from '@/components/auth/AuthProvider';
import { createGoogleProvider, getFirebaseAuth } from '@/lib/firebase/config';
import { saveUserProfile, splitFullName, type UserProfile } from '@/lib/supabase/users';
import { fetchLiveCatalog } from '@/lib/supabase/catalog';
import type { Product } from '@/data/products';
import { validatePasswordStrength } from '@/lib/validation/schemas';
import { UserOrdersPanel } from '@/components/auth/UserOrdersPanel';
import { ProductImageWithFallback } from '@/components/ui/ProductImageWithFallback';
import { useCartStore } from '@/lib/store/cartStore';
import { siteConfig } from '@/config/site';
import { PageBackgroundSet } from '@/components/editorial/PageBackgroundSet';
import { OatSheet } from '@/components/editorial/OatSheet';
import { GlowInput } from '@/components/ui/GlowInput';
import { GlowButton } from '@/components/ui/GlowButton';
import { Skeleton } from '@/components/ui/Skeleton';

function ProfileSettingsForm({
  user,
  profile,
  providerIds,
  refreshProfile,
}: {
  user: User;
  profile: UserProfile | null;
  providerIds: string[];
  refreshProfile: () => Promise<void>;
}) {
  const parsed = splitFullName(user.displayName);
  const [firstName, setFirstName] = useState(profile?.firstName || parsed.firstName);
  const [lastName, setLastName] = useState(profile?.lastName || parsed.lastName);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [age, setAge] = useState(profile?.age ? String(profile.age) : '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user.email) return;

    if (!firstName.trim() || !lastName.trim()) {
      setFeedback({ type: 'error', text: 'First name and last name are required.' });
      return;
    }
    const cleanedPhone = phone.trim();
    if (cleanedPhone && !/^\d{10}$/.test(cleanedPhone)) {
      setFeedback({ type: 'error', text: 'Phone number must be 10 digits or empty.' });
      return;
    }
    const ageNum = Number(age);
    if (!age.trim() || !Number.isInteger(ageNum) || ageNum < 13 || ageNum > 120) {
      setFeedback({ type: 'error', text: 'Enter a valid age between 13 and 120.' });
      return;
    }

    setSaving(true);
    try {
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await updateProfile(user, { displayName });
      const now = new Date().toISOString();
      await saveUserProfile({
        uid: user.uid,
        email: user.email,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName,
        phone: cleanedPhone || null,
        age: ageNum,
        authProviders: providerIds,
        photoURL: user.photoURL || null,
        profileCompleted: true,
        createdAt: profile?.createdAt || now,
        updatedAt: now,
      });
      await refreshProfile();
      setFeedback({ type: 'success', text: 'Your profile details (including phone & age) have been updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile right now.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-7">
      <h2 className="font-display text-2xl text-oat font-medium mb-1">
        Account Details
      </h2>
      <p className="text-xs text-sand mb-5">
        Update your personal details and contact number anytime.
      </p>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 p-3 rounded-[6px] border text-xs ${
            feedback.type === 'success'
              ? 'border-sage/50 bg-[#252905]/80 text-oat'
              : 'border-flame/60 bg-flame/20 text-oat'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <GlowInput
            name="firstName"
            label="First Name *"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <GlowInput
            name="lastName"
            label="Last Name *"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>

        <GlowInput
          name="email"
          label="Email Address"
          value={user.email || ''}
          readOnly
          inputClassName="opacity-80 cursor-not-allowed"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <GlowInput
            name="phone"
            label="Phone Number (Optional)"
            type="tel"
            inputMode="tel"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
            placeholder="9123456789"
          />
          <GlowInput
            name="age"
            label="Age *"
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={age}
            onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))}
          />
        </div>

        <GlowButton type="submit" variant="cta" disabled={saving}>
          <span>{saving ? 'Saving…' : 'Save Profile Changes'}</span>
        </GlowButton>
      </form>
    </OatSheet>
  );
}

function PasswordSecurityCard({
  user,
  profile,
  hasGoogle,
  hasPassword,
  refreshProfile,
}: {
  user: User;
  profile: UserProfile | null;
  hasGoogle: boolean;
  hasPassword: boolean;
  refreshProfile: () => Promise<void>;
}) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSetOrUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (!user.email) return;

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      setStatus({ type: 'error', text: passwordError });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setUpdating(true);
    try {
      const applyChange = async () => {
        if (hasPassword) {
          await updatePassword(user, newPassword);
        } else {
          const cred = EmailAuthProvider.credential(user.email!, newPassword);
          await linkWithCredential(user, cred);
        }
      };

      try {
        await applyChange();
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/requires-recent-login' && hasGoogle) {
          await reauthenticateWithPopup(user, createGoogleProvider());
          await applyChange();
        } else if (code === 'auth/requires-recent-login') {
          setStatus({
            type: 'error',
            text: 'For your security, please use "Send Password Reset Email" below or sign out and sign back in first.',
          });
          setUpdating(false);
          return;
        } else {
          throw err;
        }
      }

      const updatedProviders = Array.from(
        new Set(user.providerData.map((p) => p.providerId).concat('password'))
      );
      if (profile) {
        await saveUserProfile({
          ...profile,
          authProviders: updatedProviders,
          updatedAt: new Date().toISOString(),
        });
      }
      await refreshProfile();
      setNewPassword('');
      setConfirmPassword('');
      setStatus({
        type: 'success',
        text: 'Password updated! You can now sign in with your email and this new password anytime.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update password.',
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleSendResetEmail = async () => {
    setStatus(null);
    const auth = getFirebaseAuth();
    if (!auth || !user.email) return;

    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setStatus({
        type: 'success',
        text: 'If your account email is eligible, a password reset link has been sent.',
      });
    } catch {
      setStatus({
        type: 'success',
        text: 'If your account email is eligible, a password reset link has been sent.',
      });
    } finally {
      setResetSending(false);
    }
  };

  return (
    <OatSheet tone="warm" interactive={false} className="p-6 space-y-4">
      <div className="flex items-center gap-2 text-peach">
        <KeyRound className="w-4 h-4" aria-hidden="true" />
        <h2 className="font-display text-xl text-oat font-medium">
          Sign-In &amp; Password Security
        </h2>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between p-3 rounded-[6px] bg-oat/[0.08] border border-white/15">
          <span className="text-oat font-medium">Google Account</span>
          <span className={hasGoogle ? 'text-sage font-semibold' : 'text-sand/75'}>
            {hasGoogle ? 'Connected' : 'Not Linked'}
          </span>
        </div>
        <div className="flex items-center justify-between p-3 rounded-[6px] bg-oat/[0.08] border border-white/15">
          <span className="text-oat font-medium">Email &amp; Password</span>
          <span className={hasPassword ? 'text-sage font-semibold inline-flex items-center gap-1' : 'text-peach'}>
            {hasPassword ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Active
              </>
            ) : (
              'Not Set'
            )}
          </span>
        </div>
      </div>

      {status && (
        <div
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-[6px] border text-xs ${
            status.type === 'success'
              ? 'border-sage/50 bg-[#252905]/80 text-oat'
              : 'border-flame/60 bg-flame/20 text-oat'
          }`}
        >
          {status.text}
        </div>
      )}

      <form onSubmit={handleSetOrUpdatePassword} className="space-y-3 pt-2 border-t border-white/15">
        <p className="text-xs text-sand">
          {hasPassword
            ? 'Forgot or want to change your login password? Set a fresh password below:'
            : 'Set a password to enable direct email & password sign-in:'}
        </p>

        <GlowInput
          name="newPassword"
          label="New Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Min 10 chars (Aa1!)"
          leadingIcon={<Lock className="w-4 h-4" />}
          trailingSlot={
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="p-1 text-sand hover:text-oat cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          }
        />

        <GlowInput
          name="confirmNewPassword"
          label="Confirm New Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Repeat new password"
          leadingIcon={<Lock className="w-4 h-4" />}
        />

        <div className="flex flex-wrap gap-2 pt-1">
          <GlowButton type="submit" variant="primary" size="sm" disabled={updating} className="flex-1">
            {updating ? 'Updating…' : hasPassword ? 'Update Password' : 'Set Password'}
          </GlowButton>
          <GlowButton
            type="button"
            variant="secondary"
            size="sm"
            disabled={resetSending}
            onClick={handleSendResetEmail}
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{resetSending ? 'Sending…' : 'Email Reset Link'}</span>
          </GlowButton>
        </div>
      </form>
    </OatSheet>
  );
}

type UserPanel = 'dashboard' | 'cart' | 'orders' | 'preorders' | 'profile' | 'security';

export function UserDashboardClient() {
  const router = useRouter();
  const { user, profile, loading, isAdmin, refreshProfile, signOut } = useAuth();

  const [activePanel, setActivePanel] = useState<UserPanel>('dashboard');
  const [preOrderProducts, setPreOrderProducts] = useState<Product[]>([]);
  const [loadingPreOrders, setLoadingPreOrders] = useState(true);

  const cartItems = useCartStore((s) => s.items);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const subtotal = useCartStore((s) => s.getSubtotalInr());
  const freeShippingProgress = useCartStore((s) => s.getFreeShippingProgress());
  const openCart = useCartStore((s) => s.openCart);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const freeThreshold = siteConfig.operations.freeShippingThresholdInr;

  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    let active = true;
    fetchLiveCatalog()
      .then((products) => {
        if (active) {
          setPreOrderProducts(products.filter((p) => p.comingSoon));
          setLoadingPreOrders(false);
        }
      })
      .catch(() => {
        if (active) setLoadingPreOrders(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login?next=/dashboard');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-[100dvh] bg-navy pt-28 px-4 max-w-5xl mx-auto space-y-5">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const providerIds = user.providerData.map((p) => p.providerId);
  const hasGoogle = providerIds.includes('google.com');
  const hasPassword = providerIds.includes('password');
  const displayFirstName =
    profile?.firstName || splitFullName(user.displayName).firstName || user.email?.split('@')[0];

  const navItems: Array<{
    id: UserPanel;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'cart', label: 'My Cart', icon: ShoppingBag, badge: totalItems },
    { id: 'orders', label: 'Orders & Tracking', icon: Receipt },
    { id: 'preorders', label: 'Pre-Orders', icon: CalendarClock, badge: preOrderProducts.length },
    { id: 'profile', label: 'Edit Profile', icon: UserIcon },
    { id: 'security', label: 'Change Password', icon: KeyRound },
  ];

  return (
    <PageBackgroundSet
      page="signature"
      chapters={[
        {
          id: 'dashboard-01',
          chapterNumber: '01',
          chapterLabel: 'My Dashboard',
          compact: true,
          content: (
            <div className="max-w-6xl mx-auto pt-2 sm:pt-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Sidebar Navigation */}
                <aside className="lg:col-span-3 lg:sticky lg:top-24">
                  <OatSheet tone="medium" interactive={false} className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-3 pb-3.5 border-b border-white/15">
                      <div className="w-10 h-10 rounded-[6px] bg-flame/20 border border-flame/45 flex items-center justify-center text-peach shrink-0">
                        <UserIcon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-ui-label text-[9px] text-peach block">
                          {isAdmin ? 'Admin Account' : 'Pantry Member'}
                        </span>
                        <p className="text-xs font-semibold text-oat truncate">
                          {displayFirstName}
                        </p>
                        <p className="text-[11px] text-sand/85 truncate">{user.email}</p>
                      </div>
                    </div>

                    <nav
                      aria-label="Account sections"
                      className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
                    >
                      {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = activePanel === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActivePanel(item.id)}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0 lg:w-full ${
                              active
                                ? 'bg-flame text-navy font-semibold shadow-sm'
                                : 'bg-oat/[0.06] text-oat hover:bg-oat/[0.14] border border-white/10'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{item.label}</span>
                            </span>
                            {typeof item.badge === 'number' && item.badge > 0 && (
                              <span
                                className={`font-ui-label text-[10px] px-2 py-0.5 rounded-[4px] tabular-nums ${
                                  active
                                    ? 'bg-navy/15 text-navy font-semibold'
                                    : 'bg-oat/15 text-peach'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </nav>

                    <div className="pt-3 border-t border-white/15 flex lg:flex-col gap-2">
                      {isAdmin && (
                        <GlowButton
                          href="/admin"
                          variant="cta"
                          size="sm"
                          className="w-full justify-start"
                        >
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Admin Dashboard</span>
                        </GlowButton>
                      )}
                      <GlowButton
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full justify-start"
                        onClick={async () => {
                          await signOut();
                          router.push('/');
                        }}
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sign Out</span>
                      </GlowButton>
                    </div>
                  </OatSheet>
                </aside>

                {/* Main Content Area */}
                <div className="lg:col-span-9 space-y-5">
                  {activePanel === 'dashboard' && (
                    <>
                      <OatSheet tone="medium" interactive={false} className="p-6 sm:p-7">
                        <span className="font-ui-label text-[10px] text-peach block mb-1">
                          Member Account
                        </span>
                        <h1 className="font-display text-3xl sm:text-4xl text-oat font-medium leading-none">
                          Welcome back, {displayFirstName}
                        </h1>
                        <p className="text-xs sm:text-sm text-sand mt-2 max-w-xl">
                          Manage your Harvest Bag, track live orders, check upcoming pre-order harvests, or update your profile and password.
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 mt-5 border-t border-white/15">
                          <button
                            type="button"
                            onClick={() => setActivePanel('cart')}
                            className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 hover:border-peach/50 text-left transition-colors cursor-pointer"
                          >
                            <span className="font-ui-label text-[10px] text-peach block">My Cart</span>
                            <span className="font-display text-2xl text-oat font-semibold tabular-nums">
                              {totalItems}
                            </span>
                            <span className="text-[11px] text-sand block">
                              {subtotal !== null ? `${siteConfig.currencySymbol}${subtotal}` : 'View bag'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActivePanel('orders')}
                            className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 hover:border-peach/50 text-left transition-colors cursor-pointer"
                          >
                            <span className="font-ui-label text-[10px] text-peach block">Orders</span>
                            <span className="font-display text-xl text-oat font-semibold block mt-0.5">
                              Track
                            </span>
                            <span className="text-[11px] text-sand block">Live status</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActivePanel('preorders')}
                            className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 hover:border-peach/50 text-left transition-colors cursor-pointer"
                          >
                            <span className="font-ui-label text-[10px] text-peach block">Pre-Orders</span>
                            <span className="font-display text-2xl text-oat font-semibold tabular-nums">
                              {preOrderProducts.length}
                            </span>
                            <span className="text-[11px] text-sand block">Upcoming</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActivePanel('profile')}
                            className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 hover:border-peach/50 text-left transition-colors cursor-pointer"
                          >
                            <span className="font-ui-label text-[10px] text-peach block">Profile</span>
                            <span className="font-display text-xl text-oat font-semibold block mt-0.5">
                              {profile?.profileCompleted ? 'Verified' : 'Setup'}
                            </span>
                            <span className="text-[11px] text-sand block">Edit details</span>
                          </button>
                        </div>
                      </OatSheet>

                      <UserOrdersPanel user={user} />
                    </>
                  )}

                  {activePanel === 'cart' && (
                    <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-7 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
                        <div className="flex items-center gap-2.5">
                          <ShoppingBag className="w-5 h-5 text-peach" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-2xl text-oat font-medium leading-none">
                              My Harvest Bag ({totalItems})
                            </h2>
                            <p className="text-xs text-sand mt-1">
                              Review items in your cart, adjust quantities, or proceed to checkout.
                            </p>
                          </div>
                        </div>
                        <GlowButton type="button" variant="secondary" size="sm" onClick={openCart}>
                          Open Bag Drawer
                        </GlowButton>
                      </div>

                      {cartItems.length === 0 ? (
                        <div className="py-8 text-center space-y-3">
                          <p className="text-sm text-sand">Your Harvest Bag is currently empty.</p>
                          <GlowButton href="/shop" variant="cta" size="sm">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Explore Collection</span>
                          </GlowButton>
                        </div>
                      ) : (
                        <>
                          <ul className="space-y-3">
                            {cartItems.map((ci) => (
                              <li
                                key={ci.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[6px] bg-[#141C2B]/65 border border-white/15"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="relative w-14 h-14 rounded-[4px] overflow-hidden bg-navy/40 border border-white/15 shrink-0">
                                    <ProductImageWithFallback
                                      src={ci.product.images[0]?.src || ''}
                                      alt={ci.product.name}
                                      fill
                                      sizes="56px"
                                      className="object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/product/${ci.product.slug}`}
                                      className="text-sm font-medium text-oat hover:text-peach truncate block"
                                    >
                                      {ci.product.name}
                                    </Link>
                                    <p className="text-xs text-sand/85">
                                      Pack: {ci.variant.weight}
                                      {ci.variant.priceInr !== null
                                        ? ` · ${siteConfig.currencySymbol}${ci.variant.priceInr} each`
                                        : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3">
                                  <div className="flex items-center rounded-[4px] border border-white/25 bg-oat/[0.06]">
                                    <button
                                      type="button"
                                      onClick={() => updateQuantity(ci.id, -1)}
                                      aria-label={`Decrease ${ci.product.name} quantity`}
                                      className="w-8 h-8 flex items-center justify-center text-oat hover:text-peach cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                    <span className="w-8 text-center text-xs font-semibold text-oat tabular-nums">
                                      {ci.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => updateQuantity(ci.id, 1)}
                                      aria-label={`Increase ${ci.product.name} quantity`}
                                      className="w-8 h-8 flex items-center justify-center text-oat hover:text-peach cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>

                                  {ci.variant.priceInr !== null && (
                                    <span className="text-sm font-semibold text-peach tabular-nums min-w-[64px] text-right">
                                      {siteConfig.currencySymbol}{ci.variant.priceInr * ci.quantity}
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => removeItem(ci.id)}
                                    aria-label={`Remove ${ci.product.name} from bag`}
                                    className="p-2 text-sand/80 hover:text-flame cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>

                          <div className="pt-4 border-t border-white/15 space-y-3">
                            <div className="flex justify-between items-baseline text-sm tabular-nums">
                              <span className="text-sand">Bag Subtotal</span>
                              <span className="font-display text-2xl text-peach font-semibold">
                                {subtotal !== null
                                  ? `${siteConfig.currencySymbol}${subtotal}`
                                  : 'Confirmed at checkout'}
                              </span>
                            </div>

                            {freeThreshold !== null && freeShippingProgress !== null && subtotal !== null && (
                              <div className="space-y-1.5">
                                <div className="w-full bg-oat/10 rounded-[2px] h-1.5 overflow-hidden">
                                  <div
                                    className="h-full bg-flame transition-[width] duration-300"
                                    style={{ width: `${freeShippingProgress}%` }}
                                  />
                                </div>
                                <p className="text-xs text-sand/90">
                                  {subtotal >= freeThreshold
                                    ? 'Free dispatch unlocked on your bag.'
                                    : `Add ${siteConfig.currencySymbol}${freeThreshold - subtotal} more for free dispatch.`}
                                </p>
                              </div>
                            )}

                            <div className="flex flex-wrap gap-3 pt-1">
                              <GlowButton href="/checkout" variant="cta" size="sm">
                                Proceed to Checkout
                              </GlowButton>
                              <GlowButton href="/shop" variant="secondary" size="sm">
                                Continue Shopping
                              </GlowButton>
                            </div>
                          </div>
                        </>
                      )}
                    </OatSheet>
                  )}

                  {activePanel === 'orders' && <UserOrdersPanel user={user} />}

                  {activePanel === 'preorders' && (
                    <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-7 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
                        <div className="flex items-center gap-2.5">
                          <CalendarClock className="w-5 h-5 text-peach" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-2xl text-oat font-medium leading-none">
                              Pre-Orders &amp; Upcoming Harvests
                            </h2>
                            <p className="text-xs text-sand mt-1">
                              Seasonal or small-batch harvests open for advance enquiry and reservation.
                            </p>
                          </div>
                        </div>
                        <GlowButton href="/contact" variant="secondary" size="sm">
                          Enquire for Batch
                        </GlowButton>
                      </div>

                      {loadingPreOrders ? (
                        <div className="space-y-3">
                          <Skeleton className="h-20 w-full" />
                          <Skeleton className="h-20 w-full" />
                        </div>
                      ) : preOrderProducts.length === 0 ? (
                        <div className="py-8 text-center space-y-3">
                          <p className="text-sm text-sand max-w-md mx-auto">
                            All 35 seasonal harvests in our catalog are currently in stock for regular ordering. Need a bulk or custom advance batch? Reach out directly.
                          </p>
                          <div className="flex flex-wrap justify-center gap-2.5">
                            <GlowButton href="/shop" variant="cta" size="sm">
                              Shop In-Stock Harvests
                            </GlowButton>
                            <GlowButton href="/contact" variant="secondary" size="sm">
                              Request Custom Pre-Order
                            </GlowButton>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {preOrderProducts.map((p) => (
                            <div
                              key={p.id}
                              className="p-4 rounded-[6px] bg-[#141C2B]/65 border border-white/15 flex items-center gap-3.5"
                            >
                              <div className="relative w-16 h-16 rounded-[4px] overflow-hidden bg-navy/40 border border-white/15 shrink-0">
                                <ProductImageWithFallback
                                  src={p.images[0]?.src || ''}
                                  alt={p.name}
                                  fill
                                  sizes="64px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <span className="font-ui-label text-[9px] px-2 py-0.5 rounded-[4px] bg-flame/20 text-peach border border-flame/40 inline-block">
                                  Pre-Order / Coming Soon
                                </span>
                                <h3 className="text-sm font-medium text-oat truncate">{p.name}</h3>
                                <Link
                                  href={`/product/${p.slug}`}
                                  className="text-xs text-peach hover:text-oat underline underline-offset-4 inline-block"
                                >
                                  View Details &amp; Request
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </OatSheet>
                  )}

                  {activePanel === 'profile' && (
                    <ProfileSettingsForm
                      key={`${user.uid}-${profile?.updatedAt ?? 'init'}`}
                      user={user}
                      profile={profile}
                      providerIds={providerIds}
                      refreshProfile={refreshProfile}
                    />
                  )}

                  {activePanel === 'security' && (
                    <PasswordSecurityCard
                      user={user}
                      profile={profile}
                      hasGoogle={hasGoogle}
                      hasPassword={hasPassword}
                      refreshProfile={refreshProfile}
                    />
                  )}
                </div>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
