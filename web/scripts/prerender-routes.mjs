import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const distDir = path.join(webRoot, 'dist');
const lbPath = path.join(webRoot, 'public', 'data', 'leaderboard.json');

const templateHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const leaderboard = JSON.parse(fs.readFileSync(lbPath, 'utf8'));

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ROUTES = [
  {
    slug: '',
    canonical: 'https://scalpbench.org/',
    title: 'ScalpBench — Intraday Scalping & Calibration Benchmark for Decision Models',
    description:
      'Open-source empirical benchmark evaluating System One Decision Models (Gemini Decision 1, TypeSafe Jev 1.14, GPT-6 Luna Decisions, Liquid d1.3, Microsoft Decision 1.1, Cloudflare Clef) on sequential 1-minute scalping across Gold, Silver, Bitcoin, and Nasdaq-100.',
    heading: 'Empirical Intraday Scalping Leaderboard for System One Decision Models',
  },
  {
    slug: 'replay',
    canonical: 'https://scalpbench.org/replay',
    title: '1-Minute Trade Replay Workbench | ScalpBench',
    description:
      'Step bar-by-bar through normalized and mirror-inverted 1-minute candlesticks comparing System One Decision Models head-to-head on probabilities, entries, exits, and net PnL.',
    heading: 'Interactive 1-Minute Candlestick & Probability Calibration Replay',
  },
  {
    slug: 'matrix',
    canonical: 'https://scalpbench.org/matrix',
    title: 'Cross-Market & Regime Performance Matrix | ScalpBench',
    description:
      'Compare Decision Models and quantitative baselines across Gold (XAUUSD), Silver (XAGUSD), Bitcoin (BTCUSDT), and Nasdaq-100 (NAS100) over Trend Breakout, Mean Reversion, and Volatility Spike regimes.',
    heading: 'Cross-Market & Stratified Regime Net PnL Matrix',
  },
  {
    slug: 'methodology',
    canonical: 'https://scalpbench.org/methodology',
    title: 'Methodology, Anti-Leakage Protocol & CLI | ScalpBench',
    description:
      'Technical specification of ScalpBench v1.0: single-pass System One primitives (choice, score, noul), affine P0=1000 normalization, multiplicative mirror twins, ECN spread friction, and reproducible CLI.',
    heading: 'ScalpBench v1.0 Evaluation Protocol, Anti-Leakage Design & Open-Source CLI',
  },
];

// Build ItemList schema of all ranked contenders for rich Google / AI search indexing
const itemListElements = leaderboard.contenders.map((c, idx) => ({
  '@type': 'ListItem',
  position: idx + 1,
  name: `${c.display_name} (${c.vendor})`,
  description: `ScalpScore ${c.overall.scalp_score.toFixed(1)}, Net PnL ${c.overall.net_pnl_bps >= 0 ? '+' : ''}${c.overall.net_pnl_bps.toFixed(1)} bps, Max Drawdown -${c.overall.max_drawdown_bps.toFixed(1)} bps, ECE ${c.overall.ece.toFixed(3)}, P50 Latency ${c.overall.latency_p50_ms.toFixed(0)}ms`,
}));

