import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Play } from 'lucide-react';
import { ContenderEntry, LeaderboardPayload, SliceMetrics } from '../types';
import { CalibrationPlot } from './CalibrationPlot';

interface LeaderboardViewProps {
  data: LeaderboardPayload;
  selectedId: string;
  onSelectContender: (id: string) => void;
  onJumpToReplay: (modelId: string, episodeId?: string) => void;
}

type SortKey =
  | 'scalp_score'
  | 'net_pnl_bps'
  | 'max_drawdown_bps'
  | 'sharpe'
  | 'mirror_symmetry_pct'
  | 'ece'
  | 'latency_p50_ms'
  | 'cost_per_1k_usd';

const ASSET_OPTIONS = [
  { key: 'ALL', label: 'All Markets (24)' },
  { key: 'XAUUSD', label: 'Gold · XAUUSD' },
  { key: 'XAGUSD', label: 'Silver · XAGUSD' },
  { key: 'BTCUSDT', label: 'Bitcoin · BTCUSDT' },
  { key: 'NAS100', label: 'Nasdaq · NAS100' },
];

const REGIME_OPTIONS = [
  { key: 'ALL', label: 'All Regimes' },
  { key: 'trend_breakout', label: 'Trend Breakout' },
  { key: 'mean_reversion', label: 'Mean Reversion' },
  { key: 'volatility_spike', label: 'Volatility Spike' },
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  data,
  selectedId,
  onSelectContender,
  onJumpToReplay,
}) => {
  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [regimeFilter, setRegimeFilter] = useState<string>('ALL');
  const [familyFilter, setFamilyFilter] = useState<'all' | 'decision_model' | 'quant_baseline'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('scalp_score');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const defaultComparatorId = useMemo(() => {
    const gem = data.contenders.find((c) => c.id === 'google-gemini-decision-1')?.id;
    return gem || data.contenders[0]?.id || '';
  }, [data]);
  const [compareId, setCompareId] = useState<string>(defaultComparatorId);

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

  const rows = useMemo(() => {
    const filtered = data.contenders
      .filter((c) => familyFilter === 'all' || c.family === familyFilter)
      .map((c) => ({ contender: c, slice: resolveSlice(c) }));

    filtered.sort((a, b) => {
      const va = a.slice[sortKey];
      const vb = b.slice[sortKey];
      return sortDir === 'desc' ? vb - va : va - vb;
    });
    return filtered;
  }, [data, assetFilter, regimeFilter, familyFilter, sortKey, sortDir]);

  const maxAbsTwinBps = useMemo(() => {
    let m = 50;
    rows.forEach(({ slice }) => {
      m = Math.max(m, Math.abs(slice.orig_net_pnl_bps), Math.abs(slice.mirror_net_pnl_bps));
    });
    return m;
  }, [rows]);

  const selectedEntry = useMemo(() => {
    const found = rows.find((r) => r.contender.id === selectedId);
    return found || rows[0];
  }, [rows, selectedId]);

  const effectiveCompareContender = useMemo(() => {
    const targetId =
      compareId && compareId !== selectedEntry?.contender.id
        ? compareId
        : data.contenders.find((c) => c.id !== selectedEntry?.contender.id)?.id || compareId;
    const c = data.contenders.find((x) => x.id === targetId);
    return c ? { contender: c, slice: resolveSlice(c) } : null;
  }, [data, compareId, selectedEntry, assetFilter, regimeFilter]);

  const scopedEpisodes = useMemo(() => {
    return data.episodes_index.filter(
      (ep) =>
        (assetFilter === 'ALL' || ep.asset === assetFilter) &&
        (regimeFilter === 'ALL' || ep.regime === regimeFilter)
    );
  }, [data, assetFilter, regimeFilter]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      const ascByDefault: SortKey[] = ['max_drawdown_bps', 'ece', 'latency_p50_ms', 'cost_per_1k_usd'];
      setSortDir(ascByDefault.includes(key) ? 'asc' : 'desc');
    }
  };

  const getAriaSort = (key: SortKey): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortDir === 'desc' ? 'descending' : 'ascending';
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={12} strokeWidth={1.75} style={{ opacity: 0.45 }} />;
    return sortDir === 'desc' ? (
      <ArrowDown size={12} strokeWidth={2} />
    ) : (
      <ArrowUp size={12} strokeWidth={2} />
    );
  };

  const renderTwinBar = (val: number) => {
    const pct = Math.min(48, (Math.abs(val) / maxAbsTwinBps) * 48);
    if (val >= 0) {
      return <div className="twin-bar-pos" style={{ left: '50%', width: `${pct}%` }} />;
    }
    return <div className="twin-bar-neg" style={{ left: `${50 - pct}%`, width: `${pct}%` }} />;
  };

  const formatSigned = (v: number, digits = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;

  const renderHeadToHeadEquitySvg = () => {
    if (!selectedEntry || scopedEpisodes.length === 0) return null;
    const cA = selectedEntry.contender;
    const cB = effectiveCompareContender?.contender;

    let cumA = 0;
    let cumB = 0;
    const ptsA = [0];
    const ptsB = [0];
    scopedEpisodes.forEach((ep) => {
      cumA += cA.episode_summaries[ep.id]?.net_pnl_bps || 0;
      ptsA.push(cumA);
      if (cB) {
        cumB += cB.episode_summaries[ep.id]?.net_pnl_bps || 0;
        ptsB.push(cumB);
      }
    });

    const w = 340;
    const h = 112;
    const padL = 38;
    const padR = 12;
    const padT = 10;
    const padB = 18;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const allVals = [...ptsA, ...(cB ? ptsB : []), 15, -15];
    const minV = Math.min(...allVals) * 1.1;
    const maxV = Math.max(...allVals) * 1.1;
    const span = Math.max(1, maxV - minV);

    const n = Math.max(1, ptsA.length - 1);
    const toX = (i: number) => padL + (i / n) * pw;
    const toY = (v: number) => padT + ((maxV - v) / span) * ph;
    const yZero = toY(0);

    const pathOf = (arr: number[]) =>
      arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');

    // Area under negative curve hatched via #dd-conflict-hatch
    const ddAreaPath = [
      `M ${toX(0).toFixed(1)} ${yZero.toFixed(1)}`,
      ...ptsA.map((v, i) => `L ${toX(i).toFixed(1)} ${toY(Math.min(0, v)).toFixed(1)}`),
      `L ${toX(ptsA.length - 1).toFixed(1)} ${yZero.toFixed(1)}`,
      'Z',
    ].join(' ');

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="auto"
        role="img"
        aria-label={`Cumulative net PnL across ${scopedEpisodes.length} scoped episodes`}
        style={{
          display: 'block',
          backgroundColor: '#FFFFFF',
          border: '1px solid var(--rule-hairline)',
          borderRadius: '8px',
        }}
      >
        <path d={ddAreaPath} fill="url(#dd-conflict-hatch)" />
        <line
          x1={padL}
          y1={yZero}
          x2={w - padR}
          y2={yZero}
          stroke="#9CA6B0"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <text
          x={padL - 5}
          y={yZero + 3}
          textAnchor="end"
          fontSize="9"
          fill="#4F606E"
          fontFamily="var(--font-mono)"
        >
          0
        </text>
        {Math.abs(padT + 8 - (yZero + 3)) > 12 && (
          <text
            x={padL - 5}
            y={padT + 8}
            textAnchor="end"
            fontSize="9"
            fill="#0B6B49"
            fontFamily="var(--font-mono)"
          >
            +{maxV.toFixed(0)}
          </text>
        )}
        {Math.abs(h - padB - (yZero + 3)) > 12 && (
          <text
            x={padL - 5}
            y={h - padB}
            textAnchor="end"
            fontSize="9"
            fill="#B43220"
            fontFamily="var(--font-mono)"
          >
            {minV.toFixed(0)}
          </text>
        )}

        {cB && (
          <path
            d={pathOf(ptsB)}
            fill="none"
            stroke="#8C5808"
            strokeWidth="1.7"
            strokeDasharray="3.5 2.5"
          />
        )}
        <path d={pathOf(ptsA)} fill="none" stroke="#1D5BD6" strokeWidth="2.1" />
        <circle cx={toX(ptsA.length - 1)} cy={toY(ptsA[ptsA.length - 1])} r="3.2" fill="#1D5BD6" />
        <text
          x={w - padR}
          y={h - 4}
          textAnchor="end"
          fontSize="8.8"
          fill="#4F606E"
          fontFamily="var(--font-mono)"
        >
          {scopedEpisodes.length} scoped episodes (bps)
        </text>
      </svg>
    );
  };

  return (
    <div>
      {/* Shared SVG Diagonal Conflict Hatch Definition */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <pattern
            id="dd-conflict-hatch"
            width="6"
            height="6"
            patternTransform="rotate(-45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" fill="#FAEAE7" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#E5B7AE" strokeWidth="1.75" />
          </pattern>
        </defs>
      </svg>

      {/* Filter Toolbar */}
      <div className="filter-bar" role="region" aria-label="Leaderboard scope filters">
        <div className="filter-group">
          <span className="filter-group-label">Market:</span>
          {ASSET_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="pill-btn"
              aria-pressed={assetFilter === opt.key}
              onClick={() => setAssetFilter(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="filter-group">
          <span className="filter-group-label">Regime:</span>
          {REGIME_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="pill-btn"
              aria-pressed={regimeFilter === opt.key}
              onClick={() => setRegimeFilter(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="filter-group">
          <span className="filter-group-label">Cohort:</span>
          {[
            { k: 'all', l: 'All (12)' },
            { k: 'decision_model', l: 'Decision Models (9)' },
            { k: 'quant_baseline', l: 'Quant Baselines (3)' },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              className="pill-btn"
              aria-pressed={familyFilter === item.k}
              onClick={() => setFamilyFilter(item.k as typeof familyFilter)}
            >
              {item.l}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Metrology Shell */}
      <div className="leaderboard-split">
        <section id="leaderboard-plate" className="plate" aria-label="Decision Model Rankings">
          <div className="plate-header">
            <h2>Empirical Intraday Scalping Leaderboard</h2>
            <span className="plate-meta">
              <span className="desktop-hint">
                Click or press Enter on any column header to sort · Select a row to audit calibration &amp; equity
              </span>
              <span className="mobile-scroll-cue">Swipe table → for Mirror, DD, ECE &amp; Latency</span>
            </span>
          </div>

          <div className="table-scroll">
            <table className="bench-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center', width: '36px' }}>#</th>
                  <th>Contender &amp; Endpoint</th>
                  <th className="sortable num-col" aria-sort={getAriaSort('scalp_score')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('scalp_score')}
                    >
                      Score {renderSortIcon('scalp_score')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('net_pnl_bps')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('net_pnl_bps')}
                    >
                      Net (bps) {renderSortIcon('net_pnl_bps')}
                    </button>
                  </th>
                  <th className="sortable" aria-sort={getAriaSort('mirror_symmetry_pct')}>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('mirror_symmetry_pct')}
                    >
                      Orig / Mirror {renderSortIcon('mirror_symmetry_pct')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('max_drawdown_bps')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('max_drawdown_bps')}
                    >
                      Max DD {renderSortIcon('max_drawdown_bps')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('sharpe')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('sharpe')}
                    >
                      Sharpe {renderSortIcon('sharpe')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('ece')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('ece')}
                    >
                      ECE {renderSortIcon('ece')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('latency_p50_ms')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('latency_p50_ms')}
                    >
                      P50 {renderSortIcon('latency_p50_ms')}
                    </button>
                  </th>
                  <th className="sortable num-col" aria-sort={getAriaSort('cost_per_1k_usd')}>
                    <button
                      type="button"
                      className="th-sort-btn num-align"
                      onClick={() => handleSort('cost_per_1k_usd')}
                    >
                      Cost/1k {renderSortIcon('cost_per_1k_usd')}
                    </button>
                  </th>
                  <th style={{ textAlign: 'center' }}>Audit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ contender: c, slice: s }, idx) => {
                  const isSel = selectedEntry?.contender.id === c.id;
                  const highDd = s.max_drawdown_bps > 220;
                  return (
                    <tr
                      key={c.id}
                      className={`bench-row ${isSel ? 'is-selected' : ''}`}
                      tabIndex={0}
                      aria-selected={isSel}
                      onClick={() => onSelectContender(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectContender(c.id);
                        }
                      }}
                    >
                      <td className="rank-cell">
                        {idx < 3 ? <span className="rank-top">{idx + 1}</span> : idx + 1}
                      </td>
                      <td className="contender-col">
                        <div className="model-name-row">
                          <span className="model-name">{c.display_name}</span>
                          <span
                            className={`badge-family ${
                              c.family === 'decision_model' ? 'is-decision' : ''
                            }`}
                          >
                            {c.family === 'decision_model' ? 'System One' : 'Baseline'}
                          </span>
                        </div>
                        <div className="model-sub">
                          <span className="model-vendor">{c.vendor}</span>
                          <span className="model-dot" aria-hidden="true">
                            ·
                          </span>
                          <span className="model-slug">{c.resolved_model}</span>
                        </div>
                      </td>

                      <td className="num-col">
                        <div className="score-bar-wrap">
                          <span className="score-val">{s.scalp_score.toFixed(1)}</span>
                          <div className="score-track" aria-hidden="true">
                            <div
                              className="score-fill"
                              style={{ width: `${Math.min(100, Math.max(4, s.scalp_score))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className={`num-col num ${s.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'}`}>
                        {formatSigned(s.net_pnl_bps, 1)}
                      </td>

                      <td className="twin-tape-cell">
                        <div className="twin-tape-bars">
                          <div className="twin-row" title="Original Uninverted Episodes Net PnL">
                            <span className="twin-tag">ORG</span>
                            <div className="twin-horizon">
                              <div className="twin-zero" />
                              {renderTwinBar(s.orig_net_pnl_bps)}
                            </div>
                            <span className="twin-num">{formatSigned(s.orig_net_pnl_bps, 0)}</span>
                          </div>
                          <div className="twin-row" title="Price-Inverted Mirror Episodes Net PnL">
                            <span className="twin-tag">MIR</span>
                            <div className="twin-horizon">
                              <div className="twin-zero" />
                              {renderTwinBar(s.mirror_net_pnl_bps)}
                            </div>
                            <span className="twin-num">{formatSigned(s.mirror_net_pnl_bps, 0)}</span>
                          </div>
                        </div>
                      </td>

                      <td className="num-col num">
                        <span className={`dd-cell-wrap ${highDd ? 'is-hatched-dd' : ''}`}>
                          {highDd && (
                            <svg
                              className="hatch-bg-svg"
                              viewBox="0 0 80 24"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                            >
                              <rect width="80" height="24" fill="url(#dd-conflict-hatch)" />
                            </svg>
                          )}
                          <span style={{ position: 'relative', zIndex: 1 }}>
                            -{s.max_drawdown_bps.toFixed(1)}
                          </span>
                        </span>
                      </td>

                      <td className="num-col num">{s.sharpe.toFixed(2)}</td>

                      <td className="num-col num">{s.ece.toFixed(3)}</td>

                      <td className="num-col num">
                        {c.family === 'quant_baseline' ? '0.4 ms' : `${s.latency_p50_ms.toFixed(0)} ms`}
                      </td>

                      <td className="num-col num">
                        {c.family === 'quant_baseline'
                          ? '$0.00'
                          : `$${s.cost_per_1k_usd.toFixed(3)}`}
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn-row-replay"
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
                          <Play size={11} strokeWidth={2.2} />
                          Replay
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pinned Right Head-to-Head Calibration & Equity Summary Panel */}
        {selectedEntry && (
          <aside
            className="plate inspector-plate"
            aria-label="Head-to-Head Calibration and Equity Summary"
          >
            <div className="plate-header" style={{ alignItems: 'center' }}>
              <div>
                <h2>{selectedEntry.contender.display_name}</h2>
                <span className="plate-meta">{selectedEntry.contender.vendor}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label
                  htmlFor="h2h-compare-select"
                  style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', fontWeight: 600 }}
                >
                  vs
                </label>
                <select
                  id="h2h-compare-select"
                  className="select-input"
                  style={{ padding: '4px 7px', fontSize: '0.76rem', maxWidth: '146px' }}
                  value={effectiveCompareContender?.contender.id || ''}
                  onChange={(e) => setCompareId(e.target.value)}
                  aria-label="Head-to-head comparator model"
                >
                  {data.contenders
                    .filter((c) => c.id !== selectedEntry.contender.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.display_name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="inspector-body">
              <div>
                <div className="inspector-section-title" style={{ marginTop: 0 }}>
                  <span>Head-to-Head Equity Summary</span>
                  <span
                    className={`num ${
                      selectedEntry.slice.net_pnl_bps >= 0 ? 'pos-val' : 'neg-val'
                    }`}
                    style={{ fontSize: '0.78rem' }}
                  >
                    {formatSigned(selectedEntry.slice.net_pnl_bps, 1)} bps
                  </span>
                </div>
                {renderHeadToHeadEquitySvg()}
              </div>

              <div>
                <div className="inspector-section-title">
                  <span>
                    10-Bar Calibration (<code className="num">noul</code>)
                  </span>
                  <span className="num" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    {selectedEntry.slice.total_decisions} steps
                  </span>
                </div>
                <CalibrationPlot
                  bins={selectedEntry.slice.calibration_bins}
                  ece={selectedEntry.slice.ece}
                  brier={selectedEntry.slice.brier}
                  modelName={selectedEntry.contender.display_name}
                  compareBins={effectiveCompareContender?.slice.calibration_bins}
                  compareName={effectiveCompareContender?.contender.display_name}
                />
              </div>

              <div>
                <div className="inspector-section-title">
                  <span>Friction &amp; Risk Attribution</span>
                  <span className="num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    Symmetry: {selectedEntry.slice.mirror_symmetry_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="kv-grid">
                  <div className="kv-item">
                    <div className="kv-label">Gross Alpha</div>
                    <div className="kv-val">
                      {formatSigned(selectedEntry.slice.gross_pnl_bps, 1)} bps
                    </div>
                  </div>
                  <div className="kv-item kv-item-hatched">
                    <svg
                      className="hatch-bg-svg"
                      viewBox="0 0 160 54"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect width="160" height="54" fill="url(#dd-conflict-hatch)" />
                    </svg>
                    <div className="kv-label" style={{ position: 'relative', zIndex: 1 }}>
                      Spread + Slippage
                    </div>
                    <div className="kv-val neg-val" style={{ position: 'relative', zIndex: 1 }}>
                      -
                      {(
                        selectedEntry.slice.spread_cost_bps +
                        selectedEntry.slice.slippage_cost_bps
                      ).toFixed(1)}{' '}
                      bps
                    </div>
                  </div>
                  <div className="kv-item">
                    <div className="kv-label">Profit Factor / Win%</div>
                    <div className="kv-val">
                      {selectedEntry.slice.profit_factor.toFixed(2)} ·{' '}
                      {selectedEntry.slice.win_rate_pct.toFixed(0)}%
                    </div>
                  </div>
                  <div className="kv-item">
                    <div className="kv-label">Calmar / Trades</div>
                    <div className="kv-val">
                      {selectedEntry.slice.calmar.toFixed(2)} · {selectedEntry.slice.trades_count}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="inspector-section-title">
                  <span>Closed-Loop Action Allocation</span>
                  <span className="num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    Exposure: {selectedEntry.slice.exposure_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="mix-strip" role="img" aria-label="Long, Flat, Short proportion bar">
                  <div
                    style={{
                      width: `${selectedEntry.slice.action_mix.long_pct}%`,
                      backgroundColor: 'var(--alpha-pos-fill)',
                    }}
                  />
                  <div
                    style={{
                      width: `${selectedEntry.slice.action_mix.flat_pct}%`,
                      backgroundColor: 'var(--bg-well-deep)',
                    }}
                  />
                  <div
                    style={{
                      width: `${selectedEntry.slice.action_mix.short_pct}%`,
                      backgroundColor: 'var(--alpha-neg-fill)',
                    }}
                  />
                </div>
                <div className="mix-legend">
                  <span className="pos-val">LONG {selectedEntry.slice.action_mix.long_pct}%</span>
                  <span>FLAT {selectedEntry.slice.action_mix.flat_pct}%</span>
                  <span className="neg-val">SHORT {selectedEntry.slice.action_mix.short_pct}%</span>
                </div>
              </div>

              <button
                type="button"
                className="btn-primary-action"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => onJumpToReplay(selectedEntry.contender.id)}
              >
                <Play size={14} strokeWidth={2} />
                Step Through {selectedEntry.contender.display_name} Trades
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
