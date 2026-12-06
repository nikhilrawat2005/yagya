import { nutsAndRoastedProducts } from '@/data/catalog/nuts';
import { makhanaProducts } from '@/data/catalog/makhana';
import { dryFruitsAndSeedsProducts } from '@/data/catalog/dryFruitsAndSeeds';
import { berriesProducts } from '@/data/catalog/berries';
import type { Product } from '@/data/types';

export type { Product, ProductVariant, ProductImage, NutritionFact } from '@/data/types';

export const products: Product[] = [
  ...nutsAndRoastedProducts,
  ...makhanaProducts,
  ...dryFruitsAndSeedsProducts,
  ...berriesProducts,
];
