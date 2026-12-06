import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Refund, Return & Cancellation Policy',
  description: `Food-safety return, unboxing claim, cancellation, and refund timelines for ${siteConfig.brandName}.`,
};

export default function RefundReturnCancellationPolicyPage() {
  return (
    <LegalPolicyPage
      backgroundPage="refund"
      eyebrow="Legal & Compliance · Food Safety & Orders"
      title="Refund, Return & Cancellation Policy"
      subtitle="Every glass jar of dry fruits, nuts, seeds, and berries at YAGYA is hand-picked, hygienically packed, and sealed to preserve freshness. Because all our products are perishable, consumable food items, we follow strict food-safety standards for returns."
      sections={[
        {
          title: '3.1 Non-Returnable Policy (Food Safety)',
          paragraphs: [
            'For health, hygiene, and safety reasons, food products cannot be returned or exchanged once delivered and opened, or because of a change of mind or personal taste.',
          ],
        },
        {
          title: '3.2 Eligible Cases for Replacement or Refund',
          paragraphs: ['We offer a replacement or a full refund if you receive:'],
          bullets: [
            'A broken, cracked, or shattered glass jar damaged in transit.',
            'A product with a broken, tampered, or missing safety seal on arrival.',
            'An incorrect product, flavour, or quantity that differs from your order invoice.',
            'A product that is expired, stale, or visibly spoiled on delivery.',
          ],
        },
        {
          title: '3.3 Claim Process and Unboxing Proof',
          paragraphs: ['To help us verify transit damage with our courier partners and resolve your issue quickly:'],
          bullets: [
            `1. Raise your claim within 48 hours of delivery through the Website or by emailing ${siteConfig.contactEmail} with your Order ID.`,
            '2. Attach a clear, uncut unboxing video (starting from the unopened outer shipping box, showing the shipping label) along with clear photographs of the damaged jar, tampered seal, or wrong item.',
            '3. Once our quality team verifies the claim (usually within 24–48 business hours), we will dispatch a free replacement jar or start a full refund, based on your preference and stock availability.',
            'Claims raised without unboxing proof or after the 48-hour window may not be eligible for a refund or replacement.',
          ],
        },
        {
          title: '3.4 Order Cancellation',
          paragraphs: [],
          bullets: [
            `Before dispatch: you may cancel your order free of charge before it is handed over to our courier partner, by contacting us at ${siteConfig.contactEmail} or ${siteConfig.contactPhone} as early as possible. Prepaid amounts are refunded in full.`,
            'After dispatch: once an order has been shipped, it cannot be cancelled. If a prepaid order is refused at the doorstep without any transit damage, two-way shipping and handling charges may be deducted before the remaining amount is refunded.',
          ],
        },
        {
          title: '3.5 Refund Timelines',
          paragraphs: [],
          bullets: [
            'Prepaid orders (UPI / card / net banking): approved refunds are initiated within 2–3 business days and credited to your original payment source within 5–7 business days, depending on your bank.',
            'COD orders: approved refunds are paid by UPI or NEFT/IMPS bank transfer (after you share valid bank or UPI details) or as YAGYA Store Credit, within 5–7 business days.',
          ],
        },
      ]}
    />
  );
}
