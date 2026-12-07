import { z } from 'zod';
import { INDIAN_STATES_AND_UTS } from '@/lib/validation/forms';
import { isSafeHttpOrRelativeUrl } from '@/lib/security/sanitize';

const INDIAN_STATE_SET = new Set<string>(INDIAN_STATES_AND_UTS);

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export function validatePasswordStrength(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[\d\W_]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number or symbol.';
  }
  return null;
}

export const contactPayloadSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(100),
    email: z.string().trim().email('Please enter a valid email address.').max(254),
    phone: z.string().trim().max(20).optional(),
    subject: z
      .enum(['general', 'order-claim', 'bulk-enquiry', 'dpdp-privacy'])
      .optional()
      .default('general'),
    message: z
      .string()
      .trim()
      .min(10, 'Please enter a message of at least 10 characters.')
      .max(1000, 'Message must be 1000 characters or fewer.'),
    // Hidden honeypot field (bots often fill this)
    website: z.string().max(200).optional(),
  })
  .strict();

export const orderItemInputSchema = z
  .object({
    productId: z.string().trim().min(1).max(100),
    variantId: z.string().trim().min(1).max(100),
    quantity: z
      .number({ message: 'Quantity must be a whole number.' })
      .int('Quantity must be a whole integer.')
      .min(1, 'Minimum quantity is 1.')
      .max(20, 'Maximum 20 units per line item.'),
  })
  .strict();

export const checkoutPayloadSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name to continue.').max(100),
    email: z.string().trim().email('Enter a valid email address.').max(254),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (starting with 6 to 9).'),
    address: z.string().trim().min(5, 'Enter your complete street delivery address.').max(300),
    city: z.string().trim().min(1, 'Enter your city or town.').max(100),
    state: z
      .string()
      .trim()
      .refine((s) => INDIAN_STATE_SET.has(s), 'Select a valid Indian state or union territory.'),
    pincode: z
      .string()
      .trim()
      .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit Indian PIN code.'),
    paymentMethod: z.enum(['upi', 'card', 'cod']),
    items: z
      .array(orderItemInputSchema)
      .min(1, 'Your harvest bag is empty.')
      .max(50, 'Maximum 50 distinct items per order.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.paymentMethod === 'cod' && data.state.trim().toLowerCase() !== 'delhi') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paymentMethod'],
        message:
          'Cash on Delivery (COD) is available for delivery addresses in Delhi only. Please pay online via Razorpay.',
      });
    }
  });

export const userProfileUpdateSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required.').max(60),
    lastName: z.string().trim().min(1, 'Last name is required.').max(60),
    displayName: z.string().trim().max(120).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'Phone number must be 10 digits.')
      .nullable()
      .optional()
      .or(z.literal('')),
    age: z.number().int().min(13).max(120),
    authProviders: z.array(z.enum(['password', 'google.com'])).max(5).optional(),
    photoURL: z
      .string()
      .trim()
      .max(500)
      .refine((u) => isSafeHttpOrRelativeUrl(u), 'Invalid photo URL.')
      .nullable()
      .optional(),
    profileCompleted: z.boolean().optional(),
  })
  .strict();

const productVariantSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(60),
    weight: z.string().trim().min(1).max(40),
    priceInr: z.number().finite().positive().max(100000).nullable(),
    mrpInr: z.number().finite().positive().max(100000).nullable(),
    sku: z.string().trim().max(60).nullable(),
    stock: z.number().int().min(0).max(100000),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.mrpInr !== null && v.priceInr !== null && v.mrpInr < v.priceInr) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mrpInr'],
        message: 'MRP must be greater than or equal to selling price.',
      });
    }
  });

const productImageSchema = z
  .object({
    src: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine((u) => isSafeHttpOrRelativeUrl(u), 'Invalid image URL.'),
    alt: z.string().trim().max(200),
  })
  .strict();

const nutritionFactSchema = z
  .object({
    nutrient: z.string().trim().min(1).max(120),
    per100g: z.string().trim().max(60).nullable(),
    perServe: z.string().trim().max(60).nullable(),
    rda: z.string().trim().max(40).nullable().optional(),
  })
  .strict();

export const adminProductSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.'),
    name: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(80),
    categorySlug: z.enum([
      'nuts',
      'roasted-gourmet-almonds',
      'roasted-gourmet-cashews',
      'flavoured-makhana',
      'dried-fruits',
      'seeds-and-grains',
      'berries',
    ]),
    shortDescription: z.string().trim().min(1).max(400),
    description: z.string().trim().min(1).max(3000),
    highlights: z.array(z.string().trim().max(300)).max(20).nullable().optional(),
    story: z.string().trim().max(3000).nullable().optional(),
    provenance: z.string().trim().max(200).nullable().optional(),
    origin: z.string().trim().max(200).nullable().optional(),
    images: z.array(productImageSchema).max(10),
    variants: z.array(productVariantSchema).min(1).max(20),
    badges: z.array(z.string().trim().max(60)).max(10),
    zeroAddedSugar: z.boolean(),
    needsFssaiReview: z.boolean().optional(),
    comingSoon: z.boolean().optional(),
    rating: z.number().min(0).max(5).nullable().optional(),
    reviewCount: z.number().int().min(0).max(1000000).nullable().optional(),
    servingSize: z.string().trim().max(80).nullable().optional(),
    nutritionFacts: z.array(nutritionFactSchema).max(40).nullable().optional(),
    nutritionFootnote: z.string().trim().max(600).nullable().optional(),
    ingredients: z.string().trim().max(1000).nullable().optional(),
    allergenAdvice: z.string().trim().max(600).nullable().optional(),
    howToUse: z.array(z.string().trim().max(400)).max(20).nullable().optional(),
    storage: z.string().trim().max(400).nullable().optional(),
    tags: z.array(z.string().trim().max(50)).max(30),
    isFeatured: z.boolean().optional(),
    isBestseller: z.boolean().optional(),
    relatedSlugs: z.array(z.string().trim().max(100)).max(20).optional(),
  })
  .strict();

export function zodErrorsToRecord(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : 'form';
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}
