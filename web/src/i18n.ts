export type LocaleCode =
  | 'en'
  | 'zh'
  | 'zh-tw'
  | 'ja'
  | 'ko'
  | 'de'
  | 'fr'
  | 'es'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'hi';

export interface LocaleConfig {
  code: LocaleCode;
  htmlLang: string;
  hreflang: string;
  ogLocale: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const LOCALES: LocaleConfig[] = [
  { code: 'en', htmlLang: 'en', hreflang: 'en', ogLocale: 'en_US', nativeName: 'English', dir: 'ltr' },
  { code: 'zh', htmlLang: 'zh-CN', hreflang: 'zh-Hans', ogLocale: 'zh_CN', nativeName: '简体中文', dir: 'ltr' },
  { code: 'zh-tw', htmlLang: 'zh-TW', hreflang: 'zh-Hant', ogLocale: 'zh_TW', nativeName: '繁體中文', dir: 'ltr' },
  { code: 'ja', htmlLang: 'ja', hreflang: 'ja', ogLocale: 'ja_JP', nativeName: '日本語', dir: 'ltr' },
  { code: 'ko', htmlLang: 'ko', hreflang: 'ko', ogLocale: 'ko_KR', nativeName: '한국어', dir: 'ltr' },
  { code: 'de', htmlLang: 'de', hreflang: 'de', ogLocale: 'de_DE', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'fr', htmlLang: 'fr', hreflang: 'fr', ogLocale: 'fr_FR', nativeName: 'Français', dir: 'ltr' },
  { code: 'es', htmlLang: 'es', hreflang: 'es', ogLocale: 'es_ES', nativeName: 'Español', dir: 'ltr' },
  { code: 'pt', htmlLang: 'pt-BR', hreflang: 'pt', ogLocale: 'pt_BR', nativeName: 'Português', dir: 'ltr' },
  { code: 'ru', htmlLang: 'ru', hreflang: 'ru', ogLocale: 'ru_RU', nativeName: 'Русский', dir: 'ltr' },
  { code: 'ar', htmlLang: 'ar', hreflang: 'ar', ogLocale: 'ar_AR', nativeName: 'العربية', dir: 'rtl' },
  { code: 'hi', htmlLang: 'hi', hreflang: 'hi', ogLocale: 'hi_IN', nativeName: 'हिन्दी', dir: 'ltr' },
];

export const LOCALE_MAP: Record<LocaleCode, LocaleConfig> = Object.fromEntries(
  LOCALES.map((l) => [l.code, l])
) as Record<LocaleCode, LocaleConfig>;

export const NON_DEFAULT_LOCALES: LocaleCode[] = LOCALES.filter((l) => l.code !== 'en').map(
  (l) => l.code
);

export function isValidLocale(val: string): val is LocaleCode {
  return Object.prototype.hasOwnProperty.call(LOCALE_MAP, val);
}

export function ensureTrailingSlash(p: string): string {
  if (!p || p === '/') return '/';
  const lastSeg = p.split('/').filter(Boolean).pop() || '';
  if (lastSeg.includes('.') && /\.(txt|json|xml|png|svg|ico|webmanifest)$/i.test(lastSeg)) {
    return p;
  }
  return p.endsWith('/') ? p : `${p}/`;
}

export function buildLocalizedPath(locale: LocaleCode, subPath: string): string {
  const trimmed = subPath.replace(/^\/+|\/+$/g, '');
  const cleanSub = trimmed ? `/${trimmed}` : '/';
  if (locale === 'en') {
    return cleanSub === '/' ? '/' : ensureTrailingSlash(cleanSub);
  }
  if (cleanSub === '/') {
    return `/${locale}/`;
  }
  return ensureTrailingSlash(`/${locale}${cleanSub}`);
}

export function stripLocaleFromPathname(pathname: string): {
  locale: LocaleCode;
  hasExplicitPrefix: boolean;
  subPath: string;
} {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const segments = clean.split('/').filter(Boolean);
  if (segments.length > 0) {
    const first = segments[0].toLowerCase();
    if (first !== 'en' && isValidLocale(first)) {
      const rest = segments.slice(1).join('/');
      return {
        locale: first,
        hasExplicitPrefix: true,
        subPath: rest ? `/${rest}` : '/',
      };
    }
    if (first === 'en') {
      const rest = segments.slice(1).join('/');
      return {
        locale: 'en',
        hasExplicitPrefix: true,
        subPath: rest ? `/${rest}` : '/',
      };
    }
  }
  return { locale: 'en', hasExplicitPrefix: false, subPath: clean };
}

export function detectBrowserPreferredLocale(): LocaleCode {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || 'en'];

  for (const raw of candidates) {
    const tag = String(raw || '').toLowerCase().trim();
    if (!tag) continue;
    if (
      tag.startsWith('zh-tw') ||
      tag.startsWith('zh-hk') ||
      tag.startsWith('zh-mo') ||
      tag.includes('hant')
    ) {
      return 'zh-tw';
    }
    if (tag.startsWith('zh')) return 'zh';
    if (tag.startsWith('ja')) return 'ja';
    if (tag.startsWith('ko')) return 'ko';
    if (tag.startsWith('de')) return 'de';
    if (tag.startsWith('fr')) return 'fr';
    if (tag.startsWith('es')) return 'es';
    if (tag.startsWith('pt')) return 'pt';
    if (tag.startsWith('ru')) return 'ru';
    if (tag.startsWith('ar')) return 'ar';
    if (tag.startsWith('hi')) return 'hi';
    if (tag.startsWith('en')) return 'en';
  }
  return 'en';
}

const VISITED_STORAGE_KEY = 'scalpbench_visited_v1';
const LOCALE_STORAGE_KEY = 'scalpbench_locale_v1';

export function isBotUserAgent(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|facebookexternalhit|twitterbot|linkedinbot|gptbot|claudebot|perplexitybot|oai-searchbot|applebot/i.test(
    navigator.userAgent || ''
  );
}

/**
 * First-load automatic browser language redirect:
 * - Only redirects on the user's VERY FIRST load (`!localStorage.getItem('scalpbench_visited_v1')`)
 * - Only when opening an unprefixed URL (e.g. `/`, `/replay`, `/models/...`)
 * - Skips SEO/AI crawlers so `/` indexes cleanly in English
 * - Marks `scalpbench_visited_v1 = '1'` immediately so subsequent visits NEVER force-redirect
 */
export function resolveInitialLocaleRedirect(): void {
  if (typeof window === 'undefined') return;
  try {
    const alreadyVisited = window.localStorage.getItem(VISITED_STORAGE_KEY) === '1';
    const parsed = stripLocaleFromPathname(window.location.pathname);

    // Normalize `/en/...` to clean `/` and ensure trailing slash on directory routes
    if (parsed.hasExplicitPrefix && parsed.locale === 'en') {
      const normalized =
        buildLocalizedPath('en', parsed.subPath) + window.location.search + window.location.hash;
      window.history.replaceState(null, '', normalized);
    } else {
      const canonicalCurrent = buildLocalizedPath(parsed.locale, parsed.subPath);
      if (window.location.pathname !== canonicalCurrent) {
        window.history.replaceState(
          null,
          '',
          canonicalCurrent + window.location.search + window.location.hash
        );
      }
    }

    if (!alreadyVisited) {
      window.localStorage.setItem(VISITED_STORAGE_KEY, '1');
      if (!parsed.hasExplicitPrefix && !isBotUserAgent()) {
        const preferred = detectBrowserPreferredLocale();
        window.localStorage.setItem(LOCALE_STORAGE_KEY, preferred);
        if (preferred !== 'en') {
          const target =
            buildLocalizedPath(preferred, parsed.subPath) +
            window.location.search +
            window.location.hash;
          window.history.replaceState(null, '', target);
        }
      } else {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, parsed.locale);
      }
    }
  } catch {
    // Private browsing or blocked storage — fail gracefully without throwing
  }
}

export function recordExplicitLocaleChoice(locale: LocaleCode): void {
  try {
    window.localStorage.setItem(VISITED_STORAGE_KEY, '1');
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
}

export function clampSeoTitle(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= 58) return clean;
  const pipeIdx = clean.lastIndexOf(' | ScalpBench');
  if (pipeIdx > 0) {
    const budget = 58 - ' | ScalpBench'.length;
    return `${clean.slice(0, budget - 1).trim()}… | ScalpBench`;
  }
  return `${clean.slice(0, 57).trim()}…`;
}

export interface HomeSeoStats {
  modelCount: number;
  stepsCount: number;
  leaderName: string;
  leaderScore: string;
  leaderNet: string;
  leaderEce: string;
  runnerUpName: string;
  runnerUpScore: string;
  thirdName: string;
  thirdScore: string;
}

export interface ModelFaqLeaderContext {
  name: string;
  score: string;
  netBps: string;
  ece: string;
  lat: string;
  runnerUpName: string;
  runnerUpScore: string;
}

export interface UiStrings {
  siteSubtitle: string;
  inspectReplayCta: string;
  navLeaderboard: string;
  navReplay: string;
  navMatrix: string;
  navMethodology: string;
  specMarkets: string;
  specSuite: string;
  specCalls: string;
  specPrimitives: string;
  filterMarket: string;
  filterCondition: string;
  marketAll: string;
  marketGold: string;
  marketSilver: string;
  marketBitcoin: string;
  marketNasdaq: string;
  condAll: string;
  condBreakout: string;
  condRange: string;
  condSpike: string;
  homeH1: string;
  howItWorks: string;
  learnMoreMethod: string;
  homeClickHint: string;
  homeDirectAnswer: string;
  colModel: string;
  colScore: string;
  colMaxLoss: string;
  colCalib: string;
  colLatency: string;
  colNetPnl: string;
  badgeBaseline: string;
  refBaselinesHeader: string;
  shareXBtn: string;
  copyLinkBtn: string;
  copiedBtn: string;
  compareLinkBtn: string;
  featuredMatchupsTitle: string;
  presetLabel: string;
  presetGemini2: string;
  presetSniper: string;
  presetMirror: string;
  presetReversal: string;
  presetChurn: string;
  vsH1: (nameA: string, nameB: string) => string;
  seoVsTitle: (nameA: string, nameB: string) => string;
  seoVsDesc: (nameA: string, scoreA: string, nameB: string, scoreB: string) => string;
  qpGross: string;
  qpFriction: string;
  qpSymmetry: string;
  qpTrades: string;
  qpApiCost: string;
  qpReplayBtn: string;
  qpDetailsBtn: string;
  fieldMedian: string;
  traitsTitle: string;
  hexTitle: string;
  scale0to100: string;
  traitNames: {
    judgment: string;
    restraint: string;
    calibration: string;
    reflex: string;
    objectivity: string;
    efficiency: string;
  };
  traitDescs: {
    judgment: string;
    restraint: string;
    calibration: string;
    reflex: string;
    objectivity: string;
    efficiency: string;
  };
  backToLeaderboard: string;
  labelModel: string;
  labelCompareVs: string;
  rankOf: (rank: number, total: number) => string;
  kpiNetReturn: string;
  kpiMaxLoss: string;
  kpiCalibEce: string;
  kpiMedianReflex: string;
  kpiMirrorSym: string;
  kpiCost1k: string;
  detailTrajTitle: string;
  detailCalibTitle: string;
  perfByMarket: string;
  perfByCondition: string;
  all24Sessions: string;
  exploreModelsTitle: string;
  faqTitle: string;
  replayH1: string;
  replayDirectAnswer: string;
  matrixH1: string;
  matrixDirectAnswer: string;
  methodologyH1: string;
  methodologyDirectAnswer: string;
  footerDisclaimer: string;
  seoHomeTitle: string;
  seoHomeDesc: string;
  seoHomeTitleWithStats: (stats: HomeSeoStats) => string;
  seoHomeDescWithStats: (stats: HomeSeoStats) => string;
  seoReplayTitle: string;
  seoReplayDesc: string;
  seoMatrixTitle: string;
  seoMatrixDesc: string;
  seoMethodTitle: string;
  seoMethodDesc: string;
  seoModelTitle: (modelName: string, score: string, rank: number, isBaseline?: boolean) => string;
  seoModelDesc: (
    modelName: string,
    vendor: string,
    score: string,
    rank: number,
    total: number,
    netBps: string,
    ece: string,
    lat: string,
    isBaseline?: boolean
  ) => string;
  modelDirectAnswer: (modelName: string, vendor: string, rank: number, total: number, score: string, netBps: string, mddBps: string, ece: string, lat: string) => string;
  homeFaqs: Array<{ q: string; a: string }>;
  modelFaqs: (
    modelName: string,
    vendor: string,
    rank: number,
    total: number,
    score: string,
    netBps: string,
    mddBps: string,
    ece: string,
    symPct: string,
    lat: string,
    leader?: ModelFaqLeaderContext
  ) => Array<{ q: string; a: string }>;
}

