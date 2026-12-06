import React from 'react';
import { LeaderboardPayload } from '../types';

interface RegimeMatrixViewProps {
  data: LeaderboardPayload;
  onJumpToReplay: (modelId: string, episodeId?: string) => void;
}

export const RegimeMatrixView: React.FC<RegimeMatrixViewProps> = ({ data, onJumpToReplay }) => {
  const fmt = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  const cellClass = (v: number) => {
    if (v > 8) return 'num-col num matrix-cell-pos';
    if (v < -8) return 'num-col num matrix-cell-neg';
    return 'num-col num';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <section className="plate" aria-label="Cross-Asset and Regime Performance Matrix">
        <div className="plate-header">
          <h2>Cross-Market &amp; Regime Net PnL Matrix (Basis Points)</h2>
          <span className="plate-meta">
            Net realized returns after ECN bid-ask spread and latency-adjusted fill slippage
          </span>
        </div>

        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>Contender</th>
                <th className="num-col">Total Net</th>
                <th className="num-col">Gold (XAU)</th>
                <th className="num-col">Silver (XAG)</th>
                <th className="num-col">Bitcoin (BTC)</th>
                <th className="num-col">Nasdaq (NQ)</th>
                <th className="num-col">Trend Breakout</th>
                <th className="num-col">Mean Reversion</th>
                <th className="num-col">Volatility Spike</th>
                <th className="num-col">Original (12)</th>
                <th className="num-col">Mirror Twin (12)</th>
                <th className="num-col">Symmetry</th>
              </tr>
            </thead>
            <tbody>
              {data.contenders.map((c) => {
                const o = c.overall;
                return (
                  <tr
                    key={c.id}
                    className="bench-row"
                    tabIndex={0}
                    onClick={() => onJumpToReplay(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onJumpToReplay(c.id);
                      }
                    }}
                    title={`Click or press Enter to inspect ${c.display_name} in 1-minute replay`}
                  >
                    <td>
                      <div className="model-name">{c.display_name}</div>
                      <div className="model-sub">{c.vendor}</div>
                    </td>
                    <td className={cellClass(o.net_pnl_bps)}>{fmt(o.net_pnl_bps)}</td>
                    <td className={cellClass(c.by_asset.XAUUSD?.net_pnl_bps || 0)}>
                      {fmt(c.by_asset.XAUUSD?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_asset.XAGUSD?.net_pnl_bps || 0)}>
                      {fmt(c.by_asset.XAGUSD?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_asset.BTCUSDT?.net_pnl_bps || 0)}>
                      {fmt(c.by_asset.BTCUSDT?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_asset.NAS100?.net_pnl_bps || 0)}>
                      {fmt(c.by_asset.NAS100?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_regime.trend_breakout?.net_pnl_bps || 0)}>
                      {fmt(c.by_regime.trend_breakout?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_regime.mean_reversion?.net_pnl_bps || 0)}>
                      {fmt(c.by_regime.mean_reversion?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(c.by_regime.volatility_spike?.net_pnl_bps || 0)}>
                      {fmt(c.by_regime.volatility_spike?.net_pnl_bps || 0)}
                    </td>
                    <td className={cellClass(o.orig_net_pnl_bps)}>{fmt(o.orig_net_pnl_bps)}</td>
                    <td className={cellClass(o.mirror_net_pnl_bps)}>{fmt(o.mirror_net_pnl_bps)}</td>
                    <td className="num-col num">{o.mirror_symmetry_pct.toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="plate" aria-label="Benchmark Episode Catalog">
        <div className="plate-header">
          <h2>v1.0 Stratified Episode Suite (12 Historical + 12 Price-Inverted Mirrors)</h2>
          <span className="plate-meta">
            Seed {data.seed} · 90m warm-up + 30m active horizon · Anchored at P₀ = 1000.00
          </span>
        </div>

        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>Episode ID</th>
                <th>Market</th>
                <th>Category</th>
                <th>Stratified Regime</th>
                <th>Orientation</th>
                <th className="num-col">ECN Spread</th>
                <th className="num-col">Mean 1m ATR</th>
                <th className="num-col">30m Range</th>
                <th className="num-col">Underlying 30m Drift</th>
                <th className="num-col">+1 ATR Base Rate</th>
              </tr>
            </thead>
            <tbody>
              {data.episodes_index.map((ep) => (
                <tr
                  key={ep.id}
                  className="bench-row"
                  tabIndex={0}
                  onClick={() => onJumpToReplay(data.contenders[0]?.id || '', ep.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onJumpToReplay(data.contenders[0]?.id || '', ep.id);
                    }
                  }}
                >
                  <td className="num" style={{ fontWeight: 600 }}>
                    {ep.id}
                  </td>
                  <td>{ep.asset_name}</td>
                  <td>{ep.category}</td>
                  <td style={{ textTransform: 'capitalize' }}>{ep.regime.replace('_', ' ')}</td>
                  <td>{ep.is_mirror ? 'Mirror Inverted (10⁶/P)' : 'Original Historical'}</td>
                  <td className="num-col num">{ep.spread_bps.toFixed(2)} bps</td>
                  <td className="num-col num">{ep.summary.mean_atr_bps.toFixed(2)} bps</td>
                  <td className="num-col num">{ep.summary.range_bps.toFixed(1)} bps</td>
                  <td
                    className={`num-col num ${
                      ep.summary.net_move_bps >= 0 ? 'pos-val' : 'neg-val'
                    }`}
                  >
                    {fmt(ep.summary.net_move_bps)} bps
                  </td>
                  <td className="num-col num">
                    {(ep.summary.up_edge_base_rate * 100).toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
