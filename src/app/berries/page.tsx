import type { Metadata } from 'next';
import { getProductsByCategory } from '@/lib/services/productService';
import { CategoryStoryPage } from '@/components/editorial/CategoryStoryPage';

export const metadata: Metadata = {
  title: 'Dry Berries',
};

export default async function BerriesPage() {
  const products = await getProductsByCategory('berries');

  return (
    <CategoryStoryPage
      config={{
        pageKey: 'berries',
        categorySlug: 'berries',
        eyebrow: 'Dry Berries · 5 Varieties',
        titleLead: 'Vibrant Dried',
        titleAccent: 'Berries',
        introBody:
          'Wild-harvested Ladakh sea buckthorn berries, dried blackberries, 100% pure dried blueberries, gently sweetened ruby cranberries, and fragrant dried raspberries.',
        originTag: 'Dry Berries',
        harvestTitle: 'Low-temp dehydrated without synthetic dyes.',
        harvestBody:
          'Sea buckthorn, blackberries, blueberries, and raspberries carry zero added sugar, while our cranberries are lightly sweetened for a balanced sweet-tart snap.',
        craftTitle: 'Steep, fold, or snack straight.',
        craftBody:
          'Steep sea buckthorn into herbal tea, crumble raspberries over chia pudding, or fold blueberries and cranberries into oatmeal, yogurt, and salads.',
        promiseTitle: 'Sealed in rigid glass jars.',
        promiseBody:
          'Airtight glass jars protect fragile berries from crushing and humidity so every berry stays vibrant and aromatic.',
        charcoalDoodle: 'blueberry',
        accentDoodle: 'berries',
        products,
      }}
    />
  );
}
