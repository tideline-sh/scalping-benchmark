/**
 * Google Analytics 4 (gtag.js) integration for ScalpBench SPA + localized routes.
 * Normalizes trailing slashes on directory routes so GA4 never fragments `/replay` vs `/replay/`.
 */

let initializedId: string | null = null;
let lastTrackedUrl = '';

export function normalizeAnalyticsPath(rawPathAndSearch: string): string {
  const [pathnamePart, searchPart] = rawPathAndSearch.split('?');
  let cleanPath = pathnamePart || '/';
  if (cleanPath !== '/') {
    const lastSeg = cleanPath.split('/').filter(Boolean).pop() || '';
    const isFile = /\.(txt|json|xml|png|svg|ico|webmanifest)$/i.test(lastSeg);
    if (!isFile && !cleanPath.endsWith('/')) {
      cleanPath = `${cleanPath}/`;
    }
  }
  return searchPart ? `${cleanPath}?${searchPart}` : cleanPath;
}

export function resolveGaMeasurementId(): string {
  const fromEnv = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
  if (fromEnv && /^G-[A-Z0-9]+$/i.test(fromEnv)) {
    return fromEnv;
  }
  if (typeof window !== 'undefined' && window.__SCALPBENCH_GA_ID__) {
    const winId = window.__SCALPBENCH_GA_ID__.trim();
    if (/^G-[A-Z0-9]+$/i.test(winId)) return winId;
  }
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="ga-measurement-id"]');
    const content = (meta?.getAttribute('content') || '').trim();
    if (/^G-[A-Z0-9]+$/i.test(content)) return content;
  }
  return '';
}

export function initAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const id = resolveGaMeasurementId();
  if (!id || initializedId === id) return;
  initializedId = id;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', id, {
      send_page_view: false,
      anonymize_ip: true,
    });
  }

  const existingScript = document.querySelector(
    `script[src*="googletagmanager.com/gtag/js?id=${id}"]`
  );
  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }
}

export function trackPageView(path: string, title: string, locale: string): void {
  if (typeof window === 'undefined') return;
  const id = resolveGaMeasurementId();
  if (!id) return;
  initAnalytics();

  const normalizedPath = normalizeAnalyticsPath(path);
  const fullKey = `${locale}|${normalizedPath}`;
  if (lastTrackedUrl === fullKey) return;
  lastTrackedUrl = fullKey;

  window.gtag?.('event', 'page_view', {
    page_path: normalizedPath,
    page_title: title,
    page_location: window.location.origin + normalizedPath,
    language: locale,
  });
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  const id = resolveGaMeasurementId();
  if (!id) return;
  initAnalytics();
  window.gtag?.('event', eventName, params || {});
}
