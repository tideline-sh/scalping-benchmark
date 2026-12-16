import { ContenderEntry, SliceMetrics } from './types';

export type TierLetter = 'S' | 'A' | 'B' | 'C' | 'D';

export type TraitKey =
  | 'judgment'
  | 'restraint'
  | 'calibration'
  | 'reflex'
  | 'objectivity'
  | 'efficiency';

export interface TraitDefinition {
  key: TraitKey;
  label: string;
  shortLabel: string;
  description: string;
  formatSub: (c: ContenderEntry, s: SliceMetrics) => string;
}

export const TIER_LABELS: Record<TierLetter, string> = {
  S: 'Apex',
  A: 'Strong',
  B: 'Solid',
  C: 'Fair',
  D: 'Weak',
};

const formatSignedBps = (v: number): string => `${v >= 0 ? '+' : ''}${v.toFixed(0)} bps`;

export const TRAIT_AXES: TraitDefinition[] = [
  {
    key: 'judgment',
    label: 'Judgment',
    shortLabel: 'Judgment',
    description: 'Foresight & directional signal quality under real-world friction',
    formatSub: (_c, s) => formatSignedBps(s.net_pnl_bps),
  },
  {
    key: 'restraint',
    label: 'Restraint',
    shortLabel: 'Restraint',
    description: 'Impulse control — abstaining from noise and bounding worst-case loss',
    formatSub: (_c, s) => `-${s.max_drawdown_bps.toFixed(0)} bps`,
  },
  {
    key: 'calibration',
    label: 'Calibration',
    shortLabel: 'Calib.',
    description: 'Self-honesty — how closely stated confidence matches realized hit rates',
    formatSub: (_c, s) => `ECE ${s.ece.toFixed(2)}`,
  },
  {
    key: 'reflex',
    label: 'Reflex',
    shortLabel: 'Reflex',
    description: 'Single-pass System One response speed (median latency)',
    formatSub: (c, s) =>
      c.family === 'quant_baseline' ? '-' : `${s.latency_p50_ms.toFixed(0)} ms`,
  },
  {
    key: 'objectivity',
    label: 'Objectivity',
    shortLabel: 'Object.',
    description: 'Immunity to prior bias when identical input sequences are inverted upside-down',
    formatSub: (_c, s) => `${s.mirror_symmetry_pct.toFixed(0)}% sym`,
  },
  {
    key: 'efficiency',
    label: 'Efficiency',
    shortLabel: 'Effic.',
    description: 'Decision economy — net value per action turnover and API inference cost',
    formatSub: (c, s) =>
      c.family === 'quant_baseline' ? '$0 / 1k' : `$${s.cost_per_1k_usd.toFixed(2)}/1k`,
  },
];

export interface TraitProfile {
  overallScore: number;
  overallTier: TierLetter;
  scores: Record<TraitKey, number>;
  tiers: Record<TraitKey, TierLetter>;
}

function clamp(v: number, lo = 12, hi = 98): number {
  return Math.max(lo, Math.min(hi, v));
}

export function scoreToTier(score: number): TierLetter {
  if (score >= 78) return 'S';
  if (score >= 65) return 'A';
  if (score >= 50) return 'B';
  if (score >= 35) return 'C';
  return 'D';
}

export function gradeNetOutcome(netBps: number, scale = 1): TierLetter {
  const v = netBps / Math.max(0.12, scale);
  if (v >= 220) return 'S';
  if (v >= 55) return 'A';
  if (v >= -35) return 'B';
  if (v >= -160) return 'C';
  return 'D';
}

