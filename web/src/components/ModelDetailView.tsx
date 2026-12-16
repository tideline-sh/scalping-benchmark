import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Play } from 'lucide-react';
import { ContenderEntry, LeaderboardPayload } from '../types';
import { computeTraitProfile, TRAIT_AXES } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { buildVsSlug, FEATURED_VS_PAIRS } from '../comparisons';
import { HexRadar } from './HexRadar';
import { CalibrationPlot } from './CalibrationPlot';
import { TraitIcon } from './TraitIcon';
import { AssetIcon } from './AssetIcon';
import { ConditionIcon } from './ConditionIcon';
import { VendorIcon } from './VendorIcon';
import { ShareBar } from './ShareBar';

interface ModelDetailViewProps {
  data: LeaderboardPayload;
  locale: LocaleCode;
  modelId: string;
  onNavigateHome: (e?: React.MouseEvent) => void;
  onSelectModelPage: (id: string, e?: React.MouseEvent) => void;
  onOpenCompare: (slug: string, e?: React.MouseEvent) => void;
  onJumpToReplay: (modelId: string, episodeId?: string, modelB?: string) => void;
}

export const ModelDetailView: React.FC<ModelDetailViewProps> = ({
  data,
  locale,
  modelId,
  onNavigateHome,
  onSelectModelPage,
  onOpenCompare,
  onJumpToReplay,
}) => {
  const t = UI_DICTIONARY[locale];

  const regimeLabels: Record<string, string> = {
    trend_breakout: t.condBreakout,
    mean_reversion: t.condRange,
    volatility_spike: t.condSpike,
  };

  const rankedAll = useMemo(() => {
    return [...data.contenders]
      .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall, 24) }))
      .sort((a, b) => b.profile.overallScore - a.profile.overallScore);
  }, [data]);

  const decisionRanked = useMemo(
    () => rankedAll.filter((r) => r.contender.family === 'decision_model'),
    [rankedAll]
  );
  const baselineRanked = useMemo(
    () => rankedAll.filter((r) => r.contender.family === 'quant_baseline'),
    [rankedAll]
  );

  const currentIdx = useMemo(() => {
    const idx = rankedAll.findIndex((r) => r.contender.id === modelId);
    return idx >= 0 ? idx : 0;
  }, [rankedAll, modelId]);

  const entry = rankedAll[currentIdx];
  const contender: ContenderEntry = entry.contender;
  const profile = entry.profile;
  const overall = contender.overall;
  const aiRankIdx = decisionRanked.findIndex((r) => r.contender.id === contender.id);

  const defaultRivalId = useMemo(() => {
    const alt = rankedAll.find(
      (r) => r.contender.id !== contender.id && r.contender.family === 'decision_model'
    );
    return (
      alt?.contender.id ||
      rankedAll.find((r) => r.contender.id !== contender.id)?.contender.id ||
      ''
    );
  }, [rankedAll, contender.id]);

  const [compareId, setCompareId] = useState<string>(defaultRivalId);

  const compareEntry = useMemo(() => {
    const target = compareId && compareId !== contender.id ? compareId : defaultRivalId;
    return rankedAll.find((r) => r.contender.id === target) || null;
  }, [rankedAll, compareId, contender.id, defaultRivalId]);

  const fmtSigned = (v: number, digits = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;

  const scoreToneClass = (sc: number) => {
    if (sc >= 72) return 'score-tone-high';
    if (sc >= 50) return 'score-tone-mid';
    return 'score-tone-low';
  };

  const netStr = `${fmtSigned(overall.net_pnl_bps, 1)} bps`;
  const mddStr = `-${overall.max_drawdown_bps.toFixed(1)} bps`;
  const eceStr = overall.ece.toFixed(3);
  const symStr = `${overall.mirror_symmetry_pct.toFixed(1)}%`;
  const latStr =
    contender.family === 'quant_baseline' ? '-' : `${overall.latency_p50_ms.toFixed(0)} ms`;

  const renderFullTrajectorySvg = () => {
    let cumA = 0;
    let cumB = 0;
    const ptsA = [0];
    const ptsB = [0];
    data.episodes_index.forEach((ep) => {
      cumA += contender.episode_summaries[ep.id]?.net_pnl_bps || 0;
      ptsA.push(cumA);
      if (compareEntry) {
        cumB += compareEntry.contender.episode_summaries[ep.id]?.net_pnl_bps || 0;
        ptsB.push(cumB);
      }
    });

    const w = 460;
    const h = 196;
    const padL = 42;
    const padR = 16;
    const padT = 14;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const allVals = [...ptsA, ...(compareEntry ? ptsB : []), 20, -20];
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
          <span className="num" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
            {t.qpGross} {fmtSigned(overall.gross_pnl_bps, 1)} · {t.qpFriction} -
            {(overall.spread_cost_bps + overall.slippage_cost_bps).toFixed(1)} bps
          </span>
          <span className="chart-legend-group">
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-primary" />
              <span>{contender.display_name}</span>
            </span>
            {compareEntry && (
              <span className="chart-legend-item">
                <span className="chart-swatch chart-swatch-ref" />
                <span>{compareEntry.contender.display_name}</span>
              </span>
            )}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="auto"
          direction="ltr"
          role="img"
          aria-label={`24-episode cumulative outcome path for ${contender.display_name}`}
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
          {Math.abs(padT + 9 - (yZero + 3)) > 14 && (
            <text
              x={padL - 7}
              y={padT + 9}
              textAnchor="end"
              fontSize="9.2"
              fill="#687785"
              fontFamily="var(--font-mono)"
            >
              +{maxV.toFixed(0)}
            </text>
          )}
          {Math.abs(h - padB - (yZero + 3)) > 14 && (
            <text
              x={padL - 7}
              y={h - padB}
              textAnchor="end"
              fontSize="9.2"
              fill="#687785"
              fontFamily="var(--font-mono)"
            >
              {minV.toFixed(0)}
            </text>
          )}
          {compareEntry && (
            <path
              d={pathOf(ptsB)}
              fill="none"
              stroke="#8A8578"
              strokeWidth="1.5"
              strokeDasharray="3.5 2.5"
            />
          )}
          <path
            d={pathOf(ptsA)}
            fill="none"
            stroke="#1B4D89"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <article className="plate" aria-label={contender.display_name}>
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
            <label htmlFor="detail-model-jump" className="filter-group-label">
              {t.labelModel}
            </label>
            <select
              id="detail-model-jump"
              className="select-input"
              value={contender.id}
              onChange={(e) => onSelectModelPage(e.target.value)}
            >
              {decisionRanked.map((r, i) => (
                <option key={r.contender.id} value={r.contender.id}>
                  #{i + 1} {r.contender.display_name} ({r.profile.overallScore.toFixed(1)})
                </option>
              ))}
              {baselineRanked.map((r) => (
                <option key={r.contender.id} value={r.contender.id}>
                  REF {r.contender.display_name} ({r.profile.overallScore.toFixed(1)})
                </option>
              ))}
            </select>

            <label htmlFor="detail-rival-select" className="filter-group-label" style={{ marginLeft: 4 }}>
              {t.labelCompareVs}
            </label>
            <select
              id="detail-rival-select"
              className="select-input"
              value={compareEntry?.contender.id || ''}
              onChange={(e) => setCompareId(e.target.value)}
            >
              {rankedAll
                .filter((r) => r.contender.id !== contender.id)
                .map((r) => (
                  <option key={r.contender.id} value={r.contender.id}>
                    {r.contender.display_name} ({r.profile.overallScore.toFixed(1)})
                  </option>
                ))}
            </select>

            {compareEntry && (
              <a
                href={buildLocalizedPath(
                  locale,
                  `/vs/${buildVsSlug(contender.id, compareEntry.contender.id)}`
                )}
                className="btn-qp-secondary"
                onClick={(e) =>
                  onOpenCompare(buildVsSlug(contender.id, compareEntry.contender.id), e)
                }
              >
                <span>{t.compareLinkBtn}</span>
                <ArrowUpRight size={12} strokeWidth={2.2} />
              </a>
            )}

            <button
              type="button"
              className="btn-qp-secondary"
              onClick={() => onJumpToReplay(contender.id, undefined, compareEntry?.contender.id)}
            >
              <Play size={12} strokeWidth={2.2} />
              {t.qpReplayBtn}
            </button>

            <ShareBar
              locale={locale}
              surface="model_detail"
              shareUrl={`https://scalpbench.org${buildLocalizedPath(
                locale,
                `/models/${contender.id}`
              )}`}
              shareText={`${contender.display_name} (${contender.vendor}) on ScalpBench: ${profile.overallScore.toFixed(
                1
              )}/100 score · ${netStr} net · ECE ${eceStr} · ${latStr}`}
            />
          </div>
        </div>

        <div className="plate-header detail-header-stack">
          <div className="dossier-title-group">
            <VendorIcon vendor={contender.vendor} modelId={contender.id} size="lg" />
            <div className="dossier-score-pill num">{profile.overallScore.toFixed(1)}</div>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: '1.28rem', margin: 0 }}>{contender.display_name}</h1>
              <span className="plate-meta">
                {aiRankIdx >= 0
                  ? t.rankOf(aiRankIdx + 1, decisionRanked.length)
                  : t.badgeBaseline}{' '}
                · {contender.vendor} ·{' '}
                <code className="num" style={{ fontSize: '0.76rem' }}>
                  {contender.resolved_model}
                </code>
              </span>
            </div>
          </div>

          <div className="detail-kpi-strip">
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiNetReturn}</span>
              <span className={`num ${overall.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'}`}>
                {netStr}
              </span>
            </div>
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiMaxLoss}</span>
              <span className="num">{mddStr}</span>
            </div>
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiCalibEce}</span>
              <span className="num">{eceStr}</span>
            </div>
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiMedianReflex}</span>
              <span className="num">{latStr}</span>
            </div>
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiMirrorSym}</span>
              <span className="num">{symStr}</span>
            </div>
            <div className="detail-kpi-cell">
              <span className="kv-label">{t.kpiCost1k}</span>
              <span className="num">
                {contender.family === 'quant_baseline'
                  ? '-'
                  : `$${overall.cost_per_1k_usd.toFixed(2)}`}
              </span>
            </div>
          </div>
        </div>

        <div className="dossier-body">
          <div className="dossier-upper-grid">
            <div className="dossier-col-stretch">
              <div className="inspector-section-title" style={{ marginTop: 0 }}>
                <span>{t.hexTitle}</span>
              </div>
              <HexRadar
                profile={profile}
                modelName={contender.display_name}
                isBaseline={contender.family === 'quant_baseline'}
                compareProfile={compareEntry?.profile}
                compareName={compareEntry?.contender.display_name}
                traitLabels={t.traitNames}
                variant="full"
              />
            </div>

            <div className="dossier-col-stretch">
              <div className="inspector-section-title" style={{ marginTop: 0 }}>
                <span>{t.traitsTitle}</span>
                {compareEntry && (
                  <span className="num" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    vs {compareEntry.contender.display_name}
                  </span>
                )}
              </div>
              <div className="trait-ledger trait-ledger-stretch">
                {TRAIT_AXES.map((ax) => {
                  const sc = profile.scores[ax.key];
                  const compSc = compareEntry?.profile.scores[ax.key];
                  const delta = compSc !== undefined ? sc - compSc : null;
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
                          {t.traitDescs[ax.key] || ax.description}
                        </span>
                      </div>
                      <div className="trait-row-metrics">
                        <span className={`trait-row-score num ${scoreToneClass(sc)}`}>
                          {sc.toFixed(0)}
                        </span>
                        <span className="trait-row-sub num">
                          {ax.formatSub(contender, overall)}
                          {delta !== null && Math.abs(delta) >= 1 && (
                            <span
                              className={delta > 0 ? 'pos-val' : 'neg-val'}
                              style={{ marginLeft: 5 }}
                            >
                              ({delta > 0 ? '+' : ''}
                              {delta.toFixed(0)})
                            </span>
                          )}
                        </span>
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
                <span className="num" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  Normal {fmtSigned(overall.orig_net_pnl_bps, 0)} · Mirror{' '}
                  {fmtSigned(overall.mirror_net_pnl_bps, 0)} bps
                </span>
              </div>
              {renderFullTrajectorySvg()}
            </div>

            <div style={{ minWidth: 0 }}>
              <div className="inspector-section-title">
                <span>{t.detailCalibTitle}</span>
                <span className="num" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  {overall.trades_count} · {overall.action_mix.flat_pct}% flat
                </span>
              </div>
              <CalibrationPlot
                bins={overall.calibration_bins}
                ece={overall.ece}
                brier={overall.brier}
                modelName={contender.display_name}
                compareBins={compareEntry?.contender.overall.calibration_bins}
                compareName={compareEntry?.contender.display_name}
              />
            </div>
          </div>
        </div>
      </article>

      <div className="dossier-lower-grid">
        <section className="plate" aria-label={t.perfByMarket}>
          <div className="plate-header">
            <h2>{t.perfByMarket}</h2>
          </div>
          <div className="table-scroll">
            <table className="bench-table">
              <thead>
                <tr>
                  <th>{t.specMarkets}</th>
                  <th className="num-col">{t.colScore}</th>
                  <th className="num-col">{t.kpiNetReturn}</th>
                  <th className="num-col">{t.colMaxLoss}</th>
                  <th className="num-col">ECE</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(data.assets).map((asset) => {
                  const sl = contender.by_asset[asset.code];
                  if (!sl) return null;
                  const p = computeTraitProfile(contender, sl, 6);
                  return (
                    <tr key={asset.code}>
                      <td>
                        <span className="cell-with-icon">
                          <AssetIcon asset={asset.code} size={15} framed />
                          <span className="model-name">{asset.display_name}</span>
                        </span>
                      </td>
                      <td className="num-col num" style={{ fontWeight: 700 }}>
                        {p.overallScore.toFixed(1)}
                      </td>
                      <td className={`num-col num ${sl.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'}`}>
                        {fmtSigned(sl.net_pnl_bps, 1)} bps
                      </td>
                      <td className="num-col num">-{sl.max_drawdown_bps.toFixed(1)} bps</td>
                      <td className="num-col num">{sl.ece.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="plate" aria-label={t.perfByCondition}>
          <div className="plate-header">
            <h2>{t.perfByCondition}</h2>
          </div>
          <div className="table-scroll">
            <table className="bench-table">
              <thead>
                <tr>
                  <th>Condition</th>
                  <th className="num-col">{t.colScore}</th>
                  <th className="num-col">{t.kpiNetReturn}</th>
                  <th className="num-col">{t.colMaxLoss}</th>
                  <th className="num-col">ECE</th>
                </tr>
              </thead>
              <tbody>
                {(['trend_breakout', 'mean_reversion', 'volatility_spike'] as const).map((reg) => {
                  const sl = contender.by_regime[reg];
                  if (!sl) return null;
                  const p = computeTraitProfile(contender, sl, 8);
                  return (
                    <tr key={reg}>
                      <td>
                        <span className="cell-with-icon">
                          <ConditionIcon condition={reg} size={15} framed />
                          <span className="model-name">{regimeLabels[reg]}</span>
                        </span>
                      </td>
                      <td className="num-col num" style={{ fontWeight: 700 }}>
                        {p.overallScore.toFixed(1)}
                      </td>
                      <td className={`num-col num ${sl.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'}`}>
                        {fmtSigned(sl.net_pnl_bps, 1)} bps
                      </td>
                      <td className="num-col num">-{sl.max_drawdown_bps.toFixed(1)} bps</td>
                      <td className="num-col num">{sl.ece.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="plate" aria-label={t.all24Sessions}>
        <div className="plate-header">
          <h2>{t.all24Sessions}</h2>
        </div>
        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>Session</th>
                <th>{t.specMarkets}</th>
                <th>Condition</th>
                <th>Orientation</th>
                <th className="num-col">Move</th>
                <th className="num-col">{t.colNetPnl}</th>
                <th className="num-col">{t.colMaxLoss}</th>
                <th className="num-col">{t.qpTrades}</th>
                <th style={{ textAlign: 'center' }}>{t.qpReplayBtn}</th>
              </tr>
            </thead>
            <tbody>
              {data.episodes_index.map((ep) => {
                const epSum = contender.episode_summaries[ep.id];
                const net = epSum?.net_pnl_bps || 0;
                const dd = epSum?.max_drawdown_bps || 0;
                const tr = epSum?.trades_opened || 0;
                return (
                  <tr
                    key={ep.id}
                    className="bench-row"
                    tabIndex={0}
                    onClick={() => onJumpToReplay(contender.id, ep.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onJumpToReplay(contender.id, ep.id);
                      }
                    }}
                  >
                    <td className="num" style={{ fontWeight: 600 }}>
                      {ep.id}
                    </td>
                    <td>
                      <span className="cell-with-icon">
                        <AssetIcon asset={ep.asset} size={15} />
                        <span>{ep.asset_name}</span>
                      </span>
                    </td>
                    <td>
                      <span className="cell-with-icon">
                        <ConditionIcon condition={ep.regime} size={15} />
                        <span>{regimeLabels[ep.regime] || ep.regime}</span>
                      </span>
                    </td>
                    <td>{ep.is_mirror ? 'Mirror (10⁶/P)' : 'Original'}</td>
                    <td
                      className={`num-col num ${
                        ep.summary.net_move_bps >= 0 ? 'pos-val' : 'neg-val'
                      }`}
                    >
                      {fmtSigned(ep.summary.net_move_bps, 1)} bps
                    </td>
                    <td className={`num-col num ${net > 0 ? 'pos-val' : net < 0 ? 'neg-val' : ''}`}>
                      {fmtSigned(net, 1)} bps
                    </td>
                    <td className="num-col num">-{dd.toFixed(1)} bps</td>
                    <td className="num-col num">{tr}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="btn-row-replay"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToReplay(contender.id, ep.id);
                        }}
                      >
                        <Play size={11} strokeWidth={2.2} />
                        {t.qpReplayBtn}
                      </button>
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
            const ca = data.contenders.find((c) => c.id === pair.modelA);
            const cb = data.contenders.find((c) => c.id === pair.modelB);
            if (!ca || !cb) return null;
            const href = buildLocalizedPath(locale, `/vs/${pair.slug}`);
            return (
              <a
                key={pair.slug}
                href={href}
                className="vs-link-card"
                onClick={(e) => onOpenCompare(pair.slug, e)}
              >
                <span className="vs-link-side">
                  <VendorIcon vendor={ca.vendor} modelId={ca.id} size="sm" />
                  <span className="vs-link-name">{ca.display_name}</span>
                </span>
                <span className="vs-badge num">VS</span>
                <span className="vs-link-side vs-link-side-right">
                  <span className="vs-link-name">{cb.display_name}</span>
                  <VendorIcon vendor={cb.vendor} modelId={cb.id} size="sm" />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
};
