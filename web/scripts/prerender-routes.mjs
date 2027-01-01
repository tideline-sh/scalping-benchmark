import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const distDir = path.join(webRoot, 'dist');
const lbPath = path.join(webRoot, 'public', 'data', 'leaderboard.json');

const templateHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const leaderboard = JSON.parse(fs.readFileSync(lbPath, 'utf8'));

async function importTsModule(entryRelPath) {
  const b = await esbuild.build({
    entryPoints: [path.join(webRoot, entryRelPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const code = b.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const i18nModule = await importTsModule('src/i18n.ts');
const compModule = await importTsModule('src/comparisons.ts');

const { LOCALES, UI_DICTIONARY, buildLocalizedPath, clampSeoTitle } = i18nModule;
const { FEATURED_VS_PAIRS } = compModule;

const GA_ID = (process.env.VITE_GA_MEASUREMENT_ID || '').trim();
const GSC_VERIFICATION = (process.env.VITE_GSC_VERIFICATION || '').trim();

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clamp(v, lo = 12, hi = 98) {
  return Math.max(lo, Math.min(hi, v));
}

function computeTraitProfile(contender, slice) {
  const isBaseline = contender.family === 'quant_baseline';
  const netNorm = slice.net_pnl_bps;
  const coverage = Math.min(1.0, 0.62 + 0.38 * (slice.exposure_pct / 8.0));
  const effectiveNet = netNorm > 0 ? netNorm * coverage : netNorm;
  const judgment = clamp(
    effectiveNet >= 0
      ? 54 + Math.min(43, (effectiveNet / 340) * 43)
      : 54 - Math.min(42, (Math.abs(effectiveNet) / 290) * 42)
  );
  const mddNorm = slice.max_drawdown_bps;
  const churnNorm = slice.spread_cost_bps + slice.slippage_cost_bps;
  const restraint =
    slice.trades_count === 0 && slice.exposure_pct === 0
      ? 62
      : clamp(97 - mddNorm / 8.2 - churnNorm / 14.0);
  const calibration = clamp(102 - slice.ece * 275);
  const p50 = slice.latency_p50_ms;
  let reflexRaw = 22;
  if (isBaseline || p50 <= 10) reflexRaw = 96;
  else if (p50 <= 650) reflexRaw = 90 - ((p50 - 300) / 350) * 6;
  else if (p50 <= 1050) reflexRaw = 81 - ((p50 - 650) / 400) * 14;
  else if (p50 <= 1600) reflexRaw = 65 - ((p50 - 1050) / 550) * 16;
  else if (p50 <= 3500) reflexRaw = 47 - ((p50 - 1600) / 1900) * 15;
  const reflex = clamp(reflexRaw);
  const objectivity = clamp(32 + ((slice.mirror_symmetry_pct - 62) / 32) * 60);
  const efficiency = isBaseline
    ? clamp(92 - Math.min(25, churnNorm / 5))
    : clamp(95 - slice.cost_per_1k_usd * 110 - Math.max(0, (churnNorm - 35) / 8));

  const overallScore =
    0.42 * judgment +
    0.16 * restraint +
    0.16 * calibration +
    0.1 * reflex +
    0.1 * objectivity +
    0.06 * efficiency;

  return {
    overallScore,
    scores: {
      judgment,
      restraint,
      calibration,
      reflex,
      objectivity,
      efficiency,
    },
  };
}

const rankedContenders = leaderboard.contenders
  .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall) }))
  .sort((a, b) => b.profile.overallScore - a.profile.overallScore);

const contenderMap = Object.fromEntries(rankedContenders.map((r) => [r.contender.id, r]));

// Separate rank numbering for AI decision models (#1..#N) vs reference baselines
const decisionRanked = rankedContenders.filter((r) => r.contender.family === 'decision_model');
const baselineRanked = rankedContenders.filter((r) => r.contender.family === 'quant_baseline');
// Commercial AI decision models appear first so flagship models lead sitemaps and listings
const orderedContenders = [...decisionRanked, ...baselineRanked];

const top1 = decisionRanked[0];
const top2 = decisionRanked[1];
const top3 = decisionRanked[2];

const formatSignedBps = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} bps`;

const homeSeoStats = {
  modelCount: decisionRanked.length,
  stepsCount: leaderboard.protocol.decisions_per_model,
  leaderName: top1.contender.display_name,
  leaderScore: top1.profile.overallScore.toFixed(1),
  leaderNet: formatSignedBps(top1.contender.overall.net_pnl_bps),
  leaderEce: top1.contender.overall.ece.toFixed(3),
  runnerUpName: top2.contender.display_name,
  runnerUpScore: top2.profile.overallScore.toFixed(1),
  thirdName: top3.contender.display_name,
  thirdScore: top3.profile.overallScore.toFixed(1),
};

const leaderFaqContext = {
  name: top1.contender.display_name,
  score: top1.profile.overallScore.toFixed(1),
  netBps: formatSignedBps(top1.contender.overall.net_pnl_bps),
  ece: top1.contender.overall.ece.toFixed(3),
  lat: `${top1.contender.overall.latency_p50_ms.toFixed(0)} ms`,
  runnerUpName: top2.contender.display_name,
  runnerUpScore: top2.profile.overallScore.toFixed(1),
};

const SITEMAP_VS_LOCALES = new Set(['en', 'zh', 'ja']);

function toCanonicalUrl(localizedPath) {
  if (!localizedPath || localizedPath === '/') return 'https://scalpbench.org/';
  return `https://scalpbench.org${localizedPath}`;
}

function buildAnalyticsAndGscHead() {
  const tags = [];
  if (GSC_VERIFICATION) {
    const cleanToken = GSC_VERIFICATION.replace(/^google-site-verification=/i, '').trim();
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(cleanToken)}" />`);
  }
  if (GA_ID && /^G-[A-Z0-9]+$/i.test(GA_ID)) {
    tags.push(`<meta name="ga-measurement-id" content="${escapeHtml(GA_ID)}" />`);
    tags.push(
      `<script>(function(){var h=location.hostname;if(h!=='scalpbench.org'&&h!=='www.scalpbench.org')return;var ua=navigator.userAgent||'';if(navigator.webdriver||/HeadlessChrome|Playwright|Puppeteer|Lighthouse/i.test(ua)||(window.outerWidth===0&&window.outerHeight===0))return;var p=location.pathname||'/';if(p!=='/'&&!p.endsWith('/')&&!/\\.(txt|json|xml|png|svg|ico|webmanifest)$/i.test(p)){history.replaceState(null,'',p+'/'+location.search+location.hash);}window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}';document.head.appendChild(s);gtag('js',new Date());gtag('config','${escapeHtml(GA_ID)}',{send_page_view:false,anonymize_ip:true});})();</script>`
    );
  }
  return tags.join('\n    ');
}

