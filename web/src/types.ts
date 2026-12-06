export interface CalibrationBin {
  bin_center: number;
  pred_prob: number;
  empirical_rate: number | null;
  count: number;
}

export interface ActionMix {
  long_pct: number;
  short_pct: number;
  flat_pct: number;
}

export interface SliceMetrics {
  scalp_score: number;
  net_pnl_bps: number;
  gross_pnl_bps: number;
  spread_cost_bps: number;
  slippage_cost_bps: number;
  orig_net_pnl_bps: number;
  mirror_net_pnl_bps: number;
  max_drawdown_bps: number;
  worst_ep_dd_bps: number;
  sharpe: number;
  sortino: number;
  calmar: number;
  profit_factor: number;
  win_rate_pct: number;
  trades_count: number;
  exposure_pct: number;
  long_ratio_pct: number;
  mirror_symmetry_pct: number;
  ece: number;
  brier: number;
  calibration_bins: CalibrationBin[];
  latency_p50_ms: number;
  latency_p95_ms: number;
  cost_per_1k_usd: number;
  total_cost_usd: number;
  total_decisions: number;
  action_mix: ActionMix;
}

export interface EpisodeMiniSummary {
  net_pnl_bps: number;
  max_drawdown_bps: number;
  trades_opened: number;
}

export interface ContenderEntry {
  rank: number;
  id: string;
  display_name: string;
  vendor: string;
  family: 'decision_model' | 'quant_baseline';
  provider: string;
  api_model: string;
  resolved_model: string;
  overall: SliceMetrics;
  by_asset: Record<string, SliceMetrics>;
  by_regime: Record<string, SliceMetrics>;
  by_asset_regime?: Record<string, SliceMetrics>;
  episode_summaries: Record<string, EpisodeMiniSummary>;
}

export interface EpisodeIndexItem {
  id: string;
  pair_id: string;
  asset: string;
  asset_name: string;
  category: string;
  spread_bps: number;
  regime: 'trend_breakout' | 'mean_reversion' | 'volatility_spike';
  is_mirror: boolean;
  summary: {
    net_move_bps: number;
    range_bps: number;
    mean_atr_bps: number;
    up_edge_base_rate: number;
  };
}

export interface LeaderboardPayload {
  benchmark: string;
  version: string;
  seed: number;
  generated_at: string;
  protocol: {
    warmup_bars: number;
    active_bars: number;
    lookahead_calibration_bars: number;
    anchor_price: number;
    anonymized: boolean;
    mirror_paired: boolean;
    total_episodes: number;
    decisions_per_model: number;
  };
  assets: Record<
    string,
    {
      code: string;
      display_name: string;
      category: string;
      spread_bps: number;
    }
  >;
  episodes_index: EpisodeIndexItem[];
  contenders: ContenderEntry[];
}

export interface CompactBar {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  vwap: number;
  ema9: number;
  ema21: number;
  rsi: number;
  atr_bps: number;
}

export interface TrajectoryStep {
  s: number;
  a: 'long' | 'short' | 'flat';
  sz: number;
  p: [number, number, number]; // [long, flat, short]
  u: number;
  ugt: number;
  ms: number;
  net: number;
  eq: number;
  dd: number;
}

export interface ContenderTrajectory {
  net_pnl_bps: number;
  gross_pnl_bps: number;
  spread_cost_bps: number;
  slippage_cost_bps: number;
  max_drawdown_bps: number;
  trades_opened: number;
  steps: TrajectoryStep[];
}

export interface EpisodeReplayBundle {
  id: string;
  pair_id: string;
  asset: string;
  asset_name: string;
  spread_bps: number;
  regime: 'trend_breakout' | 'mean_reversion' | 'volatility_spike';
  is_mirror: boolean;
  summary: {
    net_move_bps: number;
    range_bps: number;
    mean_atr_bps: number;
    up_edge_base_rate: number;
  };
  bars: CompactBar[];
  trajectories: Record<string, ContenderTrajectory>;
}
