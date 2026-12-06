import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { OatSheet } from '@/components/editorial/OatSheet';
import {
  PageBackgroundSet,
  type PageChapterItem,
} from '@/components/editorial/PageBackgroundSet';
import type { PageBackgroundKey } from '@/lib/assets';
import { siteConfig } from '@/config/site';

export interface PolicyTable {
  headers: string[];
  rows: string[][];
}

export interface PolicySection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: PolicyTable;
}

export interface LegalPolicyPageProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  effectiveDate?: string;
  backgroundPage?: PageBackgroundKey;
  sections: PolicySection[];
}

function renderPolicySection(section: PolicySection) {
  return (
    <section key={section.title} className="space-y-3">
      <h2 className="font-display text-2xl text-oat font-medium">{section.title}</h2>
      {section.paragraphs.map((p, idx) => (
        <p key={idx} className="text-sm text-sand leading-relaxed">
          {p}
        </p>
      ))}
      {section.bullets && section.bullets.length > 0 && (
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-sand leading-relaxed">
          {section.bullets.map((b, idx) => (
            <li key={idx}>{b}</li>
          ))}
        </ul>
      )}
      {section.table && (
        <div className="overflow-x-auto rounded-[6px] border border-white/15 bg-[#141C2B]/65">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-oat/10 border-b border-white/15 font-ui-label text-[10px] text-peach">
              <tr>
                {section.table.headers.map((header) => (
                  <th key={header} className="px-4 py-2.5">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sand">
              {section.table.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-oat/[0.04]">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-4 py-2.5 ${cIdx === 0 ? 'font-medium text-oat' : ''}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function LegalPolicyPage({
  eyebrow,
  title,
  subtitle,
  effectiveDate = 'Effective from the date of launch of the Website.',
  backgroundPage = 'policies',
  sections,
}: LegalPolicyPageProps) {
  const fssaiDisplay = siteConfig.fssaiLicenseNo ?? siteConfig.fssaiStatusText;

  const headerCard = (
    <OatSheet tone="medium" interactive={false} className="p-6 sm:p-8 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-ui-label text-[10px] text-peach block">{eyebrow}</span>
        <span className="inline-flex items-center gap-1.5 font-ui-label text-[10px] px-2.5 py-1 rounded-[4px] border border-white/20 bg-oat/10 text-sand">
          <ShieldCheck className="w-3.5 h-3.5 text-peach" aria-hidden="true" />
          <span>{siteConfig.brandName} · GSTIN {siteConfig.gstin}</span>
        </span>
      </div>
      <h1 className="font-display text-4xl sm:text-5xl text-oat font-medium leading-tight">
        {title}
      </h1>
      <p className="text-sm sm:text-base text-sand max-w-2xl">{subtitle}</p>
      <p className="text-xs text-apricot/80 italic">{effectiveDate}</p>
    </OatSheet>
  );

  const complianceFooter = (
    <div className="pt-5 border-t border-white/15 text-xs text-sand space-y-1.5">
      <p className="text-oat font-medium">{siteConfig.legalEntityName}</p>
      <p>{siteConfig.registeredAddress}</p>
      <p>
        GSTIN: {siteConfig.gstin} · FSSAI License No.: {fssaiDisplay}
      </p>
      <p>
        Email:{' '}
        <a
          href={`mailto:${siteConfig.contactEmail}`}
          className="text-peach hover:text-oat underline underline-offset-4"
        >
          {siteConfig.contactEmail}
        </a>{' '}
        · Phone:{' '}
        <a
          href={`tel:+91${siteConfig.contactPhoneRaw}`}
          className="text-peach hover:text-oat underline underline-offset-4"
        >
          {siteConfig.contactPhone}
        </a>
      </p>
      <p className="pt-1">
        <Link href="/contact" className="text-peach hover:text-oat underline underline-offset-4">
          View Contact &amp; Grievance Officer Details
        </Link>
      </p>
    </div>
  );

  const shouldSplitChapters = sections.length > 3;
  const splitIndex = Math.ceil(sections.length / 2);
  const firstBatch = shouldSplitChapters ? sections.slice(0, splitIndex) : sections;
  const secondBatch = shouldSplitChapters ? sections.slice(splitIndex) : [];

  const chapters: PageChapterItem[] = [
    {
      id: 'policy-01',
      chapterNumber: '01',
      chapterLabel: title,
      compact: true,
      content: (
        <div className="max-w-4xl mx-auto space-y-6">
          {headerCard}
          <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-8 space-y-7">
            {firstBatch.map(renderPolicySection)}
            {!shouldSplitChapters && complianceFooter}
          </OatSheet>
        </div>
      ),
    },
    ...(shouldSplitChapters
      ? [
          {
            id: 'policy-02',
            chapterNumber: '02',
            chapterLabel: 'Clauses & Compliance',
            compact: true,
            content: (
              <div className="max-w-4xl mx-auto">
                <OatSheet tone="subtle" interactive={false} className="p-6 sm:p-8 space-y-7">
                  {secondBatch.map(renderPolicySection)}
                  {complianceFooter}
                </OatSheet>
              </div>
            ),
          },
        ]
      : []),
  ];

  return <PageBackgroundSet page={backgroundPage} chapters={chapters} />;
}