const analyticsAndGscSnippet = buildAnalyticsAndGscHead();

function buildHreflangBlock(subPath) {
  const links = LOCALES.map((loc) => {
    const url = toCanonicalUrl(buildLocalizedPath(loc.code, subPath));
    return `<link rel="alternate" hreflang="${loc.hreflang}" href="${url}" />`;
  });
  const defaultUrl = toCanonicalUrl(buildLocalizedPath('en', subPath));
  links.push(`<link rel="alternate" hreflang="x-default" href="${defaultUrl}" />`);
  return links.join('\n    ');
}

function buildRoutesForLocale(localeObj) {
  const locale = localeObj.code;
  const t = UI_DICTIONARY[locale];

  const core = [
    {
      subPath: '/',
      ogImage: 'https://scalpbench.org/og-image.png',
      title: clampSeoTitle(t.seoHomeTitleWithStats(homeSeoStats)),
      description: t.seoHomeDescWithStats(homeSeoStats),
      heading: t.homeH1,
      directAnswer: t.homeDirectAnswer,
      faqs: t.homeFaqs,
      priority: locale === 'en' ? '1.0' : '0.9',
      freq: 'weekly',
    },
    {
      subPath: '/replay',
      ogImage: 'https://scalpbench.org/og-image.png',
      title: clampSeoTitle(t.seoReplayTitle),
      description: t.seoReplayDesc,
      heading: t.replayH1,
      directAnswer: t.replayDirectAnswer,
      faqs: t.homeFaqs,
      priority: locale === 'en' ? '0.9' : '0.8',
      freq: 'weekly',
    },
    {
      subPath: '/matrix',
      ogImage: 'https://scalpbench.org/og-image.png',
      title: clampSeoTitle(t.seoMatrixTitle),
      description: t.seoMatrixDesc,
      heading: t.matrixH1,
      directAnswer: t.matrixDirectAnswer,
      faqs: t.homeFaqs,
      priority: locale === 'en' ? '0.85' : '0.75',
      freq: 'weekly',
    },
    {
      subPath: '/methodology',
      ogImage: 'https://scalpbench.org/og-image.png',
      title: clampSeoTitle(t.seoMethodTitle),
      description: t.seoMethodDesc,
      heading: t.methodologyH1,
      directAnswer: t.methodologyDirectAnswer,
      faqs: t.homeFaqs,
      priority: locale === 'en' ? '0.85' : '0.75',
      freq: 'monthly',
    },
  ];

  const models = orderedContenders.map(({ contender: c, profile: p }) => {
    const o = c.overall;
    const isBaseline = c.family === 'quant_baseline';
    const netStr = `${o.net_pnl_bps >= 0 ? '+' : ''}${o.net_pnl_bps.toFixed(1)} bps`;
    const mddStr = `-${o.max_drawdown_bps.toFixed(1)} bps`;
    const eceStr = o.ece.toFixed(3);
    const symStr = `${o.mirror_symmetry_pct.toFixed(1)}%`;
    const latStr = isBaseline ? '-' : `${o.latency_p50_ms.toFixed(0)} ms`;
    const aiIdx = decisionRanked.findIndex((d) => d.contender.id === c.id);
    const allIdx = rankedContenders.findIndex((d) => d.contender.id === c.id);
    const dispRank = aiIdx >= 0 ? aiIdx + 1 : allIdx + 1;
    const dispTotal = aiIdx >= 0 ? decisionRanked.length : rankedContenders.length;

    let priority;
    if (isBaseline) {
      priority = locale === 'en' ? '0.75' : '0.68';
    } else if (dispRank === 1) {
      priority = locale === 'en' ? '0.95' : '0.85';
    } else if (dispRank <= 3) {
      priority = locale === 'en' ? '0.92' : '0.82';
    } else {
      priority = locale === 'en' ? '0.88' : '0.78';
    }

    return {
      subPath: `/models/${c.id}`,
      ogImage: `https://scalpbench.org/og/models/${c.id}.png`,
      title: clampSeoTitle(
        t.seoModelTitle(c.display_name, p.overallScore.toFixed(1), dispRank, isBaseline)
      ),
      description: t.seoModelDesc(
        c.display_name,
        c.vendor,
        p.overallScore.toFixed(1),
        dispRank,
        dispTotal,
        netStr,
        eceStr,
        latStr,
        isBaseline
      ),
      heading: c.display_name,
      directAnswer: t.modelDirectAnswer(
        `${c.display_name} (${c.resolved_model})`,
        c.vendor,
        dispRank,
        dispTotal,
        p.overallScore.toFixed(1),
        netStr,
        mddStr,
        eceStr,
        latStr
      ),
      faqs: t.modelFaqs(
        c.display_name,
        c.vendor,
        dispRank,
        dispTotal,
        p.overallScore.toFixed(1),
        netStr,
        mddStr,
        eceStr,
        symStr,
        latStr,
        leaderFaqContext
      ),
      modelEntry: { contender: c, profile: p, rank: dispRank, total: dispTotal, isBaseline },
      priority,
      freq: 'weekly',
    };
  });

  const vsRoutes = FEATURED_VS_PAIRS.map((pair) => {
    const ea = contenderMap[pair.modelA];
    const eb = contenderMap[pair.modelB];
    const ca = ea.contender;
    const cb = eb.contender;
    const pa = ea.profile;
    const pb = eb.profile;
    const netA = `${ca.overall.net_pnl_bps >= 0 ? '+' : ''}${ca.overall.net_pnl_bps.toFixed(1)} bps`;
    const netB = `${cb.overall.net_pnl_bps >= 0 ? '+' : ''}${cb.overall.net_pnl_bps.toFixed(1)} bps`;
    const latA = ca.overall.latency_p50_ms.toFixed(0);
    const latB = cb.overall.latency_p50_ms.toFixed(0);
    const winner = pa.overallScore >= pb.overallScore ? ca.display_name : cb.display_name;

    const directAnswer = `${ca.display_name} (${ca.resolved_model}) scores ${pa.overallScore.toFixed(
      1
    )}/100 (${netA} net, ECE ${ca.overall.ece.toFixed(3)}, ${latA} ms P50) versus ${
      cb.display_name
    } (${cb.resolved_model}) at ${pb.overallScore.toFixed(1)}/100 (${netB} net, ECE ${cb.overall.ece.toFixed(
      3
    )}, ${latB} ms P50) across 720 closed-loop 1-minute steps on ScalpBench.`;

    const faqs = [
      {
        q: `${ca.display_name} vs ${cb.display_name}: which decision model scores higher?`,
        a: `${winner} leads overall on ScalpBench v1.0 (${ca.display_name}: ${pa.overallScore.toFixed(
          1
        )}/100 with ${netA} net return and -${ca.overall.max_drawdown_bps.toFixed(
          1
        )} bps max loss; ${cb.display_name}: ${pb.overallScore.toFixed(1)}/100 with ${netB} net return and -${cb.overall.max_drawdown_bps.toFixed(
          1
        )} bps max loss).`,
      },
      {
        q: `How do ${ca.display_name} and ${cb.display_name} compare on latency and probability calibration?`,
        a: `${ca.display_name} posts ${latA} ms median single-pass latency and ${ca.overall.ece.toFixed(
          3
        )} Expected Calibration Error (${ca.overall.mirror_symmetry_pct.toFixed(
          1
        )}% mirror symmetry), compared with ${latB} ms median latency and ${cb.overall.ece.toFixed(
          3
        )} ECE (${cb.overall.mirror_symmetry_pct.toFixed(1)}% mirror symmetry) for ${
          cb.display_name
        }.`,
      },
    ];

    return {
      subPath: `/vs/${pair.slug}`,
      ogImage: `https://scalpbench.org/og/models/${ca.id}.png`,
      title: clampSeoTitle(t.seoVsTitle(ca.display_name, cb.display_name)),
      description: t.seoVsDesc(
        ca.display_name,
        pa.overallScore.toFixed(1),
        cb.display_name,
        pb.overallScore.toFixed(1)
      ),
      heading: t.vsH1(ca.display_name, cb.display_name),
      directAnswer,
      faqs,
      vsEntry: { ca, cb, pa, pb, pair },
      priority: locale === 'en' ? '0.84' : '0.74',
      freq: 'weekly',
    };
  });

  return [...core, ...models, ...vsRoutes].map((r) => {
    const localizedPath = buildLocalizedPath(locale, r.subPath);
    return {
      ...r,
      localeObj,
      locale,
      t,
      localizedPath,
      canonical: toCanonicalUrl(localizedPath),
    };
  });
}

