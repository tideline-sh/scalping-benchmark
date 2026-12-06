import React from 'react';
import { LeaderboardPayload } from '../types';
import { computeTraitProfile } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { HexRadar } from './HexRadar';
import { AssetIcon } from './AssetIcon';
import { ConditionIcon } from './ConditionIcon';
import { VendorIcon } from './VendorIcon';

interface RegimeMatrixViewProps {
  data: LeaderboardPayload;
  locale: LocaleCode;
  onOpenModelDetail: (modelId: string, e?: React.MouseEvent) => void;
  onJumpToReplay: (modelId: string, episodeId?: string) => void;
}

export const RegimeMatrixView: React.FC<RegimeMatrixViewProps> = ({
  data,
  locale,
  onOpenModelDetail,
  onJumpToReplay,
}) => {
  const t = UI_DICTIONARY[locale];

  const conditionLabels: Record<string, string> = {
    trend_breakout: t.condBreakout,
    mean_reversion: t.condRange,
    volatility_spike: t.condSpike,
  };

  const fmt = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  const cellClass = (v: number) => {
    if (v >= 80) return 'num-col num matrix-cell-pos';
    if (v <= -80) return 'num-col num matrix-cell-neg';
    if (v > 0) return 'num-col num pos-val';
    if (v < 0) return 'num-col num neg-val';
    return 'num-col num';
  };

  const ranked = [...data.contenders]
    .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall, 24) }))
    .sort((a, b) => b.profile.overallScore - a.profile.overallScore);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <section className="plate" aria-label={t.matrixH1}>
        <div className="plate-header">
          <h1>{t.matrixH1}</h1>
        </div>

        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>{t.colModel}</th>
                <th className="center-col">Hex</th>
                <th className="num-col">{t.colScore}</th>
                <th className="num-col">{t.colNetPnl}</th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <AssetIcon asset="XAUUSD" size={13} /> {t.marketGold}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <AssetIcon asset="XAGUSD" size={13} /> {t.marketSilver}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <AssetIcon asset="BTCUSDT" size={13} /> {t.marketBitcoin}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <AssetIcon asset="NAS100" size={13} /> {t.marketNasdaq}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <ConditionIcon condition="trend_breakout" size={13} /> {t.condBreakout}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <ConditionIcon condition="mean_reversion" size={13} /> {t.condRange}
                  </span>
                </th>
                <th className="num-col">
                  <span className="th-inline-icon">
                    <ConditionIcon condition="volatility_spike" size={13} /> {t.condSpike}
                  </span>
                </th>
                <th className="num-col">Normal (12)</th>
                <th className="num-col">Mirror (12)</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map(({ contender: c, profile: p }) => {
                const o = c.overall;
                const detailHref = buildLocalizedPath(locale, `/models/${c.id}`);
                return (
                  <tr
                    key={c.id}
                    className="bench-row"
                    tabIndex={0}
                    onClick={() => onOpenModelDetail(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenModelDetail(c.id);
                      }
                    }}
                    title={`${c.display_name} (${c.vendor})`}
                  >
                    <td>
                      <div className="contender-row-flex" style={{ alignItems: 'center' }}>
                        <VendorIcon vendor={c.vendor} modelId={c.id} size="sm" />
                        <div>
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
                          <div className="model-sub">{c.vendor}</div>
                        </div>
                      </div>
                    </td>
                    <td className="center-col">
                      <HexRadar
                        profile={p}
                        modelName={c.display_name}
                        isBaseline={c.family === 'quant_baseline'}
                        variant="mini"
                      />
                    </td>
                    <td className="num-col num" style={{ fontWeight: 700 }}>
                      {p.overallScore.toFixed(1)}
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="plate" aria-label="Benchmark Episode Catalog">
        <div className="plate-header">
          <h2>24 Evaluation Episodes (12 Historical + 12 Mirrors)</h2>
        </div>

        <div className="table-scroll">
          <table className="bench-table">
            <thead>
              <tr>
                <th>Episode</th>
                <th>{t.specMarkets}</th>
                <th>Category</th>
                <th>Condition</th>
                <th>Orientation</th>
                <th className="num-col">ECN Spread</th>
                <th className="num-col">Mean 1m ATR</th>
                <th className="num-col">30m Range</th>
                <th className="num-col">Underlying Drift</th>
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
                  <td>
                    <span className="cell-with-icon">
                      <AssetIcon asset={ep.asset} size={15} />
                      <span>{ep.asset_name}</span>
                    </span>
                  </td>
                  <td>{ep.category}</td>
                  <td>
                    <span className="cell-with-icon">
                      <ConditionIcon condition={ep.regime} size={15} />
                      <span>{conditionLabels[ep.regime] || ep.regime}</span>
                    </span>
                  </td>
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
