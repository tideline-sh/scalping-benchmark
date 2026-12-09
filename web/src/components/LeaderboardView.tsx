import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  Play,
} from 'lucide-react';
import { ContenderEntry, LeaderboardPayload, SliceMetrics } from '../types';
import { computeTraitProfile, TRAIT_AXES, TraitProfile } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { FEATURED_VS_PAIRS } from '../comparisons';
import { trackEvent } from '../analytics';
import { HexRadar } from './HexRadar';
import { TraitIcon } from './TraitIcon';
import { AssetIcon } from './AssetIcon';
import { ConditionIcon } from './ConditionIcon';
import { VendorIcon } from './VendorIcon';

interface LeaderboardViewProps {
  data: LeaderboardPayload;
  locale: LocaleCode;
  onOpenModelDetail: (id: string, e?: React.MouseEvent) => void;
  onOpenCompare: (slug: string, e?: React.MouseEvent) => void;
  onJumpToReplay: (modelId: string, episodeId?: string, modelB?: string) => void;
  onOpenMethodology: (e?: React.MouseEvent) => void;
}

type TableSortKey =
  | 'overall_score'
  | 'max_drawdown_bps'
  | 'ece'
  | 'latency_p50_ms'
  | 'net_pnl_bps';

interface ComputedRow {
  contender: ContenderEntry;
  slice: SliceMetrics;
  profile: TraitProfile;
  cumSeries: number[];
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  data,
  locale,
  onOpenModelDetail,
  onOpenCompare,
  onJumpToReplay,
  onOpenMethodology,
}) => {
  const t = UI_DICTIONARY[locale];

  const assetOptions = useMemo(
    () => [
      { key: 'ALL', label: t.marketAll },
      { key: 'XAUUSD', label: t.marketGold },
      { key: 'XAGUSD', label: t.marketSilver },
      { key: 'BTCUSDT', label: t.marketBitcoin },
      { key: 'NAS100', label: t.marketNasdaq },
    ],
    [t]
  );

  const regimeOptions = useMemo(
    () => [
      { key: 'ALL', label: t.condAll },
      { key: 'trend_breakout', label: t.condBreakout },
      { key: 'mean_reversion', label: t.condRange },
      { key: 'volatility_spike', label: t.condSpike },
    ],
    [t]
  );

  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [regimeFilter, setRegimeFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<TableSortKey>('overall_score');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const p = new URLSearchParams(window.location.search).get('expand');
    return p || null;
  });

  const contenderById = useMemo(() => {
    const m: Record<string, ContenderEntry> = {};
    data.contenders.forEach((c) => {
      m[c.id] = c;
    });
    return m;
  }, [data]);

  const scopedEpisodes = useMemo(() => {
    return data.episodes_index.filter(
      (ep) =>
        (assetFilter === 'ALL' || ep.asset === assetFilter) &&
        (regimeFilter === 'ALL' || ep.regime === regimeFilter)
    );
  }, [data, assetFilter, regimeFilter]);

  const resolveSlice = (c: ContenderEntry): SliceMetrics => {
    if (assetFilter !== 'ALL' && regimeFilter === 'ALL' && c.by_asset[assetFilter]) {
      return c.by_asset[assetFilter];
    }
    if (assetFilter === 'ALL' && regimeFilter !== 'ALL' && c.by_regime[regimeFilter]) {
      return c.by_regime[regimeFilter];
    }
    if (assetFilter !== 'ALL' && regimeFilter !== 'ALL') {
      const crossKey = `${assetFilter}:${regimeFilter}`;
      if (c.by_asset_regime && c.by_asset_regime[crossKey]) {
        return c.by_asset_regime[crossKey];
      }
    }
    return c.overall;
  };

  const getMetricForSort = (s: SliceMetrics, p: TraitProfile, key: TableSortKey): number => {
    if (key === 'overall_score') return p.overallScore;
    return s[key];
  };

  const { decisionRows, baselineRows } = useMemo(() => {
    const all: ComputedRow[] = data.contenders.map((c) => {
      const slice = resolveSlice(c);
      const profile = computeTraitProfile(c, slice, scopedEpisodes.length);
      let cum = 0;
      const cumSeries = [0];
      scopedEpisodes.forEach((ep) => {
        cum += c.episode_summaries[ep.id]?.net_pnl_bps || 0;
        cumSeries.push(cum);
      });
      return { contender: c, slice, profile, cumSeries };
    });

    const sortFn = (a: ComputedRow, b: ComputedRow) => {
      const va = getMetricForSort(a.slice, a.profile, sortKey);
      const vb = getMetricForSort(b.slice, b.profile, sortKey);
      return sortDir === 'desc' ? vb - va : va - vb;
    };

    const decisions = all.filter((r) => r.contender.family === 'decision_model').sort(sortFn);
    const baselines = all.filter((r) => r.contender.family === 'quant_baseline').sort(sortFn);
    return { decisionRows: decisions, baselineRows: baselines };
  }, [data, assetFilter, regimeFilter, sortKey, sortDir, scopedEpisodes.length]);

  const sharedPnlBound = useMemo(() => {
    const scale = Math.max(0.2, scopedEpisodes.length / 24);
    const defaultCap = 540 * scale;
    let peak = 120 * scale;
    decisionRows.forEach((r) => {
      r.cumSeries.forEach((v) => {
        peak = Math.max(peak, Math.abs(v));
      });
    });
    return Math.max(80 * scale, Math.min(defaultCap, peak * 1.08));
  }, [decisionRows, scopedEpisodes.length]);

  const fieldMedianProfile = useMemo<TraitProfile>(() => {
    const allProfiles = data.contenders.map((c) =>
      computeTraitProfile(c, resolveSlice(c), scopedEpisodes.length)
    );
    const medScores: Record<string, number> = {};
    TRAIT_AXES.forEach((ax) => {
      const vals = allProfiles.map((p) => p.scores[ax.key]).sort((x, y) => x - y);
      const mid = Math.floor(vals.length / 2);
      medScores[ax.key] = vals.length % 2 === 0 ? 0.5 * (vals[mid - 1] + vals[mid]) : vals[mid];
    });
    return {
      overallScore: 60,
      overallTier: 'B',
      scores: medScores as TraitProfile['scores'],
      tiers: {
        judgment: 'B',
        restraint: 'B',
        calibration: 'B',
        reflex: 'B',
        objectivity: 'B',
        efficiency: 'B',
      },
    };
  }, [data, assetFilter, regimeFilter, scopedEpisodes.length]);

  const handleSort = (key: TableSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      const ascByDefault: TableSortKey[] = ['max_drawdown_bps', 'ece', 'latency_p50_ms'];
      setSortDir(ascByDefault.includes(key) ? 'asc' : 'desc');
    }
  };

  const getAriaSort = (key: TableSortKey): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortDir === 'desc' ? 'descending' : 'ascending';
  };

  const renderSortIcon = (key: TableSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown size={12} strokeWidth={1.75} style={{ opacity: 0.45 }} />;
    }
    return sortDir === 'desc' ? (
      <ArrowDown size={12} strokeWidth={2} />
    ) : (
      <ArrowUp size={12} strokeWidth={2} />
    );
  };

  const formatSigned = (v: number, digits = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;

  const scoreToneClass = (sc: number) => {
    if (sc >= 72) return 'score-tone-high';
    if (sc >= 50) return 'score-tone-mid';
    return 'score-tone-low';
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => {
      const next = prev === id ? null : id;
      if (next) trackEvent('expand_quick_view', { model_id: id, locale });
      return next;
    });
  };

  const renderRowPnlChart = (cumSeries: number[], netBps: number, rowId: string) => {
    const w = 104;
    const h = 34;
    const padX = 4;
    const padY = 4;
    const pw = w - padX * 2;
    const ph = h - padY * 2;
    const bound = Math.max(1, sharedPnlBound);
    const n = Math.max(1, cumSeries.length - 1);

    const clampYVal = (v: number) => Math.max(-bound, Math.min(bound, v));
    const toX = (i: number) => padX + (i / n) * pw;
    const toY = (v: number) => padY + ((bound - clampYVal(v)) / (2 * bound)) * ph;
    const yZero = toY(0);

    const isPos = netBps >= 0;
    const stroke = isPos ? '#0D6E4F' : '#B83A28';
    const gradId = `pnl-grad-${rowId}`;

    const linePts = cumSeries
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');

    const areaPts = [
      `M ${toX(0).toFixed(1)} ${yZero.toFixed(1)}`,
      ...cumSeries.map((v, i) => `L ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`),
      `L ${toX(cumSeries.length - 1).toFixed(1)} ${yZero.toFixed(1)}`,
      'Z',
    ].join(' ');

    const endX = toX(cumSeries.length - 1);
    const endY = toY(cumSeries[cumSeries.length - 1]);

    return (
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        direction="ltr"
        className="row-pnl-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={isPos ? '0.16' : '0.03'} />
            <stop offset="100%" stopColor={stroke} stopOpacity={isPos ? '0.02' : '0.16'} />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={yZero}
          x2={w - padX}
          y2={yZero}
          stroke="#D4D1C7"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <path d={areaPts} fill={`url(#${gradId})`} />
        <path
          d={linePts}
          fill="none"
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={endX} cy={endY} r="2.3" fill="#FFFFFF" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  };

  const renderContenderRow = (
    { contender: c, slice: s, profile: p, cumSeries }: ComputedRow,
    rankCell: React.ReactNode
  ) => {
    const isExpanded = expandedId === c.id;
    const detailHref = buildLocalizedPath(locale, `/models/${c.id}`);
    return (
      <React.Fragment key={c.id}>
        <tr
          className={`bench-row ${isExpanded ? 'is-selected' : ''}`}
          tabIndex={0}
          aria-expanded={isExpanded}
          onClick={() => toggleExpand(c.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleExpand(c.id);
            }
          }}
        >
          <td className="rank-cell num">{rankCell}</td>

          <td className="contender-col">
            <div className="contender-row-flex" style={{ alignItems: 'center' }}>
              <VendorIcon vendor={c.vendor} modelId={c.id} size="md" />
              <div
                className="model-name-row"
                style={{ justifyContent: 'flex-start', gap: 7, minWidth: 0 }}
              >
                <a
                  href={detailHref}
                  className="model-name model-link"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenModelDetail(c.id, e);
                  }}
                >
                  {c.display_name}
                </a>
                <span
                  className={`badge-family ${
                    c.family === 'decision_model' ? 'is-decision' : ''
                  }`}
                >
                  {c.family === 'decision_model' ? c.vendor : t.badgeBaseline}
                </span>
                <span className={`row-expand-pill ${isExpanded ? 'is-open' : ''}`} aria-hidden="true">
                  <ChevronDown size={12} strokeWidth={2.2} />
                </span>
              </div>
            </div>
          </td>

          <td className="center-col">
            <div className="table-hex-score-cell">
              <HexRadar
                profile={p}
                modelName={c.display_name}
                isBaseline={c.family === 'quant_baseline'}
                variant="mini"
              />
              <span className={`table-score-num num ${scoreToneClass(p.overallScore)}`}>
                {p.overallScore.toFixed(1)}
              </span>
            </div>
          </td>

          <td className="num-col col-hide-tablet num" style={{ color: 'var(--ink-secondary)' }}>
            -{s.max_drawdown_bps.toFixed(1)} bps
          </td>

          <td className="num-col col-hide-tablet num" style={{ fontWeight: 500 }}>
            {s.ece.toFixed(3)}
          </td>

          <td className="num-col col-hide-mobile num" style={{ fontWeight: 500 }}>
            {c.family === 'quant_baseline' ? '-' : `${s.latency_p50_ms.toFixed(0)} ms`}
          </td>

          <td className="num-col pnl-chart-col">
            <div className="pnl-chart-cell">
              {renderRowPnlChart(cumSeries, s.net_pnl_bps, c.id)}
              <span
                className={`pnl-net-val num ${
                  s.net_pnl_bps > 0 ? 'pos-val' : s.net_pnl_bps < 0 ? 'neg-val' : ''
                }`}
              >
                {formatSigned(s.net_pnl_bps, 1)} bps
              </span>
            </div>
          </td>
        </tr>

        {isExpanded && (
          <tr className="quick-peek-tr">
            <td colSpan={7} className="quick-peek-td">
              <div className="quick-peek-shell">
                <div className="qp-topbar">
                  <div className="qp-telemetry-pills">
                    <span className="qp-stat-item">
                      <span className="qp-stat-label">{t.qpGross}</span>
                      <strong className="num">{formatSigned(s.gross_pnl_bps, 1)} bps</strong>
                    </span>
                    <span className="qp-stat-sep" aria-hidden="true" />
                    <span className="qp-stat-item">
                      <span className="qp-stat-label">{t.qpFriction}</span>
                      <strong className="num">
                        -{(s.spread_cost_bps + s.slippage_cost_bps).toFixed(1)} bps
                      </strong>
                    </span>
                    <span className="qp-stat-sep" aria-hidden="true" />
                    <span className="qp-stat-item">
                      <span className="qp-stat-label">{t.qpSymmetry}</span>
                      <strong className="num">{s.mirror_symmetry_pct.toFixed(1)}%</strong>
                    </span>
                    <span className="qp-stat-sep" aria-hidden="true" />
                    <span className="qp-stat-item">
                      <span className="qp-stat-label">{t.qpTrades}</span>
                      <strong className="num">{s.trades_count}</strong>
                    </span>
                    <span className="qp-stat-sep" aria-hidden="true" />
                    <span className="qp-stat-item">
                      <span className="qp-stat-label">{t.qpApiCost}</span>
                      <strong className="num">
                        {c.family === 'quant_baseline'
                          ? '-'
                          : `$${s.cost_per_1k_usd.toFixed(2)} / 1k`}
                      </strong>
                    </span>
                  </div>

                  <div className="qp-actions">
                    <button
                      type="button"
                      className="btn-qp-secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToReplay(
                          c.id,
                          assetFilter !== 'ALL'
                            ? data.episodes_index.find((ep) => ep.asset === assetFilter)?.id
                            : undefined
                        );
                      }}
                    >
                      <Play size={12} strokeWidth={2.2} />
                      {t.qpReplayBtn}
                    </button>
                    <a
                      href={detailHref}
                      className="btn-qp-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenModelDetail(c.id, e);
                      }}
                    >
                      {t.qpDetailsBtn}
                      <ArrowUpRight size={13} strokeWidth={2.2} />
                    </a>
                  </div>
                </div>

                <div className="qp-main-grid">
                  <div className="qp-hex-col">
                    <HexRadar
                      profile={p}
                      modelName={c.display_name}
                      isBaseline={c.family === 'quant_baseline'}
                      compareProfile={fieldMedianProfile}
                      compareName={t.fieldMedian}
                      traitLabels={t.traitNames}
                      variant="full"
                    />
                  </div>

                  <div className="qp-traits-grid">
                    {TRAIT_AXES.map((ax) => {
                      const sc = p.scores[ax.key];
                      return (
                        <div key={ax.key} className="qp-trait-card">
                          <div className="qp-trait-head">
                            <span className="qp-trait-title-wrap">
                              <span className="trait-icon-box">
                                <TraitIcon trait={ax.key} size={14} />
                              </span>
                              <span className="trait-row-name">
                                {t.traitNames[ax.key] || ax.label}
                              </span>
                            </span>
                            <div className="qp-trait-nums">
                              <span className={`trait-row-score num ${scoreToneClass(sc)}`}>
                                {sc.toFixed(0)}
                              </span>
                              <span className="trait-row-sub num">{ax.formatSub(c, s)}</span>
                            </div>
                          </div>
                          <p className="qp-trait-desc">{t.traitDescs[ax.key] || ax.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </td>
          </tr>
        )}
      </React.Fragment>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Scope Filter Bar (Single-Row Scroll on Mobile for First-Screen Leaderboard Visibility) */}
      <div className="filter-bar" role="region" aria-label="Benchmark scope filters" style={{ marginBottom: 0 }}>
        <div className="filter-group">
          <span className="filter-group-label">{t.filterMarket}</span>
          {assetOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="pill-btn"
              aria-pressed={assetFilter === opt.key}
              onClick={() => {
                setAssetFilter(opt.key);
                trackEvent('filter_leaderboard', { asset: opt.key, regime: regimeFilter, locale });
              }}
            >
              <AssetIcon asset={opt.key} size={14} monochrome={assetFilter === opt.key} />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="filter-group">
          <span className="filter-group-label">{t.filterCondition}</span>
          {regimeOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="pill-btn"
              aria-pressed={regimeFilter === opt.key}
              onClick={() => {
                setRegimeFilter(opt.key);
                trackEvent('filter_leaderboard', { asset: assetFilter, regime: opt.key, locale });
              }}
            >
              <ConditionIcon condition={opt.key} size={14} />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Primary AI Decision Model Leaderboard + Reference Baselines Section */}
      <section id="leaderboard-plate" className="plate" aria-label={t.homeH1}>
        <div className="plate-header plate-header-intro">
          <h1>{t.homeH1}</h1>
          <p className="plate-protocol-note">
            {t.howItWorks}{' '}
            <a
              href={buildLocalizedPath(locale, '/methodology')}
              className="protocol-more-link"
              onClick={(e) => onOpenMethodology(e)}
            >
              {t.learnMoreMethod}
            </a>
          </p>
        </div>

        <div className="table-scroll">
          <table className="bench-table full-leaderboard-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'center', width: '44px' }}>#</th>
                <th>{t.colModel}</th>
                <th className="sortable center-col" aria-sort={getAriaSort('overall_score')}>
                  <button
                    type="button"
                    className="th-sort-btn center-align"
                    onClick={() => handleSort('overall_score')}
                  >
                    {t.colScore} {renderSortIcon('overall_score')}
                  </button>
                </th>
                <th
                  className="sortable num-col col-hide-tablet"
                  aria-sort={getAriaSort('max_drawdown_bps')}
                >
                  <button
                    type="button"
                    className="th-sort-btn num-align"
                    onClick={() => handleSort('max_drawdown_bps')}
                  >
                    {t.colMaxLoss} {renderSortIcon('max_drawdown_bps')}
                  </button>
                </th>
                <th className="sortable num-col col-hide-tablet" aria-sort={getAriaSort('ece')}>
                  <button
                    type="button"
                    className="th-sort-btn num-align"
                    onClick={() => handleSort('ece')}
                  >
                    {t.colCalib} {renderSortIcon('ece')}
                  </button>
                </th>
                <th
                  className="sortable num-col col-hide-mobile"
                  aria-sort={getAriaSort('latency_p50_ms')}
                >
                  <button
                    type="button"
                    className="th-sort-btn num-align"
                    onClick={() => handleSort('latency_p50_ms')}
                  >
                    {t.colLatency} {renderSortIcon('latency_p50_ms')}
                  </button>
                </th>
                <th className="sortable num-col" aria-sort={getAriaSort('net_pnl_bps')}>
                  <button
                    type="button"
                    className="th-sort-btn num-align"
                    onClick={() => handleSort('net_pnl_bps')}
                  >
                    {t.colNetPnl} {renderSortIcon('net_pnl_bps')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {decisionRows.map((row, idx) => renderContenderRow(row, idx + 1))}

              {baselineRows.length > 0 && (
                <tr className="baseline-divider-tr">
                  <td colSpan={7} className="baseline-divider-td">
                    {t.refBaselinesHeader}
                  </td>
                </tr>
              )}

              {baselineRows.map((row) =>
                renderContenderRow(row, <span className="ref-rank-tag">REF</span>)
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Head-to-Head Model Comparisons Directory (Below the Fold) */}
      <section className="plate" aria-label={t.featuredMatchupsTitle}>
        <div className="plate-header">
          <h2>{t.featuredMatchupsTitle}</h2>
        </div>
        <div className="vs-links-grid">
          {FEATURED_VS_PAIRS.map((pair) => {
            const ca = contenderById[pair.modelA];
            const cb = contenderById[pair.modelB];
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