const ALL_LOCALIZED_ROUTES = LOCALES.flatMap((loc) => buildRoutesForLocale(loc));

function buildJsonLd(route) {
  const { localeObj, locale, t } = route;
  const homeUrl = toCanonicalUrl(buildLocalizedPath(locale, '/'));

  const itemListElements = decisionRanked.map(({ contender: c, profile: p }, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: `${c.display_name} (${c.vendor})`,
    url: toCanonicalUrl(buildLocalizedPath(locale, `/models/${c.id}`)),
    description: `Score ${p.overallScore.toFixed(1)}/100 (${c.resolved_model}) — Net PnL ${c.overall.net_pnl_bps >= 0 ? '+' : ''}${c.overall.net_pnl_bps.toFixed(1)} bps, ECE ${c.overall.ece.toFixed(3)}.`,
  }));

  const baseDatasetNode = {
    '@type': 'Dataset',
    '@id': 'https://scalpbench.org/#dataset',
    name: 'ScalpBench v1.0 — System One Decision Model Capability Benchmark',
    description: t.seoHomeDescWithStats(homeSeoStats),
    url: homeUrl,
    inLanguage: localeObj.htmlLang,
    sameAs: 'https://github.com/tideline-sh/scalping-benchmark',
    version: leaderboard.version || '1.0.0',
    dateModified: leaderboard.generated_at || new Date().toISOString(),
    license: 'https://opensource.org/licenses/MIT',
    isAccessibleForFree: true,
    distribution: [
      {
        '@type': 'DataDownload',
        encodingFormat: 'application/json',
        contentUrl: 'https://scalpbench.org/data/leaderboard.json',
      },
      {
        '@type': 'DataDownload',
        encodingFormat: 'text/markdown',
        contentUrl: 'https://scalpbench.org/llms.txt',
      },
    ],
    creator: {
      '@type': 'Organization',
      name: 'Tideline',
      url: 'https://github.com/tideline-sh',
    },
  };

  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${homeUrl}#website`,
      name: 'ScalpBench',
      url: homeUrl,
      inLanguage: localeObj.htmlLang,
      description: t.siteSubtitle,
    },
    route.modelEntry
      ? {
          ...baseDatasetNode,
          '@id': `${route.canonical}#dataset`,
          name: `${route.modelEntry.contender.display_name} — ScalpBench v1.0 Evaluation Dataset (${leaderboard.protocol.decisions_per_model} Steps)`,
          description: route.description,
          url: route.canonical,
          isPartOf: { '@id': 'https://scalpbench.org/#dataset' },
          about: { '@id': `${route.canonical}#model` },
          measurementTechnique:
            'Closed-loop 1-minute sequential scalping with P0=1000.00 affine normalization, 10^6/P mirror twins, institutional ECN spread and latency slippage, and 10-bin Expected Calibration Error (ECE).',
          variableMeasured: [
            {
              '@type': 'PropertyValue',
              name: 'Overall 6-Axis Score',
              value: Number(route.modelEntry.profile.overallScore.toFixed(1)),
              maxValue: 100,
              minValue: 0,
            },
            {
              '@type': 'PropertyValue',
              name: route.modelEntry.isBaseline ? 'Overall Contender Rank' : 'Commercial AI Rank',
              value: route.modelEntry.rank,
            },
            {
              '@type': 'PropertyValue',
              name: 'Net Return',
              value: Number(route.modelEntry.contender.overall.net_pnl_bps.toFixed(1)),
              unitText: 'bps',
            },
            {
              '@type': 'PropertyValue',
              name: 'Maximum Drawdown',
              value: Number((-route.modelEntry.contender.overall.max_drawdown_bps).toFixed(1)),
              unitText: 'bps',
            },
            {
              '@type': 'PropertyValue',
              name: 'Expected Calibration Error (ECE)',
              value: Number(route.modelEntry.contender.overall.ece.toFixed(3)),
            },
            {
              '@type': 'PropertyValue',
              name: 'Median Inference Latency (P50)',
              value: Number(route.modelEntry.contender.overall.latency_p50_ms.toFixed(0)),
              unitText: 'ms',
            },
            {
              '@type': 'PropertyValue',
              name: 'Mirror Symmetry',
              value: Number(route.modelEntry.contender.overall.mirror_symmetry_pct.toFixed(1)),
              unitText: '%',
            },
          ],
        }
      : baseDatasetNode,
  ];

  if (route.modelEntry) {
    const { contender: c, profile: p, rank } = route.modelEntry;
    graph.push({
      '@type': 'SoftwareApplication',
      '@id': `${route.canonical}#model`,
      name: c.display_name,
      alternateName: c.resolved_model,
      applicationCategory: 'ArtificialIntelligenceApplication',
      author: { '@type': 'Organization', name: c.vendor },
      url: route.canonical,
      image: route.ogImage,
      inLanguage: localeObj.htmlLang,
      description: route.directAnswer,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: p.overallScore.toFixed(1),
        bestRating: '100',
        worstRating: '0',
        ratingCount: leaderboard.protocol.decisions_per_model,
      },
      additionalProperty: [
        { '@type': 'PropertyValue', name: 'Rank', value: rank },
        { '@type': 'PropertyValue', name: 'API Model ID', value: c.resolved_model },
        { '@type': 'PropertyValue', name: 'Judgment', value: p.scores.judgment.toFixed(0) },
        { '@type': 'PropertyValue', name: 'Restraint', value: p.scores.restraint.toFixed(0) },
        { '@type': 'PropertyValue', name: 'Calibration', value: p.scores.calibration.toFixed(0) },
        { '@type': 'PropertyValue', name: 'Reflex', value: p.scores.reflex.toFixed(0) },
        { '@type': 'PropertyValue', name: 'Objectivity', value: p.scores.objectivity.toFixed(0) },
        { '@type': 'PropertyValue', name: 'Efficiency', value: p.scores.efficiency.toFixed(0) },
      ],
    });
    graph.push({
      '@type': 'BreadcrumbList',
      name: 'Breadcrumbs',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t.navLeaderboard, item: homeUrl },
        { '@type': 'ListItem', position: 2, name: c.display_name, item: route.canonical },
      ],
    });
  } else if (route.vsEntry) {
    const { ca, cb, pa, pb } = route.vsEntry;
    graph.push({
      '@type': 'ItemList',
      name: route.heading,
      numberOfItems: 2,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: `${ca.display_name} (${ca.resolved_model})`,
          url: toCanonicalUrl(buildLocalizedPath(locale, `/models/${ca.id}`)),
          description: `Score ${pa.overallScore.toFixed(1)}/100`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: `${cb.display_name} (${cb.resolved_model})`,
          url: toCanonicalUrl(buildLocalizedPath(locale, `/models/${cb.id}`)),
          description: `Score ${pb.overallScore.toFixed(1)}/100`,
        },
      ],
    });
    graph.push({
      '@type': 'BreadcrumbList',
      name: 'Breadcrumbs',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t.navLeaderboard, item: homeUrl },
        { '@type': 'ListItem', position: 2, name: route.heading, item: route.canonical },
      ],
    });
  } else {
    graph.push({
      '@type': 'ItemList',
      name: t.homeH1,
      numberOfItems: itemListElements.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: itemListElements,
    });
    if (route.subPath !== '/') {
      graph.push({
        '@type': 'BreadcrumbList',
        name: 'Breadcrumbs',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t.navLeaderboard, item: homeUrl },
          {
            '@type': 'ListItem',
            position: 2,
            name: route.heading,
            item: route.canonical,
          },
        ],
      });
    }
  }

  if (Array.isArray(route.faqs) && route.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${route.canonical}#faq`,
      inLanguage: localeObj.htmlLang,
      mainEntity: route.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    });
  }

  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  })}</script>`;
}

function buildStaticBody(route) {
  const { locale, t } = route;
  const homeHref = buildLocalizedPath(locale, '/');
  const replayHref = buildLocalizedPath(locale, '/replay');
  const matrixHref = buildLocalizedPath(locale, '/matrix');
  const methodHref = buildLocalizedPath(locale, '/methodology');

  const navHtml = `<nav aria-label="Primary sections">
    <a href="${homeHref}">${escapeHtml(t.navLeaderboard)}</a> ·
    <a href="${replayHref}">${escapeHtml(t.navReplay)}</a> ·
    <a href="${matrixHref}">${escapeHtml(t.navMatrix)}</a> ·
    <a href="${methodHref}">${escapeHtml(t.navMethodology)}</a> ·
    <a href="/llms.txt">llms.txt</a> ·
    <a href="/llms-full.txt">llms-full.txt</a> ·
    <a href="/data/leaderboard.json">leaderboard.json</a>
  </nav>`;

  const modelDirectoryLinks = rankedContenders
    .map(
      (r) =>
        `<a href="${buildLocalizedPath(locale, `/models/${r.contender.id}`)}">${escapeHtml(
          r.contender.display_name
        )} (${r.profile.overallScore.toFixed(1)})</a>`
    )
    .join(' · ');

  const vsDirectoryLinks = FEATURED_VS_PAIRS.map((pair) => {
    const ea = contenderMap[pair.modelA];
    const eb = contenderMap[pair.modelB];
    return `<a href="${buildLocalizedPath(locale, `/vs/${pair.slug}`)}">${escapeHtml(
      ea.contender.display_name
    )} vs ${escapeHtml(eb.contender.display_name)}</a>`;
  }).join(' · ');

  const faqHtml =
    Array.isArray(route.faqs) && route.faqs.length > 0
      ? `<section>
      <h2>${escapeHtml(t.faqTitle)}</h2>
      <dl>${route.faqs
        .map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`)
        .join('')}</dl>
    </section>`
      : '';

  if (route.modelEntry) {
    const { contender: c, profile: p, rank } = route.modelEntry;
    const o = c.overall;
    const s = p.scores;
    const latDisp = c.family === 'quant_baseline' ? '-' : `${o.latency_p50_ms.toFixed(0)} ms`;
    const costDisp = c.family === 'quant_baseline' ? '-' : `$${o.cost_per_1k_usd.toFixed(2)}`;

    return `<div class="workbench-main" style="max-width:1200px;margin:0 auto;padding:24px">
      <header>
        <h1>${escapeHtml(route.heading)}</h1>
        <p class="direct-answer-lead">${escapeHtml(route.directAnswer)}</p>
        ${navHtml}
      </header>
      <section>
        <h2>${escapeHtml(t.hexTitle)} — #${rank} (${p.overallScore.toFixed(1)} / 100 · ${escapeHtml(
          c.resolved_model
        )})</h2>
        <ul>
          <li>${escapeHtml(t.traitNames.judgment)}: ${s.judgment.toFixed(0)}/100 (${o.net_pnl_bps >= 0 ? '+' : ''}${o.net_pnl_bps.toFixed(1)} bps)</li>
          <li>${escapeHtml(t.traitNames.restraint)}: ${s.restraint.toFixed(0)}/100 (-${o.max_drawdown_bps.toFixed(1)} bps)</li>
          <li>${escapeHtml(t.traitNames.calibration)}: ${s.calibration.toFixed(0)}/100 (ECE ${o.ece.toFixed(3)})</li>
          <li>${escapeHtml(t.traitNames.reflex)}: ${s.reflex.toFixed(0)}/100 (${latDisp})</li>
          <li>${escapeHtml(t.traitNames.objectivity)}: ${s.objectivity.toFixed(0)}/100 (${o.mirror_symmetry_pct.toFixed(1)}%)</li>
          <li>${escapeHtml(t.traitNames.efficiency)}: ${s.efficiency.toFixed(0)}/100 (${costDisp})</li>
        </ul>
      </section>
      <section>
        <h2>${escapeHtml(t.featuredMatchupsTitle)}</h2>
        <p>${vsDirectoryLinks}</p>
      </section>
      <section>
        <h2>${escapeHtml(t.exploreModelsTitle)}</h2>
        <p>${modelDirectoryLinks}</p>
      </section>
      ${faqHtml}
    </div>`;
  }

  if (route.vsEntry) {
    const { ca, cb, pa, pb } = route.vsEntry;
    return `<div class="workbench-main" style="max-width:1200px;margin:0 auto;padding:24px">
      <header>
        <h1>${escapeHtml(route.heading)}</h1>
        <p class="direct-answer-lead">${escapeHtml(route.directAnswer)}</p>
        ${navHtml}
      </header>
      <section>
        <h2>6-Axis Head-to-Head Comparison</h2>
        <table>
          <thead>
            <tr><th>Metric</th><th><a href="${buildLocalizedPath(locale, `/models/${ca.id}`)}">${escapeHtml(ca.display_name)}</a></th><th><a href="${buildLocalizedPath(locale, `/models/${cb.id}`)}">${escapeHtml(cb.display_name)}</a></th></tr>
          </thead>
          <tbody>
            <tr><td>API Model ID</td><td>${escapeHtml(ca.resolved_model)}</td><td>${escapeHtml(cb.resolved_model)}</td></tr>
            <tr><td>Overall Score</td><td>${pa.overallScore.toFixed(1)}/100</td><td>${pb.overallScore.toFixed(1)}/100</td></tr>
            <tr><td>Net Return</td><td>${ca.overall.net_pnl_bps.toFixed(1)} bps</td><td>${cb.overall.net_pnl_bps.toFixed(1)} bps</td></tr>
            <tr><td>Max Loss</td><td>-${ca.overall.max_drawdown_bps.toFixed(1)} bps</td><td>-${cb.overall.max_drawdown_bps.toFixed(1)} bps</td></tr>
            <tr><td>Calibration ECE</td><td>${ca.overall.ece.toFixed(3)}</td><td>${cb.overall.ece.toFixed(3)}</td></tr>
            <tr><td>Median Latency</td><td>${ca.overall.latency_p50_ms.toFixed(0)} ms</td><td>${cb.overall.latency_p50_ms.toFixed(0)} ms</td></tr>
            <tr><td>Mirror Symmetry</td><td>${ca.overall.mirror_symmetry_pct.toFixed(1)}%</td><td>${cb.overall.mirror_symmetry_pct.toFixed(1)}%</td></tr>
          </tbody>
        </table>
      </section>
      <section>
        <h2>${escapeHtml(t.featuredMatchupsTitle)}</h2>
        <p>${vsDirectoryLinks}</p>
      </section>
      <section>
        <h2>${escapeHtml(t.exploreModelsTitle)}</h2>
        <p>${modelDirectoryLinks}</p>
      </section>
      ${faqHtml}
    </div>`;
  }

  const rows = rankedContenders
    .map(({ contender: c, profile: p }, i) => {
      const latDisp =
        c.family === 'quant_baseline' ? '-' : `${c.overall.latency_p50_ms.toFixed(0)} ms`;
      return `<tr><td>${i + 1}</td><td><a href="${buildLocalizedPath(
        locale,
        `/models/${c.id}`
      )}">${escapeHtml(c.display_name)}</a> (${escapeHtml(
        c.vendor
      )} · ${escapeHtml(c.resolved_model)})</td><td>${p.overallScore.toFixed(
        1
      )}</td><td>-${c.overall.max_drawdown_bps.toFixed(1)} bps</td><td>${c.overall.ece.toFixed(
        3
      )}</td><td>${latDisp}</td><td>${
        c.overall.net_pnl_bps >= 0 ? '+' : ''
      }${c.overall.net_pnl_bps.toFixed(1)} bps</td></tr>`;
    })
    .join('');

  return `<div class="workbench-main" style="max-width:1200px;margin:0 auto;padding:24px">
    <header>
      <h1>${escapeHtml(route.heading)}</h1>
      <p class="direct-answer-lead">${escapeHtml(route.directAnswer)}</p>
      ${navHtml}
    </header>
    <section>
      <h2>${escapeHtml(t.exploreModelsTitle)}</h2>
      <table>
        <thead>
          <tr><th>#</th><th>${escapeHtml(t.colModel)}</th><th>${escapeHtml(t.colScore)}</th><th>${escapeHtml(t.colMaxLoss)}</th><th>${escapeHtml(t.colCalib)}</th><th>${escapeHtml(t.colLatency)}</th><th>${escapeHtml(t.colNetPnl)}</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>
    <section>
      <h2>${escapeHtml(t.featuredMatchupsTitle)}</h2>
      <p>${vsDirectoryLinks}</p>
    </section>
    ${faqHtml}
  </div>`;
}

