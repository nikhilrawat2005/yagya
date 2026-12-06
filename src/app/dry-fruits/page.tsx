import type { Metadata } from 'next';
import { getProductsByCategory } from '@/lib/services/productService';
import { CategoryStoryPage } from '@/components/editorial/CategoryStoryPage';

export const metadata: Metadata = {
  title: 'Dry Fruits',
};

export default async function DryFruitsPage() {
  const products = await getProductsByCategory('dried-fruits');

  return (
    <CategoryStoryPage
      config={{
        pageKey: 'dry-fruits',
        categorySlug: 'dried-fruits',
        eyebrow: 'Dry Fruits · 4 Varieties',
        titleLead: 'Orchard',
        titleAccent: 'Dry Fruits',
        introBody:
          'Sun-dried Afghan anjeer figs, melt-in-mouth desert dates, golden dried pineapple rings, and vibrant emerald dried kiwi slices with zero added sugar.',
        originTag: 'Dry Fruits',
        harvestTitle: 'Naturally ripened, zero added sugar.',
        harvestBody:
          'Without artificial shine, glucose glazing, or synthetic dyes, each variety brings pure orchard fruit sweetness to snack jars and kitchen prep.',
        craftTitle: 'Soak, dice, or snack straight.',
        craftBody:
          'Soak anjeer overnight with Mamra almonds, enjoy dates as natural energy fuel, or chop dried pineapple and kiwi into yogurt bowls and muesli.',
        promiseTitle: 'Packed in crystal-clear glass jars.',
        promiseBody:
          'Airtight food-grade glass jars preserve soft chew and natural fruit aroma without plastic contact.',
        charcoalDoodle: 'blackberry',
        accentDoodle: 'leaf',
        products,
      }}
    />
  );
}
