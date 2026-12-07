'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';

const CONSENT_STORAGE_KEY = 'yagya_cookie_consent_v1';

const emptySubscribe = () => () => {};

function getStoredConsent(): boolean {
  try {
    return Boolean(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return true;
  }
}

export function CookieConsentBanner() {
  const hasStoredConsent = useSyncExternalStore(
    emptySubscribe,
    getStoredConsent,
    () => true
  );
  const [dismissed, setDismissed] = useState(false);

  const handleChoice = (choice: 'accepted' | 'essential') => {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, `${choice}:${new Date().toISOString()}`);
    } catch {
      // Ignore storage errors
    }
    setDismissed(true);
  };

  if (hasStoredConsent || dismissed) return null;

  return (
    <aside
      aria-label="Cookie and privacy notice"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-40 rounded-[8px] border border-white/25 bg-[#141C2B]/95 backdrop-blur-md p-4 shadow-[0_18px_40px_-10px_rgba(10,12,18,0.65)] text-oat"
    >
      <div className="flex items-start gap-3">
        <Cookie className="w-4 h-4 text-peach shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-2.5 text-xs">
          <p className="text-sand leading-relaxed">
            We use essential cookies for your harvest bag, session security, and checkout under the
            DPDP Act, 2023. Read our{' '}
            <Link
              href="/privacy-policy"
              className="text-peach hover:text-oat underline underline-offset-4"
            >
              Privacy Policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleChoice('accepted')}
              className="px-3.5 py-1.5 rounded-[4px] bg-flame text-navy font-semibold font-ui-label text-[10px] hover:bg-flame-soft transition-colors cursor-pointer"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => handleChoice('essential')}
              className="px-3.5 py-1.5 rounded-[4px] border border-white/25 bg-oat/10 text-oat font-ui-label text-[10px] hover:bg-oat/20 transition-colors cursor-pointer"
            >
              Essential Only
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
