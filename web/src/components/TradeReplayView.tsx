import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  IChartApi,
  ISeriesApi,
  ISeriesMarkersPluginApi,
  LineSeries,
  LineStyle,
  SeriesMarker,
  Time,
  UTCTimestamp,
} from 'lightweight-charts';
import { FlipVertical2, Pause, Play, RotateCcw, SkipBack, SkipForward, Sparkles } from 'lucide-react';
import { EpisodeReplayBundle, LeaderboardPayload, TrajectoryStep } from '../types';
import { computeTraitProfile } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { REPLAY_PRESETS, ReplayPreset } from '../comparisons';
import { trackEvent } from '../analytics';
import { AssetIcon } from './AssetIcon';
import { ConditionIcon } from './ConditionIcon';
import { VendorIcon } from './VendorIcon';
import { ShareBar } from './ShareBar';

interface TradeReplayViewProps {
  leaderboard: LeaderboardPayload;
  locale: LocaleCode;
  initialModelA?: string;
  initialModelB?: string;
  initialEpisodeId?: string;
  onOpenModelDetail: (id: string, e?: React.MouseEvent) => void;
}

const REGIME_LABELS: Record<string, string> = {
  trend_breakout: 'Breakout',
  mean_reversion: 'Range Chop',
  volatility_spike: 'Sharp Reversal',
};

