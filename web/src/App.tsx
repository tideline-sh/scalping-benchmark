import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  ExternalLink,
  Globe,
  Grid3X3,
  Play,
} from 'lucide-react';
import { LeaderboardPayload } from './types';
import { computeTraitProfile } from './grades';
import {
  buildLocalizedPath,
  clampSeoTitle,
  LOCALE_MAP,
  LocaleCode,
  LOCALES,
  recordExplicitLocaleChoice,
  stripLocaleFromPathname,
  UI_DICTIONARY,
} from './i18n';
import { FEATURED_VS_PAIRS, parseVsSlug } from './comparisons';
import { trackEvent, trackPageView } from './analytics';
import { LeaderboardView } from './components/LeaderboardView';
import { ModelDetailView } from './components/ModelDetailView';
import { ModelCompareView } from './components/ModelCompareView';
import { TradeReplayView } from './components/TradeReplayView';
import { RegimeMatrixView } from './components/RegimeMatrixView';
import { MethodologyView } from './components/MethodologyView';

type ActiveTab =
  | 'leaderboard'
  | 'model_detail'
  | 'model_compare'
  | 'replay'
  | 'matrix'
  | 'methodology';

const TAB_SUBPATHS: Record<
  Exclude<ActiveTab, 'model_detail' | 'model_compare'>,
  string
> = {
  leaderboard: '/',
  replay: '/replay',
  matrix: '/matrix',
  methodology: '/methodology',
};

function parseRouteFromLocation(): {
  locale: LocaleCode;
  tab: ActiveTab;
  modelSlug?: string;
  vsSlug?: string;
  model?: string;
  modelB?: string;
  episode?: string;
} {
  const { locale, subPath } = stripLocaleFromPathname(window.location.pathname);

  const rawHash = window.location.hash.replace('#', '').trim();
  if (rawHash === 'replay' || rawHash === 'matrix' || rawHash === 'methodology') {
    const cleanTarget = buildLocalizedPath(locale, `/${rawHash}`);
    window.history.replaceState(null, '', cleanTarget);
    return { locale, tab: rawHash };
  }

  const params = new URLSearchParams(window.location.search);
  const model = params.get('model') || undefined;
  const modelB = params.get('vs') || params.get('modelB') || undefined;
  const episode = params.get('episode') || undefined;

  if (subPath.startsWith('/models/')) {
    const slug = decodeURIComponent(subPath.slice('/models/'.length)).replace(/\/+$/, '');
    if (slug) {
      return { locale, tab: 'model_detail', modelSlug: slug };
    }
  }
  if (subPath.startsWith('/vs/')) {
    const slug = decodeURIComponent(subPath.slice('/vs/'.length)).replace(/\/+$/, '');
    if (slug) {
      return { locale, tab: 'model_compare', vsSlug: slug };
    }
  }
  if (subPath === '/replay') return { locale, tab: 'replay', model, modelB, episode };
  if (subPath === '/matrix') return { locale, tab: 'matrix' };
  if (subPath === '/methodology') return { locale, tab: 'methodology' };
  return { locale, tab: 'leaderboard' };
}

