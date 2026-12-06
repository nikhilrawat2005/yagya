import type { Metadata } from 'next';
import { getProductsByCategory } from '@/lib/services/productService';
import { CategoryStoryPage } from '@/components/editorial/CategoryStoryPage';

export const metadata: Metadata = {
  title: 'Super Seeds',
};

export default async function SeedsPage() {
  const products = await getProductsByCategory('seeds-and-grains');

  return (
    <CategoryStoryPage
      config={{
        pageKey: 'seeds',
        categorySlug: 'seeds-and-grains',
        eyebrow: 'Super Seeds · 6 Varieties',
        titleLead: 'Sun-ripened',
        titleAccent: 'Super Seeds',
        introBody:
          'Multi-stage cleaned flax seeds (alsi), 99.9% pure chia seeds, emerald pumpkin pepitas, sunflower kernels, amaranth (rajgira), and traditional halim (aliv) seeds with zero added sugar.',
        originTag: 'Super Seeds',
        harvestTitle: 'Triple-cleaned for daily bowls and baking.',
        harvestBody:
          'Every variety includes complete nutrition profiles per 100 g and per serving so you can plan smoothies, soaking rituals, and atta blends with clarity.',
        craftTitle: 'Ancestral grains & everyday seeds.',
        craftBody:
          'Roast and grind alsi into roti dough, soak chia or halim seeds until soft and gel-like, pop rajgira into ladoos, or scatter pepitas over salads.',
        promiseTitle: 'Protected in airtight glass jars.',
        promiseBody:
          'Packed in food-grade reusable glass jars to shield delicate Omega-3 oils and keep moisture out.',
        charcoalDoodle: 'seeds',
        accentDoodle: 'seeds',
        products,
      }}
    />
  );
}
