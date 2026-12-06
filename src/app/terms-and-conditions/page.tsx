import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: `Terms & Conditions for ${siteConfig.brandName} (${siteConfig.siteUrl}) operated by Veena Bharti (Proprietor).`,
};

export default function TermsAndConditionsPage() {
  const fssaiDisplay = siteConfig.fssaiLicenseNo ?? siteConfig.fssaiStatusText;

  return (
    <LegalPolicyPage
      backgroundPage="terms"
      eyebrow="Legal & Compliance · E-Commerce Rules, 2020"
      title="Terms & Conditions"
      subtitle="Terms governing access, browsing, product disclosures, payments, and orders placed on the YAGYA Website."
      sections={[
        {
          title: 'Seller & Entity Details',
          paragraphs: [
            `Welcome to ${siteConfig.siteUrl}/, owned and operated by ${siteConfig.legalEntityName}, with its place of business at ${siteConfig.registeredAddress} (GSTIN ${siteConfig.gstin}). By accessing, browsing, or placing an order on this Website, you agree to be bound by these Terms & Conditions.`,
          ],
          table: {
            headers: ['Detail', 'Particulars'],
            rows: [
              ['Brand Name', 'YAGYA'],
              ['Legal Entity', siteConfig.legalEntityName],
              ['Registered Business Address', siteConfig.registeredAddress],
              ['GSTIN', siteConfig.gstin],
              ['FSSAI License No.', fssaiDisplay],
              ['Official Email / Phone', `${siteConfig.contactEmail} | ${siteConfig.contactPhone}`],
            ],
          },
        },
        {
          title: '2.1 Eligibility',
          paragraphs: [
            'You must be at least 18 years old, or use the Website under the supervision of a parent or guardian, and be able to enter into a legally binding contract under Indian law.',
          ],
        },
        {
          title: '2.2 Products, Pricing and Accuracy',
          paragraphs: [],
          bullets: [
            'All prices are in Indian Rupees (INR) and are inclusive of applicable GST unless stated otherwise.',
            'Product weights refer to the net weight of the food product, excluding the glass jar and packaging.',
            'We try to keep descriptions, nutrition charts, and prices accurate, but typographical or system errors may occur. We may correct errors, update prices without prior notice, or cancel an affected order with a full refund.',
          ],
        },
        {
          title: '2.3 Order Acceptance and Cancellation by YAGYA',
          paragraphs: [
            'Placing an order is an offer to purchase. An order is accepted only when we confirm and dispatch it. YAGYA may refuse or cancel any order because of stock unavailability, pricing errors, suspected fraud, or unserviceable PIN codes. Any prepaid amount for a cancelled order will be refunded in full.',
          ],
        },
        {
          title: '2.4 Payments',
          paragraphs: [
            'We accept UPI, credit cards, debit cards, net banking, and digital wallets through Razorpay. Cash on Delivery (COD) is available for delivery addresses in Delhi only. For COD orders we may send an automated or manual confirmation call or message before dispatch.',
          ],
        },
        {
          title: '2.5 Intellectual Property',
          paragraphs: [
            'All content on this Website, including the YAGYA™ name and logo, jar label designs, product photography, descriptions, videos, and graphics, belongs to Veena Bharti (Proprietor), trading as YAGYA. An application for registration of the YAGYA trademark has been filed with the Registrar of Trade Marks, India. No material may be copied, reproduced, resold, or used commercially without our prior written consent.',
          ],
        },
        {
          title: '2.6 Prohibited Conduct',
          paragraphs: [
            'You agree not to misuse the Website, attempt unauthorised access to servers or customer data, introduce malware, scrape content, place fraudulent or fake COD orders, or misrepresent your identity.',
          ],
        },
        {
          title: '2.7 Limitation of Liability',
          paragraphs: [
            'To the maximum extent permitted under Indian law, YAGYA is not liable for any indirect, incidental, or consequential damages arising from the use of the Website or products. Our total liability for any claim relating to an order will not exceed the amount you actually paid for that order.',
          ],
        },
        {
          title: '2.8 Force Majeure',
          paragraphs: [
            'We are not responsible for delay or failure to perform caused by events beyond reasonable control, including natural disasters, extreme weather, epidemics, strikes, transport disruptions, or government restrictions.',
          ],
        },
        {
          title: '2.9 Governing Law and Jurisdiction',
          paragraphs: [
            'These Terms & Conditions are governed by the laws of India. Any dispute arising from your use of the Website or purchases is subject to the exclusive jurisdiction of the competent courts in Delhi, India.',
          ],
        },
        {
          title: '2.10 Contact',
          paragraphs: [
            `For questions about these Terms, write to ${siteConfig.contactEmail} or call ${siteConfig.contactPhone}.`,
          ],
        },
      ]}
    />
  );
}
