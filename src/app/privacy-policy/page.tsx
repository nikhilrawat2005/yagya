import type { Metadata } from 'next';
import { LegalPolicyPage } from '@/components/legal/LegalPolicyPage';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `Privacy Policy for ${siteConfig.brandName} (${siteConfig.siteUrl}) under the Information Technology Act, 2000 and DPDP Act, 2023.`,
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPolicyPage
      backgroundPage="privacy"
      eyebrow="Legal & Compliance · DPDP Act, 2023"
      title="Privacy Policy"
      subtitle="How YAGYA collects, uses, stores, and safeguards your personal data when you visit our Website or purchase our superfoods, dry fruits, nuts, seeds, and dried berries."
      sections={[
        {
          title: 'Overview & Statutory Framework',
          paragraphs: [
            `In this policy, "YAGYA", "we", "us", and "our" mean ${siteConfig.legalEntityName}, operating ${siteConfig.siteUrl}/ from ${siteConfig.registeredAddress} (GSTIN: ${siteConfig.gstin}).`,
            'YAGYA values your trust and is committed to protecting your personal data. This Privacy Policy is published in line with the Information Technology Act, 2000, the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011, the Digital Personal Data Protection Act, 2023 (DPDP Act), and the rules made under them.',
          ],
        },
        {
          title: '1.1 Information We Collect',
          paragraphs: [],
          bullets: [
            'Personal and contact information: full name, billing address, shipping address, email address, and mobile number.',
            'Order and transaction details: products purchased, order history, delivery preferences, and communication records.',
            'Payment information: payments are processed through Razorpay, a PCI-DSS compliant third-party payment gateway. We do not store your complete card number, CVV, or UPI PIN on our servers.',
            'Technical and usage data: IP address, browser type, device details, pages viewed, and cookies used to improve site speed and user experience.',
          ],
        },
        {
          title: '1.2 How We Use Your Information',
          paragraphs: [],
          bullets: [
            'Processing, packing, shipping, and delivering your orders.',
            'Sending order confirmations, tax invoices, tracking links, and delivery updates by email, SMS, or WhatsApp.',
            'Handling customer support queries, replacements, and refund requests.',
            'Detecting fraud, verifying Cash on Delivery (COD) orders, and keeping the Website secure.',
            'Sending promotional offers, seasonal alerts, or newsletters only where you have opted in, with the option to unsubscribe at any time.',
          ],
        },
        {
          title: '1.3 Sharing of Information',
          paragraphs: ['We do not sell or rent your personal information. We share necessary data only with:'],
          bullets: [
            'Logistics and courier partners to pick up, ship, and deliver your orders.',
            'Payment gateway (Razorpay) and banking partners to authenticate and settle payments or refunds.',
            'Technology and analytics providers for website hosting, email/SMS notifications, and performance monitoring.',
            'Legal and regulatory authorities when required by applicable Indian law, court order, or government regulation.',
          ],
        },
        {
          title: '1.4 Cookies and Tracking Technologies',
          paragraphs: [
            'The Website uses cookies to keep items in your cart, remember your preferences, and analyse site traffic. You may disable cookies in your browser settings, though some checkout features may not work properly without them.',
          ],
        },
        {
          title: '1.5 Data Security and Retention',
          paragraphs: [
            'We use reasonable administrative, technical, and physical safeguards, including SSL/HTTPS encryption, to protect your data against unauthorised access or misuse. We keep personal data only as long as needed to fulfil orders, resolve disputes, and meet Indian tax, accounting, and legal obligations.',
          ],
        },
        {
          title: '1.6 Your Rights Under Indian Law',
          paragraphs: ['Subject to the DPDP Act, 2023, you have the right to:'],
          bullets: [
            'Ask for a summary of the personal data we hold about you.',
            'Ask for correction, updating, or completion of inaccurate personal data.',
            'Ask for erasure of your personal data (subject to legal retention requirements).',
            'Withdraw consent for marketing communications at any time.',
            'Raise a grievance with our Grievance Officer (see Contact & Grievance Details).',
          ],
        },
        {
          title: '1.7 Children’s Privacy',
          paragraphs: [
            'We do not knowingly collect personal data from minors without verifiable consent from a parent or guardian.',
          ],
        },
        {
          title: '1.8 Policy Updates',
          paragraphs: [
            'We may update this Privacy Policy from time to time to reflect legal or operational changes. The revised version will be posted on this page with an updated effective date.',
          ],
        },
      ]}
    />
  );
}