export const TradeReplayView: React.FC<TradeReplayViewProps> = ({
  leaderboard,
  locale,
  initialModelA,
  initialModelB,
  initialEpisodeId,
  onOpenModelDetail,
}) => {
  const t = UI_DICTIONARY[locale];
  const firstSysOne = leaderboard.contenders.find((c) => c.family === 'decision_model')?.id;
  const defaultModelA = initialModelA || firstSysOne || leaderboard.contenders[0]?.id || '';
  const defaultModelB =
    initialModelB && initialModelB !== defaultModelA
      ? initialModelB
      : leaderboard.contenders.find((c) => c.id !== defaultModelA && c.family === 'decision_model')
          ?.id ||
        leaderboard.contenders[1]?.id ||
        defaultModelA;

  const [episodeId, setEpisodeId] = useState<string>(
    initialEpisodeId || leaderboard.episodes_index[0]?.id || 'EP-01'
  );
  const [modelA, setModelA] = useState<string>(defaultModelA);
  const [modelB, setModelB] = useState<string>(defaultModelB);
  const [bundle, setBundle] = useState<EpisodeReplayBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [stepCursor, setStepCursor] = useState<number>(29);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(380);

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const vwapSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);

  useEffect(() => {
    if (initialModelA && initialModelA !== modelA) {
      setModelA(initialModelA);
      if (initialModelA === modelB) {
        const alt = leaderboard.contenders.find((c) => c.id !== initialModelA)?.id;
        if (alt) setModelB(alt);
      }
    }
  }, [initialModelA]);

  useEffect(() => {
    if (initialModelB && initialModelB !== modelB && initialModelB !== modelA) {
      setModelB(initialModelB);
    }
  }, [initialModelB]);

  useEffect(() => {
    if (initialEpisodeId) {
      setEpisodeId(initialEpisodeId);
    }
  }, [initialEpisodeId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/data/episodes/${episodeId}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: EpisodeReplayBundle) => {
        if (!cancelled) {
          setBundle(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Could not load episode ${episodeId}: ${String(err)}`);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [episodeId]);

  // Playback timer
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepCursor((prev) => {
        if (prev >= 29) {
          setPlaying(false);
          return 29;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setPlaying(false);
        setStepCursor((s) => Math.min(29, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setPlaying(false);
        setStepCursor((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Initialize TradingView Lightweight Chart
  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 330,
      layout: {
        background: { type: ColorType.Solid, color: '#FFFFFF' },
        textColor: '#374653',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#ECEAE2' },
        horzLines: { color: '#ECEAE2' },
      },
      rightPriceScale: {
        borderColor: '#D4D1C7',
      },
      timeScale: {
        borderColor: '#D4D1C7',
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: '#4F606E', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#4F606E', width: 1, style: LineStyle.Dashed },
      },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: '#12875D',
      downColor: '#CF402C',
      borderVisible: false,
      wickUpColor: '#12875D',
      wickDownColor: '#CF402C',
    });

    const vwap = chart.addSeries(LineSeries, {
      color: '#1B4D89',
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ema = chart.addSeries(LineSeries, {
      color: '#8A8578',
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const markersPlugin = createSeriesMarkers(candles, []);

    chartRef.current = chart;
    candleSeriesRef.current = candles;
    vwapSeriesRef.current = vwap;
    emaSeriesRef.current = ema;
    markersPluginRef.current = markersPlugin;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (chartRef.current && entry.contentRect.width > 0) {
          chartRef.current.applyOptions({ width: Math.floor(entry.contentRect.width) });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Update chart series up to current stepCursor
  useEffect(() => {
    if (!bundle || !candleSeriesRef.current || !vwapSeriesRef.current || !emaSeriesRef.current) {
      return;
    }

    // Synthetic relative UTC timestamp starting at 09:30:00 so minute ticks read naturally (t=0 -> 10:10)
    const baseEpoch = 1735689600 + 40 * 60;
    const visibleBars = bundle.bars.filter((b) => b.t <= stepCursor + 1);

    const candleData = visibleBars.map((b) => ({
      time: (baseEpoch + b.t * 60) as UTCTimestamp,
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
    }));

    const vwapData = visibleBars.map((b) => ({
      time: (baseEpoch + b.t * 60) as UTCTimestamp,
      value: b.vwap,
    }));

    const emaData = visibleBars.map((b) => ({
      time: (baseEpoch + b.t * 60) as UTCTimestamp,
      value: b.ema9,
    }));

    candleSeriesRef.current.setData(candleData);
    vwapSeriesRef.current.setData(vwapData);
    emaSeriesRef.current.setData(emaData);

    // Build trade transition markers for Model A + Active Window start marker
    const markers: SeriesMarker<Time>[] = [
      {
        time: baseEpoch as UTCTimestamp,
        position: 'aboveBar',
        color: '#111C24',
        shape: 'square',
        text: 'START t=0',
      },
    ];

    const trajA = bundle.trajectories[modelA]?.steps || [];
    let prevAct: string = 'flat';
    trajA.forEach((st) => {
      if (st.s > stepCursor) return;
      if (st.a !== prevAct) {
        const barTime = (baseEpoch + st.s * 60) as UTCTimestamp;
        if (st.a === 'long') {
          markers.push({
            time: barTime,
            position: 'belowBar',
            color: '#0B6B49',
            shape: 'arrowUp',
            text: `A: LONG ${Math.abs(st.sz).toFixed(2)}x`,
          });
        } else if (st.a === 'short') {
          markers.push({
            time: barTime,
            position: 'aboveBar',
            color: '#B43220',
            shape: 'arrowDown',
            text: `A: SHORT ${Math.abs(st.sz).toFixed(2)}x`,
          });
        } else if (prevAct !== 'flat') {
          markers.push({
            time: barTime,
            position: 'inBar',
            color: '#4F606E',
            shape: 'circle',
            text: 'A: EXIT',
          });
        }
        prevAct = st.a;
      }
    });

    markers.sort((x, y) => Number(x.time) - Number(y.time));
    markersPluginRef.current?.setMarkers(markers);
    chartRef.current?.timeScale().fitContent();
  }, [bundle, stepCursor, modelA]);

  const contenderMap = useMemo(() => {
    const m: Record<string, (typeof leaderboard.contenders)[0]> = {};
    leaderboard.contenders.forEach((c) => {
      m[c.id] = c;
    });
    return m;
  }, [leaderboard]);

  const toggleMirrorTwin = () => {
    if (episodeId.endsWith('M')) {
      setEpisodeId(episodeId.slice(0, -1));
    } else {
      setEpisodeId(`${episodeId}M`);
    }
  };

  const trajA = bundle?.trajectories[modelA];
  const trajB = bundle?.trajectories[modelB];
  const stepA: TrajectoryStep | undefined = trajA?.steps[stepCursor];
  const stepB: TrajectoryStep | undefined = trajB?.steps[stepCursor];

  // Build Dual Equity SVG path up to stepCursor
  const renderEquityCurve = () => {
    if (!trajA || !trajB) return null;
    const w = 780;
    const h = 135;
    const padL = 46;
    const padR = 16;
    const padT = 12;
    const padB = 22;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const ptsA = [0, ...trajA.steps.slice(0, stepCursor + 1).map((s) => s.eq)];
    const ptsB = [0, ...trajB.steps.slice(0, stepCursor + 1).map((s) => s.eq)];
    const allVals = [...ptsA, ...ptsB, 8, -8];
    const minV = Math.min(...allVals) * 1.12;
    const maxV = Math.max(...allVals) * 1.12;
    const span = Math.max(1, maxV - minV);

    const toX = (idx: number) => padL + (idx / 30) * pw;
    const toY = (v: number) => padT + ((maxV - v) / span) * ph;
    const yZero = toY(0);

    const pathOf = (arr: number[]) =>
      arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');

    const areaA = [
      `M ${toX(0).toFixed(1)} ${yZero.toFixed(1)}`,
      ...ptsA.map((v, i) => `L ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`),
      `L ${toX(ptsA.length - 1).toFixed(1)} ${yZero.toFixed(1)}`,
      'Z',
    ].join(' ');

    const lastA = ptsA[ptsA.length - 1];
    const lastB = ptsB[ptsB.length - 1];

    return (
      <div style={{ borderTop: '1px solid var(--rule-hairline)' }}>
        <div className="chart-meta-bar">
          <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
            Cumulative Session PnL
          </span>
          <span className="chart-legend-group">
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-primary" />
              <span>
                A: {contenderMap[modelA]?.display_name || modelA} (
                <span className="num">
                  {lastA >= 0 ? '+' : ''}
                  {lastA.toFixed(1)} bps
                </span>
                )
              </span>
            </span>
            <span className="chart-legend-item">
              <span className="chart-swatch chart-swatch-ref" />
              <span>
                B: {contenderMap[modelB]?.display_name || modelB} (
                <span className="num">
                  {lastB >= 0 ? '+' : ''}
                  {lastB.toFixed(1)} bps
                </span>
                )
              </span>
            </span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="auto"
          role="img"
          aria-label="Head-to-head cumulative net PnL curve in basis points"
          style={{ display: 'block', backgroundColor: '#FFFFFF' }}
        >
          {[0.25, 0.75].map((fr) => (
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
          <path d={areaA} fill="rgba(27, 77, 137, 0.08)" />
          <line
            x1={padL}
            y1={yZero}
            x2={w - padR}
            y2={yZero}
            stroke="#9CA6B0"
            strokeWidth="1.1"
            strokeDasharray="3.5 3"
          />
          <text
            x={padL - 6}
            y={yZero + 3}
            textAnchor="end"
            fontSize="9.5"
            fill="#687785"
            fontFamily="var(--font-mono)"
          >
            0 bps
          </text>
          {Math.abs(padT + 8 - (yZero + 3)) > 14 && (
            <text
              x={padL - 6}
              y={padT + 8}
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
              x={padL - 6}
              y={h - padB}
              textAnchor="end"
              fontSize="9.2"
              fill="#687785"
              fontFamily="var(--font-mono)"
            >
              {minV.toFixed(0)}
            </text>
          )}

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
            strokeWidth="2.1"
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
            r="3.4"
            fill="#FFFFFF"
            stroke="#1B4D89"
            strokeWidth="1.75"
          />
        </svg>
      </div>
    );
  };

  const renderStepCard = (
    slotLabel: string,
    accentHex: string,
    contenderId: string,
    step: TrajectoryStep | undefined
  ) => {
    const info = contenderMap[contenderId];
    if (!step) {
      return (
        <div className="plate">
          <div className="plate-header">
            <h2>
              {slotLabel}: {info?.display_name || contenderId}
            </h2>
          </div>
          <div className="inspector-body">No trajectory recorded for this contender.</div>
        </div>
      );
    }

    const [pLong, pFlat, pShort] = step.p;
    const actBadgeColor =
      step.a === 'long'
        ? 'var(--alpha-pos)'
        : step.a === 'short'
        ? 'var(--alpha-neg)'
        : 'var(--ink-secondary)';

    return (
      <section className="plate" aria-label={`${slotLabel} step telemetry`}>
        <div className="plate-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <VendorIcon vendor={info?.vendor || ''} modelId={contenderId} size="sm" />
            <span>
              {slotLabel}: {info?.display_name || contenderId}
            </span>
          </h2>
          <span className="num" style={{ fontSize: '0.8rem', fontWeight: 600, color: actBadgeColor }}>
            {step.a.toUpperCase()} {step.a !== 'flat' ? `(${Math.abs(step.sz).toFixed(2)}x)` : ''}
          </span>
        </div>

        <div className="inspector-body" style={{ gap: 12 }}>
          <div className="kv-grid">
            <div className="kv-item">
              <div className="kv-label">Cumulative Net PnL</div>
              <div className={`kv-val ${step.eq >= 0 ? 'pos-val' : 'neg-val'}`}>
                {step.eq >= 0 ? '+' : ''}
                {step.eq.toFixed(2)} bps
              </div>
            </div>
            <div className="kv-item">
              <div className="kv-label">Step Return / Latency</div>
              <div className="kv-val">
                {step.net >= 0 ? '+' : ''}
                {step.net.toFixed(2)} bps · {step.ms.toFixed(0)}ms
              </div>
            </div>
          </div>

          <div>
            <div className="inspector-section-title" style={{ marginTop: 0 }}>
              <span>
                <code className="num">choice</code> Stance Probabilities
              </span>
              <span className="num" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                Step {step.s + 1}/30
              </span>
            </div>
            <div className="prob-ticket-grid" role="group" aria-label="Action probabilities">
              {[
                { key: 'long', label: 'LONG', prob: pLong, tone: 'pos' },
                { key: 'flat', label: 'FLAT', prob: pFlat, tone: 'neutral' },
                { key: 'short', label: 'SHORT', prob: pShort, tone: 'neg' },
              ].map((opt) => {
                const isChosen = step.a === opt.key;
                return (
                  <div
                    key={opt.key}
                    className={`prob-ticket prob-tone-${opt.tone} ${isChosen ? 'is-chosen' : ''}`}
                  >
                    <span className="prob-ticket-label">{opt.label}</span>
                    <span className="prob-ticket-val num">{(opt.prob * 100).toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '7px 10px',
              borderRadius: '6px',
              backgroundColor: 'var(--bg-vellum)',
              border: '1px solid var(--rule-hairline)',
              fontSize: '0.78rem',
            }}
          >
            <span>
              <code className="num">noul</code> P(+1 ATR &lt; 10m):{' '}
              <strong className="num">{(step.u * 100).toFixed(1)}%</strong>
            </span>
            <span
              className="num"
              style={{
                fontWeight: 600,
                color: step.ugt === 1 ? 'var(--alpha-pos)' : 'var(--alpha-neg)',
              }}
            >
              Realized: {step.ugt === 1 ? '+1 ATR HIT' : '-1 ATR HIT'}
            </span>
          </div>
        </div>
      </section>
    );
  };

  const applyPreset = (preset: ReplayPreset) => {
    setEpisodeId(preset.episodeId);
    setModelA(preset.modelA);
    setModelB(preset.modelB);
    setStepCursor(0);
    setPlaying(true);
    const base = buildLocalizedPath(locale, '/replay');
    const qs = new URLSearchParams({
      model: preset.modelA,
      vs: preset.modelB,
      episode: preset.episodeId,
    }).toString();
    window.history.replaceState(null, '', `${base}?${qs}`);
    trackEvent('select_replay_preset', { preset_id: preset.id, locale });
  };

  const replayShareUrl = `https://scalpbench.org${buildLocalizedPath(
    locale,
    '/replay'
  )}?model=${encodeURIComponent(modelA)}&vs=${encodeURIComponent(
    modelB
  )}&episode=${encodeURIComponent(episodeId)}`;

  return (
    <div>
      {/* Curated 1-Click Dramatic Matchup Presets */}
      <div className="filter-bar" role="region" aria-label="Featured replay scenarios" style={{ marginBottom: '10px' }}>
        <div className="filter-group">
          <span className="filter-group-label">{t.presetLabel}</span>
          {REPLAY_PRESETS.map((preset) => {
            const isActive =
              episodeId === preset.episodeId &&
              modelA === preset.modelA &&
              modelB === preset.modelB;
            return (
              <button
                key={preset.id}
                type="button"
                className="pill-btn"
                aria-pressed={isActive}
                onClick={() => applyPreset(preset)}
              >
                <Sparkles size={12} strokeWidth={2} />
                <span>{t[preset.labelKey]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="replay-controls-bar" role="region" aria-label="Trade replay controls">
        <div className="control-cluster">
          <label htmlFor="ep-select" className="filter-group-label">
            Episode:
          </label>
          <select
            id="ep-select"
            className="select-input"
            value={episodeId}
            onChange={(e) => {
              setPlaying(false);
              setEpisodeId(e.target.value);
            }}
          >
            {leaderboard.episodes_index.map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.id} · {ep.asset} · {REGIME_LABELS[ep.regime] || ep.regime}{' '}
                {ep.is_mirror ? '(Mirror Twin)' : '(Original)'} [{ep.summary.net_move_bps >= 0 ? '+' : ''}
                {ep.summary.net_move_bps.toFixed(0)} bps]
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`icon-btn ${episodeId.endsWith('M') ? 'is-active' : ''}`}
            onClick={toggleMirrorTwin}
            title="Switch instantaneously between Original historical episode and its Price-Inverted Mirror Twin"
          >
            <FlipVertical2 size={14} strokeWidth={1.9} />
            {episodeId.endsWith('M') ? 'Viewing Mirror Twin (Flip to Orig)' : 'Flip to Mirror Twin'}
          </button>
        </div>

        <div className="control-cluster">
          <label htmlFor="model-a-select" className="filter-group-label">
            Model A:
          </label>
          <select
            id="model-a-select"
            className="select-input"
            value={modelA}
            onChange={(e) => setModelA(e.target.value)}
          >
            {leaderboard.contenders.map((c) => (
              <option key={c.id} value={c.id}>
                {c.display_name} ({c.vendor})
              </option>
            ))}
          </select>

          <label htmlFor="model-b-select" className="filter-group-label">
            vs Model B:
          </label>
          <select
            id="model-b-select"
            className="select-input"
            value={modelB}
            onChange={(e) => setModelB(e.target.value)}
          >
            {leaderboard.contenders.map((c) => (
              <option key={c.id} value={c.id}>
                {c.display_name} ({c.vendor})
              </option>
            ))}
          </select>

          <ShareBar
            locale={locale}
            surface="trade_replay"
            shareUrl={replayShareUrl}
            shareText={`${contenderMap[modelA]?.display_name || modelA} vs ${
              contenderMap[modelB]?.display_name || modelB
            } — 1m Candlestick Decision Replay (${episodeId}) on ScalpBench`}
          />
        </div>
      </div>

      {error && (
        <div
          className="plate"
          style={{ padding: '18px', marginBottom: '14px', color: 'var(--alpha-neg)' }}
        >
          {error}
        </div>
      )}

      <div className="replay-grid">
        <section className="plate" aria-label="1-minute Candlestick and Equity Replay">
          <div className="plate-header">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {bundle ? (
                <>
                  <span>{bundle.id} ·</span>
                  <span className="cell-with-icon">
                    <AssetIcon asset={bundle.asset} size={16} />
                    <span>{bundle.asset_name}</span>
                  </span>
                  <span>·</span>
                  <span className="cell-with-icon">
                    <ConditionIcon condition={bundle.regime} size={16} />
                    <span>{REGIME_LABELS[bundle.regime] || bundle.regime}</span>
                  </span>
                  {bundle.is_mirror && <span>(Mirror)</span>}
                </>
              ) : (
                t.replayH1
              )}
            </h1>
            {bundle && (
              <span className="plate-meta num">
                Spread: {bundle.spread_bps.toFixed(2)} bps · Mean ATR:{' '}
                {bundle.summary.mean_atr_bps.toFixed(2)} bps/m · Underlying Move:{' '}
                {bundle.summary.net_move_bps >= 0 ? '+' : ''}
                {bundle.summary.net_move_bps.toFixed(1)} bps
              </span>
            )}
          </div>

          <div className="chart-canvas-wrap">
            <div
              ref={chartContainerRef}
              style={{ width: '100%', height: '330px', opacity: loading ? 0.5 : 1 }}
            />
          </div>
          <div className="chart-foot-bar">
            <span>Normalized 1m OHLC (P₀ = 1000.00)</span>
            <span className="chart-legend-group">
              <span className="chart-legend-item">
                <span className="chart-swatch chart-swatch-primary" />
                <span>Session VWAP</span>
              </span>
              <span className="chart-legend-item">
                <span className="chart-swatch chart-swatch-ref" />
                <span>EMA(9)</span>
              </span>
            </span>
          </div>

          {renderEquityCurve()}

          <div className="scrubber-row">
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setPlaying(false);
                setStepCursor(0);
              }}
              aria-label="Reset to step 1"
            >
              <RotateCcw size={14} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={stepCursor <= 0}
              onClick={() => {
                setPlaying(false);
                setStepCursor((s) => Math.max(0, s - 1));
              }}
              aria-label="Previous minute"
            >
              <SkipBack size={14} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className={`icon-btn ${playing ? 'is-active' : ''}`}
              onClick={() => {
                if (!playing && stepCursor >= 29) {
                  setStepCursor(0);
                }
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={14} strokeWidth={2} /> : <Play size={14} strokeWidth={2} />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={stepCursor >= 29}
              onClick={() => {
                setPlaying(false);
                setStepCursor((s) => Math.min(29, s + 1));
              }}
              aria-label="Next minute"
            >
              <SkipForward size={14} strokeWidth={1.9} />
            </button>

            <input
              type="range"
              min={0}
              max={29}
              value={stepCursor}
              onChange={(e) => {
                setPlaying(false);
                setStepCursor(Number(e.target.value));
              }}
              className="scrubber-slider"
              aria-label="Active trading minute scrubber"
            />

            <span className="num" style={{ fontSize: '0.82rem', fontWeight: 600, minWidth: 84 }}>
              Bar {stepCursor + 1} / 30
            </span>

            <select
              className="select-input"
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              aria-label="Playback speed"
            >
              <option value={650}>1x</option>
              <option value={280}>2.5x</option>
              <option value={110}>6x</option>
            </select>
          </div>
        </section>

          <div className="telemetry-stack">
            {renderStepCard('Model A', '#1B4D89', modelA, stepA)}
            {renderStepCard('Model B', '#8A8578', modelB, stepB)}
          </div>
      </div>
    </div>
  );
};
