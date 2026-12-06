'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Category, CategorySlug } from '@/lib/data/categories';
import type { NutritionFact, Product, ProductVariant } from '@/data/products';
import { ASSETS } from '@/lib/assets';
import { siteConfig } from '@/config/site';
import { upsertCatalogProduct } from '@/lib/supabase/catalog';
import { useAuth } from '@/components/auth/AuthProvider';
import { isSupabaseStorageUrl } from '@/lib/supabase/config';
import {
  deleteProductImage,
  fetchStorageStatus,
  uploadProductImage,
} from '@/lib/supabase/storage';
import { OatSheet } from '@/components/editorial/OatSheet';
import { GlowInput, GlowTextarea } from '@/components/ui/GlowInput';
import { GlowButton } from '@/components/ui/GlowButton';
import { ProductImageWithFallback } from '@/components/ui/ProductImageWithFallback';

interface AdminAddProductModalProps {
  categories: Category[];
  initialProduct?: Product | null;
  defaultCategorySlug?: CategorySlug;
  onClose: () => void;
  onSaved: (product: Product, isEdit: boolean) => void;
}

const PRESET_PRODUCT_IMAGES: Array<{ label: string; src: string }> = [
  { label: 'Sea Buckthorn Berries', src: ASSETS.products.berries.seaBuckthorn },
  { label: 'Dried Blackberries', src: ASSETS.products.berries.blackberry },
  { label: 'Dried Blueberries', src: ASSETS.products.berries.blueberry },
  { label: 'Dried Cranberries', src: ASSETS.products.berries.cranberry },
  { label: 'Dried Raspberries', src: ASSETS.products.berries.raspberry },
  { label: 'Flax Seeds (Alsi)', src: ASSETS.products.seeds.flaxSeeds },
  { label: 'Chia Seeds', src: ASSETS.products.seeds.chiaSeeds },
  { label: 'Pumpkin Seeds (Pepitas)', src: ASSETS.products.seeds.pumpkinSeeds },
  { label: 'Sunflower Seeds', src: ASSETS.products.seeds.sunflowerSeeds },
  { label: 'Amaranth / Rajgira', src: ASSETS.products.seeds.amaranthRajgira },
  { label: 'Halim Seeds (Aliv)', src: ASSETS.products.seeds.halimSeeds },
  { label: 'Anjeer (Sun-Dried Figs)', src: ASSETS.products.dryFruits.anjeer },
  { label: 'Dates', src: ASSETS.products.dryFruits.dates },
  { label: 'Dried Pineapple', src: ASSETS.products.dryFruits.driedPineapple },
  { label: 'Dried Kiwi', src: ASSETS.products.dryFruits.driedKiwi },
  { label: 'Pecan Nuts', src: ASSETS.products.nuts.pecanNuts },
  { label: 'Pista (Pistachios)', src: ASSETS.products.nuts.pista },
  { label: 'Pine Nuts (Chilgoza)', src: ASSETS.products.nuts.pineNuts },
  { label: 'Mamra Almonds', src: ASSETS.products.nuts.almonds },
  { label: 'Cashews', src: ASSETS.products.nuts.cashews },
  { label: 'Macadamia Nuts', src: ASSETS.products.nuts.macadamiaNuts },
  { label: 'Black Salted Almonds', src: ASSETS.products.nuts.blackSaltedAlmonds },
  { label: 'Black Pepper Almonds', src: ASSETS.products.nuts.blackPepperAlmonds },
  { label: 'Peri Peri Almonds', src: ASSETS.products.nuts.periPeriAlmonds },
  { label: 'Black Pepper Cashews', src: ASSETS.products.nuts.blackPepperCashews },
  { label: 'Black Salted Cashews', src: ASSETS.products.nuts.blackSaltedCashews },
  { label: 'Mint Masala Cashews', src: ASSETS.products.nuts.mintMasalaCashews },
  { label: 'Peri Peri Cashews', src: ASSETS.products.nuts.periPeriCashews },
  { label: 'Spicy Masala Cashews', src: ASSETS.products.nuts.spicyMasalaCashews },
  { label: 'Plain Mithila Makhana', src: ASSETS.products.makhana.plainMakhana },
  { label: 'Mint Makhana', src: ASSETS.products.makhana.mintMakhana },
  { label: 'Black Salt Makhana', src: ASSETS.products.makhana.blackSaltMakhana },
  { label: 'Peri Peri Makhana', src: ASSETS.products.makhana.periPeriMakhana },
  { label: 'Black Pepper Makhana', src: ASSETS.products.makhana.blackPepperMakhana },
  { label: 'Spicy Masala Makhana', src: ASSETS.products.makhana.spicyMasalaMakhana },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminAddProductModal({
  categories,
  initialProduct = null,
  defaultCategorySlug,
  onClose,
  onSaved,
}: AdminAddProductModalProps) {
  const isEdit = Boolean(initialProduct);
  const defaultCat = categories[0];

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialProduct));
  const [categorySlug, setCategorySlug] = useState<CategorySlug>(
    initialProduct?.categorySlug ?? defaultCategorySlug ?? defaultCat?.slug ?? 'seeds-and-grains'
  );
  const [origin, setOrigin] = useState(initialProduct?.origin ?? '');
  const [provenance, setProvenance] = useState(initialProduct?.provenance ?? '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.shortDescription ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [imageSrc, setImageSrc] = useState<string>(
    initialProduct?.images[0]?.src ?? PRESET_PRODUCT_IMAGES[0].src
  );
  const [imageAlt, setImageAlt] = useState(initialProduct?.images[0]?.alt ?? '');
  const [badgesText, setBadgesText] = useState(
    initialProduct ? initialProduct.badges.join(', ') : ''
  );
  const [tagsText, setTagsText] = useState(initialProduct ? initialProduct.tags.join(', ') : '');
  const [servingSize, setServingSize] = useState(initialProduct?.servingSize ?? '');
  const [ingredients, setIngredients] = useState(initialProduct?.ingredients ?? '');
  const [allergenAdvice, setAllergenAdvice] = useState(initialProduct?.allergenAdvice ?? '');
  const [howToUseText, setHowToUseText] = useState(
    initialProduct?.howToUse ? initialProduct.howToUse.join('\n') : ''
  );
  const [storage, setStorage] = useState(initialProduct?.storage ?? '');
  const [nutritionFootnote, setNutritionFootnote] = useState(initialProduct?.nutritionFootnote ?? '');
  const [zeroAddedSugar, setZeroAddedSugar] = useState(initialProduct?.zeroAddedSugar ?? false);
  const [comingSoon, setComingSoon] = useState(initialProduct?.comingSoon ?? false);
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);
  const [isBestseller, setIsBestseller] = useState(initialProduct?.isBestseller ?? false);

  const [variants, setVariants] = useState<ProductVariant[]>(
    initialProduct?.variants.length
      ? initialProduct.variants
      : [
          {
            id: 'var-100',
            label: '100g',
            weight: '100g',
            priceInr: null,
            mrpInr: null,
            sku: null,
            stock: 0,
          },
        ]
  );

  const [nutritionRows, setNutritionRows] = useState<NutritionFact[]>(
    initialProduct?.nutritionFacts ?? []
  );
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageStatus, setStorageStatus] = useState<{
    checked: boolean;
    configured: boolean;
    bucket: string;
  }>({ checked: false, configured: false, bucket: 'yagya-media' });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadMessage, setImageUploadMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = user ? await user.getIdToken() : undefined;
        const res = await fetchStorageStatus(token);
        if (active) {
          setStorageStatus({ checked: true, configured: res.configured, bucket: res.bucket });
        }
      } catch {
        if (active) {
          setStorageStatus({ checked: true, configured: false, bucket: 'yagya-media' });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const handleImageFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setImageUploadMessage(null);

    if (!user) {
      setImageUploadMessage({
        type: 'error',
        text: 'Please sign in as an admin before uploading images.',
      });
      return;
    }

    setUploadingImage(true);
    try {
      const idToken = await user.getIdToken();
      const targetSlug = slugify(slug || name || 'harvest');
      const uploaded = await uploadProductImage(file, idToken, targetSlug);
      setImageSrc(uploaded.publicUrl);
      if (!imageAlt.trim() && name.trim()) {
        setImageAlt(name.trim());
      }
      setImageUploadMessage({
        type: 'success',
        text: `Uploaded to Supabase bucket "${uploaded.bucket}" (${uploaded.path}).`,
      });
    } catch (err) {
      setImageUploadMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload image.',
      });
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveSupabaseImage = async () => {
    if (!user || !isSupabaseStorageUrl(imageSrc)) return;
    setImageUploadMessage(null);
    setUploadingImage(true);
    try {
      const idToken = await user.getIdToken();
      await deleteProductImage(imageSrc, idToken);
      setImageSrc('');
      setImageUploadMessage({
        type: 'success',
        text: 'Removed uploaded image from Supabase Storage.',
      });
    } catch (err) {
      setImageUploadMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to remove image.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
  };

  const addVariantRow = () => {
    const idx = variants.length + 1;
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${idx}`,
        label: '200g',
        weight: '200g',
        priceInr: null,
        mrpInr: null,
        sku: null,
        stock: 0,
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const addNutritionRow = () => {
    setNutritionRows((prev) => [
      ...prev,
      { nutrient: '', per100g: '', perServe: '', rda: null },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanSlug = slugify(slug || name);
    if (!name.trim() || !cleanSlug) {
      setError('Product Name and Slug are required.');
      return;
    }
    if (!shortDescription.trim() || !description.trim()) {
      setError('Short Description and Full Description are required.');
      return;
    }
    for (const v of variants) {
      if (!v.weight.trim() || v.stock < 0) {
        setError('Check variants: weight and stock >= 0 are required.');
        return;
      }
      if (v.priceInr !== null && v.priceInr <= 0) {
        setError('Entered price must be positive (or leave blank if unconfirmed).');
        return;
      }
      if (v.mrpInr !== null && v.priceInr !== null && v.mrpInr < v.priceInr) {
        setError('MRP must be greater than or equal to selling price.');
        return;
      }
    }

    const catObj = categories.find((c) => c.slug === categorySlug);
    const cleanedNutrition = nutritionRows.filter(
      (r) => r.nutrient.trim() && (r.per100g || r.perServe)
    );
    const cleanedHowToUse = howToUseText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const product: Product = {
      id: initialProduct?.id ?? `prod-${cleanSlug}`,
      slug: cleanSlug,
      name: name.trim(),
      category: catObj?.name || 'Seeds & Grains',
      categorySlug,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      provenance: provenance.trim() || null,
      origin: origin.trim() || null,
      images: imageSrc.trim()
        ? [
            {
              src: imageSrc.trim(),
              alt: imageAlt.trim() || name.trim(),
            },
            ...(initialProduct?.images.slice(1) ?? []),
          ]
        : [],
      variants: variants.map((v) => ({
        ...v,
        label: v.label.trim() || v.weight.trim(),
        weight: v.weight.trim(),
        sku: v.sku?.trim() ? v.sku.trim().toUpperCase() : null,
        priceInr: v.priceInr !== null ? Number(v.priceInr) : null,
        mrpInr: v.mrpInr !== null ? Number(v.mrpInr) : null,
        stock: Math.max(0, Math.floor(Number(v.stock))),
      })),
      badges: badgesText
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean),
      zeroAddedSugar,
      needsFssaiReview: initialProduct?.needsFssaiReview ?? false,
      comingSoon,
      rating: initialProduct?.rating ?? null,
      reviewCount: initialProduct?.reviewCount ?? null,
      servingSize: servingSize.trim() || null,
      nutritionFacts: cleanedNutrition.length > 0 ? cleanedNutrition : null,
      nutritionFootnote: nutritionFootnote.trim() || null,
      ingredients: ingredients.trim() || null,
      allergenAdvice: allergenAdvice.trim() || null,
      howToUse: cleanedHowToUse.length > 0 ? cleanedHowToUse : null,
      storage: storage.trim() || null,
      tags: tagsText
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      isFeatured,
      isBestseller,
      relatedSlugs: initialProduct?.relatedSlugs ?? [],
    };

    setSaving(true);
    try {
      const saved = await upsertCatalogProduct(product);
      onSaved(saved, isEdit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product to Supabase.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? `Edit ${initialProduct?.name}` : 'Add New Product'}
      className="fixed inset-0 z-[70] bg-navy/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-3xl my-auto">
        <OatSheet tone="medium" interactive={false} className="p-5 sm:p-7 max-h-[90dvh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-white/15">
            <div>
              <span className="font-ui-label text-[10px] text-peach block">
                {siteConfig.brandName} Catalog Schema
              </span>
              <h2 className="font-display text-2xl sm:text-3xl text-oat font-medium">
                {isEdit ? `Edit ${initialProduct?.name}` : 'Add New Product'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product modal"
              className="p-2 rounded-[4px] text-sand hover:text-oat hover:bg-oat/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-[6px] border border-flame/60 bg-flame/20 text-xs text-oat">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <GlowInput
                name="name"
                label="Product Name *"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Amaranth (Rajgira)"
              />
              <GlowInput
                name="slug"
                label="URL Slug *"
                value={slug}
                readOnly={isEdit}
                inputClassName={isEdit ? 'opacity-75 cursor-not-allowed' : ''}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="amaranth-rajgira"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="new-prod-cat" className="block font-ui-label text-[10px] text-apricot/95 mb-1.5">
                  Category *
                </label>
                <select
                  id="new-prod-cat"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value as CategorySlug)}
                  className="w-full rounded-[6px] border border-white/30 bg-[#141C2B]/80 px-3 py-2.5 text-xs text-oat cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <GlowInput
                name="origin"
                label="Origin (Optional)"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="Leave blank if unconfirmed"
              />
              <GlowInput
                name="provenance"
                label="Subtitle (Optional)"
                value={provenance}
                onChange={(e) => setProvenance(e.target.value)}
                placeholder="Leave blank if unconfirmed"
              />
            </div>

            <GlowInput
              name="shortDescription"
              label="Short Description *"
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Concise culinary or quality description."
            />

            <GlowTextarea
              name="description"
              label="Full Description *"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Honest taste, texture, and culinary uses…"
            />

            {/* Image Picker & Supabase Storage Upload */}
            <div className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-peach" aria-hidden="true" />
                  <span className="font-ui-label text-[10px] text-peach">
                    Product Photo (Supabase Storage)
                  </span>
                </div>
                {storageStatus.checked && (
                  <span
                    className={`font-ui-label text-[9px] px-2 py-0.5 rounded-[4px] border ${
                      storageStatus.configured
                        ? 'bg-[#252905]/80 text-sage border-sage/40'
                        : 'bg-flame/15 text-peach border-flame/40'
                    }`}
                  >
                    {storageStatus.configured
                      ? `Bucket Ready: ${storageStatus.bucket}`
                      : 'Supabase Keys Pending (.env.local)'}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <div className="relative w-20 h-24 rounded-[6px] overflow-hidden border border-white/20 bg-[#141C2B] shrink-0">
                  <ProductImageWithFallback
                    key={imageSrc || 'empty'}
                    src={imageSrc}
                    alt={imageAlt || name || 'Product preview'}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/webp,image/jpeg,image/png,image/avif"
                    aria-label="Upload product image to Supabase Storage"
                    className="sr-only"
                    onChange={(e) => handleImageFileUpload(e.target.files?.[0])}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage || !storageStatus.configured}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-flame text-navy font-semibold text-xs hover:bg-peach transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{uploadingImage ? 'Uploading…' : 'Upload Photo to Supabase'}</span>
                    </button>

                    {isSupabaseStorageUrl(imageSrc) && (
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={handleRemoveSupabaseImage}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-white/20 bg-oat/10 text-sand hover:text-peach hover:border-peach/45 text-xs transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove Uploaded</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-sand">
                    Supports WebP, JPG, PNG, or AVIF up to 5 MB. Stored in Supabase bucket{' '}
                    <code className="text-oat">{storageStatus.bucket}</code>.
                  </p>
                </div>
              </div>

              {imageUploadMessage && (
                <div
                  role={imageUploadMessage.type === 'error' ? 'alert' : 'status'}
                  className={`p-2.5 rounded-[6px] border text-[11px] ${
                    imageUploadMessage.type === 'success'
                      ? 'border-sage/50 bg-[#252905]/80 text-oat'
                      : 'border-flame/60 bg-flame/20 text-oat'
                  }`}
                >
                  {imageUploadMessage.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="preset-img" className="block font-ui-label text-[10px] text-apricot/95 mb-1.5">
                    Or Pick Studio Image Preset
                  </label>
                  <select
                    id="preset-img"
                    value={PRESET_PRODUCT_IMAGES.some((p) => p.src === imageSrc) ? imageSrc : ''}
                    onChange={(e) => {
                      setImageUploadMessage(null);
                      setImageSrc(e.target.value);
                    }}
                    className="w-full rounded-[6px] border border-white/30 bg-[#141C2B]/80 px-3 py-2.5 text-xs text-oat cursor-pointer"
                  >
                    <option value="">No preset / custom URL below…</option>
                    {PRESET_PRODUCT_IMAGES.map((img) => (
                      <option key={img.src} value={img.src}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
                <GlowInput
                  name="imageSrc"
                  label="Image Path / Supabase Public URL"
                  value={imageSrc}
                  onChange={(e) => setImageSrc(e.target.value)}
                  placeholder="https://<project>.supabase.co/storage/v1/object/public/..."
                />
              </div>
              <GlowInput
                name="imageAlt"
                label="Image Alt Text (Accessibility)"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Product name"
              />
            </div>

            {/* Pack Variants Builder */}
            <div className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-ui-label text-[10px] text-peach">
                  Pack Variants &amp; Stock *
                </span>
                <button
                  type="button"
                  onClick={addVariantRow}
                  className="inline-flex items-center gap-1 text-[11px] text-peach hover:text-oat cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Variant</span>
                </button>
              </div>

              {variants.map((v, idx) => (
                <div key={v.id} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end pb-2 border-b border-white/10 last:border-b-0 last:pb-0">
                  <GlowInput
                    label="Weight *"
                    value={v.weight}
                    onChange={(e) => updateVariant(idx, { weight: e.target.value, label: e.target.value })}
                    placeholder="100g"
                  />
                  <GlowInput
                    label="Price (₹)"
                    type="number"
                    value={v.priceInr !== null ? String(v.priceInr) : ''}
                    placeholder="Unset"
                    onChange={(e) =>
                      updateVariant(idx, {
                        priceInr: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                  <GlowInput
                    label="MRP (₹)"
                    type="number"
                    value={v.mrpInr !== null ? String(v.mrpInr) : ''}
                    placeholder="Unset"
                    onChange={(e) =>
                      updateVariant(idx, {
                        mrpInr: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                  <GlowInput
                    label="SKU"
                    value={v.sku ?? ''}
                    placeholder="Unset"
                    onChange={(e) =>
                      updateVariant(idx, { sku: e.target.value.trim() ? e.target.value.toUpperCase() : null })
                    }
                  />
                  <GlowInput
                    label="Stock *"
                    type="number"
                    value={String(v.stock)}
                    onChange={(e) => updateVariant(idx, { stock: Number(e.target.value) })}
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      disabled={variants.length <= 1}
                      aria-label="Remove variant"
                      className="p-2.5 rounded-[4px] border border-white/20 text-sand hover:text-peach disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <GlowInput
                name="ingredients"
                label="Ingredients (Optional)"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                placeholder="Leave blank if unconfirmed"
              />
              <GlowInput
                name="servingSize"
                label="Serving Size (Optional)"
                value={servingSize}
                onChange={(e) => setServingSize(e.target.value)}
                placeholder="e.g. 30 g"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <GlowInput
                name="badges"
                label="Badges (comma-separated)"
                value={badgesText}
                onChange={(e) => setBadgesText(e.target.value)}
              />
              <GlowInput
                name="tags"
                label="Search Tags (comma-separated)"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
              />
            </div>

            <GlowTextarea
              name="howToUse"
              label="How To Enjoy (Optional, one tip per line)"
              rows={2}
              value={howToUseText}
              onChange={(e) => setHowToUseText(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <GlowInput
                name="allergenAdvice"
                label="Allergen Advice (Optional)"
                value={allergenAdvice}
                onChange={(e) => setAllergenAdvice(e.target.value)}
              />
              <GlowInput
                name="storage"
                label="Storage Instructions (Optional)"
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
              />
            </div>

            <div className="p-3.5 rounded-[6px] bg-oat/[0.06] border border-white/15 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-ui-label text-[10px] text-peach">
                  Nutrition Facts (Optional)
                </span>
                <button
                  type="button"
                  onClick={addNutritionRow}
                  className="inline-flex items-center gap-1 text-[11px] text-peach hover:text-oat cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Nutrient Row</span>
                </button>
              </div>
              {nutritionRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-2">
                  <GlowInput
                    placeholder="Energy"
                    value={row.nutrient}
                    onChange={(e) =>
                      setNutritionRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, nutrient: e.target.value } : r))
                      )
                    }
                  />
                  <GlowInput
                    placeholder="534 kcal"
                    value={row.per100g ?? ''}
                    onChange={(e) =>
                      setNutritionRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, per100g: e.target.value || null } : r))
                      )
                    }
                  />
                  <GlowInput
                    placeholder="53 kcal"
                    value={row.perServe ?? ''}
                    onChange={(e) =>
                      setNutritionRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, perServe: e.target.value || null } : r))
                      )
                    }
                  />
                  <GlowInput
                    placeholder="2.7%"
                    value={row.rda ?? ''}
                    onChange={(e) =>
                      setNutritionRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, rda: e.target.value || null } : r))
                      )
                    }
                  />
                </div>
              ))}
              <GlowInput
                name="nutritionFootnote"
                label="Nutrition Footnote (Optional)"
                value={nutritionFootnote}
                onChange={(e) => setNutritionFootnote(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-oat">
                <input
                  type="checkbox"
                  checked={zeroAddedSugar}
                  onChange={(e) => setZeroAddedSugar(e.target.checked)}
                  className="accent-flame"
                />
                <span>Zero Added Sugar (Verified Only)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-oat">
                <input
                  type="checkbox"
                  checked={comingSoon}
                  onChange={(e) => setComingSoon(e.target.checked)}
                  className="accent-flame"
                />
                <span>Coming Soon</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-oat">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-flame"
                />
                <span>Featured</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-oat">
                <input
                  type="checkbox"
                  checked={isBestseller}
                  onChange={(e) => setIsBestseller(e.target.checked)}
                  className="accent-flame"
                />
                <span>Bestseller</span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-white/15">
              <GlowButton type="button" variant="secondary" size="sm" onClick={onClose}>
                Cancel
              </GlowButton>
              <GlowButton type="submit" variant="cta" size="sm" disabled={saving || uploadingImage}>
                {saving
                  ? isEdit
                    ? 'Saving Changes…'
                    : 'Publishing Product…'
                  : isEdit
                  ? 'Save Product Changes'
                  : 'Publish to Store Catalog'}
              </GlowButton>
            </div>
          </form>
        </OatSheet>
      </div>
    </div>
  );
}
