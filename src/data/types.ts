import type { CategorySlug } from '@/lib/data/categories';

export interface ProductVariant {
  id: string;
  label: string;
  weight: string;
  priceInr: number | null;
  mrpInr: number | null;
  sku: string | null;
  stock: number;
}

export interface ProductImage {
  src: string;
  alt: string;
}

export interface NutritionFact {
  nutrient: string;
  per100g: string | null;
  perServe: string | null;
  rda?: string | null;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: CategorySlug;
  shortDescription: string;
  description: string;
  highlights?: string[] | null;
  story?: string | null;
  provenance: string | null;
  origin: string | null;
  images: ProductImage[];
  variants: ProductVariant[];
  badges: string[];
  zeroAddedSugar: boolean;
  needsFssaiReview?: boolean;
  comingSoon?: boolean;
  rating: number | null;
  reviewCount: number | null;
  servingSize: string | null;
  nutritionFacts: NutritionFact[] | null;
  nutritionFootnote: string | null;
  ingredients: string | null;
  allergenAdvice: string | null;
  howToUse: string[] | null;
  storage: string | null;
  shelfLife?: string | null;
  vegMark?: boolean;
  tags: string[];
  isFeatured?: boolean;
  isBestseller?: boolean;
  relatedSlugs: string[];
}

export const CATALOG_NUTRITION_FOOTNOTE =
  'Nutritional values are approximate typical values per 100 g, based on general food-composition data; minor natural variations may occur. Please refer to the physical jar label for batch-specific details.';