export function computeTraitProfile(
  contender: ContenderEntry,
  slice: SliceMetrics,
  episodeCount = 24
): TraitProfile {
  const scale = Math.max(0.15, episodeCount / 24);
  const isBaseline = contender.family === 'quant_baseline';

  // 1. Judgment: net signal extraction discounted mildly when recall/activity is near zero
  const netNorm = slice.net_pnl_bps / scale;
  const coverage = Math.min(1.0, 0.62 + 0.38 * (slice.exposure_pct / 8.0));
  const effectiveNet = netNorm > 0 ? netNorm * coverage : netNorm;
  const judgment = clamp(
    effectiveNet >= 0
      ? 54 + Math.min(43, (effectiveNet / 340) * 43)
      : 54 - Math.min(42, (Math.abs(effectiveNet) / 290) * 42)
  );

  // 2. Restraint: tail-loss containment + resistance to rapid impulsive flipping
  const mddNorm = slice.max_drawdown_bps / scale;
  const churnNorm = (slice.spread_cost_bps + slice.slippage_cost_bps) / scale;
  const restraint =
    slice.trades_count === 0 && slice.exposure_pct === 0
      ? 62
      : clamp(97 - mddNorm / 8.2 - churnNorm / 14.0);

  // 3. Calibration: probabilistic self-awareness (1 - ECE)
  const calibration = clamp(102 - slice.ece * 275);

  // 4. Reflex: sub-second System One response speed
  const p50 = slice.latency_p50_ms;
  let reflexRaw = 22;
  if (isBaseline || p50 <= 10) {
    reflexRaw = 96;
  } else if (p50 <= 650) {
    reflexRaw = 90 - ((p50 - 300) / 350) * 6;
  } else if (p50 <= 1050) {
    reflexRaw = 81 - ((p50 - 650) / 400) * 14;
  } else if (p50 <= 1600) {
    reflexRaw = 65 - ((p50 - 1050) / 550) * 16;
  } else if (p50 <= 3500) {
    reflexRaw = 47 - ((p50 - 1600) / 1900) * 15;
  }
  const reflex = clamp(reflexRaw);

  // 5. Objectivity: bilateral consistency under upside-down mirror inversion
  const objectivity = clamp(32 + ((slice.mirror_symmetry_pct - 62) / 32) * 60);

  // 6. Efficiency: inference cost economy + low action waste
  const efficiency = isBaseline
    ? clamp(92 - Math.min(25, churnNorm / 5))
    : clamp(95 - slice.cost_per_1k_usd * 110 - Math.max(0, (churnNorm - 35) / 8));

  const scores: Record<TraitKey, number> = {
    judgment,
    restraint,
    calibration,
    reflex,
    objectivity,
    efficiency,
  };

  const tiers: Record<TraitKey, TierLetter> = {
    judgment: scoreToTier(judgment),
    restraint: scoreToTier(restraint),
    calibration: scoreToTier(calibration),
    reflex: scoreToTier(reflex),
    objectivity: scoreToTier(objectivity),
    efficiency: scoreToTier(efficiency),
  };

  const overallScore =
    0.42 * judgment +
    0.16 * restraint +
    0.16 * calibration +
    0.1 * reflex +
    0.1 * objectivity +
    0.06 * efficiency;

  return {
    overallScore,
    overallTier: scoreToTier(overallScore),
    scores,
    tiers,
  };
}

const MODEL_NOTES: Record<string, string> = {
  'google-gemini-decision-2':
    'Apex all-rounder — #1 net foresight (+583.5 bps, profitable in all 4 markets), field-best calibration (ECE 0.025), and controlled tail risk (-146.6 bps).',
  'liquid-d1.2-ultra':
    'All-round attacker — decisive signal judgment in both normal and inverted worlds, accepts moderate chop risk.',
  'cloudflare-clef':
    'High-gain spearhead — aggressive raw foresight (+476 bps), offset by overconfident odds and higher API cost.',
  'liquid-d1.3-ultra':
    'Steadier successor to d1.2 — sharper probability honesty and tighter sizing, exits big runs earlier.',
  'openai-gpt-6-luna-decisions':
    'Disciplined low-bias verifier (ECE 0.045, 91.6% mirror symmetry) — elite restraint and zero directional bias, cautious on breakouts.',
  'google-gemini-decision-1':
    'Patient sniper — abstained through 99% of noisy states, striking twice with surgical accuracy and tiny loss.',
  'microsoft-decision-1.1':
    'Impulsive responder — detected real moves (+180 bps gross), then burned gains via 170 rapid state flips.',
  'typesafe-jev-1.14':
    'Fastest commercial reflex (577 ms) with honest confidence and clean symmetry, overly skeptical of breakouts.',
  'typesafe-jev-1.13':
    'Earlier Jev release — crisp calibration and low cost, more prone to premature counter-moves than 1.14.',
  'upstage-solar-decide':
    '8-second response lag and uncalibrated probabilities, saved only by staying inactive on most bars.',
  'baseline-donchian-atr':
    'Deterministic 20-bar channel rule — instant, symmetric, excels in clean breakouts, bleeds in false starts.',
  'baseline-ema-ribbon':
    '9/21 moving-average crossover — zero prior bias, whipsawed repeatedly when states oscillate in tight ranges.',
  'baseline-vwap-reversion':
    'Mean-reversion rule — wins range oscillations, suffers severe unhedged losses when regimes shift.',
};

export function describeContender(c: ContenderEntry): string {
  return MODEL_NOTES[c.id] || `${c.vendor} System One decision model.`;
}
