import type { Metadata } from 'next';
import { getProductsByCategory } from '@/lib/services/productService';
import { CategoryStoryPage } from '@/components/editorial/CategoryStoryPage';

export const metadata: Metadata = {
  title: 'Whole Nuts',
};

export default async function NutsPage() {
  const products = await getProductsByCategory('nuts');

  return (
    <CategoryStoryPage
      config={{
        pageKey: 'nuts',
        categorySlug: 'nuts',
        eyebrow: 'Whole Nuts · 6 Varieties',
        titleLead: 'Whole Pantry',
        titleAccent: 'Nuts',
        introBody:
          'Buttery pecan halves, premium Afghan pista, wild Himalayan pine nuts (chilgoza), Afghan Mamra almonds, jumbo coastal cashews, and South African macadamia nuts sealed in airtight glass jars.',
        originTag: 'Direct Origin Sourcing',
        harvestTitle: 'Crisp kernels from heritage orchards.',
        harvestBody:
          'Hand-sorted for size, colour, and wholeness without mineral oil glazing or chemical bleaching, every jar protects delicate natural nut oils.',
        craftTitle: 'Raw richness or small-batch roasted.',
        craftBody:
          'Enjoy raw straight from the glass jar, soak Mamra almonds overnight, or explore our Roasted Gourmet Almonds and Roasted Gourmet Cashews in the full shop.',
        promiseTitle: 'Signature airtight glass jars.',
        promiseBody:
          'Packed in reusable food-grade glass jars that keep out moisture and odour. Refrigerate oil-rich nuts like pecans, macadamia, and pine nuts during peak summer.',
        charcoalDoodle: 'olive',
        accentDoodle: 'leaf',
        products,
      }}
    />
  );
}
