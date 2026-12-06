import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Shipping Policy',
  description: `Order dispatch, protective glass jar packaging, shipping fees, and COD charges for ${siteConfig.brandName}.`,
};

export default function ShippingPolicyPage() {
  return (
    <LegalPolicyPage
      backgroundPage="shipping"
      eyebrow="Legal & Compliance · Dispatch & Packaging"
      title="Shipping Policy"
      subtitle="Order processing timelines, protective glass-jar packaging, pan-India shipping coverage, and shipping/COD fee schedule."
      sections={[
        {
          title: '4.1 Order Processing and Dispatch',
          paragraphs: [],
          bullets: [
            'Confirmed orders are processed, quality-checked, and dispatched within 24 business hours (Monday to Saturday, excluding Sundays and national or public holidays).',
            'During festive seasons (such as Diwali or Holi) or major sales, dispatch may take an additional 1–2 business days.',
          ],
        },
        {
          title: '4.2 Glass Jar Packaging',
          paragraphs: [
            'Because YAGYA packs its products in reusable, food-grade glass jars, each jar is individually secured with protective cushioning, multi-layer bubble wrap, and a sturdy corrugated box marked "Fragile – Handle With Care" to reduce breakage in transit.',
          ],
        },
        {
          title: '4.3 Shipping Coverage',
          paragraphs: [
            'We ship across India to all serviceable PIN codes through trusted logistics partners.',
          ],
        },
        {
          title: '4.4 Shipping Charges',
          paragraphs: [
            'Shipping and COD handling fees are shown at checkout before you pay. COD is available only for delivery addresses in Delhi. For all other locations, please pay online.',
          ],
          table: {
            headers: ['Order Value', 'Standard Shipping Fee', 'COD Handling Fee (Delhi only)'],
            rows: [
              ['₹499 and above', 'FREE', '₹20'],
              ['Below ₹499', '₹99', '₹99'],
            ],
          },
        },
        {
          title: '4.5 Shipment Tracking',
          paragraphs: [
            'Once your order is dispatched from our New Delhi facility, you will receive an email, SMS, and/or WhatsApp message with your courier partner’s name, AWB tracking number, and tracking link.',
          ],
        },
      ]}
    />
  );
}
