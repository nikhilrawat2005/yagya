import type { Metadata } from 'next';
import { getProductsByCategory } from '@/lib/services/productService';
import { CategoryStoryPage } from '@/components/editorial/CategoryStoryPage';

export const metadata: Metadata = {
  title: 'Fox Nuts (Makhana)',
};

export default async function MakhanaPage() {
  const products = await getProductsByCategory('flavoured-makhana');

  return (
    <CategoryStoryPage
      config={{
        pageKey: 'makhana',
        categorySlug: 'flavoured-makhana',
        eyebrow: 'Fox Nuts (Makhana) · 6 Varieties',
        titleLead: 'Mithila',
        titleAccent: 'Makhana',
        introBody:
          'Extra-large 6-suta+ Plain Mithila Makhana alongside five slow-roasted flavours: Mint, Black Salt, Peri Peri, Black Pepper, and Spicy Masala.',
        originTag: 'Mithila Wetlands, Bihar',
        harvestTitle: 'Airy crunch, never deep-fried.',
        harvestBody:
          'Hand-harvested from Bihar’s Mithila ponds, hand-popped, and slow-roasted in small batches with cold-pressed oil and real Indian spices, zero trans fat, and no palm oil.',
        craftTitle: 'Plain pops & five bold seasonings.',
        craftBody:
          'Simmer Plain Mithila Makhana into kheer or enjoy crisp roasted Mint, Kala Namak, Cracked Kali Mirch, Peri Peri, or Desi Chatpata Masala straight from the jar.',
        promiseTitle: 'Moisture-proof glass jars.',
        promiseBody:
          'Sealed promptly in airtight glass jars so every single puff stays airy, crisp, and aromatic down to the last handful.',
        charcoalDoodle: 'seeds',
        accentDoodle: 'flame',
        products,
      }}
    />
  );
}
