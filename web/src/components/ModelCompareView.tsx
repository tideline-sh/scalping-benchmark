import React, { useMemo } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { ContenderEntry, LeaderboardPayload } from '../types';
import { computeTraitProfile, TRAIT_AXES } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { buildVsSlug, FEATURED_VS_PAIRS, parseVsSlug } from '../comparisons';
import { HexRadar } from './HexRadar';
import { CalibrationPlot } from './CalibrationPlot';
import { TraitIcon } from './TraitIcon';
import { AssetIcon } from './AssetIcon';
import { ConditionIcon } from './ConditionIcon';
import { VendorIcon } from './VendorIcon';
import { ShareBar } from './ShareBar';

interface ModelCompareViewProps {
  data: LeaderboardPayload;
  locale: LocaleCode;
  vsSlug: string;
  onNavigateHome: (e?: React.MouseEvent) => void;
  onOpenModelDetail: (id: string, e?: React.MouseEvent) => void;
  onOpenCompare: (slug: string, e?: React.MouseEvent) => void;
  onJumpToReplay: (modelA: string, episodeId?: string, modelB?: string) => void;
}

export const ModelCompareView: React.FC<ModelCompareViewProps> = ({
  data,
  locale,
  vsSlug,
  onNavigateHome,
  onOpenModelDetail,
  onOpenCompare,
  onJumpToReplay,
}) => {
  const t = UI_DICTIONARY[locale];

  const rankedAll = useMemo(() => {
    return [...data.contenders]
      .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall, 24) }))
      .sort((a, b) => b.profile.overallScore - a.profile.overallScore);
  }, [data]);

  const parsedPair = useMemo(() => {
    const found = parseVsSlug(vsSlug, data.contenders);
    if (found) return found;
    const decisions = rankedAll.filter((r) => r.contender.family === 'decision_model');
    return {
      modelA: decisions[0]?.contender.id || rankedAll[0].contender.id,
      modelB: decisions[1]?.contender.id || rankedAll[1].contender.id,
    };
  }, [vsSlug, data.contenders, rankedAll]);

  const entryA =
    rankedAll.find((r) => r.contender.id === parsedPair.modelA) || rankedAll[0];
  const entryB =
    rankedAll.find(
      (r) => r.contender.id === parsedPair.modelB && r.contender.id !== entryA.contender.id
    ) ||
    rankedAll.find((r) => r.contender.id !== entryA.contender.id) ||
    rankedAll[0];

  const ca: ContenderEntry = entryA.contender;
  const cb: ContenderEntry = entryB.contender;
  const profA = entryA.profile;
  const profB = entryB.profile;

  const highlightEp = useMemo(() => {
    const matched = FEATURED_VS_PAIRS.find(
      (p) =>
        (p.modelA === ca.id && p.modelB === cb.id) ||
        (p.modelA === cb.id && p.modelB === ca.id)
    );
    return matched?.highlightEpisode || 'EP-07';
  }, [ca.id, cb.id]);

  const fmtSigned = (v: number, digits = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;

  const scoreToneClass = (sc: number) => {
    if (sc >= 72) return 'score-tone-high';
    if (sc >= 50) return 'score-tone-mid';
    return 'score-tone-low';
  };

  const renderDualTrajectorySvg = () => {
    let cumA = 0;
    let cumB = 0;
    const ptsA = [0];
    const ptsB = [0];
    data.episodes_index.forEach((ep) => {
      cumA += ca.episode_summaries[ep.id]?.net_pnl_bps || 0;
      cumB += cb.episode_summaries[ep.id]?.net_pnl_bps || 0;
      ptsA.push(cumA);
      ptsB.push(cumB);
    });

    const w = 460;
    const h = 196;
    const padL = 42;
    const padR = 16;
    const padT = 14;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const allVals = [...ptsA, ...ptsB, 20, -20];
    const minV = Math.min(...allVals) * 1.1;
    const maxV = Math.max(...allVals) * 1.1;
    const span = Math.max(1, maxV - minV);
    const n = Math.max(1, ptsA.length - 1);
    const toX = (i: number) => padL + (i / n) * pw;
    const toY = (v: number) => padT + ((maxV - v) / span) * ph;
    const yZero = toY(0);

    const pathOf = (arr: number[]) =>
      arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');

    const areaPath = [
      `M ${toX(0).toFixed(1)} ${yZero.toFixed(1)}`,
      ...ptsA.map((v, i) => `L ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`),
      `L ${toX(ptsA.length - 1).toFixed(1)} ${yZero.toFixed(1)}`,
      'Z',
    ].join(' ');

    return (
      <div className="chart-surface">
        <div className="chart-meta-bar">
          <span className="chart-legend-group">
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-primary" />
              <span>
                {ca.display_name} ({fmtSigned(ca.overall.net_pnl_bps, 1)} bps)
              </span>
            </span>
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-ref" />
              <span>
                {cb.display_name} ({fmtSigned(cb.overall.net_pnl_bps, 1)} bps)
              </span>
            </span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="auto"
          direction="ltr"
          role="img"
          aria-label={`Cumulative net PnL comparison: ${ca.display_name} vs ${cb.display_name}`}
          className="chart-svg"
        >
          {[0.25, 0.5, 0.75].map((fr) => (
            <line
              key={fr}
              x1={padL}
              y1={padT + fr * ph}
              x2={w - padR}
              y2={padT + fr * ph}
              stroke="#ECE9E0"
              strokeWidth="1"
            />
          ))}
          <path d={areaPath} fill="rgba(27, 77, 137, 0.08)" />
          <line
            x1={padL}
            y1={yZero}
            x2={w - padR}
            y2={yZero}
            stroke="#9CA6B0"
            strokeWidth="1.15"
            strokeDasharray="3.5 3"
          />
          <text
            x={padL - 7}
            y={yZero + 3}
            textAnchor="end"
            fontSize="9.2"
            fill="#687785"
            fontFamily="var(--font-mono)"
          >
            0
          </text>
          <path
            d={pathOf(ptsB)}
            fill="none"
            stroke="#8A8578"
            strokeWidth="1.6"
            strokeDasharray="3.5 2.5"
          />
          <path
            d={pathOf(ptsA)}
            fill="none"
            stroke="#1B4D89"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx={toX(ptsB.length - 1)}
            cy={toY(ptsB[ptsB.length - 1])}
            r="3"
            fill="#FFFFFF"
            stroke="#8A8578"
            strokeWidth="1.5"
          />
          <circle
            cx={toX(ptsA.length - 1)}
            cy={toY(ptsA[ptsA.length - 1])}
            r="3.5"
            fill="#FFFFFF"
            stroke="#1B4D89"
            strokeWidth="1.75"
          />
        </svg>

        <div className="chart-foot-bar num">
          <span>EP-01</span>
          <span>EP-24</span>
        </div>
      </div>
    );
  };

  const currentCanonicalSlug = buildVsSlug(ca.id, cb.id);
  const shareUrl = `https://scalpbench.org${buildLocalizedPath(
    locale,
    `/vs/${currentCanonicalSlug}`
  )}`;

  const sliceComparisons = [
    {
      key: 'XAUUSD',
      icon: <AssetIcon asset="XAUUSD" size={14} framed />,
      label: t.marketGold,
      a: ca.by_asset.XAUUSD?.net_pnl_bps ?? 0,
      b: cb.by_asset.XAUUSD?.net_pnl_bps ?? 0,
    },
    {
      key: 'XAGUSD',
      icon: <AssetIcon asset="XAGUSD" size={14} framed />,
      label: t.marketSilver,
      a: ca.by_asset.XAGUSD?.net_pnl_bps ?? 0,
      b: cb.by_asset.XAGUSD?.net_pnl_bps ?? 0,
    },
    {
      key: 'BTCUSDT',
      icon: <AssetIcon asset="BTCUSDT" size={14} framed />,
      label: t.marketBitcoin,
      a: ca.by_asset.BTCUSDT?.net_pnl_bps ?? 0,
      b: cb.by_asset.BTCUSDT?.net_pnl_bps ?? 0,
    },
    {
      key: 'NAS100',
      icon: <AssetIcon asset="NAS100" size={14} framed />,
      label: t.marketNasdaq,
      a: ca.by_asset.NAS100?.net_pnl_bps ?? 0,
      b: cb.by_asset.NAS100?.net_pnl_bps ?? 0,
    },
    {
      key: 'trend_breakout',
      icon: <ConditionIcon condition="trend_breakout" size={14} framed />,
      label: t.condBreakout,
      a: ca.by_regime.trend_breakout?.net_pnl_bps ?? 0,
      b: cb.by_regime.trend_breakout?.net_pnl_bps ?? 0,
    },
    {
      key: 'mean_reversion',
      icon: <ConditionIcon condition="mean_reversion" size={14} framed />,
      label: t.condRange,
      a: ca.by_regime.mean_reversion?.net_pnl_bps ?? 0,
      b: cb.by_regime.mean_reversion?.net_pnl_bps ?? 0,
    },
    {
      key: 'volatility_spike',
      icon: <ConditionIcon condition="volatility_spike" size={14} framed />,
      label: t.condSpike,
      a: ca.by_regime.volatility_spike?.net_pnl_bps ?? 0,
      b: cb.by_regime.volatility_spike?.net_pnl_bps ?? 0,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <article className="plate" aria-label={t.vsH1(ca.display_name, cb.display_name)}>
        <div className="detail-nav-strip">
          <a
            href={buildLocalizedPath(locale, '/')}
            className="detail-back-link"
            onClick={(e) => onNavigateHome(e)}
          >
            <ArrowLeft size={14} strokeWidth={2} />
            {t.backToLeaderboard}
          </a>

          <div className="detail-nav-controls">
            <select
              aria-label="Model A"
              className="select-input"
              value={ca.id}
              onChange={(e) => {
                const nextA = e.target.value;
                const nextB =
                  nextA === cb.id
                    ? rankedAll.find((r) => r.contender.id !== nextA)?.contender.id || cb.id
                    : cb.id;
                onOpenCompare(buildVsSlug(nextA, nextB));
              }}
            >
              {rankedAll.map((r) => (
                <option key={r.contender.id} value={r.contender.id}>
                  {r.contender.display_name} ({r.profile.overallScore.toFixed(1)})
                </option>
              ))}
            </select>

            <span className="vs-badge num">VS</span>

            <select
              aria-label="Model B"
              className="select-input"
              value={cb.id}
              onChange={(e) => {
                const nextB = e.target.value;
                const nextA =
                  nextB === ca.id
                    ? rankedAll.find((r) => r.contender.id !== nextB)?.contender.id || ca.id
                    : ca.id;
                onOpenCompare(buildVsSlug(nextA, nextB));
              }}
            >
              {rankedAll.map((r) => (
                <option key={r.contender.id} value={r.contender.id}>
                  {r.contender.display_name} ({r.profile.overallScore.toFixed(1)})
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-qp-secondary"
              onClick={() => onJumpToReplay(ca.id, highlightEp, cb.id)}
            >
              <Play size={12} strokeWidth={2.2} />
              {t.qpReplayBtn}
            </button>

            <ShareBar
              locale={locale}
              surface="model_compare"
              shareUrl={shareUrl}
              shareText={`${ca.display_name} (${profA.overallScore.toFixed(1)}/100) vs ${
                cb.display_name
              } (${profB.overallScore.toFixed(1)}/100) — 720-step System One Benchmark on ScalpBench`}
            />
          </div>
        </div>

        <div className="plate-header detail-header-stack">
          <h1 style={{ fontSize: '1.22rem', margin: 0 }}>
            {t.vsH1(ca.display_name, cb.display_name)}
          </h1>

          <div className="vs-duel-cards">
            {[
              { c: ca, p: profA, isPrimary: true },
              { c: cb, p: profB, isPrimary: false },
            ].map(({ c, p, isPrimary }) => {
              const lat =
                c.family === 'quant_baseline'
                  ? '-'
                  : `${c.overall.latency_p50_ms.toFixed(0)} ms`;
              return (
                <div
                  key={c.id}
                  className={`vs-duel-side ${isPrimary ? 'is-side-a' : 'is-side-b'}`}
                >
                  <div className="vs-duel-top">
                    <span className="contender-row-flex" style={{ alignItems: 'center' }}>
                      <VendorIcon vendor={c.vendor} modelId={c.id} size="md" />
                      <span>
                        <a
                          href={buildLocalizedPath(locale, `/models/${c.id}`)}
                          className="model-name model-link"
                          onClick={(e) => onOpenModelDetail(c.id, e)}
                        >
                          {c.display_name}
                        </a>
                        <div className="plate-meta">
                          {c.vendor} · <code className="num">{c.resolved_model}</code>
                        </div>
                      </span>
                    </span>
                    <span className={`dossier-score-pill num ${!isPrimary ? 'is-ref-pill' : ''}`}>
                      {p.overallScore.toFixed(1)}
                    </span>
                  </div>

                  <div className="vs-duel-kpis">
                    <div>
                      <span className="kv-label">{t.kpiNetReturn}</span>
                      <strong
                        className={`num ${
                          c.overall.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'
                        }`}
                      >
                        {fmtSigned(c.overall.net_pnl_bps, 1)} bps
                      </strong>
                    </div>
                    <div>
                      <span className="kv-label">{t.kpiMaxLoss}</span>
                      <strong className="num">-{c.overall.max_drawdown_bps.toFixed(1)} bps</strong>
                    </div>
                    <div>
                      <span className="kv-label">ECE</span>
                      <strong className="num">{c.overall.ece.toFixed(3)}</strong>
                    </div>
                    <div>
                      <span className="kv-label">{t.colLatency}</span>
                      <strong className="num">{lat}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dossier-body">
          <div className="dossier-upper-grid">
            <div className="dossier-col-stretch">
              <div className="inspector-section-title" style={{ marginTop: 0 }}>
                <span>{t.hexTitle}</span>
              </div>
              <HexRadar
                profile={profA}
                modelName={ca.display_name}
                compareProfile={profB}
                compareName={cb.display_name}
                traitLabels={t.traitNames}
                variant="full"
              />
            </div>

            <div className="dossier-col-stretch">
              <div className="inspector-section-title" style={{ marginTop: 0 }}>
                <span>{t.traitsTitle}</span>
                <span className="num" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                  {ca.display_name} vs {cb.display_name}
                </span>
              </div>
              <div className="trait-ledger trait-ledger-stretch">
                {TRAIT_AXES.map((ax) => {
                  const scA = profA.scores[ax.key];
                  const scB = profB.scores[ax.key];
                  const delta = scA - scB;
                  return (
                    <div key={ax.key} className="trait-row-static">
                      <span className="trait-icon-box">
                        <TraitIcon trait={ax.key} />
                      </span>
                      <div className="trait-row-main">
                        <span className="trait-row-name">
                          {t.traitNames[ax.key] || ax.label}
                        </span>
                        <span className="trait-row-desc">
                          {ax.formatSub(ca, ca.overall)} vs {ax.formatSub(cb, cb.overall)}
                        </span>
                      </div>
                      <div className="trait-row-metrics">
                        <span className="num" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                          <span className={scoreToneClass(scA)}>{scA.toFixed(0)}</span>
                          <span style={{ color: 'var(--ink-muted)', margin: '0 4px' }}>:</span>
                          <span style={{ color: 'var(--ink-secondary)' }}>{scB.toFixed(0)}</span>
                        </span>
                        {Math.abs(delta) >= 1 && (
                          <span
                            className={`trait-row-sub num ${delta > 0 ? 'pos-val' : 'neg-val'}`}
                          >
                            {delta > 0 ? '+' : ''}
                            {delta.toFixed(0)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="dossier-lower-grid">
            <div style={{ minWidth: 0 }}>
              <div className="inspector-section-title">
                <span>{t.detailTrajTitle}</span>
              </div>
              {renderDualTrajectorySvg()}
            </div>

            <div style={{ minWidth: 0 }}>
              <div className="inspector-section-title">
                <span>{t.detailCalibTitle}</span>
              </div>
              <CalibrationPlot
                bins={ca.overall.calibration_bins}
                ece={ca.overall.ece}
                brier={ca.overall.brier}
                modelName={ca.display_name}
                compareBins={cb.overall.calibration_bins}
                compareName={cb.display_name}
              />
            </div>
          </div>
        </div>
      </article>

      {/* Cross-Market & Condition Head-to-Head Table */}
      <section className="plate" aria-label={t.perfByMarket}>
        <div className="plate-header">
          <h2>
            {t.perfByMarket} &amp; {t.perfByCondition}
          </h2>
        </div>
        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>Slice</th>
                <th className="num-col">{ca.display_name}</th>
                <th className="num-col">{cb.display_name}</th>
                <th className="num-col">Delta</th>
              </tr>
            </thead>
            <tbody>
              {sliceComparisons.map((row) => {
                const diff = row.a - row.b;
                return (
                  <tr key={row.key}>
                    <td>
                      <span className="cell-with-icon">
                        {row.icon}
                        <span className="model-name">{row.label}</span>
                      </span>
                    </td>
                    <td className={`num-col num ${row.a >= 0 ? 'pos-val' : 'neg-val'}`}>
                      {fmtSigned(row.a, 1)} bps
                    </td>
                    <td className={`num-col num ${row.b >= 0 ? 'pos-val' : 'neg-val'}`}>
                      {fmtSigned(row.b, 1)} bps
                    </td>
                    <td className={`num-col num ${diff > 0 ? 'pos-val' : diff < 0 ? 'neg-val' : ''}`}>
                      {fmtSigned(diff, 1)} bps
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="plate" aria-label={t.featuredMatchupsTitle}>
        <div className="plate-header">
          <h2>{t.featuredMatchupsTitle}</h2>
        </div>
        <div className="vs-links-grid">
          {FEATURED_VS_PAIRS.map((pair) => {
            const left = data.contenders.find((c) => c.id === pair.modelA);
            const right = data.contenders.find((c) => c.id === pair.modelB);
            if (!left || !right) return null;
            const href = buildLocalizedPath(locale, `/vs/${pair.slug}`);
            const isCurrent = pair.slug === currentCanonicalSlug;
            return (
              <a
                key={pair.slug}
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`vs-link-card ${isCurrent ? 'is-active' : ''}`}
                onClick={(e) => onOpenCompare(pair.slug, e)}
              >
                <span className="vs-link-side">
                  <VendorIcon vendor={left.vendor} modelId={left.id} size="sm" />
                  <span className="vs-link-name">{left.display_name}</span>
                </span>
                <span className="vs-badge num">VS</span>
                <span className="vs-link-side vs-link-side-right">
                  <span className="vs-link-name">{right.display_name}</span>
                  <VendorIcon vendor={right.vendor} modelId={right.id} size="sm" />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
};
