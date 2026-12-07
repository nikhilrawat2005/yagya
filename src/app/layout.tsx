import type { Metadata, Viewport } from 'next';
import {
  Fraunces,
  Outfit,
  Caveat,
} from 'next/font/google';
import './globals.css';
import { siteConfig } from '@/config/site';
import { ASSETS } from '@/lib/assets';
import { safeJsonLdStringify } from '@/lib/security/sanitize';
import { SmoothScrollProvider } from '@/components/motion/SmoothScrollProvider';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { CookieConsentBanner } from '@/components/legal/CookieConsentBanner';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['SOFT', 'opsz'],
  variable: '--font-fraunces',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-outfit',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-caveat',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  alternates: {
    canonical: './',
  },
  title: {
    default: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.brandName}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteConfig.siteUrl,
    siteName: siteConfig.brandName,
    title: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [{ url: ASSETS.brand.logoPrimary, alt: `${siteConfig.brandName} logo` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [ASSETS.brand.logoPrimary],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: ASSETS.brand.logoFlame, type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: ASSETS.brand.logoFlame,
  },
};

export const viewport: Viewport = {
  themeColor: '#141C2B',
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: siteConfig.brandName,
  legalName: siteConfig.legalEntityName,
  url: siteConfig.siteUrl,
  logo: `${siteConfig.siteUrl}${ASSETS.brand.logoPrimary.startsWith('/') ? '' : '/'}${ASSETS.brand.logoPrimary.replace(/^https?:\/\/[^/]+/, '')}`.startsWith('http')
    ? ASSETS.brand.logoPrimary.startsWith('http')
      ? ASSETS.brand.logoPrimary
      : `${siteConfig.siteUrl}${ASSETS.brand.logoPrimary}`
    : `${siteConfig.siteUrl}/assets/brand/logo-primary.png`,
  email: siteConfig.contactEmail,
  telephone: siteConfig.contactPhone,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '3rd Floor, A-2A/141, Janak Puri',
    addressLocality: 'New Delhi',
    addressRegion: 'Delhi',
    postalCode: '110058',
    addressCountry: 'IN',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: siteConfig.contactEmail,
    telephone: siteConfig.contactPhone,
    areaServed: 'IN',
    availableLanguage: ['English', 'Hindi'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={[
        fraunces.variable,
        outfit.variable,
        caveat.variable,
      ].join(' ')}
    >
      <body className="bg-navy text-oat antialiased font-sans selection:bg-flame selection:text-navy">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(organizationJsonLd) }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-[4px] focus:bg-flame focus:text-navy focus:font-semibold focus:text-xs"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <SmoothScrollProvider>
            <Navbar />
            <CartDrawer />
            <main id="main-content" className="min-h-[100dvh]">
              <PageTransition>{children}</PageTransition>
            </main>
            <Footer />
            <CookieConsentBanner />
          </SmoothScrollProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