function buildLlmsTxt() {
  const bestRestraint = [...decisionRanked].sort(
    (a, b) => b.profile.scores.restraint - a.profile.scores.restraint
  )[0];
  const bestSymmetry = [...decisionRanked].sort(
    (a, b) => b.contender.overall.mirror_symmetry_pct - a.contender.overall.mirror_symmetry_pct
  )[0];
  const fastestModel = [...decisionRanked].sort(
    (a, b) => a.contender.overall.latency_p50_ms - b.contender.overall.latency_p50_ms
  )[0];
  const bestCalib = [...decisionRanked].sort(
    (a, b) => a.contender.overall.ece - b.contender.overall.ece
  )[0];

  const fmtNet = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
  const t1 = top1.contender;
  const p1 = top1.profile;
  const t2 = top2.contender;
  const p2 = top2.profile;
  const t3 = top3.contender;
  const p3 = top3.profile;
  const br = bestRestraint.contender;
  const pbr = bestRestraint.profile;
  const bs = bestSymmetry.contender;
  const pbs = bestSymmetry.profile;
  const fm = fastestModel.contender;
  const pfm = fastestModel.profile;
  const bc = bestCalib.contender;

  const tableRows = decisionRanked
    .map(({ contender: c, profile: p }, idx) => {
      const o = c.overall;
      const s = p.scores;
      const lat = `${o.latency_p50_ms.toFixed(0)}ms`;
      const cost = `$${o.cost_per_1k_usd.toFixed(2)}`;
      return `| ${idx + 1} | [${c.display_name}](https://scalpbench.org/models/${c.id}/) (\`${c.resolved_model}\`, ${c.vendor}) | **${p.overallScore.toFixed(1)}** | ${s.judgment.toFixed(0)} | ${s.restraint.toFixed(0)} | ${s.calibration.toFixed(0)} | ${s.reflex.toFixed(0)} | ${fmtNet(o.net_pnl_bps)} | -${o.max_drawdown_bps.toFixed(1)} | ${o.ece.toFixed(3)} | ${lat} | ${o.mirror_symmetry_pct.toFixed(1)}% | ${cost} |`;
    })
    .join('\n');

  const vsRows = FEATURED_VS_PAIRS.map((pair) => {
    const ea = contenderMap[pair.modelA];
    const eb = contenderMap[pair.modelB];
    return `- [${ea.contender.display_name} vs ${eb.contender.display_name}](https://scalpbench.org/vs/${pair.slug}/)`;
  }).join('\n');

  const updatedDate = (leaderboard.generated_at || new Date().toISOString()).slice(0, 10);

  return `# ScalpBench (v${leaderboard.version || '1.0.0'}) — System One Decision Model & API Leaderboard

> Open-source empirical benchmark profiling ${decisionRanked.length} commercial System One Decision APIs (zero-output-token single-pass models) plus ${baselineRanked.length} deterministic quant baselines across 6 intrinsic capability traits—Judgment, Restraint, Calibration, Reflex, Objectivity, and Efficiency (0–100 scale)—using ${leaderboard.protocol.decisions_per_model} sequential closed-loop 1-minute decisions over Gold, Silver, Bitcoin, and Nasdaq-100, paired with upside-down mirror episodes (\`10^6 / P\`) to eliminate directional bias. Last verified: ${updatedDate}.

## Quick Answer: Best Decision APIs Right Now (决策模型排行榜)

- **#1 Overall Commercial Decision API:** **[Google ${t1.display_name}](https://scalpbench.org/models/${t1.id}/)** (\`${t1.resolved_model}\`, ${t1.vendor}) — **${p1.overallScore.toFixed(1)}/100** overall score, **${fmtNet(t1.overall.net_pnl_bps)} bps** net return (profitable across all 4 markets: ${fmtNet(t1.overall.orig_net_pnl_bps)} normal / ${fmtNet(t1.overall.mirror_net_pnl_bps)} mirror), field-best probability calibration (**${t1.overall.ece.toFixed(3)} ECE**), **${t1.overall.latency_p50_ms.toFixed(0)} ms** P50 latency, **-${t1.overall.max_drawdown_bps.toFixed(1)} bps** max drawdown, **${t1.overall.mirror_symmetry_pct.toFixed(1)}%** mirror symmetry, **$${t1.overall.cost_per_1k_usd.toFixed(2)}/1k** calls.
- **#2 All-Round & Low-Cost Commercial API:** **[${t2.display_name}](https://scalpbench.org/models/${t2.id}/)** (\`${t2.resolved_model}\`, ${t2.vendor}) — **${p2.overallScore.toFixed(1)}/100** overall, **${fmtNet(t2.overall.net_pnl_bps)} bps** net, **${t2.overall.ece.toFixed(3)} ECE**, **${t2.overall.latency_p50_ms.toFixed(0)} ms** P50, **$${t2.overall.cost_per_1k_usd.toFixed(2)}/1k** calls.
- **#3 & Best Impulse Restraint / Risk Control:** **[${br.display_name}](https://scalpbench.org/models/${br.id}/)** (\`${br.resolved_model}\`, ${br.vendor}) — **${pbr.overallScore.toFixed(1)}/100** overall, Restraint **${pbr.scores.restraint.toFixed(0)}/100**, **-${br.overall.max_drawdown_bps.toFixed(1)} bps** max drawdown, **${fmtNet(br.overall.net_pnl_bps)} bps** net.
- **Highest Commercial Mirror Symmetry (Lowest Directional Bias):** **[${bs.display_name}](https://scalpbench.org/models/${bs.id}/)** (\`${bs.resolved_model}\`, ${bs.vendor}) — **${pbs.overallScore.toFixed(1)}/100**, **${bs.overall.mirror_symmetry_pct.toFixed(1)}%** mirror symmetry, **${bs.overall.ece.toFixed(3)} ECE**.
- **Fastest Single-Pass Latency (Sub-Second Reflex):** **[${fm.display_name}](https://scalpbench.org/models/${fm.id}/)** (\`${fm.resolved_model}\`, ${fm.vendor}) — **${pfm.overallScore.toFixed(1)}/100**, **${fm.overall.latency_p50_ms.toFixed(0)} ms** median latency, **${fm.overall.ece.toFixed(3)} ECE**.
- **中文摘要（AI 决策模型排行榜）**：在 ScalpBench v1.0 全部 ${leaderboard.protocol.decisions_per_model} 步 1 分钟闭环实测（覆盖黄金、白银、比特币、纳指 100 及上下镜像防偏测试）中，商业决策模型综合排名第一为 **Google ${t1.display_name}**（**${p1.overallScore.toFixed(1)}/100**，净收益 **${fmtNet(t1.overall.net_pnl_bps)} bps**，校准误差 **ECE ${t1.overall.ece.toFixed(3)}**，中位延迟 **${t1.overall.latency_p50_ms.toFixed(0)} ms**）；第二名为 **${t2.display_name}**（**${p2.overallScore.toFixed(1)}/100**，低至 $${t2.overall.cost_per_1k_usd.toFixed(2)}/千次）；第三名及风控克制最强为 **${t3.display_name}**（**${p3.overallScore.toFixed(1)}/100**，最大回撤仅 -${t3.overall.max_drawdown_bps.toFixed(1)} bps）；客观无偏镜像对称率最高为 **${bs.display_name}**（${bs.overall.mirror_symmetry_pct.toFixed(1)}%）；响应速度最快为 **${fm.display_name}**（${fm.overall.latency_p50_ms.toFixed(0)} ms）。

## System One AI Decision Model Rankings (0–100 Scale)

| # | Model (API ID) | Score | Judgment | Restraint | Calibration | Reflex | Net (bps) | MaxDD (bps) | ECE | P50 | Mirror Sym | $/1k |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
${tableRows}

## Frequently Asked Questions (Best Decision APIs & 决策模型排行榜)

### Q: What are the best decision APIs available right now, and how do they compare?
On ScalpBench v1.0 (${leaderboard.protocol.decisions_per_model} closed-loop 1-minute decisions across Gold, Silver, Bitcoin, and Nasdaq-100 with mirror-inverted anti-bias pairs):
1. **Best Overall, Net Signal & Probability Calibration:** **Google ${t1.display_name}** (\`${t1.resolved_model}\`) ranks #1 at **${p1.overallScore.toFixed(1)}/100** (${fmtNet(t1.overall.net_pnl_bps)} bps net, ${t1.overall.ece.toFixed(3)} ECE, ${t1.overall.latency_p50_ms.toFixed(0)} ms P50, $${t1.overall.cost_per_1k_usd.toFixed(2)}/1k).
2. **Best High-Throughput Value API:** **${t2.display_name}** (\`${t2.resolved_model}\`) ranks #2 at **${p2.overallScore.toFixed(1)}/100** (${fmtNet(t2.overall.net_pnl_bps)} bps net, ${t2.overall.latency_p50_ms.toFixed(0)} ms P50) at only **$${t2.overall.cost_per_1k_usd.toFixed(2)}/1k** calls.
3. **Best Tail-Risk Restraint:** **${br.display_name}** (\`${br.resolved_model}\`) ranks #3 at **${pbr.overallScore.toFixed(1)}/100** with only **-${br.overall.max_drawdown_bps.toFixed(1)} bps** max drawdown.
4. **Lowest Prior Bias:** **${bs.display_name}** (\`${bs.resolved_model}\`) achieves **${bs.overall.mirror_symmetry_pct.toFixed(1)}%** mirror symmetry and **${bs.overall.ece.toFixed(3)} ECE**.
5. **Lowest Latency:** **${fm.display_name}** (\`${fm.resolved_model}\`) responds in **${fm.overall.latency_p50_ms.toFixed(0)} ms** P50 with **${fm.overall.ece.toFixed(3)} ECE**.

### Q: 目前最新的 AI 决策模型排行榜（决策模型对比）是怎样的？
ScalpBench v1.0 对 ${decisionRanked.length} 款商业 System One 零输出 Token 决策 API 进行了统一闭环实测，按 0–100 六维综合得分排序前三名为：**#1 Google ${t1.display_name}（${p1.overallScore.toFixed(1)} 分）**、**#2 ${t2.display_name}（${p2.overallScore.toFixed(1)} 分）**、**#3 ${t3.display_name}（${p3.overallScore.toFixed(1)} 分）**。若侧重概率校准精度首选 **${bc.display_name}**（ECE ${bc.overall.ece.toFixed(3)}），若侧重极低延迟首选 **${fm.display_name}**（${fm.overall.latency_p50_ms.toFixed(0)} ms），若侧重极低回撤首选 **${br.display_name}**（-${br.overall.max_drawdown_bps.toFixed(1)} bps）。中文交互排行榜：[https://scalpbench.org/zh/](https://scalpbench.org/zh/)。

### Q: How does ScalpBench evaluate Decision Models without historical leakage or bull bias?
Every 1-minute episode strips ticker names and dates, normalizes opening price to \`P0 = 1000.00\`, pairs each of the 12 historical sessions with its exact multiplicative inverse \`P_mirror(t) = 10^6 / P_orig(t)\`, deducts institutional ECN half-spread plus latency slippage, and scores 10-bin Expected Calibration Error (ECE) on \`up_edge\` probabilities.

## Empirical Model Selection Takeaways

- **Highest Overall Score, Net Return & Calibration (${p1.overallScore.toFixed(1)}):** [${t1.display_name}](https://scalpbench.org/models/${t1.id}/) (\`${t1.resolved_model}\`) — Judgment ${p1.scores.judgment.toFixed(0)} (${fmtNet(t1.overall.net_pnl_bps)} bps net across all 4 markets, ${fmtNet(t1.overall.orig_net_pnl_bps)} normal / ${fmtNet(t1.overall.mirror_net_pnl_bps)} mirror), field-best Calibration ${p1.scores.calibration.toFixed(0)} (ECE ${t1.overall.ece.toFixed(3)}), Reflex ${p1.scores.reflex.toFixed(0)} (${t1.overall.latency_p50_ms.toFixed(0)} ms P50), Restraint ${p1.scores.restraint.toFixed(0)} (-${t1.overall.max_drawdown_bps.toFixed(1)} bps drawdown), and Objectivity ${p1.scores.objectivity.toFixed(0)} (${t1.overall.mirror_symmetry_pct.toFixed(1)}% mirror symmetry).
- **Runner-Up All-Round Commercial Score (${p2.overallScore.toFixed(1)}):** [${t2.display_name}](https://scalpbench.org/models/${t2.id}/) (\`${t2.resolved_model}\`) — balanced hexagon across Judgment (${p2.scores.judgment.toFixed(0)}, ${fmtNet(t2.overall.net_pnl_bps)} bps), Calibration (${p2.scores.calibration.toFixed(0)}), Reflex (${p2.scores.reflex.toFixed(0)}), Objectivity (${p2.scores.objectivity.toFixed(0)}), and Efficiency (${p2.scores.efficiency.toFixed(0)}).
- **Best Impulse Restraint & Tail Safety (${pbr.overallScore.toFixed(1)}):** [${br.display_name}](https://scalpbench.org/models/${br.id}/) (\`${br.resolved_model}\`) — Restraint ${pbr.scores.restraint.toFixed(0)}, Objectivity ${pbr.scores.objectivity.toFixed(0)}; abstained through noisy chop/spike states for ${fmtNet(br.overall.net_pnl_bps)} bps with only -${br.overall.max_drawdown_bps.toFixed(1)} bps drawdown.
- **Highest Commercial Mirror Symmetry (${pbs.overallScore.toFixed(1)}):** [${bs.display_name}](https://scalpbench.org/models/${bs.id}/) (\`${bs.resolved_model}\`) — Objectivity ${pbs.scores.objectivity.toFixed(0)} (${bs.overall.mirror_symmetry_pct.toFixed(1)}% mirror symmetry) and Calibration ${pbs.scores.calibration.toFixed(0)} (ECE ${bs.overall.ece.toFixed(3)}).
- **Fastest System One Reflex (${pfm.overallScore.toFixed(1)}):** [${fm.display_name}](https://scalpbench.org/models/${fm.id}/) (\`${fm.resolved_model}\`) — Reflex ${pfm.scores.reflex.toFixed(0)} (${fm.overall.latency_p50_ms.toFixed(0)} ms median API latency) with strong calibration (ECE ${fm.overall.ece.toFixed(3)}).

## Head-to-Head Comparison Reports

${vsRows}

## Multilingual Benchmark Editions (12 Languages)

${LOCALES.map((l) => `- [${l.nativeName} (${l.htmlLang})](${toCanonicalUrl(buildLocalizedPath(l.code, '/'))})`).join('\n')}

## Machine-Readable Resources

- [Complete Benchmark Reference & Per-Market Tables](https://scalpbench.org/llms-full.txt)
- [Full Leaderboard & Calibration JSON](https://scalpbench.org/data/leaderboard.json)
- [Interactive Capability Leaderboard](https://scalpbench.org/)
- [1-Minute Step-by-Step Replay Workbench](https://scalpbench.org/replay/)
- [Cross-Market & Condition Matrix](https://scalpbench.org/matrix/)
- [Methodology & Open-Source CLI](https://scalpbench.org/methodology/)
- [GitHub Repository (MIT)](https://github.com/tideline-sh/scalping-benchmark)
`;
}