const EN_STRINGS: UiStrings = {
  siteSubtitle: '1-Minute Decision & Calibration Benchmark for System One Models',
  inspectReplayCta: 'Inspect Trade Replay',
  navLeaderboard: 'Leaderboard',
  navReplay: '1m Trade Replay',
  navMatrix: 'Regime & Asset Matrix',
  navMethodology: 'Methodology & CLI',
  specMarkets: 'Markets',
  specSuite: 'Suite',
  specCalls: 'Calls / Model',
  specPrimitives: 'Primitives',
  filterMarket: 'Market:',
  filterCondition: 'Condition:',
  marketAll: 'All Markets',
  marketGold: 'Gold',
  marketSilver: 'Silver',
  marketBitcoin: 'Bitcoin',
  marketNasdaq: 'Nasdaq-100',
  condAll: 'All Conditions',
  condBreakout: 'Breakout',
  condRange: 'Range Chop',
  condSpike: 'Sharp Reversal',
  homeH1: 'System One Decision Model Leaderboard',
  howItWorks:
    'Each model trades 24 anonymized 1m sessions (12 historical + 12 upside-down mirrors, 720 closed-loop steps), outputting single-pass stance & confidence probabilities scored after spread and latency slippage.',
  learnMoreMethod: 'Methodology →',
  homeClickHint: 'Click any row to toggle Quick View',
  homeDirectAnswer:
    'ScalpBench evaluates 10 zero-output-token System One decision models and 3 quantitative baselines across 720 sequential 1-minute market decisions over Gold, Silver, Bitcoin, and Nasdaq-100. Gemini Decision 2 leads commercial AI models overall (87.2/100, +583.5 bps net) and in probability calibration (0.025 ECE), Gemini Decision 1 leads impulse restraint (-47.4 bps max loss), and TypeSafe Jev 1.14 delivers the fastest median reflex (577 ms).',
  colModel: 'Model',
  colScore: 'Score',
  colMaxLoss: 'Max Loss',
  colCalib: 'Calib. ECE',
  colLatency: 'Latency',
  colNetPnl: 'Net PnL',
  badgeBaseline: 'Baseline',
  refBaselinesHeader: 'Reference Rule Baselines',
  shareXBtn: 'Share on X',
  copyLinkBtn: 'Copy Link',
  copiedBtn: 'Copied',
  compareLinkBtn: 'Compare Page',
  featuredMatchupsTitle: 'Head-to-Head Comparisons',
  presetLabel: 'Highlights:',
  presetGemini2: 'Gemini 2 vs Liquid Spike (+40 vs -201 bps)',
  presetSniper: 'Gemini 1-Shot Sniper (BTC +165 bps)',
  presetMirror: 'Liquid Mirror Short (Inverted BTC +255 bps)',
  presetReversal: 'Clef vs Liquid Reversal Spike',
  presetChurn: 'Liquid vs Microsoft 10-Flip Churn',
  vsH1: (a, b) => `${a} vs ${b}`,
  seoVsTitle: (a, b) => `${a} vs ${b} | ScalpBench`,
  seoVsDesc: (a, sa, b, sb) =>
    `Head-to-head System One benchmark comparing ${a} (${sa}/100) vs ${b} (${sb}/100) across 720 1-minute closed-loop steps, calibration ECE, latency, and mirror symmetry.`,
  qpGross: 'Gross Signal',
  qpFriction: 'Friction Cost',
  qpSymmetry: 'Mirror Symmetry',
  qpTrades: 'Trades',
  qpApiCost: 'API Cost',
  qpReplayBtn: '1m Replay',
  qpDetailsBtn: 'Model Details',
  fieldMedian: 'Field Median',
  traitsTitle: 'Six Intrinsic Traits',
  hexTitle: '6-Axis Capability Hexagon',
  scale0to100: '0–100 Scale',
  traitNames: {
    judgment: 'Judgment',
    restraint: 'Restraint',
    calibration: 'Calibration',
    reflex: 'Reflex',
    objectivity: 'Objectivity',
    efficiency: 'Efficiency',
  },
  traitDescs: {
    judgment: 'Foresight & directional signal quality under real-world friction',
    restraint: 'Impulse control — abstaining from noise and bounding worst-case loss',
    calibration: 'Self-honesty — how closely stated confidence matches realized hit rates',
    reflex: 'Single-pass System One response speed (median latency)',
    objectivity: 'Immunity to prior bias when identical input sequences are inverted upside-down',
    efficiency: 'Decision economy — net value per action turnover and API inference cost',
  },
  backToLeaderboard: 'Back to Leaderboard',
  labelModel: 'Model:',
  labelCompareVs: 'Compare vs:',
  rankOf: (r, t) => `Rank #${r} of ${t}`,
  kpiNetReturn: 'Net Return',
  kpiMaxLoss: 'Max Loss',
  kpiCalibEce: 'Calibration ECE',
  kpiMedianReflex: 'Median Reflex',
  kpiMirrorSym: 'Mirror Symmetry',
  kpiCost1k: 'Cost / 1k Calls',
  detailTrajTitle: 'Cumulative Trajectory Across 24 Sessions',
  detailCalibTitle: 'Confidence vs. Reality',
  perfByMarket: 'Performance by Market',
  perfByCondition: 'Performance by Condition',
  all24Sessions: 'All 24 Closed-Loop Evaluation Sessions',
  exploreModelsTitle: 'Explore Individual Model Benchmark Reports',
  faqTitle: 'Frequently Asked Questions',
  replayH1: '1-Minute Candlestick & Decision Replay',
  replayDirectAnswer:
    'This workbench replays all 24 closed-loop 30-minute episodes (12 historical + 12 upside-down mirror twins) across Gold, Silver, Bitcoin, and Nasdaq-100 bar by bar. Select any two System One models to compare stance probabilities, conviction sizing, API latency, and net PnL after spread friction.',
  matrixH1: 'Cross-Market & Condition Outcome Matrix',
  matrixDirectAnswer:
    'Compare net basis-point outcomes for all 13 contenders across Gold, Silver, Bitcoin, and Nasdaq-100 stratified into Breakout, Range Chop, and Sharp Reversal regimes. Normal vs. Mirror columns expose whether a model relies on directional bull-market bias rather than symmetric price structure.',
  methodologyH1: 'ScalpBench v1.0 Methodology & Open-Source Protocol',
  methodologyDirectAnswer:
    'ScalpBench v1.0 benchmarks single-pass System One decision models across 720 sequential 1-minute steps using three typed primitives (choice, score, noul) with zero output tokens. All episodes strip tickers and dates, normalize opening prices to P0 = 1000.00, and include multiplicative 10^6 / P mirror twins.',
  footerDisclaimer: 'Research benchmark only, not financial advice',
  seoHomeTitle: 'ScalpBench — AI Decision Model Benchmark',
  seoHomeDesc:
    'Empirical benchmark evaluating System One AI decision models (Gemini Decision 2, Liquid d1.2, Gemini Decision 1, GPT-6 Luna, TypeSafe Jev 1.14) across 720 real-time 1m steps.',
  seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) AI Benchmark`,
  seoHomeDescWithStats: (s) =>
    `Live ranking of ${s.modelCount} System One AI decision APIs across ${s.stepsCount} closed-loop 1m steps: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
  seoReplayTitle: '1-Minute AI Decision Replay | ScalpBench',
  seoReplayDesc:
    'Inspect bar-by-bar 1-minute candlesticks, action probabilities, and net PnL comparing System One AI decision models head-to-head.',
  seoMatrixTitle: 'Cross-Market AI Benchmark Matrix | ScalpBench',
  seoMatrixDesc:
    'Compare System One AI decision models across Gold, Silver, Bitcoin, and Nasdaq-100 over Breakout, Range Chop, and Sharp Reversal regimes.',
  seoMethodTitle: 'Methodology & Open-Source CLI | ScalpBench',
  seoMethodDesc:
    'Technical specification of ScalpBench v1.0: zero-output-token System One primitives, P0=1000 price normalization, mirror anti-bias twins, and CLI.',
  seoModelTitle: (m, sc, r, isBaseline) =>
    isBaseline
      ? `${m} (${sc}/100) | ScalpBench`
      : m.length <= 18
        ? `${m}: #${r} (${sc}/100) Score | ScalpBench`
        : `${m}: #${r} (${sc}/100) | ScalpBench`,
  seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
    isBaseline
      ? `Quant baseline ${m} (${v}) scores ${sc}/100 on ScalpBench across 720 closed-loop 1m steps: Net Return ${net}, Calibration ECE ${ece}.`
      : `Ranked #${r} of ${t} AI decision models (${sc}/100): ${m} (${v}) posts ${net} net return, ${ece} calibration ECE, and ${lat} median latency across 720 1m steps.`,
  modelDirectAnswer: (m, v, r, t, sc, net, mdd, ece, lat) =>
    `${m} by ${v} ranks #${r} of ${t} contenders on ScalpBench with an overall 6-axis capability score of ${sc}/100 across 720 sequential 1-minute decisions. In live closed-loop evaluation with spread and slippage friction, it recorded ${net} net return, ${mdd} max loss, ${ece} calibration error (ECE), and ${lat} median response latency.`,
  homeFaqs: [
    {
      q: 'What are the best decision APIs available right now, and how do they compare?',
      a: 'On ScalpBench v1.0 (720 closed-loop 1-minute steps across Gold, Silver, Bitcoin, and Nasdaq-100), Google Gemini Decision 2 ranks #1 among commercial Decision APIs (87.2/100, +583.5 bps net, 0.025 ECE, 705 ms P50, $0.19/1k). Liquid d1.2 Ultra ranks #2 (78.9/100, +443.7 bps, $0.06/1k), Google Gemini Decision 1 ranks #3 (74.4/100, best impulse restraint at -47.4 bps max drawdown), Cloudflare Clef ranks #4 (68.5/100, +476.4 bps), OpenAI GPT-6 Luna Decisions ranks #5 (67.9/100, 91.6% mirror symmetry, 0.045 ECE), and TypeSafe Jev 1.14 leads speed (577 ms median latency).',
    },
    {
      q: 'What is a System One Decision Model?',
      a: 'Unlike autoregressive LLMs that generate chain-of-thought text tokens over multiple seconds, System One Decision Models evaluate structured context against closed typed questions (choice, score, binary probability) in a single forward pass with sub-second latency and calibrated probabilities.',
    },
    {
      q: 'Which AI decision model ranks highest on ScalpBench v1.0?',
      a: 'Among commercial AI models, Google Gemini Decision 2 achieves the highest overall 6-axis score (87.2/100) with #1 net return (+583.5 bps) and field-best probability calibration (0.025 ECE) at 705 ms median latency. Liquid d1.2 Ultra ranks second (78.9/100, +443.7 bps), Google Gemini Decision 1 ranks third (74.4/100) with the strongest impulse restraint (-47.4 bps max drawdown), GPT-6 Luna Decisions leads commercial mirror symmetry (91.6%, 0.045 ECE), and TypeSafe Jev 1.14 leads speed (577 ms median latency).',
    },
    {
      q: 'How does ScalpBench prevent historical data memorization and bull-market bias?',
      a: 'Every 1-minute market episode strips ticker symbols and timestamps, scales opening active prices to P0 = 1000.00, and pairs each of the 12 historical episodes with its exact multiplicative inverse P_mirror(t) = 10^6 / P_orig(t) so unconditional long bias cancels out.',
    },
  ],
  modelFaqs: (m, v, r, t, sc, net, mdd, ece, sym, lat, leader) => {
    const base = [
      {
        q: `How does ${m} perform on ScalpBench v1.0?`,
        a: `Across 720 sequential 1-minute market decisions over Gold, Silver, Bitcoin, and Nasdaq-100, ${m} (${v}) ranks #${r} of ${t} contenders with an overall 6-axis score of ${sc}/100, ${net} net return after spread friction, and ${mdd} maximum drawdown.`,
      },
      {
        q: `What are ${m}'s calibration accuracy and inference speed?`,
        a: `${m} records ${ece} Expected Calibration Error (ECE), ${sym} mirror-inversion symmetry across upside-down episodes, and ${lat} median single-pass response latency.`,
      },
    ];
    if (leader) {
      if (m === leader.name) {
        base.push({
          q: `How does ${m} compare to other commercial Decision APIs right now?`,
          a: `${m} holds the #1 commercial AI rank on ScalpBench v1.0 (${sc}/100, ${net} net, ${ece} ECE, ${lat} P50), leading runner-up ${leader.runnerUpName} (${leader.runnerUpScore}/100) across overall capability and probability calibration.`,
        });
      } else {
        base.push({
          q: `How does ${m} compare to #1 ranked ${leader.name}?`,
          a: `${m} scores ${sc}/100 (${net} net, ${ece} ECE, ${lat} P50) versus #1 commercial Decision API ${leader.name} at ${leader.score}/100 (${leader.netBps} net, ${leader.ece} ECE, ${leader.lat} P50) on identical 720-step closed-loop episodes.`,
        });
      }
    }
    return base;
  },
};

