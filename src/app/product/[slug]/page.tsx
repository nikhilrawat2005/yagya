import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductBySlug, getProducts } from '@/lib/services/productService';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';
import { siteConfig } from '@/config/site';
import { safeJsonLdStringify } from '@/lib/security/sanitize';

export const revalidate = 300;

export async function generateStaticParams() {
  const allProducts = await getProducts();
  return allProducts.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return {
      title: 'Product Not Found',
    };
  }
  const canonicalUrl = `${siteConfig.siteUrl}/product/${product.slug}`;
  const ogImage = product.images[0]?.src
    ? product.images[0].src.startsWith('http')
      ? product.images[0].src
      : `${siteConfig.siteUrl}${product.images[0].src}`
    : undefined;

  return {
    title: product.name,
    description: product.shortDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${product.name} | ${siteConfig.brandName}`,
      description: product.shortDescription,
      url: canonicalUrl,
      type: 'website',
      ...(ogImage ? { images: [{ url: ogImage, alt: product.name }] } : {}),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = await params;
  const product = await getProductBySlug(resolvedParams.slug);

  if (!product) {
    notFound();
  }

  const allProducts = await getProducts();
  const relatedProducts = allProducts.filter((p) =>
    product.relatedSlugs?.includes(p.slug)
  );

  const primaryPrice =
    siteConfig.featureFlags.showPrices && product.variants[0]?.priceInr !== null
      ? product.variants[0].priceInr
      : null;
  const inStock = product.variants.some((v) => v.stock > 0);

  const productUrl = `${siteConfig.siteUrl}/product/${product.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription,
    category: product.category,
    url: productUrl,
    brand: {
      '@type': 'Brand',
      name: siteConfig.brandName,
    },
    ...(product.images[0]?.src
      ? {
          image: [
            product.images[0].src.startsWith('http')
              ? product.images[0].src
              : `${siteConfig.siteUrl}${product.images[0].src}`,
          ],
        }
      : {}),
    ...(primaryPrice !== null
      ? {
          offers: {
            '@type': 'Offer',
            url: productUrl,
            priceCurrency: 'INR',
            price: primaryPrice,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Organization',
              name: siteConfig.brandName,
            },
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteConfig.siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Shop',
        item: `${siteConfig.siteUrl}/shop`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(breadcrumbJsonLd) }}
      />
      <ProductDetailClient product={product} relatedProducts={relatedProducts} />
    </>
  );
}
