import React from 'react';
import { SOCIAL_LINKS, SocialLinkItem } from '../data/socialLinks';

function SocialPlatformIcon({ id }: { id: SocialLinkItem['id'] }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (id) {
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case 'email':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
  }
}

function isSafeFooterHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('mailto:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildReportErrorHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed.startsWith('mailto:') || trimmed.includes('?')) {
    return trimmed;
  }
  const params = new URLSearchParams({
    subject: 'RoutinePro - Error Report',
    body: 'Hi,\n\nI faced the following error in RoutinePro:\n\n',
  });
  return `${trimmed}?${params.toString().replace(/\+/g, '%20')}`;
}

export const StudioFooter: React.FC = () => {
  const activeLinks = SOCIAL_LINKS.filter((item) => isSafeFooterHref(item.url));
  const socialLinks = activeLinks.filter((item) => item.id !== 'email');
  const emailLink = activeLinks.find((item) => item.id === 'email');

  return (
    <footer className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-4 lg:px-6 py-2">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-4 text-xs text-slate-500 dark:text-slate-400">
        <p className="text-center sm:text-left font-medium text-slate-600 dark:text-slate-300">
          Made with 💖 by Tasnimul Hasan Prottoy, AUST EEE-51
        </p>

        {(socialLinks.length > 0 || emailLink) && (
          <nav
            aria-label="Social links and error reporting"
            className="flex flex-wrap items-center justify-center gap-1"
          >
            {socialLinks.map((link) => (
              <a
                key={link.id}
                href={link.url.trim()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.label}
                title={link.label}
                className="inline-flex items-center justify-center p-1.5 rounded-md text-slate-500 dark:text-slate-400 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <SocialPlatformIcon id={link.id} />
              </a>
            ))}

            {emailLink && (
              <>
                {socialLinks.length > 0 && (
                  <span
                    aria-hidden="true"
                    className="mx-1 h-3.5 w-px bg-slate-200 dark:bg-slate-700"
                  />
                )}
                <a
                  href={buildReportErrorHref(emailLink.url)}
                  aria-label="Report Error via email"
                  title="Report an error via email"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  <SocialPlatformIcon id="email" />
                  <span>Report Error</span>
                </a>
              </>
            )}
          </nav>
        )}
      </div>
    </footer>
  );
};
