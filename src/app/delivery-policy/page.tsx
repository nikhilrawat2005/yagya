import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Delivery Policy',
  description: `Estimated delivery timelines across India, delivery attempts, and doorstep inspection guidelines for ${siteConfig.brandName}.`,
};

export default function DeliveryPolicyPage() {
  return (
    <LegalPolicyPage
      backgroundPage="delivery"
      eyebrow="Legal & Compliance · Transit & Doorstep Delivery"
      title="Delivery Policy"
      subtitle="Estimated delivery timelines across India, address accuracy, delivery attempts, and doorstep inspection guidelines."
      sections={[
        {
          title: '5.1 Estimated Delivery Timelines',
          paragraphs: ['Delivery time starts after dispatch and depends on your delivery PIN code:'],
          table: {
            headers: ['Region / Zone', 'Estimated Delivery Time'],
            rows: [
              ['Delhi-NCR', '1 – 3 business days'],
              [
                'Metro cities (Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad)',
                '3 – 5 business days',
              ],
              ['Rest of India (Tier 2 and Tier 3 cities)', '4 – 7 business days'],
              ['Remote areas, North-East India, J&K, Ladakh and islands', '7 – 10 business days'],
            ],
          },
        },
        {
          title: '5.2 Address Accuracy and Delivery Attempts',
          paragraphs: [],
          bullets: [
            'Please enter your complete address, landmark, PIN code, and an active phone number at checkout. YAGYA is not responsible for delay or non-delivery caused by incorrect or incomplete address details.',
            'Our courier partners make up to 3 delivery attempts. If an order remains undelivered because the customer is unavailable, the address is incorrect, or the parcel is refused, it will be marked Return to Origin (RTO). Re-dispatch of RTO orders may involve an additional shipping fee.',
          ],
        },
        {
          title: '5.3 Inspection at Doorstep',
          paragraphs: [
            'If the outer box looks severely crushed, wet, rattling with broken glass, or visibly tampered with at the time of delivery, please refuse the parcel and inform our support team immediately with a photo of the package, so we can arrange a fresh replacement.',
          ],
        },
        {
          title: '5.4 Unforeseen Delays',
          paragraphs: [
            'We aim to deliver within the estimated window, but delays caused by bad weather, regional strikes, road or flight disruptions, or peak festive congestion are beyond our control. Our support team will help you track any delayed shipment.',
          ],
        },
      ]}
    />
  );
}