export const UI_DICTIONARY: Record<LocaleCode, UiStrings> = {
  en: EN_STRINGS,
  zh: {
    ...EN_STRINGS,
    siteSubtitle: 'System One 决策模型 1 分钟博弈与概率校准基准',
    inspectReplayCta: '查看逐分钟回放',
    navLeaderboard: '能力排行榜',
    navReplay: '1分钟交易回放',
    navMatrix: '跨市场行情矩阵',
    navMethodology: '评测方法与 CLI',
    specMarkets: '评测标的',
    specSuite: '样本集',
    specCalls: '单模型调用',
    specPrimitives: '决策原语',
    filterMarket: '标的：',
    filterCondition: '行情：',
    marketAll: '全部标的',
    marketGold: '黄金',
    marketSilver: '白银',
    marketBitcoin: '比特币',
    marketNasdaq: '纳斯达克100',
    condAll: '全部行情',
    condBreakout: '趋势突破',
    condRange: '区间震荡',
    condSpike: '剧烈反转',
    homeH1: 'System One 决策模型能力排行榜',
    howItWorks:
      '每个模型在 24 场去敏 1 分钟行情（12 场真实历史 + 12 场上下倒置镜像，共 720 步闭环）中单次前向输出仓位与置信概率，扣除真实点差与延迟滑点后综合评估决策与校准能力。',
    learnMoreMethod: '评测协议 →',
    homeClickHint: '点击任意模型行展开六维速看',
    homeDirectAnswer:
      'ScalpBench 在黄金、白银、比特币与纳斯达克 100 的 720 步真实 1 分钟闭环序列（含上下镜像翻转防偏测试）上实测了 10 款商业 System One 决策模型与 3 条量化基线。商业模型中 Gemini Decision 2 综合得分（87.2/100）、净收益（+583.5 bps）与概率校准（ECE 0.025）均居首位，Gemini Decision 1 克制防回撤最强（最大回撤仅 -47.4 bps），TypeSafe Jev 1.14 响应最快（577 ms）。',
    colModel: '模型',
    colScore: '综合分',
    colMaxLoss: '最大回撤',
    colCalib: '校准误差 ECE',
    colLatency: '中位延迟',
    colNetPnl: '净收益轨迹',
    badgeBaseline: '规则基线',
    refBaselinesHeader: '确定性规则基线对照',
    shareXBtn: '分享到 X',
    copyLinkBtn: '复制链接',
    copiedBtn: '已复制',
    compareLinkBtn: '独立对比页',
    featuredMatchupsTitle: '热门模型两两对比',
    presetLabel: '精选对局：',
    presetGemini2: 'Gemini 2 逆转完胜 Liquid（+40 vs -201 bps）',
    presetSniper: 'Gemini 一击狙击（BTC +165 bps）',
    presetMirror: 'Liquid 镜像做空（倒置 BTC +255 bps）',
    presetReversal: 'Clef 逆转胜出（BTC 剧烈反转）',
    presetChurn: 'Liquid 对决 Microsoft 高频磨损',
    vsH1: (a, b) => `${a} 对比 ${b}`,
    seoVsTitle: (a, b) => `${a} vs ${b} 评测对比 | ScalpBench`,
    seoVsDesc: (a, sa, b, sb) =>
      `在 720 步 1 分钟真实闭环与镜像防偏测试上正面对比 ${a}（${sa}/100）与 ${b}（${sb}/100）的净收益、最大回撤、校准误差 ECE 与响应延迟。`,
    qpGross: '毛信号收益',
    qpFriction: '点差与滑点成本',
    qpSymmetry: '镜像对称率',
    qpTrades: '交易次数',
    qpApiCost: 'API 成本',
    qpReplayBtn: '1分钟回放',
    qpDetailsBtn: '完整详情',
    fieldMedian: '全场中位数',
    traitsTitle: '六项模型内在特质',
    hexTitle: '六边形能力阵图',
    scale0to100: '0–100 标尺',
    traitNames: {
      judgment: '洞察判断',
      restraint: '克制自控',
      calibration: '概率诚实',
      reflex: '瞬时反应',
      objectivity: '客观无偏',
      efficiency: '决策经济',
    },
    traitDescs: {
      judgment: '在真实点差与滑点摩擦下提取有效方向信号的能力',
      restraint: '识别低胜率噪音并主动空仓、严控极端回撤的自控力',
      calibration: '输出置信度与真实命中率的一致程度（1 - ECE）',
      reflex: '单次前向推理的中位 API 响应速度',
      objectivity: '行情完全上下翻转时保持对称决策、不受多头先验干扰',
      efficiency: '单位换手摩擦与每千次 API 调用成本产出的净价值',
    },
    backToLeaderboard: '返回排行榜',
    labelModel: '切换模型：',
    labelCompareVs: '对比基准：',
    rankOf: (r, t) => `总排名 #${r} / ${t}`,
    kpiNetReturn: '净收益',
    kpiMaxLoss: '最大回撤',
    kpiCalibEce: '校准误差 ECE',
    kpiMedianReflex: '中位延迟',
    kpiMirrorSym: '镜像对称率',
    kpiCost1k: '千次调用成本',
    detailTrajTitle: '24 场序列累计净收益轨迹',
    detailCalibTitle: '置信度 vs 真实命中率',
    perfByMarket: '分市场表现',
    perfByCondition: '分行情结构表现',
    all24Sessions: '全部 24 场闭环评测明细',
    exploreModelsTitle: '查看各模型独立评测报告',
    faqTitle: '常见问题（FAQ）',
    replayH1: '1 分钟 K 线与模型决策逐帧回放',
    replayDirectAnswer:
      '本工作台支持对黄金、白银、比特币与纳指 100 的全部 24 场闭环片段（12 场原始行情 + 12 场上下倒置镜像行情）进行逐分钟回放。可任选两款决策模型同屏对比动作概率分布、仓位乘数、API 响应延迟与扣除点差后的净收益曲线。',
    matrixH1: '跨市场与行情结构净收益矩阵',
    matrixDirectAnswer:
      '全面展示 13 个参评对象在黄金、白银、比特币、纳指 100 四大市场及突破、震荡、剧烈反转三类行情结构下的真实净收益（基点 bps）。右侧正序与镜像分栏直观揭示模型是否存在无脑做多的历史先验偏见。',
    methodologyH1: 'ScalpBench v1.0 评测协议与开源复现指南',
    methodologyDirectAnswer:
      'ScalpBench v1.0 采用零输出 Token 的单次前向决策原语（choice、score、noul），在 720 步真实 1 分钟闭环序列上评估 System One 决策模型。所有行情均剥离标的代码与日期、锚定开盘基准价 P0 = 1000.00，并配对 10^6 / P 倒置镜像样本防止记忆作弊。',
    footerDisclaimer: '仅供 AI 模型学术与工程评测参考，不构成任何投资建议',
    seoHomeTitle: 'ScalpBench — AI 决策模型评测基准与排行榜',
    seoHomeDesc:
      '基于 720 步 1 分钟真实行情与镜像反转测试，全面评估 Gemini Decision 2、Liquid d1.2、Gemini Decision 1、GPT-6 Luna、Jev 1.14 等 System One 决策模型。',
    seoHomeTitleWithStats: (s) => `ScalpBench — 决策模型排行榜（#1 ${s.leaderName} ${s.leaderScore}）`,
    seoHomeDescWithStats: (s) =>
      `${s.modelCount} 款 System One AI 决策模型 ${s.stepsCount} 步 1 分钟闭环实时排行榜：#1 ${s.leaderName}（${s.leaderScore}/100，${s.leaderNet}，ECE ${s.leaderEce}）、#2 ${s.runnerUpName}（${s.runnerUpScore}）、#3 ${s.thirdName}（${s.thirdScore}）。`,
    seoReplayTitle: '1 分钟 AI 决策逐帧回放 | ScalpBench',
    seoReplayDesc: '逐根 K 线对比各大 System One 决策模型的动作概率、仓位切换与累计净收益曲线。',
    seoMatrixTitle: '跨市场与行情表现矩阵 | ScalpBench',
    seoMatrixDesc: '对比 AI 决策模型在黄金、白银、比特币与纳指 100 三类行情结构下的真实净收益。',
    seoMethodTitle: '评测方法与开源 CLI | ScalpBench',
    seoMethodDesc: 'ScalpBench v1.0 反数据泄露协议、P0=1000 价格归一化、镜像对偶设计与一键复现命令行工具。',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline ? `${m}（${sc}/100）基线 | ScalpBench` : `${m}：#${r}（${sc}/100）评测 | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `量化规则基线 ${m}（${v}）在 ScalpBench 720 步闭环实测得分 ${sc}/100：净收益 ${net}，校准误差 ECE ${ece}。`
        : `AI 决策模型排行榜第 #${r}/${t} 名（${sc}/100）：${m}（${v}）在 720 步 1 分钟实测中净收益 ${net}，校准误差 ECE ${ece}，中位延迟 ${lat}。`,
    modelDirectAnswer: (m, v, r, t, sc, net, mdd, ece, lat) =>
      `${v} 推出的 ${m} 在 ScalpBench 全部 ${t} 个参评对象中位列第 #${r} 名，720 步 1 分钟闭环测试六维综合得分为 ${sc}/100。在计入真实买卖点差与延迟滑点后，实测净收益为 ${net}，最大回撤 ${mdd}，概率校准误差（ECE）${ece}，中位响应延迟 ${lat}。`,
    homeFaqs: [
      {
        q: '目前最新的决策模型排行榜中，哪款 AI 决策模型表现最好？',
        a: '在 ScalpBench v1.0（黄金、白银、比特币与纳指 100 共 720 步闭环实测）中，商业 AI 决策模型排名第一的是 Google Gemini Decision 2（87.2/100，净收益 +583.5 bps，概率校准全场最佳 ECE 0.025，中位延迟 705 ms）；第二名 Liquid d1.2 Ultra（78.9/100，+443.7 bps）；第三名 Gemini Decision 1（74.4/100，最大回撤仅 -47.4 bps）；第四名 Cloudflare Clef（68.5/100）；第五名 GPT-6 Luna Decisions（67.9/100，镜像对称率 91.6%）；响应最快为 TypeSafe Jev 1.14（577 ms）。',
      },
      {
        q: '什么是 System One（系统一）决策模型？',
        a: '不同于需要逐字生成冗长思维链、耗时数秒的自回归大语言模型，System One 决策模型通过单次前向推理直接对结构化问题（选项概率、置信度评分、二元发生概率）输出校准后的概率分布，兼具亚秒级低延迟与零输出 Token 开销。',
      },
      {
        q: 'ScalpBench 如何防止模型背诵历史行情或无脑做多？',
        a: '所有片段均剥离标的名称与真实时间戳，统一锚定开盘基准价 P0 = 1000.00，并为每段真实历史行情配对一条精确倒置的镜像序列 P_mirror(t) = 10^6 / P_orig(t)，任何单向看涨偏见都会在镜像序列上等额亏损。',
      },
    ],
    modelFaqs: (m, v, r, t, sc, net, mdd, ece, sym, lat, leader) => {
      const base = [
        {
          q: `${m} 在 ScalpBench v1.0 上的实测排名与表现如何？`,
          a: `在覆盖黄金、白银、比特币与纳指 100 的 720 步 1 分钟闭环实测中，${m}（${v}）在全部 ${t} 个参评对象中排名第 #${r}，六维综合得分 ${sc}/100，扣除点差滑点后净收益 ${net}，最大回撤 ${mdd}。`,
        },
        {
          q: `${m} 的概率校准精度与 API 响应速度如何？`,
          a: `${m} 的 10 分箱预期校准误差（ECE）为 ${ece}，上下翻转镜像对称率达 ${sym}，单次前向中位响应延迟为 ${lat}。`,
        },
      ];
      if (leader) {
        if (m === leader.name) {
          base.push({
            q: `${m} 与其他商业 AI 决策模型相比优势在哪里？`,
            a: `${m} 位居 ScalpBench v1.0 商业决策模型排行榜第 #1（${sc}/100，净收益 ${net}，ECE ${ece}，延迟 ${lat}），综合得分与概率校准均领先第二名 ${leader.runnerUpName}（${leader.runnerUpScore}/100）。`,
          });
        } else {
          base.push({
            q: `${m} 与排名第一的 ${leader.name} 相比表现如何？`,
            a: `在相同的 720 步闭环测试上，${m} 综合得分 ${sc}/100（净收益 ${net}，ECE ${ece}，延迟 ${lat}），榜首商业决策模型 ${leader.name} 为 ${leader.score}/100（净收益 ${leader.netBps}，ECE ${leader.ece}，延迟 ${leader.lat}）。`,
          });
        }
      }
      return base;
    },
  },
  'zh-tw': {
    ...EN_STRINGS,
    siteSubtitle: 'System One 決策模型 1 分鐘博弈與機率校準基準',
    inspectReplayCta: '查看逐分鐘回放',
    navLeaderboard: '能力排行榜',
    navReplay: '1分鐘交易回放',
    navMatrix: '跨市場行情矩陣',
    navMethodology: '評測方法與 CLI',
    specMarkets: '評測標的',
    specSuite: '樣本集',
    specCalls: '單模型呼叫',
    specPrimitives: '決策原語',
    filterMarket: '標的：',
    filterCondition: '行情：',
    marketAll: '全部標的',
    marketGold: '黃金',
    marketSilver: '白銀',
    marketBitcoin: '比特幣',
    marketNasdaq: '那斯達克100',
    condAll: '全部行情',
    condBreakout: '趨勢突破',
    condRange: '區間震盪',
    condSpike: '劇烈反轉',
    homeH1: 'System One 決策模型能力排行榜',
    howItWorks:
      '每個模型在 24 場去敏 1 分鐘行情（12 場真實歷史 + 12 場上下倒置鏡像，共 720 步閉環）中單次前向輸出倉位與信心機率，扣除真實點差與延遲滑價後綜合評估決策與校準能力。',
    learnMoreMethod: '評測協議 →',
    homeClickHint: '點擊任意模型列展開六維速看',
    homeDirectAnswer:
      'ScalpBench 在黃金、白銀、比特幣與那斯達克 100 的 720 步真實 1 分鐘閉環序列（含上下鏡像翻轉防偏測試）上實測了 10 款商業 System One 決策模型與 3 條量化基線。商業模型中 Gemini Decision 2 綜合得分（87.2/100）、淨收益（+583.5 bps）與機率校準（ECE 0.025）均居首位，Gemini Decision 1 克制防回撤最強（-47.4 bps），TypeSafe Jev 1.14 反應最快（577 ms）。',
    colModel: '模型',
    colScore: '綜合分',
    colMaxLoss: '最大回撤',
    colCalib: '校準誤差 ECE',
    colLatency: '中位延遲',
    colNetPnl: '淨收益軌跡',
    badgeBaseline: '規則基線',
    refBaselinesHeader: '確定性規則基線對照',
    shareXBtn: '分享到 X',
    copyLinkBtn: '複製連結',
    copiedBtn: '已複製',
    compareLinkBtn: '獨立對比頁',
    featuredMatchupsTitle: '熱門模型兩兩對比',
    presetLabel: '精選對局：',
    presetGemini2: 'Gemini 2 逆轉完勝 Liquid（+40 vs -201 bps）',
    presetSniper: 'Gemini 一擊狙擊（BTC +165 bps）',
    presetMirror: 'Liquid 鏡像做空（倒置 BTC +255 bps）',
    presetReversal: 'Clef 逆轉勝出（BTC 劇烈反轉）',
    presetChurn: 'Liquid 對決 Microsoft 高頻磨損',
    vsH1: (a, b) => `${a} 對比 ${b}`,
    seoVsTitle: (a, b) => `${a} vs ${b} 評測對比 | ScalpBench`,
    seoVsDesc: (a, sa, b, sb) =>
      `在 720 步 1 分鐘真實閉環與鏡像防偏測試上正面對比 ${a}（${sa}/100）與 ${b}（${sb}/100）的淨收益、最大回撤、校準誤差 ECE 與回應延遲。`,
    qpGross: '毛訊號收益',
    qpFriction: '點差與滑價成本',
    qpSymmetry: '鏡像對稱率',
    qpTrades: '交易次數',
    qpApiCost: 'API 成本',
    qpReplayBtn: '1分鐘回放',
    qpDetailsBtn: '完整詳情',
    fieldMedian: '全場中位數',
    traitsTitle: '六項模型內在特質',
    hexTitle: '六邊形能力陣圖',
    scale0to100: '0–100 標尺',
    traitNames: {
      judgment: '洞察判斷',
      restraint: '克制自控',
      calibration: '機率誠實',
      reflex: '瞬時反應',
      objectivity: '客觀無偏',
      efficiency: '決策經濟',
    },
    backToLeaderboard: '返回排行榜',
    labelModel: '切換模型：',
    labelCompareVs: '對比基準：',
    rankOf: (r, t) => `總排名 #${r} / ${t}`,
    kpiNetReturn: '淨收益',
    kpiMaxLoss: '最大回撤',
    kpiCalibEce: '校準誤差 ECE',
    kpiMedianReflex: '中位延遲',
    kpiMirrorSym: '鏡像對稱率',
    kpiCost1k: '千次呼叫成本',
    detailTrajTitle: '24 場序列累計淨收益軌跡',
    detailCalibTitle: '信心度 vs 真實命中率',
    perfByMarket: '分市場表現',
    perfByCondition: '分行情結構表現',
    all24Sessions: '全部 24 場閉環評測明細',
    exploreModelsTitle: '查看各模型獨立評測報告',
    faqTitle: '常見問題（FAQ）',
    replayH1: '1 分鐘 K 線與模型決策逐幀回放',
    matrixH1: '跨市場與行情結構淨收益矩陣',
    methodologyH1: 'ScalpBench v1.0 評測協議與開源重現指南',
    footerDisclaimer: '僅供 AI 模型學術與工程評測參考，不構成任何投資建議',
    seoHomeTitle: 'ScalpBench — AI 決策模型評測基準與排行榜',
    seoHomeDesc:
      '基於 720 步 1 分鐘真實行情與鏡像反轉測試，全面評估 Gemini Decision 2、Liquid d1.2、Gemini Decision 1、GPT-6 Luna、Jev 1.14 等決策模型。',
    seoHomeTitleWithStats: (s) => `ScalpBench — 決策模型排行榜（#1 ${s.leaderName} ${s.leaderScore}）`,
    seoHomeDescWithStats: (s) =>
      `${s.modelCount} 款 System One AI 決策模型 ${s.stepsCount} 步 1 分鐘閉環即時排行榜：#1 ${s.leaderName}（${s.leaderScore}/100，${s.leaderNet}，ECE ${s.leaderEce}）、#2 ${s.runnerUpName}（${s.runnerUpScore}）、#3 ${s.thirdName}（${s.thirdScore}）。`,
    seoReplayTitle: '1 分鐘 AI 決策逐幀回放 | ScalpBench',
    seoReplayDesc: '逐根 K 線對比各大 System One 決策模型的動作機率與淨收益曲線。',
    seoMatrixTitle: '跨市場與行情表現矩陣 | ScalpBench',
    seoMatrixDesc: '對比 AI 決策模型在黃金、白銀、比特幣與那指 100 下的真實表現。',
    seoMethodTitle: '評測方法與開源 CLI | ScalpBench',
    seoMethodDesc: 'ScalpBench v1.0 反資料洩漏協議、鏡像對偶設計與開源 CLI 工具。',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline ? `${m}（${sc}/100）基線 | ScalpBench` : `${m}：#${r}（${sc}/100）評測 | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `量化基線 ${m}（${v}）在 ScalpBench 720 步實測得分 ${sc}/100：淨收益 ${net}，ECE ${ece}。`
        : `AI 決策模型排行榜第 #${r}/${t} 名（${sc}/100）：${m}（${v}）720 步閉環淨收益 ${net}，ECE ${ece}，中位延遲 ${lat}。`,
    modelDirectAnswer: (m, v, r, t, sc, net, mdd, ece, lat) =>
      `${v} 推出的 ${m} 在 ScalpBench 全部 ${t} 個參評對象中位列第 #${r} 名，六維綜合得分為 ${sc}/100。計入真實點差與延遲滑價後，實測淨收益 ${net}、最大回撤 ${mdd}、校準誤差 ${ece}、中位延遲 ${lat}。`,
  },
  ja: {
    ...EN_STRINGS,
    siteSubtitle: 'System One 意思決定モデル 1分足ベンチマーク',
    inspectReplayCta: '1分足リプレイを見る',
    navLeaderboard: 'リーダーボード',
    navReplay: '1分足リプレイ',
    navMatrix: '市場・相場マトリクス',
    navMethodology: '評価手法 & CLI',
    specMarkets: '対象市場',
    specSuite: 'エピソード',
    specCalls: '推論回数',
    specPrimitives: 'プリミティブ',
    filterMarket: '市場:',
    filterCondition: '相場環境:',
    marketAll: '全市場',
    marketGold: 'ゴールド',
    marketSilver: 'シルバー',
    marketBitcoin: 'ビットコイン',
    marketNasdaq: 'ナスダック100',
    condAll: '全環境',
    condBreakout: 'ブレイクアウト',
    condRange: 'レンジ相場',
    condSpike: '急反転スパイク',
    homeH1: 'System One 意思決定モデル リーダーボード',
    howItWorks:
      '各モデルは匿名化された24本の1分足セッション（実相場12＋上下反転ミラー12、計720ステップ）を閉ループで取引し、単一パスで出力したポジションと確信度を実スプレッド・遅延スリッページ控除後に評価します。',
    learnMoreMethod: '評価手法 →',
    homeClickHint: '行をクリックして6軸ステータスのクイックビューを表示',
    homeDirectAnswer:
      'ScalpBenchは、金・銀・ビットコイン・ナスダック100における720ステップの1分足閉ループ取引（上下反転ミラー検証を含む）で10の商用System One意思決定モデルを実証評価します。Gemini Decision 2が商用総合首位（87.2/100・純損益 +583.5 bps）と確率較正首位（ECE 0.025）を達成し、Gemini Decision 1が抑制力首位（最大DD -47.4 bps）、TypeSafe Jev 1.14が最速レスポンス（577 ms）を記録しました。',
    colModel: 'モデル',
    colScore: '総合スコア',
    colMaxLoss: '最大損失',
    colCalib: '較正誤差 ECE',
    colLatency: '応答速度',
    colNetPnl: '累積損益推移',
    badgeBaseline: 'ルール基準',
    refBaselinesHeader: '決定論的ルールベースライン（参照基準）',
    shareXBtn: 'Xで共有',
    copyLinkBtn: 'リンクをコピー',
    copiedBtn: 'コピー済み',
    compareLinkBtn: '比較ページ',
    featuredMatchupsTitle: 'モデル徹底比較（1対1）',
    presetLabel: '注目リプレイ:',
    presetGemini2: 'Gemini 2 vs Liquid 急反転 (+40 vs -201 bps)',
    presetSniper: 'Gemini 一撃スナイプ (BTC +165 bps)',
    presetMirror: 'Liquid 反転ミラー空売り (+255 bps)',
    presetReversal: 'Clef vs Liquid 急反転対決',
    presetChurn: 'Liquid vs Microsoft 高頻度往復',
    vsH1: (a, b) => `${a} vs ${b} 徹底比較`,
    seoVsTitle: (a, b) => `${a} vs ${b} 比較 | ScalpBench`,
    seoVsDesc: (a, sa, b, sb) =>
      `720ステップの1分足閉ループ・ミラー検証で ${a}（${sa}/100）と ${b}（${sb}/100）の純損益・最大損失・較正誤差ECE・応答速度を比較。`,
    qpGross: 'グロス損益',
    qpFriction: 'スプレッド・遅延コスト',
    qpSymmetry: 'ミラー対称性',
    qpTrades: '取引回数',
    qpApiCost: 'APIコスト',
    qpReplayBtn: 'リプレイ',
    qpDetailsBtn: 'モデル詳細',
    fieldMedian: '全体中央値',
    traitsTitle: '6つの基礎能力パラメータ',
    hexTitle: '6軸ステータス六角形',
    scale0to100: '0–100 スケール',
    traitNames: {
      judgment: '判断力',
      restraint: '自制心',
      calibration: '較正精度',
      reflex: '瞬発力',
      objectivity: '客観性',
      efficiency: '経済性',
    },
    backToLeaderboard: 'ランキングに戻る',
    labelModel: 'モデル:',
    labelCompareVs: '比較対象:',
    rankOf: (r, t) => `総合 #${r} / ${t}`,
    kpiNetReturn: '純損益',
    kpiMaxLoss: '最大ドローダウン',
    kpiCalibEce: '較正誤差 ECE',
    kpiMedianReflex: '中央値レイテンシ',
    kpiMirrorSym: 'ミラー対称率',
    kpiCost1k: '1000回あたり費用',
    detailTrajTitle: '全24セッション累積損益推移',
    detailCalibTitle: '予測確信度 vs 実測的中率',
    perfByMarket: '市場別パフォーマンス',
    perfByCondition: '相場環境別パフォーマンス',
    all24Sessions: '全24セッション評価ログ',
    exploreModelsTitle: '各モデルの個別ベンチマークレポート',
    faqTitle: 'よくある質問（FAQ）',
    replayH1: '1分足チャート＆意思決定リプレイ',
    matrixH1: '市場・相場環境別パフォーマンス一覧',
    methodologyH1: 'ScalpBench v1.0 評価プロトコルと再現CLI',
    footerDisclaimer: '研究・技術評価目的のベンチマークであり、投資助言ではありません',
    seoHomeTitle: 'ScalpBench — AI意思決定モデル評価ベンチマーク',
    seoHomeDesc:
      'Gemini Decision 2、Liquid d1.2、Liquid d1.3、Gemini Decision 1、GPT-6 Luna、TypeSafe Jev 1.14等のSystem Oneモデルを720ステップの実市場データで比較検証。',
    seoHomeTitleWithStats: (s) => `ScalpBench — AI意思決定順位（#1 ${s.leaderName} ${s.leaderScore}）`,
    seoHomeDescWithStats: (s) =>
      `${s.modelCount}種のSystem One AI意思決定モデルを${s.stepsCount}ステップの1分足閉ループで比較：#1 ${s.leaderName}（${s.leaderScore}/100・${s.leaderNet}・ECE ${s.leaderEce}）、#2 ${s.runnerUpName}（${s.runnerUpScore}）、#3 ${s.thirdName}（${s.thirdScore}）。`,
    seoReplayDesc:
      '1分足ローソク足ごとにSystem One AI意思決定モデルの行動確率・ポジション推移・累積純損益を直接比較。',
    seoMatrixDesc:
      '金・銀・ビットコイン・ナスダック100のブレイクアウト・レンジ・急反転相場におけるSystem Oneモデルの純損益を比較。',
    seoMethodDesc:
      'ScalpBench v1.0 技術仕様：ゼロ出力トークン原語、P0=1000価格正規化、上下反転ミラー防偏設計と再現CLI。',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline ? `${m}（${sc}/100）基準 | ScalpBench` : `${m}：#${r}（${sc}/100）評価 | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `ルール基準 ${m}（${v}）のScalpBenchスコアは${sc}/100。720ステップ純損益 ${net}、ECE ${ece}。`
        : `AI意思決定モデル第#${r}/${t}位（${sc}/100）：${m}（${v}）は720ステップ実測で純損益 ${net}、較正誤差 ECE ${ece}、応答速度 ${lat}。`,
    modelDirectAnswer: (m, v, r, t, sc, net, mdd, ece, lat) =>
      `${v}の${m}は、ScalpBench全${t}モデル中#${r}位（6軸総合スコア ${sc}/100）を記録しました。720回の閉ループ1分足判断において純損益 ${net}、最大損失 ${mdd}、確率較正誤差（ECE）${ece}、中央値レイテンシ ${lat}を達成しています。`,
  },
  ko: {
    ...EN_STRINGS,
    siteSubtitle: 'System One 의사결정 모델을 위한 1분 연속 스캘핑 및 확률 보정 벤치마크',
    inspectReplayCta: '1분 리플레이 보기',
    navLeaderboard: '리더보드',
    navReplay: '1분 트레이딩 리플레이',
    navMatrix: '시장·국면 매트릭스',
    navMethodology: '평가 방법론 & CLI',
    filterMarket: '시장:',
    filterCondition: '장세:',
    marketAll: '전체 시장',
    marketGold: '금',
    marketSilver: '은',
    marketBitcoin: '비트코인',
    marketNasdaq: '나스닥 100',
    condAll: '전체 장세',
    condBreakout: '돌파 추세',
    condRange: '박스권 횡보',
    condSpike: '급반전 스파이크',
    homeH1: 'System One 의사결정 모델 리더보드',
    howItWorks:
      '각 모델은 익명화된 24개 1분봉 세션(실제 12 + 상하 반전 미러 12, 총 720단계 폐루프)에서 단일 패스로 포지션과 확신 확률을 출력하며, 실제 스프레드와 지연 슬리피지 차감 후 평가됩니다.',
    learnMoreMethod: '평가 방법론 →',
    homeClickHint: '행을 클릭하여 6각 능력치 요약 보기',
    homeDirectAnswer:
      'ScalpBench는 금, 은, 비트코인, 나스닥 100의 720단계 실시간 1분 폐루프 시나리오(상하 반전 미러 테스트 포함)에서 10개 상용 System One 의사결정 모델을 평가합니다. 상용 모델 중 Gemini Decision 2가 종합 1위(87.2/100, +583.5 bps)와 확률 보정 1위(ECE 0.025)를 달성했고, Gemini Decision 1이 리스크 절제력 1위(-47.4 bps), TypeSafe Jev 1.14가 응답 속도 1위(577 ms)를 기록했습니다.',
    colModel: '모델',
    colScore: '종합 점수',
    colMaxLoss: '최대 낙폭',
    colCalib: '보정 오차 ECE',
    colLatency: '지연 시간',
    colNetPnl: '누적 손익 추이',
    badgeBaseline: '규칙 베이스라인',
    refBaselinesHeader: '결정론적 규칙 베이스라인 (참조 기준)',
    shareXBtn: 'X 공유',
    copyLinkBtn: '링크 복사',
    copiedBtn: '복사됨',
    compareLinkBtn: '비교 페이지',
    featuredMatchupsTitle: '주요 모델 1:1 비교',
    presetLabel: '추천 매치:',
    qpReplayBtn: '1분 리플레이',
    qpDetailsBtn: '상세 보고서',
    traitsTitle: '6대 핵심 역량 지표',
    hexTitle: '6각 역량 레이더',
    traitNames: {
      judgment: '판단력',
      restraint: '절제력',
      calibration: '보정 정직도',
      reflex: '순발력',
      objectivity: '객관성',
      efficiency: '효율성',
    },
    backToLeaderboard: '리더보드로 돌아가기',
    exploreModelsTitle: '모델별 상세 벤치마크 리포트',
    faqTitle: '자주 묻는 질문 (FAQ)',
    seoHomeTitle: 'ScalpBench — AI 의사결정 모델 벤치마크 리더보드',
    seoHomeDesc:
      '금·은·비트코인·나스닥100의 720단계 실시간 1분봉 폐루프에서 Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14 등 System One 모델을 평가합니다.',
    seoHomeTitleWithStats: (s) => `ScalpBench — AI 의사결정 순위 (#1 ${s.leaderName} ${s.leaderScore})`,
    seoHomeDescWithStats: (s) =>
      `${s.modelCount}개 System One AI 의사결정 모델 ${s.stepsCount}단계 1분봉 평가 순위: #1 ${s.leaderName}(${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName}(${s.runnerUpScore}), #3 ${s.thirdName}(${s.thirdScore}).`,
    seoReplayDesc:
      '1분봉 캔들별 행동 확률, 포지션 사이징, API 지연 시간 및 누적 순손익으로 System One AI 의사결정 모델을 1:1 비교하세요.',
    seoMatrixDesc:
      '금, 은, 비트코인, 나스닥100의 돌파·횡보·급반전 장세에서 System One AI 의사결정 모델의 순손익 성과를 비교합니다.',
    seoMethodDesc:
      'ScalpBench v1.0 프로토콜: 제로 출력 토큰 원시 연산, P0=1000 가격 정규화, 상하 반전 미러 테스트 및 오픈소스 CLI.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline ? `${m} (${sc}/100) | ScalpBench` : `${m}: #${r} (${sc}/100) 평가 | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `규칙 베이스라인 ${m}(${v}) ScalpBench 점수 ${sc}/100: 순손익 ${net}, 보정 오차 ECE ${ece}.`
        : `AI 의사결정 모델 #${r}/${t}위 (${sc}/100): ${m}(${v}) 720단계 실측 순손익 ${net}, 보정 오차 ECE ${ece}, 중앙 지연 ${lat}.`,
    seoVsDesc: (a, sa, b, sb) =>
      `720단계 1분봉 폐루프 및 미러 테스트에서 ${a}(${sa}/100)와 ${b}(${sb}/100)의 순손익, 최대 낙폭, 보정 오차 ECE, 지연 시간을 비교합니다.`,
  },
  de: {
    ...EN_STRINGS,
    siteSubtitle: 'Sequenzieller 1-Minuten-Entscheidungs- & Kalibrierungs-Benchmark für System-One-Modelle',
    inspectReplayCta: '1m-Replay prüfen',
    navLeaderboard: 'Rangliste',
    navReplay: '1m-Replay',
    navMatrix: 'Markt-Matrix',
    navMethodology: 'Methodik & CLI',
    filterMarket: 'Markt:',
    filterCondition: 'Marktlage:',
    marketAll: 'Alle Märkte',
    marketGold: 'Gold',
    marketSilver: 'Silber',
    marketBitcoin: 'Bitcoin',
    marketNasdaq: 'Nasdaq-100',
    condAll: 'Alle Phasen',
    condBreakout: 'Ausbruch',
    condRange: 'Seitwärtsphase',
    condSpike: 'Scharfe Umkehr',
    homeH1: 'System-One-Entscheidungsmodelle — Rangliste',
    howItWorks:
      'Jedes Modell handelt 24 anonymisierte 1-Minuten-Serien (12 historische + 12 gespiegelte, 720 Schritte im geschlossenen Regelkreis) per Single-Pass-Wahrscheinlichkeiten – bewertet nach realem Spread und Latenz-Slippage.',
    learnMoreMethod: 'Methodik →',
    homeClickHint: 'Zeile anklicken für 6-Achsen-Schnellansicht',
    homeDirectAnswer:
      'ScalpBench prüft 10 kommerzielle System-One-Entscheidungsmodelle über 720 geschlossene 1-Minuten-Schritte auf Gold, Silber, Bitcoin und Nasdaq-100 inklusive gespiegelter Anti-Bias-Serien. Gemini Decision 2 führt kommerzielle Modelle insgesamt (87,2/100, +583,5 bps) und bei der Kalibrierung (0,025 ECE) an, Gemini Decision 1 zeigt höchste Disziplin (-47,4 bps Max-Verlust) und TypeSafe Jev 1.14 die schnellste Latenz (577 ms).',
    colModel: 'Modell',
    colScore: 'Punkte',
    colMaxLoss: 'Max. Verlust',
    colCalib: 'Kalib. ECE',
    colLatency: 'Latenz',
    colNetPnl: 'Netto-PnL',
    qpDetailsBtn: 'Modellbericht',
    refBaselinesHeader: 'Deterministische Regel-Baselines (Referenz)',
    shareXBtn: 'Auf X teilen',
    copyLinkBtn: 'Link kopieren',
    copiedBtn: 'Kopiert',
    compareLinkBtn: 'Vergleich',
    featuredMatchupsTitle: '1-gegen-1 Modellvergleiche',
    presetLabel: 'Highlights:',
    traitsTitle: 'Sechs Kernfähigkeiten',
    hexTitle: '6-Achsen-Fähigkeitsprofil',
    traitNames: {
      judgment: 'Urteilskraft',
      restraint: 'Disziplin',
      calibration: 'Kalibrierung',
      reflex: 'Reflex',
      objectivity: 'Objektivität',
      efficiency: 'Effizienz',
    },
    backToLeaderboard: 'Zurück zur Rangliste',
    exploreModelsTitle: 'Einzelberichte aller getesteten Modelle',
    faqTitle: 'Häufig gestellte Fragen (FAQ)',
    seoHomeTitle: 'ScalpBench — Benchmark für KI-Entscheidungsmodelle',
    seoHomeDesc:
      'Empirischer Benchmark für System-One-KI-Modelle (Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14) über 720 geschlossene 1-Minuten-Schritte.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) KI-Ranking`,
    seoHomeDescWithStats: (s) =>
      `Empirisches Ranking von ${s.modelCount} KI-Entscheidungsmodellen über ${s.stepsCount} 1m-Schritte: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'Vergleichen Sie 1-Minuten-Candlesticks, Aktionswahrscheinlichkeiten, API-Latenz und Netto-PnL von System-One-Entscheidungsmodellen Schritt für Schritt.',
    seoMatrixDesc:
      'Netto-Ergebnisse von System-One-KI-Modellen über Gold, Silber, Bitcoin und Nasdaq-100 in Ausbruch-, Seitwärts- und Umkehrphasen im Vergleich.',
    seoMethodDesc:
      'Technische Spezifikation von ScalpBench v1.0: Single-Pass-Primitive ohne Ausgabetokens, P0=1000-Normierung, gespiegelte Anti-Bias-Serien und Open-Source-CLI.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m}: #${r} (${sc}/100) Test | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `Regel-Baseline ${m} (${v}) erreicht ${sc}/100 auf ScalpBench über 720 1m-Schritte: Netto-Rendite ${net}, ECE ${ece}.`
        : `Platz #${r} von ${t} KI-Entscheidungsmodellen (${sc}/100): ${m} (${v}) erzielt ${net} netto, ${ece} Kalibrierung ECE und ${lat} Latenz über 720 1m-Schritte.`,
    seoVsDesc: (a, sa, b, sb) =>
      `Direktvergleich ${a} (${sa}/100) vs. ${b} (${sb}/100) über 720 1-Minuten-Schritte: Netto-Rendite, max. Verlust, ECE-Kalibrierung und Latenz.`,
  },
  fr: {
    ...EN_STRINGS,
    siteSubtitle: 'Benchmark séquentiel 1 minute et calibration probabiliste pour modèles de décision System One',
    inspectReplayCta: 'Voir le Replay 1m',
    navLeaderboard: 'Classement',
    navReplay: 'Replay 1m',
    navMatrix: 'Matrice Marchés',
    navMethodology: 'Méthodologie & CLI',
    filterMarket: 'Marché :',
    filterCondition: 'Régime :',
    marketAll: 'Tous les marchés',
    marketGold: 'Or',
    marketSilver: 'Argent',
    marketBitcoin: 'Bitcoin',
    marketNasdaq: 'Nasdaq-100',
    condAll: 'Tous régimes',
    condBreakout: 'Cassure',
    condRange: 'Range latéral',
    condSpike: 'Retournement vif',
    homeH1: 'Classement des Modèles de Décision System One',
    howItWorks:
      'Chaque modèle négocie en boucle fermée 24 sessions anonymisées d’une minute (12 historiques + 12 miroirs inversés, 720 pas) en une passe, évalué après spread réel et slippage de latence.',
    learnMoreMethod: 'Méthodologie →',
    homeClickHint: 'Cliquez sur une ligne pour ouvrir l’aperçu 6 axes',
    homeDirectAnswer:
      'ScalpBench évalue 10 modèles commerciaux System One sur 720 décisions séquentielles d’une minute (Or, Argent, Bitcoin, Nasdaq-100) avec séquences miroirs anti-biais. Gemini Decision 2 domine le classement commercial (87,2/100, +583,5 bps) et la calibration (ECE 0,025), Gemini Decision 1 excelle en retenue (-47,4 bps) et TypeSafe Jev 1.14 en vitesse (577 ms).',
    colModel: 'Modèle',
    colScore: 'Score',
    colMaxLoss: 'Perte Max',
    colCalib: 'Calib. ECE',
    colLatency: 'Latence',
    colNetPnl: 'PnL Net',
    qpDetailsBtn: 'Rapport complet',
    refBaselinesHeader: 'Baselines déterministes de référence',
    shareXBtn: 'Partager sur X',
    copyLinkBtn: 'Copier le lien',
    copiedBtn: 'Copié',
    compareLinkBtn: 'Comparatif',
    featuredMatchupsTitle: 'Comparatifs Face-à-Face',
    presetLabel: 'Moments clés :',
    traitsTitle: 'Six Traits Intrinsèques',
    hexTitle: 'Hexagone de Capacités',
    traitNames: {
      judgment: 'Jugement',
      restraint: 'Retenue',
      calibration: 'Calibration',
      reflex: 'Réflexe',
      objectivity: 'Objectivité',
      efficiency: 'Efficience',
    },
    backToLeaderboard: 'Retour au classement',
    exploreModelsTitle: 'Rapports détaillés par modèle',
    faqTitle: 'Questions fréquentes (FAQ)',
    seoHomeTitle: 'ScalpBench — Benchmark des Modèles de Décision IA',
    seoHomeDesc:
      'Benchmark empirique évaluant les modèles de décision IA System One (Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14) sur 720 pas réels de 1 minute.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) Classement IA`,
    seoHomeDescWithStats: (s) =>
      `Classement empirique de ${s.modelCount} modèles de décision IA sur ${s.stepsCount} pas de 1m : #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'Inspectez bougie par bougie les probabilités d’action, le dimensionnement, la latence API et le PnL net des modèles de décision IA System One.',
    seoMatrixDesc:
      'Comparez les modèles de décision IA System One sur Or, Argent, Bitcoin et Nasdaq-100 en cassure, range latéral et retournement vif.',
    seoMethodDesc:
      'Spécification ScalpBench v1.0 : primitives à zéro token de sortie, normalisation P0=1000, séquences miroirs anti-biais et CLI open source.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m} : #${r} (${sc}/100) Test | ScalpBench`
          : `${m} : #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `Baseline ${m} (${v}) obtient ${sc}/100 sur ScalpBench (720 pas) : rendement net ${net}, calibration ECE ${ece}.`
        : `Classé #${r} sur ${t} modèles de décision IA (${sc}/100) : ${m} (${v}) affiche ${net} net, ${ece} ECE et ${lat} de latence médiane sur 720 pas de 1m.`,
    seoVsDesc: (a, sa, b, sb) =>
      `Face-à-face ${a} (${sa}/100) vs ${b} (${sb}/100) sur 720 décisions de 1 minute : PnL net, perte max, calibration ECE et latence.`,
  },
  es: {
    ...EN_STRINGS,
    siteSubtitle: 'Benchmark secuencial de 1 minuto y calibración para modelos de decisión System One',
    inspectReplayCta: 'Ver Replay 1m',
    navLeaderboard: 'Clasificación',
    navReplay: 'Replay 1m',
    navMatrix: 'Matriz de Mercados',
    navMethodology: 'Metodología y CLI',
    filterMarket: 'Mercado:',
    filterCondition: 'Condición:',
    marketAll: 'Todos',
    marketGold: 'Oro',
    marketSilver: 'Plata',
    marketBitcoin: 'Bitcoin',
    marketNasdaq: 'Nasdaq-100',
    condAll: 'Todas',
    condBreakout: 'Ruptura',
    condRange: 'Rango lateral',
    condSpike: 'Giro brusco',
    homeH1: 'Clasificación de Modelos de Decisión System One',
    howItWorks:
      'Cada modelo opera en bucle cerrado 24 sesiones anónimas de 1 minuto (12 históricas + 12 espejo invertidas, 720 pasos) en una sola pasada, evaluado tras descontar spread real y deslizamiento por latencia.',
    learnMoreMethod: 'Metodología →',
    homeClickHint: 'Haz clic en cualquier fila para abrir la vista rápida',
    homeDirectAnswer:
      'ScalpBench evalúa 10 modelos comerciales System One en 720 decisiones secuenciales de 1 minuto sobre Oro, Plata, Bitcoin y Nasdaq-100 con episodios espejo anti-sesgo. Gemini Decision 2 lidera entre los modelos comerciales en puntuación global (87.2/100, +583.5 bps) y calibración (ECE 0.025), Gemini Decision 1 destaca en autocontrol (-47.4 bps) y TypeSafe Jev 1.14 en velocidad (577 ms).',
    colModel: 'Modelo',
    colScore: 'Puntuación',
    colMaxLoss: 'Pérdida Máx.',
    colCalib: 'Calib. ECE',
    colLatency: 'Latencia',
    colNetPnl: 'PnL Neto',
    qpDetailsBtn: 'Informe completo',
    refBaselinesHeader: 'Baselines deterministas de referencia',
    shareXBtn: 'Compartir en X',
    copyLinkBtn: 'Copiar enlace',
    copiedBtn: 'Copiado',
    compareLinkBtn: 'Comparar',
    featuredMatchupsTitle: 'Comparativas 1 contra 1',
    presetLabel: 'Destacados:',
    traitsTitle: 'Seis Rasgos Intrínsecos',
    hexTitle: 'Hexágono de Capacidades',
    traitNames: {
      judgment: 'Juicio',
      restraint: 'Templanza',
      calibration: 'Calibración',
      reflex: 'Reflejo',
      objectivity: 'Objetividad',
      efficiency: 'Eficiencia',
    },
    backToLeaderboard: 'Volver a la clasificación',
    exploreModelsTitle: 'Informes individuales por modelo',
    faqTitle: 'Preguntas frecuentes (FAQ)',
    seoHomeTitle: 'ScalpBench — Benchmark de Modelos de Decisión IA',
    seoHomeDesc:
      'Benchmark empírico de modelos de decisión IA System One (Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14) en 720 pasos reales de 1 minuto.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) Ranking IA`,
    seoHomeDescWithStats: (s) =>
      `Ranking empírico de ${s.modelCount} modelos de decisión IA en ${s.stepsCount} pasos de 1m: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'Analiza vela a vela probabilidades de acción, tamaño de posición, latencia API y PnL neto comparando modelos de decisión IA System One cara a cara.',
    seoMatrixDesc:
      'Compara modelos de decisión IA System One en Oro, Plata, Bitcoin y Nasdaq-100 bajo regímenes de ruptura, rango lateral y giro brusco.',
    seoMethodDesc:
      'Especificación técnica de ScalpBench v1.0: primitivas sin tokens de salida, normalización P0=1000, episodios espejo anti-sesgo y CLI open source.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m}: #${r} (${sc}/100) Test | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `Baseline ${m} (${v}) logra ${sc}/100 en ScalpBench (720 pasos): retorno neto ${net}, calibración ECE ${ece}.`
        : `Puesto #${r} de ${t} modelos de decisión IA (${sc}/100): ${m} (${v}) logra ${net} netos, ${ece} ECE y ${lat} de latencia mediana en 720 pasos de 1m.`,
    seoVsDesc: (a, sa, b, sb) =>
      `Comparativa directa ${a} (${sa}/100) vs ${b} (${sb}/100) en 720 pasos de 1 minuto: retorno neto, pérdida máxima, calibración ECE y latencia.`,
  },
  pt: {
    ...EN_STRINGS,
    siteSubtitle: 'Benchmark sequencial de 1 minuto e calibração para modelos de decisão System One',
    inspectReplayCta: 'Ver Replay 1m',
    navLeaderboard: 'Ranking',
    navReplay: 'Replay 1m',
    navMatrix: 'Matriz de Mercados',
    navMethodology: 'Metodologia e CLI',
    filterMarket: 'Mercado:',
    filterCondition: 'Condição:',
    marketAll: 'Todos',
    marketGold: 'Ouro',
    marketSilver: 'Prata',
    marketBitcoin: 'Bitcoin',
    marketNasdaq: 'Nasdaq-100',
    condAll: 'Todas',
    condBreakout: 'Rompimento',
    condRange: 'Lateralização',
    condSpike: 'Reversão aguda',
    homeH1: 'Ranking de Modelos de Decisão System One',
    howItWorks:
      'Cada modelo opera em malha fechada 24 sessões anônimas de 1 minuto (12 históricas + 12 espelhadas, 720 passos) em passagem única, avaliado após spread real e slippage de latência.',
    learnMoreMethod: 'Metodologia →',
    homeClickHint: 'Clique em qualquer linha para expandir a visão rápida',
    homeDirectAnswer:
      'O ScalpBench avalia 10 modelos comerciais System One em 720 decisões sequenciais de 1 minuto em Ouro, Prata, Bitcoin e Nasdaq-100 com séries espelhadas anti-viés. Gemini Decision 2 lidera entre modelos comerciais no placar geral (87.2/100, +583.5 bps) e em calibração (ECE 0.025), Gemini Decision 1 lidera em contenção de risco (-47.4 bps) e TypeSafe Jev 1.14 em velocidade (577 ms).',
    colModel: 'Modelo',
    colScore: 'Pontuação',
    colMaxLoss: 'Perda Máx.',
    colCalib: 'Calib. ECE',
    colLatency: 'Latência',
    colNetPnl: 'PnL Líquido',
    qpDetailsBtn: 'Relatório completo',
    refBaselinesHeader: 'Baselines determinísticos de referência',
    shareXBtn: 'Compartilhar no X',
    copyLinkBtn: 'Copiar link',
    copiedBtn: 'Copiado',
    compareLinkBtn: 'Comparar',
    featuredMatchupsTitle: 'Comparações Diretas (1v1)',
    presetLabel: 'Destaques:',
    traitsTitle: 'Seis Atributos Intrínsecos',
    hexTitle: 'Hexágono de Capacidades',
    traitNames: {
      judgment: 'Julgamento',
      restraint: 'Contenção',
      calibration: 'Calibração',
      reflex: 'Reflexo',
      objectivity: 'Objetividade',
      efficiency: 'Eficiência',
    },
    backToLeaderboard: 'Voltar ao ranking',
    exploreModelsTitle: 'Relatórios individuais dos modelos',
    faqTitle: 'Perguntas Frequentes (FAQ)',
    seoHomeTitle: 'ScalpBench — Benchmark de Modelos de Decisão IA',
    seoHomeDesc:
      'Benchmark empírico de modelos de decisão IA System One (Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14) em 720 passos reais de 1 minuto.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) Ranking IA`,
    seoHomeDescWithStats: (s) =>
      `Ranking empírico de ${s.modelCount} modelos de decisão IA em ${s.stepsCount} passos de 1m: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'Inspecione vela a vela probabilidades de ação, tamanho de posição, latência de API e PnL líquido comparando modelos de decisão IA System One.',
    seoMatrixDesc:
      'Compare modelos de decisão IA System One em Ouro, Prata, Bitcoin e Nasdaq-100 nos regimes de rompimento, lateralização e reversão aguda.',
    seoMethodDesc:
      'Especificação do ScalpBench v1.0: primitivas sem tokens de saída, normalização P0=1000, episódios espelhados anti-viés e CLI open source.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m}: #${r} (${sc}/100) Teste | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `Baseline ${m} (${v}) marca ${sc}/100 no ScalpBench (720 passos): retorno líquido ${net}, ECE ${ece}.`
        : `#${r} de ${t} modelos de decisão IA (${sc}/100): ${m} (${v}) entrega ${net} líquidos, ${ece} ECE e ${lat} de latência mediana em 720 passos de 1m.`,
    seoVsDesc: (a, sa, b, sb) =>
      `Comparação direta ${a} (${sa}/100) vs ${b} (${sb}/100) em 720 passos de 1 minuto: retorno líquido, perda máxima, calibração ECE e latência.`,
  },
  ru: {
    ...EN_STRINGS,
    siteSubtitle: 'Последовательный 1-минутный бенчмарк и калибровка вероятностей для моделей System One',
    inspectReplayCta: 'Открыть реплей 1м',
    navLeaderboard: 'Рейтинг',
    navReplay: 'Реплей 1м',
    navMatrix: 'Матрица рынков',
    navMethodology: 'Методология и CLI',
    filterMarket: 'Актив:',
    filterCondition: 'Режим:',
    marketAll: 'Все рынки',
    marketGold: 'Золото',
    marketSilver: 'Серебро',
    marketBitcoin: 'Биткоин',
    marketNasdaq: 'Nasdaq-100',
    condAll: 'Все режимы',
    condBreakout: 'Пробой',
    condRange: 'Флэт',
    condSpike: 'Резкий разворот',
    homeH1: 'Рейтинг моделей принятия решений System One',
    howItWorks:
      'Каждая модель торгует в замкнутом цикле 24 анонимные 1-минутные сессии (12 исторических + 12 зеркальных, 720 шагов) за один проход с учётом реального спреда и проскальзывания от задержки.',
    learnMoreMethod: 'Методология →',
    homeClickHint: 'Нажмите на строку модели для быстрого обзора 6 осей',
    homeDirectAnswer:
      'ScalpBench тестирует 10 коммерческих моделей System One на 720 последовательных 1-минутных шагах (золото, серебро, биткоин, Nasdaq-100) с зеркальными сериями против бычьего смещения. Gemini Decision 2 лидирует среди ИИ-моделей по общему баллу (87.2/100, +583.5 bps) и калибровке (ECE 0.025), Gemini Decision 1 лучший по выдержке (-47.4 bps), а TypeSafe Jev 1.14 — по скорости (577 мс).',
    colModel: 'Модель',
    colScore: 'Балл',
    colMaxLoss: 'Макс. просадка',
    colCalib: 'Калиб. ECE',
    colLatency: 'Задержка',
    colNetPnl: 'Чистый PnL',
    qpDetailsBtn: 'Полный отчёт',
    refBaselinesHeader: 'Детерминированные базовые правила (ориентир)',
    shareXBtn: 'Поделиться в X',
    copyLinkBtn: 'Копировать',
    copiedBtn: 'Скопировано',
    compareLinkBtn: 'Сравнение',
    featuredMatchupsTitle: 'Прямые сравнения моделей',
    presetLabel: 'Моменты:',
    traitsTitle: 'Шесть базовых качеств',
    hexTitle: 'Гексагон способностей',
    traitNames: {
      judgment: 'Суждение',
      restraint: 'Выдержка',
      calibration: 'Калибровка',
      reflex: 'Рефлекс',
      objectivity: 'Объективность',
      efficiency: 'Эффективность',
    },
    backToLeaderboard: 'Назад к рейтингу',
    exploreModelsTitle: 'Индивидуальные отчёты по моделям',
    faqTitle: 'Часто задаваемые вопросы (FAQ)',
    seoHomeTitle: 'ScalpBench — Бенчмарк ИИ-моделей принятия решений',
    seoHomeDesc:
      'Эмпирический бенчмарк ИИ-моделей System One (Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna, Jev 1.14) на 720 реальных 1-минутных шагах с зеркальной проверкой.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) Рейтинг ИИ`,
    seoHomeDescWithStats: (s) =>
      `Рейтинг ${s.modelCount} ИИ-моделей принятия решений на ${s.stepsCount} шагах 1м: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'Сравните по каждой 1-минутной свече вероятности действий, размер позиции, задержку API и чистый PnL моделей принятия решений System One.',
    seoMatrixDesc:
      'Сравнение ИИ-моделей System One на золоте, серебре, биткоине и Nasdaq-100 в режимах пробоя, флэта и резкого разворота.',
    seoMethodDesc:
      'Спецификация ScalpBench v1.0: примитивы без генерации токенов, нормализация P0=1000, зеркальные серии против смещения и open-source CLI.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m}: #${r} (${sc}/100) Тест | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `Бейзлайн ${m} (${v}) набрал ${sc}/100 в ScalpBench (720 шагов): чистый PnL ${net}, ECE ${ece}.`
        : `#${r} из ${t} ИИ-моделей решений (${sc}/100): ${m} (${v}) показала ${net} PnL, ${ece} ECE и задержку ${lat} на 720 шагах 1м.`,
    seoVsDesc: (a, sa, b, sb) =>
      `Прямое сравнение ${a} (${sa}/100) и ${b} (${sb}/100) на 720 шагах 1м: чистый доход, макс. просадка, калибровка ECE и задержка.`,
  },
  ar: {
    ...EN_STRINGS,
    siteSubtitle: 'معيار التقييم المتسلسل (دقيقة واحدة) ومعايرة الاحتمالات لنماذج القرار System One',
    inspectReplayCta: 'استعراض الإعادة 1د',
    navLeaderboard: 'لوحة الصدارة',
    navReplay: 'إعادة التداول 1د',
    navMatrix: 'مصفوفة الأسواق',
    navMethodology: 'المنهجية و CLI',
    filterMarket: 'السوق:',
    filterCondition: 'النمط:',
    marketAll: 'كل الأسواق',
    marketGold: 'الذهب',
    marketSilver: 'الفضة',
    marketBitcoin: 'بيتكوين',
    marketNasdaq: 'ناسداك 100',
    condAll: 'كل الأنماط',
    condBreakout: 'اختراق سعري',
    condRange: 'تذبذب عرضي',
    condSpike: 'انعكاس حاد',
    homeH1: 'لوحة صدارة نماذج القرار System One',
    howItWorks:
      'يتداول كل نموذج في حلقة مغلقة عبر 24 جلسة مغفلة الهوية لمدة دقيقة (12 تاريخية + 12 معكوسة، 720 خطوة) بتمريرة واحدة، ويُقيّم بعد خصم الفارق السعري وانزلاق الاستجابة.',
    learnMoreMethod: 'المنهجية ←',
    homeClickHint: 'انقر على أي صف لعرض الملخص السداسي السريع',
    homeDirectAnswer:
      'يقيّم معيار ScalpBench عشرة نماذج قرار تجارية عبر 720 خطوة تداول متسلسلة لمدة دقيقة واحدة على الذهب والفضة وبيتكوين وناسداك 100 مع جلسات معكوسة لكشف التحيز. يتصدر Gemini Decision 2 النماذج التجارية إجمالاً (87.2/100، +583.5 نقطة أساس) وفي دقة المعايرة (0.025 ECE)، ويتفوق Gemini Decision 1 في الانضباط (-47.4 نقطة أساس)، وTypeSafe Jev 1.14 في سرعة الاستجابة (577 مللي ثانية).',
    colModel: 'النموذج',
    colScore: 'النتيجة',
    colMaxLoss: 'أقصى تراجع',
    colCalib: 'خطأ المعايرة',
    colLatency: 'الاستجابة',
    colNetPnl: 'صافي العائد',
    qpDetailsBtn: 'التقرير الكامل',
    refBaselinesHeader: 'القواعد المرجعية الحتمية (للمقارنة)',
    shareXBtn: 'مشاركة على X',
    copyLinkBtn: 'نسخ الرابط',
    copiedBtn: 'تم النسخ',
    compareLinkBtn: 'صفحة المقارنة',
    featuredMatchupsTitle: 'مقارنات مباشرة بين النماذج',
    presetLabel: 'لقطات مختارة:',
    traitsTitle: 'السمات الجوهرية الست',
    hexTitle: 'سداسي القدرات',
    traitNames: {
      judgment: 'البصيرة',
      restraint: 'الانضباط',
      calibration: 'المعايرة',
      reflex: 'السرعة',
      objectivity: 'الموضوعية',
      efficiency: 'الكفاءة',
    },
    backToLeaderboard: 'العودة إلى التصنيف',
    exploreModelsTitle: 'تقارير التقييم المفصلة لكل نموذج',
    faqTitle: 'الأسئلة الشائعة (FAQ)',
    seoHomeTitle: 'ScalpBench — معيار تقييم نماذج القرار للذكاء الاصطناعي',
    seoHomeDesc:
      'معيار تجريبي يقيّم نماذج القرار System One (Gemini Decision 2 وLiquid d1.2 وLiquid d1.3 وGPT-6 Luna وJev 1.14) عبر 720 خطوة تداول حقيقية لمدة دقيقة واحدة.',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) تصنيف AI`,
    seoHomeDescWithStats: (s) =>
      `تصنيف تجريبي لـ ${s.modelCount} نماذج قرار ذكاء اصطناعي عبر ${s.stepsCount} خطوة دقيقة واحدة: #1 ${s.leaderName} (${s.leaderScore}/100، ${s.leaderNet}، ECE ${s.leaderEce})، #2 ${s.runnerUpName} (${s.runnerUpScore})، #3 ${s.thirdName} (${s.thirdScore}).`,
    seoReplayDesc:
      'قارن شمعة بشمعة احتمالات القرار وحجم المركز وزمن الاستجابة وصافي العائد بين نماذج القرار System One وجهاً لوجه.',
    seoMatrixDesc:
      'قارن أداء نماذج القرار System One عبر الذهب والفضة وبيتكوين وناسداك 100 في حالات الاختراق والتذبذب العرضي والانعكاس الحاد.',
    seoMethodDesc:
      'المواصفة التقنية لمعيار ScalpBench v1.0: بدائيات بدون رموز إخراج، تطبيع P0=1000، جلسات معكوسة لمنع التحيز وأداة CLI مفتوحة المصدر.',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `تقييم ${m}: #${r} (${sc}/100) | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `قاعدة مرجعية ${m} (${v}) حققت ${sc}/100 في ScalpBench (720 خطوة): صافي العائد ${net}، خطأ المعايرة ${ece}.`
        : `المرتبة #${r} من ${t} نماذج قرار AI (${sc}/100): حقق ${m} (${v}) صافي عائد ${net}، خطأ معايرة ${ece}، وزمن استجابة ${lat} عبر 720 خطوة.`,
    seoVsDesc: (a, sa, b, sb) =>
      `مقارنة مباشرة بين ${a} (${sa}/100) و${b} (${sb}/100) عبر 720 خطوة دقيقة واحدة: صافي العائد، أقصى تراجع، المعايرة ECE والسرعة.`,
  },
  hi: {
    ...EN_STRINGS,
    siteSubtitle: 'System One निर्णय मॉडलों के लिए 1-मिनट क्रमिक निर्णय और कैलिब्रेशन बेंचमार्क',
    inspectReplayCta: '1m रीप्ले देखें',
    navLeaderboard: 'लीडरबोर्ड',
    navReplay: '1m ट्रेड रीप्ले',
    navMatrix: 'मार्केट मैट्रिक्स',
    navMethodology: 'कार्यप्रणाली और CLI',
    filterMarket: 'बाज़ार:',
    filterCondition: 'स्थिति:',
    marketAll: 'सभी बाज़ार',
    marketGold: 'सोना',
    marketSilver: 'चांदी',
    marketBitcoin: 'बिटकॉइन',
    marketNasdaq: 'नैस्डैक-100',
    condAll: 'सभी स्थितियाँ',
    condBreakout: 'ब्रेकआउट',
    condRange: 'रेंज चॉप',
    condSpike: 'तीव्र रिवर्सल',
    homeH1: 'System One निर्णय मॉडल लीडरबोर्ड',
    howItWorks:
      'प्रत्येक मॉडल 24 अनाम 1-मिनट सत्रों (12 ऐतिहासिक + 12 उलटे मिरर, कुल 720 चरण) में सिंगल-पास पोज़िशन और प्रायिकता आउटपुट करता है, जिसका मूल्यांकन वास्तविक स्प्रेड और लेटेंसी स्लिपेज के बाद होता है।',
    learnMoreMethod: 'कार्यप्रणाली →',
    homeClickHint: 'त्वरित 6-अक्षीय दृश्य के लिए किसी भी पंक्ति पर क्लिक करें',
    homeDirectAnswer:
      'ScalpBench सोना, चांदी, बिटकॉइन और नैस्डैक-100 के 720 क्रमिक 1-मिनट निर्णयों पर 10 व्यावसायिक System One AI मॉडलों का परीक्षण करता है। व्यावसायिक मॉडलों में Gemini Decision 2 समग्र स्कोर (87.2/100, +583.5 bps) और कैलिब्रेशन (0.025 ECE) दोनों में शीर्ष पर है, Gemini Decision 1 जोखिम नियंत्रण में अग्रणी है (-47.4 bps), और TypeSafe Jev 1.14 सबसे तेज़ है (577 ms)।',
    colModel: 'मॉडल',
    colScore: 'स्कोर',
    colMaxLoss: 'अधिकतम हानि',
    colCalib: 'कैलिब. ECE',
    colLatency: 'लेटेंसी',
    colNetPnl: 'शुद्ध PnL',
    qpDetailsBtn: 'पूरी रिपोर्ट',
    refBaselinesHeader: 'संदर्भ नियम बेसलाइन (तुलना हेतु)',
    shareXBtn: 'X पर साझा करें',
    copyLinkBtn: 'लिंक कॉपी करें',
    copiedBtn: 'कॉपी हो गया',
    compareLinkBtn: 'तुलना पृष्ठ',
    featuredMatchupsTitle: 'मॉडल आमने-सामने तुलना',
    presetLabel: 'चयनित रीप्ले:',
    traitsTitle: 'छह आंतरिक गुण',
    hexTitle: '6-अक्षीय क्षमता षट्भुज',
    traitNames: {
      judgment: 'निर्णय क्षमता',
      restraint: 'संयम',
      calibration: 'कैलिब्रेशन',
      reflex: 'प्रतिक्रिया गति',
      objectivity: 'निष्पक्षता',
      efficiency: 'दक्षता',
    },
    backToLeaderboard: 'लीडरबोर्ड पर वापस जाएँ',
    exploreModelsTitle: 'प्रत्येक मॉडल की विस्तृत बेंचमार्क रिपोर्ट',
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न (FAQ)',
    seoHomeTitle: 'ScalpBench — AI निर्णय मॉडल बेंचमार्क लीडरबोर्ड',
    seoHomeDesc:
      'सोना, चांदी, बिटकॉइन और नैस्डैक-100 के 720 वास्तविक 1-मिनट चरणों पर Gemini Decision 2, Liquid d1.2, Liquid d1.3, GPT-6 Luna और Jev 1.14 का अनुभवजन्य मूल्यांकन।',
    seoHomeTitleWithStats: (s) => `ScalpBench — #1 ${s.leaderName} (${s.leaderScore}) AI रैंकिंग`,
    seoHomeDescWithStats: (s) =>
      `${s.stepsCount} 1-मिनट चरणों में ${s.modelCount} AI निर्णय मॉडलों की लाइव रैंकिंग: #1 ${s.leaderName} (${s.leaderScore}/100, ${s.leaderNet}, ECE ${s.leaderEce}), #2 ${s.runnerUpName} (${s.runnerUpScore}), #3 ${s.thirdName} (${s.thirdScore})।`,
    seoReplayDesc:
      '1-मिनट कैंडलस्टिक पर System One AI निर्णय मॉडलों की एक्शन प्रायिकता, API लेटेंसी और शुद्ध PnL की सीधी तुलना देखें।',
    seoMatrixDesc:
      'ब्रेकआउट, रेंज चॉप और तीव्र रिवर्सल में सोना, चांदी, बिटकॉइन व नैस्डैक-100 पर System One AI मॉडलों का प्रदर्शन तुलना करें।',
    seoMethodDesc:
      'ScalpBench v1.0 तकनीकी विनिर्देश: ज़ीरो आउटपुट-टोकन प्रिमिटिव, P0=1000 मूल्य मानकीकरण, मिरर एंटी-बायस परीक्षण और ओपन-सोर्स CLI।',
    seoModelTitle: (m, sc, r, isBaseline) =>
      isBaseline
        ? `${m} (${sc}/100) | ScalpBench`
        : m.length <= 18
          ? `${m}: #${r} (${sc}/100) स्कोर | ScalpBench`
          : `${m}: #${r} (${sc}/100) | ScalpBench`,
    seoModelDesc: (m, v, sc, r, t, net, ece, lat, isBaseline) =>
      isBaseline
        ? `नियम बेसलाइन ${m} (${v}) ने ScalpBench के 720 चरणों में ${sc}/100 अंक प्राप्त किए: शुद्ध रिटर्न ${net}, ECE ${ece}।`
        : `${t} AI निर्णय मॉडलों में रैंक #${r} (${sc}/100): ${m} (${v}) ने 720 1m चरणों में ${net} शुद्ध रिटर्न, ${ece} ECE और ${lat} औसत लेटेंसी दर्ज की।`,
    seoVsDesc: (a, sa, b, sb) =>
      `720 1-मिनट चरणों में ${a} (${sa}/100) बनाम ${b} (${sb}/100) की तुलना: शुद्ध रिटर्न, अधिकतम हानि, ECE कैलिब्रेशन और लेटेंसी।`,
  },
};
