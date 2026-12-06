import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Disclaimers & Grievance Officer',
  description: `Health, allergen, natural variation, nutrition, glass jar handling disclaimers, and Grievance Officer details for ${siteConfig.brandName}.`,
};

export default function DisclaimersPage() {
  const fssaiDisplay = siteConfig.fssaiLicenseNo ?? siteConfig.fssaiStatusText;

  return (
    <LegalPolicyPage
      backgroundPage="disclaimers"
      eyebrow="Legal & Compliance · Statutory Disclaimers & Grievance Redressal"
      title="Disclaimers & Grievance Officer"
      subtitle="Health, nutrition, allergen, glass-jar storage, and product photography disclaimers alongside our Grievance Officer contact and redressal timeline."
      sections={[
        {
          title: '6. Grievance Officer Details',
          paragraphs: [
            'In accordance with the Consumer Protection (E-Commerce) Rules, 2020, the Information Technology Act, 2000, and the Digital Personal Data Protection Act, 2023, the details of our Grievance Officer are given below for consumer complaints, order disputes, or data privacy concerns:',
          ],
          table: {
            headers: ['Field', 'Particulars'],
            rows: [
              ['Brand Name', 'YAGYA'],
              ['Legal Entity', siteConfig.legalEntityName],
              ['Registered Business Address', siteConfig.registeredAddress],
              ['FSSAI License / Registration No.', fssaiDisplay],
              ['GSTIN', siteConfig.gstin],
              ['Grievance Officer Name', siteConfig.grievanceOfficer.name],
              ['Designation', siteConfig.grievanceOfficer.designation],
              ['Official Email', siteConfig.grievanceOfficer.email],
              ['Contact Phone Number', siteConfig.grievanceOfficer.phone],
              ['Working Hours', siteConfig.grievanceOfficer.workingHours],
            ],
          },
          bullets: [
            'Acknowledgement: every complaint will be acknowledged with a unique ticket number within 48 hours of receipt.',
            'Resolution: we aim to resolve all grievances promptly and in all cases within 30 days (one month) of receipt, as required under Indian law.',
          ],
        },
        {
          title: '7.1 Health, Nutrition and Wellness Disclaimer',
          paragraphs: [
            'All product descriptions, nutrition charts, traditional references, and blog content on this Website are provided for general information and education only. Our products are natural food items and are not intended to diagnose, treat, cure, or prevent any disease or medical condition. Nothing on this Website is medical advice. If you are pregnant, nursing, taking prescription medication, or managing a health condition (such as diabetes, kidney conditions, or hypertension), please speak to a qualified healthcare professional before changing your diet.',
          ],
        },
        {
          title: '7.2 Allergen and Facility Disclaimer',
          paragraphs: [
            'YAGYA offers tree nuts (almonds, cashews, pine nuts, macadamia, pecans, pistachios), seeds, and dried fruits. Allergen warning: our products are processed, sorted, and packed in a facility that handles tree nuts and seeds. People with severe nut or seed allergies should be cautious and read ingredient labels carefully before consuming.',
          ],
        },
        {
          title: '7.3 Natural Product Variation Disclaimer',
          paragraphs: [
            'Because YAGYA sources directly from farms and avoids artificial dyes, chemical bleaching, mineral oil glazes, and synthetic coatings, natural variations in size, shape, colour, sweetness, and crunch may occur from harvest to harvest and season to season. Such variations are part of genuine, minimally processed agricultural produce and are not a defect.',
          ],
        },
        {
          title: '7.4 Nutritional Chart Disclaimer',
          paragraphs: [
            'Nutritional values shown on the Website and product materials are approximate typical values per 100 g, based on general food-composition data. Minor natural variations may occur due to agricultural, seasonal, and regional factors. Please always refer to the physical label on the jar you receive for batch-specific details, net weight, manufacturing date, and best-before date.',
          ],
        },
        {
          title: '7.5 Glass Jar Handling and Storage Disclaimer',
          paragraphs: [
            'Our products are packed in reusable glass jars to avoid plastic packaging and preserve freshness. Please handle jars with care, keep them out of reach of unsupervised young children, and check the rim before opening. Store jars tightly sealed in a cool, dry place away from direct sunlight. During peak Indian summers, refrigerating oil-rich nuts (such as pine nuts, macadamia, pecans, and Mamra almonds) is recommended to preserve crunch and prevent natural oil rancidity.',
          ],
        },
        {
          title: '7.6 Product Photography Disclaimer',
          paragraphs: [
            'Images on this Website are real but shown for visual presentation and styling. Actual product appearance, jar proportions, and props shown in lifestyle photography (such as spoons, bowls, or garnishes) are not included unless stated in the product title or combo listing.',
          ],
        },
      ]}
    />
  );
}