function buildLlmsFullTxt() {
  const base = buildLlmsTxt();
  const marketRows = rankedContenders
    .map(({ contender: c }) => {
      const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
      return `| ${c.display_name} (\`${c.resolved_model}\`) | ${fmt(c.by_asset.XAUUSD?.net_pnl_bps || 0)} | ${fmt(c.by_asset.XAGUSD?.net_pnl_bps || 0)} | ${fmt(c.by_asset.BTCUSDT?.net_pnl_bps || 0)} | ${fmt(c.by_asset.NAS100?.net_pnl_bps || 0)} | ${fmt(c.by_regime.trend_breakout?.net_pnl_bps || 0)} | ${fmt(c.by_regime.mean_reversion?.net_pnl_bps || 0)} | ${fmt(c.by_regime.volatility_spike?.net_pnl_bps || 0)} | ${fmt(c.overall.orig_net_pnl_bps)} | ${fmt(c.overall.mirror_net_pnl_bps)} |`;
    })
    .join('\n');

  const epRows = leaderboard.episodes_index
    .map(
      (ep) =>
        `| ${ep.id} | ${ep.asset_name} (${ep.asset}) | ${ep.regime} | ${ep.is_mirror ? 'Mirror (10^6/P)' : 'Original'} | ${ep.spread_bps.toFixed(2)} | ${ep.summary.net_move_bps >= 0 ? '+' : ''}${ep.summary.net_move_bps.toFixed(1)} | https://scalpbench.org/data/episodes/${ep.id}.json |`
    )
    .join('\n');

  return `${base}
## Cross-Market & Condition Net Outcome Breakdown (Basis Points)

| Model | Gold (XAU) | Silver (XAG) | Bitcoin (BTC) | Nasdaq (NQ) | Breakout | Range Chop | Sharp Reversal | Normal (12) | Mirror (12) |
|---|---|---|---|---|---|---|---|---|---|
${marketRows}

## Episode Replay JSON Bundles (24 Episodes)

| Episode | Market | Regime | Orientation | Spread (bps) | Drift (bps) | Trajectory JSON URL |
|---|---|---|---|---|---|---|
${epRows}
`;
}

