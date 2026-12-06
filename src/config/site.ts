export const siteConfig = {
  brandName: "YAGYA",
  tagline: "Nurtured by Nature, Handcrafted by Tradition",
  description:
    "Hand-picked superfoods, dry fruits, nuts, seeds, roasted makhana, and dried berries, hygienically packed in reusable airtight glass jars for everyday Indian kitchens.",
  announcement: "YAGYA · Nurtured by Nature, Handcrafted by Tradition · Free shipping on orders ₹499+",
  siteUrl: "https://yagyafoods.com",
  currency: "INR",
  currencySymbol: "₹",
  contactEmail: "info@yagyafoods.com",
  contactPhone: "+91-8920885612",
  contactPhoneRaw: "8920885612",

  disclaimers: {
    nutritionIndicative:
      "Nutritional values shown are approximate typical values per 100 g, based on general food-composition data. Minor natural variations may occur due to agricultural, seasonal and regional factors. Always refer to the physical label on the jar for batch-specific details, net weight, manufacturing date and best-before date.",
    healthAndMedical:
      "All product descriptions, nutrition charts, traditional references and content on this Website are provided for general information and education only. Our products are natural food items and are not intended to diagnose, treat, cure or prevent any disease or medical condition.",
    allergenGeneral:
      "YAGYA offers tree nuts (almonds, cashews, pine nuts, macadamia, pecans, pistachios), seeds and dried fruits. Our products are processed, sorted and packed in a facility that handles tree nuts and seeds.",
    naturalVariation:
      "Because YAGYA sources directly from farms and avoids artificial dyes, chemical bleaching, mineral oil glazes and synthetic coatings, natural variations in size, shape, colour, sweetness and crunch may occur from harvest to harvest and season to season.",
    glassJarStorage:
      "Packed in reusable, food-grade glass jars to avoid plastic packaging and preserve freshness. Handle jars with care, keep tightly sealed in a cool, dry place away from direct sunlight, and refrigerate oil-rich nuts (pine nuts, macadamia, pecans, Mamra almonds) during peak Indian summers.",
  },

  legalEntityName: "Veena Bharti (Proprietor), trading as YAGYA – Proprietorship",
  registeredAddress: "3rd Floor, A-2A/141, Janak Puri, New Delhi, Delhi – 110058, India",
  packingAddress: "3rd Floor, A-2A/141, Janak Puri, New Delhi, Delhi – 110058, India",
  supportHours: "Monday to Saturday, 10:00 AM – 7:00 PM IST (closed on Sundays and public holidays)",
  // Update fssaiLicenseNo once the issued FSSAI license number is received.
  fssaiLicenseNo: null as string | null,
  fssaiStatusText: "To be updated upon issue of license",
  gstin: "07IGQPB4290B1ZE",
  trademarkNote:
    "YAGYA™ trademark application filed with the Registrar of Trade Marks, India (Temp. Ref. No. 14353017, Class 29).",

  grievanceOfficer: {
    name: "Veena Bharti",
    designation: "Founder",
    email: "info@yagyafoods.com",
    phone: "+91-8920885612",
    workingHours: "Monday to Saturday, 10:00 AM – 7:00 PM IST (closed on Sundays and public holidays)",
  },

  operations: {
    freeShippingThresholdInr: 499 as number | null,
    standardShippingFeeInr: 99 as number | null,
    codHandlingFeeAboveThresholdInr: 20,
    codHandlingFeeBelowThresholdInr: 99,
    codEligibleState: "Delhi",
    dispatchWindowText: "Within 24 business hours (Mon–Sat, excl. Sundays & public holidays)",
    claimWindowHours: 48,
    returnWindowDays: 2 as number | null,
  },

  socialLinks: {
    instagram: null as string | null,
    facebook: null as string | null,
    youtube: null as string | null,
  },

  featureFlags: {
    showTestimonials: false,
    showRatingsAndReviews: false,
    showJournal: false,
    showPromoCodes: false,
    showTrustBadges: true,
    showPrices: false, // Set true only when real client MRPs/prices are populated
  },
} as const;

export type SiteConfig = typeof siteConfig;
