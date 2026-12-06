import { ASSETS } from '@/lib/assets';

export type CategorySlug =
  | 'nuts'
  | 'roasted-gourmet-almonds'
  | 'roasted-gourmet-cashews'
  | 'flavoured-makhana'
  | 'dried-fruits'
  | 'seeds-and-grains'
  | 'berries';

export interface Category {
  id: string;
  name: string;
  slug: CategorySlug;
  description: string;
  originNote: string | null;
  image: string;
}

export const categories: Category[] = [
  {
    id: 'cat-nuts',
    name: 'Nuts',
    slug: 'nuts',
    description:
      'Pecan nuts, Afghan Mamra almonds, coastal cashews, Himalayan pine nuts, pistachios, and South African macadamia nuts sealed in airtight glass jars.',
    originNote: 'Whole Nuts · 6 Varieties',
    image: ASSETS.products.nuts.almonds,
  },
  {
    id: 'cat-roasted-almonds',
    name: 'Roasted Gourmet Almonds',
    slug: 'roasted-gourmet-almonds',
    description:
      'Small-batch slow-roasted almonds seasoned with Himalayan black salt, freshly cracked Malabar black pepper, or fiery Peri Peri spices.',
    originNote: 'Dry-Roasted · 3 Flavours',
    image: ASSETS.products.nuts.blackPepperAlmonds,
  },
  {
    id: 'cat-roasted-cashews',
    name: 'Roasted Gourmet Cashews',
    slug: 'roasted-gourmet-cashews',
    description:
      'Jumbo coastal cashews slow-roasted and tumbled in small batches with cracked black pepper, kala namak, garden mint, Peri Peri, or desi masala.',
    originNote: 'Dry-Roasted · 5 Flavours',
    image: ASSETS.products.nuts.blackPepperCashews,
  },
  {
    id: 'cat-flavoured-makhana',
    name: 'Fox Nuts (Makhana)',
    slug: 'flavoured-makhana',
    description:
      'Extra-large 6-suta+ Mithila fox nuts in plain natural pops and five slow-roasted pantry seasonings.',
    originNote: 'Mithila Harvest · 6 Varieties',
    image: ASSETS.products.makhana.mintMakhana,
  },
  {
    id: 'cat-dried-fruits',
    name: 'Dry Fruits',
    slug: 'dried-fruits',
    description:
      'Sun-dried Afghan anjeer figs, desert dates, tropical dried pineapple, and tangy-sweet dried kiwi slices.',
    originNote: 'Orchard Harvest · 4 Varieties',
    image: ASSETS.products.dryFruits.anjeer,
  },
  {
    id: 'cat-seeds-grains',
    name: 'Super Seeds',
    slug: 'seeds-and-grains',
    description:
      'Whole flax, chia, pumpkin, sunflower, amaranth (rajgira), and halim (garden cress) seeds multi-stage cleaned for daily nutrition.',
    originNote: 'Super Seeds · 6 Varieties',
    image: ASSETS.products.seeds.flaxSeeds,
  },
  {
    id: 'cat-berries',
    name: 'Dry Berries',
    slug: 'berries',
    description:
      'Wild-harvested Ladakh sea buckthorn berries alongside dried blackberries, blueberries, cranberries, and raspberries.',
    originNote: 'Dry Berries · 5 Varieties',
    image: ASSETS.products.berries.seaBuckthorn,
  },
];