function buildJsonLd(route) {
  const graph = [
    {
      '@type': 'WebSite',
      '@id': 'https://scalpbench.org/#website',
      name: 'ScalpBench',
      url: 'https://scalpbench.org/',
      description:
        'Sequential 1-minute intraday scalping and probability calibration benchmark for System One Decision Models.',
    },
    {
      '@type': 'Dataset',
      '@id': 'https://scalpbench.org/#dataset',
      name: 'ScalpBench v1.0 — Decision Model Intraday Scalping Benchmark',
      description:
        'Closed-loop 1-minute trading evaluation dataset and leaderboard across Gold (XAUUSD), Silver (XAGUSD), Bitcoin (BTCUSDT), and Nasdaq-100 (NAS100) with price-inverted mirror episodes.',
      url: 'https://scalpbench.org/',
      sameAs: 'https://github.com/tideline-sh/scalping-benchmark',
      version: leaderboard.version || '1.0.0',
      license: 'https://opensource.org/licenses/MIT',
      isAccessibleForFree: true,
      creator: {
        '@type': 'Organization',
        name: 'Tideline',
        url: 'https://github.com/tideline-sh',
      },
      keywords: [
        'Decision Models',
        'System One AI',
        'Gemini Decision 1',
        'TypeSafe Jev',
        'GPT-6 Luna Decisions',
        'Liquid d1.3 Ultra',
        'Cloudflare Clef',
        'Probability Calibration',
        'Intraday Scalping Benchmark',
      ],
    },
    {
      '@type': 'ItemList',
      name: 'ScalpBench v1.0 Leaderboard Rankings',
      numberOfItems: itemListElements.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: itemListElements,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Leaderboard',
          item: 'https://scalpbench.org/',
        },
        ...(route.slug
          ? [
              {
                '@type': 'ListItem',
                position: 2,
                name: route.title.split('|')[0].trim(),
                item: route.canonical,
              },
            ]
          : []),
      ],
    },
  ];

  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  })}</script>`;
}

// Build semantic crawlable static HTML shell inside #root so non-JS crawlers index full content
function buildStaticBody(route) {
  const rows = leaderboard.contenders
    .map(
      (c, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(c.display_name)} (${escapeHtml(
          c.vendor
        )})</td><td>${c.overall.scalp_score.toFixed(1)}</td><td>${
          c.overall.net_pnl_bps >= 0 ? '+' : ''
        }${c.overall.net_pnl_bps.toFixed(1)} bps</td><td>-${c.overall.max_drawdown_bps.toFixed(
          1
        )} bps</td><td>${c.overall.ece.toFixed(3)}</td><td>${c.overall.latency_p50_ms.toFixed(
          0
        )} ms</td></tr>`
    )
    .join('');

  return `<div class="workbench-main" style="max-width:1200px;margin:0 auto;padding:24px">
    <header>
      <h1>${escapeHtml(route.heading)}</h1>
      <p>${escapeHtml(route.description)}</p>
      <nav aria-label="Primary sections">
        <a href="/">Leaderboard &amp; Calibration</a> ·
        <a href="/replay">1m Trade Replay</a> ·
        <a href="/matrix">Regime &amp; Asset Matrix</a> ·
        <a href="/methodology">Methodology &amp; CLI</a> ·
        <a href="https://github.com/tideline-sh/scalping-benchmark">GitHub Repository</a>
      </nav>
    </header>
    <section>
      <h2>ScalpBench v1.0 Empirical Rankings (24 Episodes · 720 Closed-Loop Decisions/Model)</h2>
      <table>
        <thead>
          <tr><th>Rank</th><th>Model</th><th>ScalpScore</th><th>Net PnL</th><th>Max Drawdown</th><th>ECE</th><th>P50 Latency</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>
  </div>`;
}

function renderRouteHtml(route) {
  let html = templateHtml;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>${escapeHtml(route.title)}</title>`
  );
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(route.description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${route.canonical}" />`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${route.canonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`
  );
  html = html.replace(
    /<meta name="twitter:url" content="[^"]*" \/>/,
    `<meta name="twitter:url" content="${route.canonical}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`
  );
  html = html.replace('<!-- SCALPBENCH_JSONLD -->', buildJsonLd(route));
  html = html.replace('<!-- SCALPBENCH_SSR_FALLBACK -->', buildStaticBody(route));
  return html;
}

for (const route of ROUTES) {
  const html = renderRouteHtml(route);
  if (route.slug === '') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
    // Also write 404.html fallback for GitHub Pages SPA deep-link resilience
    fs.writeFileSync(path.join(distDir, '404.html'), html, 'utf8');
  } else {
    const subDir = path.join(distDir, route.slug);
    fs.mkdirSync(subDir, { recursive: true });
    fs.writeFileSync(path.join(subDir, 'index.html'), html, 'utf8');
  }
}

console.log(`[prerender] Generated static SEO HTML for ${ROUTES.length} clean routes + 404.html`);
