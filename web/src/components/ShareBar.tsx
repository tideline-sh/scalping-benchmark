import React, { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { LocaleCode, UI_DICTIONARY } from '../i18n';
import { trackEvent } from '../analytics';

interface ShareBarProps {
  locale: LocaleCode;
  shareUrl: string;
  shareText: string;
  surface: string;
}

export const ShareBar: React.FC<ShareBarProps> = ({ locale, shareUrl, shareText, surface }) => {
  const t = UI_DICTIONARY[locale];
  const [copied, setCopied] = useState(false);

  const tweetHref = `https://x.com/intent/tweet?text=${encodeURIComponent(
    shareText
  )}&url=${encodeURIComponent(shareUrl)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      trackEvent('copy_link', { surface, locale, url: shareUrl });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <span className="share-bar">
      <a
        href={tweetHref}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-qp-secondary"
        onClick={() => trackEvent('share_x', { surface, locale, url: shareUrl })}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
        <span>{t.shareXBtn}</span>
      </a>
      <button type="button" className="btn-qp-secondary" onClick={handleCopy}>
        {copied ? <Check size={12} strokeWidth={2.3} /> : <Link2 size={12} strokeWidth={2} />}
        <span>{copied ? t.copiedBtn : t.copyLinkBtn}</span>
      </button>
    </span>
  );
};