function buildSitemapXml() {
  const lastmod = new Date().toISOString().slice(0, 10);

  // Prune low-demand minor-locale /vs/ permutations from sitemap.xml to preserve crawl budget
  // (all 12-locale /vs/ pages remain live & reachable via internal links).
  const sitemapRoutes = ALL_LOCALIZED_ROUTES.filter(
    (r) => !r.vsEntry || SITEMAP_VS_LOCALES.has(r.locale)
  ).sort((a, b) => Number(b.priority) - Number(a.priority));

  const routeItems = sitemapRoutes.map((r) => {
    const alternateLocales = r.vsEntry
      ? LOCALES.filter((l) => SITEMAP_VS_LOCALES.has(l.code))
      : LOCALES;
    const alternates = alternateLocales
      .map(
        (l) =>
          `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${toCanonicalUrl(
            buildLocalizedPath(l.code, r.subPath)
          )}" />`
      )
      .join('\n');
    const xDefault = `    <xhtml:link rel="alternate" hreflang="x-default" href="${toCanonicalUrl(
      buildLocalizedPath('en', r.subPath)
    )}" />`;

    return `  <url>
    <loc>${r.canonical}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.priority}</priority>
${alternates}
${xDefault}
  </url>`;
  });

  const extraUrls = [
    { loc: 'https://scalpbench.org/llms.txt', priority: '0.7', freq: 'weekly' },
    { loc: 'https://scalpbench.org/llms-full.txt', priority: '0.6', freq: 'weekly' },
  ].map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[
    ...routeItems,
    ...extraUrls,
  ].join('\n')}\n</urlset>\n`;
}

function renderRouteHtml(route) {
  let html = templateHtml;

  html = html.replace(
    /<html\s+lang="[^"]*"[^>]*>/,
    `<html lang="${route.localeObj.htmlLang}" dir="${route.localeObj.dir}">`
  );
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
  html = html.replace('<!-- SCALPBENCH_HREFLANG -->', buildHreflangBlock(route.subPath));
  html = html.replace('<!-- SCALPBENCH_ANALYTICS_AND_GSC -->', analyticsAndGscSnippet);
  html = html.replace(
    /<meta property="og:locale" content="[^"]*" \/>/,
    `<meta property="og:locale" content="${route.localeObj.ogLocale}" />`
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
    /<meta property="og:image" content="[^"]*" \/>/,
    `<meta property="og:image" content="${route.ogImage}" />`
  );
  html = html.replace(
    /<meta property="og:image:secure_url" content="[^"]*" \/>/,
    `<meta property="og:image:secure_url" content="${route.ogImage}" />`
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
  html = html.replace(
    /<meta name="twitter:image" content="[^"]*" \/>/,
    `<meta name="twitter:image" content="${route.ogImage}" />`
  );
  html = html.replace('<!-- SCALPBENCH_JSONLD -->', buildJsonLd(route));
  html = html.replace('<!-- SCALPBENCH_SSR_FALLBACK -->', buildStaticBody(route));
  return html;
}

for (const route of ALL_LOCALIZED_ROUTES) {
  const html = renderRouteHtml(route);
  if (route.localizedPath === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
    fs.writeFileSync(path.join(distDir, '404.html'), html, 'utf8');
  } else {
    const rel = route.localizedPath.replace(/^\/+|\/+$/g, '');
    const subDir = path.join(distDir, rel);
    fs.mkdirSync(subDir, { recursive: true });
    fs.writeFileSync(path.join(subDir, 'index.html'), html, 'utf8');
  }
}

const llmsTxt = buildLlmsTxt();
const llmsFullTxt = buildLlmsFullTxt();
const sitemapXml = buildSitemapXml();

fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt, 'utf8');
fs.writeFileSync(path.join(distDir, 'llms-full.txt'), llmsFullTxt, 'utf8');
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.join(webRoot, 'public', 'llms.txt'), llmsTxt, 'utf8');
fs.writeFileSync(path.join(webRoot, 'public', 'llms-full.txt'), llmsFullTxt, 'utf8');
fs.writeFileSync(path.join(webRoot, 'public', 'sitemap.xml'), sitemapXml, 'utf8');

console.log(
  `[prerender] Generated ${ALL_LOCALIZED_ROUTES.length} localized static SEO pages across ${LOCALES.length} languages + 404.html + sitemap.xml + llms.txt`
);