export const App: React.FC = () => {
  const initialRoute = parseRouteFromLocation();
  const [locale, setLocale] = useState<LocaleCode>(initialRoute.locale);
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [detailModelId, setDetailModelId] = useState<string>(initialRoute.modelSlug || '');
  const [compareSlug, setCompareSlug] = useState<string>(
    initialRoute.vsSlug || FEATURED_VS_PAIRS[0].slug
  );
  const [replayTargetModel, setReplayTargetModel] = useState<string | undefined>(
    initialRoute.model
  );
  const [replayTargetModelB, setReplayTargetModelB] = useState<string | undefined>(
    initialRoute.modelB
  );
  const [replayTargetEpisode, setReplayTargetEpisode] = useState<string | undefined>(
    initialRoute.episode
  );
  const [langMenuOpen, setLangMenuOpen] = useState<boolean>(false);
  const langWrapRef = useRef<HTMLDivElement | null>(null);

  const t = UI_DICTIONARY[locale];
  const localeConfig = LOCALE_MAP[locale];

  useEffect(() => {
    if (!langMenuOpen) return;
    const onDocDown = (ev: MouseEvent) => {
      if (langWrapRef.current && !langWrapRef.current.contains(ev.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [langMenuOpen]);

  useEffect(() => {
    document.documentElement.lang = localeConfig.htmlLang;
    document.documentElement.dir = localeConfig.dir;
  }, [localeConfig]);

  useEffect(() => {
    fetch('/data/leaderboard.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload: LeaderboardPayload) => {
        setData(payload);
        if (payload.contenders.length > 0) {
          const firstDecision =
            payload.contenders.find((c) => c.id === 'google-gemini-decision-2') ||
            payload.contenders.find((c) => c.family === 'decision_model') ||
            payload.contenders[0];
          setDetailModelId((prev) => prev || firstDecision.id);
        }
      })
      .catch((err) => {
        setError(`Failed to load benchmark leaderboard artifact: ${String(err)}`);
      });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setLocale(parsed.locale);
      setActiveTab(parsed.tab);
      if (parsed.modelSlug) setDetailModelId(parsed.modelSlug);
      if (parsed.vsSlug) setCompareSlug(parsed.vsSlug);
      if (parsed.model) setReplayTargetModel(parsed.model);
      if (parsed.modelB) setReplayTargetModelB(parsed.modelB);
      if (parsed.episode) setReplayTargetEpisode(parsed.episode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let title = clampSeoTitle(t.seoHomeTitle);
    let description = t.seoHomeDesc;
    let subPath = '/';
    let ogImg = 'https://scalpbench.org/og-image.png';

    const rankedAll = data
      ? data.contenders
          .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall, 24) }))
          .sort((a, b) => b.profile.overallScore - a.profile.overallScore)
      : [];
    const decisionRanked = rankedAll.filter((r) => r.contender.family === 'decision_model');

    if (activeTab === 'leaderboard' && data && decisionRanked.length >= 3) {
      const top1 = decisionRanked[0];
      const top2 = decisionRanked[1];
      const top3 = decisionRanked[2];
      const homeStats = {
        modelCount: decisionRanked.length,
        stepsCount: data.protocol.decisions_per_model,
        leaderName: top1.contender.display_name,
        leaderScore: top1.profile.overallScore.toFixed(1),
        leaderNet: `${top1.contender.overall.net_pnl_bps >= 0 ? '+' : ''}${top1.contender.overall.net_pnl_bps.toFixed(1)} bps`,
        leaderEce: top1.contender.overall.ece.toFixed(3),
        runnerUpName: top2.contender.display_name,
        runnerUpScore: top2.profile.overallScore.toFixed(1),
        thirdName: top3.contender.display_name,
        thirdScore: top3.profile.overallScore.toFixed(1),
      };
      title = clampSeoTitle(t.seoHomeTitleWithStats(homeStats));
      description = t.seoHomeDescWithStats(homeStats);
    } else if (activeTab === 'model_detail' && data) {
      const found =
        data.contenders.find((c) => c.id === detailModelId) || data.contenders[0];
      if (found) {
        const prof = computeTraitProfile(found, found.overall, 24);
        const isBaseline = found.family === 'quant_baseline';
        const aiIdx = decisionRanked.findIndex((d) => d.contender.id === found.id);
        const allIdx = rankedAll.findIndex((d) => d.contender.id === found.id);
        const dispRank = aiIdx >= 0 ? aiIdx + 1 : allIdx + 1;
        const dispTotal = aiIdx >= 0 ? decisionRanked.length : rankedAll.length;
        const netStr = `${found.overall.net_pnl_bps >= 0 ? '+' : ''}${found.overall.net_pnl_bps.toFixed(1)} bps`;
        const latStr = isBaseline
          ? '-'
          : `${found.overall.latency_p50_ms.toFixed(0)} ms`;
        title = clampSeoTitle(
          t.seoModelTitle(found.display_name, prof.overallScore.toFixed(1), dispRank, isBaseline)
        );
        description = t.seoModelDesc(
          found.display_name,
          found.vendor,
          prof.overallScore.toFixed(1),
          dispRank,
          dispTotal,
          netStr,
          found.overall.ece.toFixed(3),
          latStr,
          isBaseline
        );
        subPath = `/models/${found.id}`;
        ogImg = `https://scalpbench.org/og/models/${found.id}.png`;
      }
    } else if (activeTab === 'model_compare' && data) {
      const parsed = parseVsSlug(compareSlug, data.contenders);
      const ca =
        data.contenders.find((c) => c.id === parsed?.modelA) || data.contenders[0];
      const cb =
        data.contenders.find((c) => c.id === parsed?.modelB && c.id !== ca.id) ||
        data.contenders[1];
      if (ca && cb) {
        const pa = computeTraitProfile(ca, ca.overall, 24);
        const pb = computeTraitProfile(cb, cb.overall, 24);
        title = clampSeoTitle(t.seoVsTitle(ca.display_name, cb.display_name));
        description = t.seoVsDesc(
          ca.display_name,
          pa.overallScore.toFixed(1),
          cb.display_name,
          pb.overallScore.toFixed(1)
        );
        subPath = `/vs/${compareSlug}`;
        ogImg = `https://scalpbench.org/og/models/${ca.id}.png`;
      }
    } else if (activeTab === 'replay') {
      title = clampSeoTitle(t.seoReplayTitle);
      description = t.seoReplayDesc;
      subPath = '/replay';
    } else if (activeTab === 'matrix') {
      title = clampSeoTitle(t.seoMatrixTitle);
      description = t.seoMatrixDesc;
      subPath = '/matrix';
    } else if (activeTab === 'methodology') {
      title = clampSeoTitle(t.seoMethodTitle);
      description = t.seoMethodDesc;
      subPath = '/methodology';
    }

    const localizedPath = buildLocalizedPath(locale, subPath);
    const canonical = `https://scalpbench.org${localizedPath}`;

    document.title = title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', description);
    const canonEl = document.querySelector('link[rel="canonical"]');
    if (canonEl) canonEl.setAttribute('href', canonical);
    const ogLocEl = document.querySelector('meta[property="og:locale"]');
    if (ogLocEl) ogLocEl.setAttribute('content', localeConfig.ogLocale);
    const ogImgEl = document.querySelector('meta[property="og:image"]');
    if (ogImgEl) ogImgEl.setAttribute('content', ogImg);

    trackPageView(window.location.pathname + window.location.search, title, locale);
  }, [activeTab, detailModelId, compareSlug, data, locale, t, localeConfig]);

  const getCurrentSubPath = (): string => {
    if (activeTab === 'model_detail' && detailModelId) {
      return `/models/${encodeURIComponent(detailModelId)}`;
    }
    if (activeTab === 'model_compare' && compareSlug) {
      return `/vs/${encodeURIComponent(compareSlug)}`;
    }
    if (activeTab === 'model_detail' || activeTab === 'model_compare') {
      return '/';
    }
    return TAB_SUBPATHS[activeTab];
  };

  const handleSwitchLocale = (nextLocale: LocaleCode) => {
    setLangMenuOpen(false);
    recordExplicitLocaleChoice(nextLocale);
    setLocale(nextLocale);
    const targetPath = buildLocalizedPath(nextLocale, getCurrentSubPath());
    const targetUrl = targetPath + window.location.search;
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    trackEvent('switch_locale', { locale: nextLocale });
  };

  const navigateTo = (
    tab: Exclude<ActiveTab, 'model_detail' | 'model_compare'>,
    query?: { model?: string; modelB?: string; episode?: string },
    e?: React.MouseEvent
  ) => {
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
    }
    setActiveTab(tab);
    const base = buildLocalizedPath(locale, TAB_SUBPATHS[tab]);
    const sp = new URLSearchParams();
    if (tab === 'replay') {
      if (query?.model) sp.set('model', query.model);
      if (query?.modelB) sp.set('vs', query.modelB);
      if (query?.episode) sp.set('episode', query.episode);
    }
    const qs = sp.toString();
    const targetUrl = qs ? `${base}?${qs}` : base;
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    window.scrollTo({ top: 0 });
  };

  const navigateToModelDetail = (modelId: string, e?: React.MouseEvent) => {
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
    }
    setDetailModelId(modelId);
    setActiveTab('model_detail');
    const targetUrl = buildLocalizedPath(locale, `/models/${encodeURIComponent(modelId)}`);
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    trackEvent('open_model_detail', { model_id: modelId, locale });
    window.scrollTo({ top: 0 });
  };

  const navigateToCompare = (slug: string, e?: React.MouseEvent) => {
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
    }
    setCompareSlug(slug);
    setActiveTab('model_compare');
    const targetUrl = buildLocalizedPath(locale, `/vs/${encodeURIComponent(slug)}`);
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    trackEvent('open_model_compare', { vs_slug: slug, locale });
    window.scrollTo({ top: 0 });
  };

  const handleJumpToReplay = (modelId: string, episodeId?: string, modelB?: string) => {
    setReplayTargetModel(modelId);
    if (modelB) {
      setReplayTargetModelB(modelB);
    }
    if (episodeId) {
      setReplayTargetEpisode(episodeId);
    }
    trackEvent('open_trade_replay', {
      model_id: modelId,
      model_b: modelB || 'default',
      episode_id: episodeId || 'default',
      locale,
    });
    navigateTo('replay', {
      model: modelId,
      modelB: modelB || replayTargetModelB,
      episode: episodeId || replayTargetEpisode,
    });
  };

  const homeHref = buildLocalizedPath(locale, '/');
  const replayHref = buildLocalizedPath(locale, '/replay');
  const matrixHref = buildLocalizedPath(locale, '/matrix');
  const methodHref = buildLocalizedPath(locale, '/methodology');

  return (
    <div>
      {/* Committed Prussian-Slate Top Command Bar */}
      <header className="command-shell">
        <div className="shell-inner">
          <div className="shell-top-row">
            <div className="brand-cluster">
              <a
                href={homeHref}
                onClick={(e) => navigateTo('leaderboard', undefined, e)}
                aria-label="ScalpBench Home"
                style={{ display: 'inline-flex', textDecoration: 'none' }}
              >
                <svg
                  className="brand-mark"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="sb-nav-steel"
                      gradientUnits="userSpaceOnUse"
                      x1="6"
                      y1="46"
                      x2="58"
                      y2="18"
                    >
                      <stop stopColor="#658492" />
                      <stop offset="0.37" stopColor="#94B5C1" />
                      <stop offset="0.64" stopColor="#577788" />
                      <stop offset="1" stopColor="#C1D2D6" />
                    </linearGradient>
                  </defs>
                  <rect
                    width="64"
                    height="64"
                    rx="10"
                    fill="#182732"
                    stroke="#334B5E"
                    strokeWidth="2"
                  />
                  <path fill="#14B87A" d="M22 15H32.9V7H35.1V15H46V21.9L22 34.7Z" />
                  <path fill="#E04F38" d="M18 42.1L42 29.3V49H31.1V57H28.9V49H18Z" />
                  <path fill="#86E5BF" d="M22 33.65L46 20.85V21.9L22 34.7Z" />
                  <path fill="#F4907E" d="M18 42.1L42 29.3V30.1L18 42.9Z" />
                  <path
                    fill="url(#sb-nav-steel)"
                    d="M6 46.4C20.1 36.1 42 24.1 58 17.6C43.7 27.95 21.9 39.8 6 46.4Z"
                  />
                  <path
                    fill="#F6F5F0"
                    d="M6 46.4C20.1 36.1 42 24.1 58 17.6C43.4 26.05 21.1 38.85 6 46.4Z"
                  />
                </svg>
              </a>

              <div className="brand-title-wrap">
                <div className="brand-heading">
                  <a
                    href={homeHref}
                    onClick={(e) => navigateTo('leaderboard', undefined, e)}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    ScalpBench
                  </a>
                  <span className="version-stamp">v{data?.version || '1.0'}</span>
                </div>
                <p className="brand-subtitle">{t.siteSubtitle}</p>
              </div>
            </div>

            <div className="shell-actions">
              <div className="lang-dropdown" ref={langWrapRef}>
                <button
                  type="button"
                  className="btn-shell-ghost lang-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={langMenuOpen}
                  aria-label="Language"
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                >
                  <Globe size={14} strokeWidth={1.9} aria-hidden="true" />
                  <span>{localeConfig.nativeName}</span>
                  <ChevronDown
                    size={13}
                    strokeWidth={2}
                    className={`lang-chevron ${langMenuOpen ? 'is-open' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {langMenuOpen && (
                  <div className="lang-menu" role="listbox" aria-label="Language">
                    {LOCALES.map((loc) => {
                      const active = loc.code === locale;
                      return (
                        <button
                          key={loc.code}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={`lang-option ${active ? 'is-active' : ''}`}
                          onClick={() => handleSwitchLocale(loc.code)}
                        >
                          <span>{loc.nativeName}</span>
                          {active && <Check size={13} strokeWidth={2.3} aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <a
                id="primary-replay-cta"
                href={replayHref}
                className="btn-primary-action"
                style={{ textDecoration: 'none' }}
                onClick={(e) => navigateTo('replay', undefined, e)}
              >
                <Play size={14} strokeWidth={2.2} />
                {t.inspectReplayCta}
              </a>
              <a
                href="https://github.com/tideline-sh/scalping-benchmark"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-shell-ghost"
              >
                GitHub
                <ExternalLink size={13} strokeWidth={1.9} />
              </a>
            </div>
          </div>

          <div className="shell-bottom-row">
            <nav className="nav-tabs" aria-label="Benchmark workbench sections">
              <a
                href={homeHref}
                aria-current={
                  activeTab === 'leaderboard' ||
                  activeTab === 'model_detail' ||
                  activeTab === 'model_compare'
                    ? 'page'
                    : undefined
                }
                className="nav-tab"
                onClick={(e) => navigateTo('leaderboard', undefined, e)}
              >
                <BarChart3 size={15} strokeWidth={1.9} />
                {t.navLeaderboard}
              </a>
              <a
                href={replayHref}
                aria-current={activeTab === 'replay' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('replay', undefined, e)}
              >
                <Activity size={15} strokeWidth={1.9} />
                {t.navReplay}
              </a>
              <a
                href={matrixHref}
                aria-current={activeTab === 'matrix' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('matrix', undefined, e)}
              >
                <Grid3X3 size={15} strokeWidth={1.9} />
                {t.navMatrix}
              </a>
              <a
                href={methodHref}
                aria-current={activeTab === 'methodology' ? 'page' : undefined}
                className="nav-tab"
                onClick={(e) => navigateTo('methodology', undefined, e)}
              >
                <BookOpen size={15} strokeWidth={1.9} />
                {t.navMethodology}
              </a>
            </nav>

            <div className="spec-stub-row" aria-label="Benchmark protocol summary">
              <div className="spec-cell">
                <span className="spec-cell-label">{t.specMarkets}</span>
                <span className="spec-cell-val num">XAU · XAG · BTC · NQ</span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">{t.specSuite}</span>
                <span className="spec-cell-val num">
                  {data ? `${data.protocol.total_episodes} Eps (12+12M)` : '24 Eps (12+12M)'}
                </span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">{t.specCalls}</span>
                <span className="spec-cell-val num">
                  {data ? `${data.protocol.decisions_per_model} Closed-Loop` : '720 Closed-Loop'}
                </span>
              </div>
              <div className="spec-cell">
                <span className="spec-cell-label">{t.specPrimitives}</span>
                <span className="spec-cell-val num">choice · score · noul</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Working Surface */}
      <main className="workbench-main">
        {error && (
          <div className="plate" style={{ padding: '24px', color: 'var(--alpha-neg)' }}>
            <strong>Data Load Error:</strong> {error}
          </div>
        )}

        {!data && !error && (
          <div
            className="plate"
            style={{ padding: '36px', textAlign: 'center', color: 'var(--ink-muted)' }}
          >
            Loading empirical benchmark records...
          </div>
        )}

        {data && activeTab === 'leaderboard' && (
          <LeaderboardView
            data={data}
            locale={locale}
            onOpenModelDetail={navigateToModelDetail}
            onOpenCompare={navigateToCompare}
            onJumpToReplay={handleJumpToReplay}
            onOpenMethodology={(e) => navigateTo('methodology', undefined, e)}
          />
        )}

        {data && activeTab === 'model_detail' && (
          <ModelDetailView
            data={data}
            locale={locale}
            modelId={detailModelId}
            onNavigateHome={(e) => navigateTo('leaderboard', undefined, e)}
            onSelectModelPage={navigateToModelDetail}
            onOpenCompare={navigateToCompare}
            onJumpToReplay={handleJumpToReplay}
          />
        )}

        {data && activeTab === 'model_compare' && (
          <ModelCompareView
            data={data}
            locale={locale}
            vsSlug={compareSlug}
            onNavigateHome={(e) => navigateTo('leaderboard', undefined, e)}
            onOpenModelDetail={navigateToModelDetail}
            onOpenCompare={navigateToCompare}
            onJumpToReplay={handleJumpToReplay}
          />
        )}

        {data && activeTab === 'replay' && (
          <TradeReplayView
            leaderboard={data}
            locale={locale}
            initialModelA={replayTargetModel}
            initialModelB={replayTargetModelB}
            initialEpisodeId={replayTargetEpisode}
            onOpenModelDetail={navigateToModelDetail}
          />
        )}

        {data && activeTab === 'matrix' && (
          <RegimeMatrixView
            data={data}
            locale={locale}
            onOpenModelDetail={navigateToModelDetail}
            onJumpToReplay={handleJumpToReplay}
          />
        )}

        {data && activeTab === 'methodology' && (
          <MethodologyView
            data={data}
            locale={locale}
            onOpenModelDetail={navigateToModelDetail}
          />
        )}
      </main>

      <footer className="site-footer">
        <div>
          <strong>ScalpBench v{data?.version || '1.0.0'}</strong> ·{' '}
          <a href={homeHref} onClick={(e) => navigateTo('leaderboard', undefined, e)}>
            {t.navLeaderboard}
          </a>{' '}
          ·{' '}
          <a href={replayHref} onClick={(e) => navigateTo('replay', undefined, e)}>
            {t.navReplay}
          </a>{' '}
          ·{' '}
          <a href={matrixHref} onClick={(e) => navigateTo('matrix', undefined, e)}>
            {t.navMatrix}
          </a>{' '}
          ·{' '}
          <a href={methodHref} onClick={(e) => navigateTo('methodology', undefined, e)}>
            {t.navMethodology}
          </a>{' '}
          ·{' '}
          <a
            href="https://github.com/tideline-sh/scalping-benchmark"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>{' '}
          · <a href="/llms.txt">llms.txt</a> · <a href="/llms-full.txt">llms-full.txt</a> ·{' '}
          <a href="/data/leaderboard.json">JSON</a>
        </div>
        <div>
          Seed: <span className="num">{data?.seed || 20261206}</span> · Updated:{' '}
          <span className="num">
            {data?.generated_at ? data.generated_at.slice(0, 10) : '2026-12-06'}
          </span>{' '}
          · {t.footerDisclaimer}
        </div>
      </footer>
    </div>
  );
};
