"""Quantitative performance, drawdown, mirror-symmetry, and calibration metrics."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple


def _percentile(sorted_vals: List[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return sorted_vals[lo]
    w = pos - lo
    return sorted_vals[lo] * (1.0 - w) + sorted_vals[hi] * w


def compute_calibration(preds: List[float], targets: List[int], n_bins: int = 5) -> Dict[str, Any]:
    """Compute Brier score, Expected Calibration Error (ECE), and reliability curve bins."""
    if not preds or len(preds) != len(targets):
        return {"ece": 0.0, "brier": 0.25, "bins": []}

    n = len(preds)
    brier = sum((p - y) ** 2 for p, y in zip(preds, targets)) / n

    # 10-bin ECE for precision + 5-bin reliability curve for clean visual plotting
    ece = 0.0
    for b in range(10):
        lo = b / 10.0
        hi = (b + 1) / 10.0
        bucket = [(p, y) for p, y in zip(preds, targets) if (lo <= p < hi) or (b == 9 and p == 1.0)]
        if bucket:
            avg_p = sum(x[0] for x in bucket) / len(bucket)
            avg_y = sum(x[1] for x in bucket) / len(bucket)
            ece += (len(bucket) / n) * abs(avg_p - avg_y)

    curve_bins: List[Dict[str, float]] = []
    for b in range(n_bins):
        lo = b / n_bins
        hi = (b + 1) / n_bins
        bucket = [(p, y) for p, y in zip(preds, targets) if (lo <= p < hi) or (b == n_bins - 1 and p == 1.0)]
        center = round((lo + hi) / 2.0, 2)
        if bucket:
            avg_p = sum(x[0] for x in bucket) / len(bucket)
            avg_y = sum(x[1] for x in bucket) / len(bucket)
            curve_bins.append(
                {
                    "bin_center": center,
                    "pred_prob": round(avg_p, 4),
                    "empirical_rate": round(avg_y, 4),
                    "count": len(bucket),
                }
            )
        else:
            curve_bins.append(
                {
                    "bin_center": center,
                    "pred_prob": center,
                    "empirical_rate": None,
                    "count": 0,
                }
            )

    return {
        "ece": round(ece, 4),
        "brier": round(brier, 4),
        "bins": curve_bins,
    }


def compute_slice_metrics(episode_runs: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Aggregate financial, latency, mirror-symmetry, and calibration metrics over a subset of episodes."""
    if not episode_runs:
        return {}

    total_net_bps = sum(ep["net_pnl_bps"] for ep in episode_runs)
    total_gross_bps = sum(ep["gross_pnl_bps"] for ep in episode_runs)
    total_spread_bps = sum(ep["spread_cost_bps"] for ep in episode_runs)
    total_slip_bps = sum(ep["slippage_cost_bps"] for ep in episode_runs)

    # Sequential portfolio equity across ordered episodes for portfolio-level Max Drawdown
    cum_eq = 0.0
    peak_eq = 0.0
    portfolio_mdd_bps = 0.0
    worst_ep_mdd_bps = 0.0
    step_returns: List[float] = []
    all_trade_pnls: List[float] = []
    all_latencies: List[float] = []
    all_preds: List[float] = []
    all_targets: List[int] = []

    long_steps = 0
    short_steps = 0
    flat_steps = 0
    total_steps = 0
    total_trades = 0
    total_cost_usd = 0.0
    total_tokens = 0

    orig_net_bps = 0.0
    mirror_net_bps = 0.0
    by_ep_id: Dict[str, Dict[str, Any]] = {}

    for ep in episode_runs:
        by_ep_id[ep["episode_id"]] = ep
        worst_ep_mdd_bps = max(worst_ep_mdd_bps, ep["max_drawdown_bps"])
        total_trades += ep["trades_opened"]
        all_trade_pnls.extend(ep.get("trade_pnls", []))

        if ep["is_mirror"]:
            mirror_net_bps += ep["net_pnl_bps"]
        else:
            orig_net_bps += ep["net_pnl_bps"]

        for st in ep["steps"]:
            total_steps += 1
            r = st["step_net_bps"]
            step_returns.append(r)
            cum_eq += r
            peak_eq = max(peak_eq, cum_eq)
            portfolio_mdd_bps = max(portfolio_mdd_bps, peak_eq - cum_eq)

            act = st["action"]
            if act == "long":
                long_steps += 1
            elif act == "short":
                short_steps += 1
            else:
                flat_steps += 1

            all_latencies.append(st["latency_ms"])
            all_preds.append(st["up_edge"])
            all_targets.append(st["up_edge_gt"])
            total_cost_usd += st.get("cost_usd", 0.0)
            total_tokens += st.get("input_tokens", 0)

    effective_mdd_bps = max(portfolio_mdd_bps, worst_ep_mdd_bps, 1.0)

    # Step-level Sharpe & Sortino (scaled by sqrt(60 * 24) per-day equivalent for interpretability)
    n_steps = max(1, len(step_returns))
    mean_r = sum(step_returns) / n_steps
    var_r = sum((r - mean_r) ** 2 for r in step_returns) / n_steps
    std_r = math.sqrt(var_r)
    sharpe = (mean_r / std_r) * math.sqrt(1440.0) if std_r > 1e-6 else 0.0

    downside_sq = sum((min(0.0, r)) ** 2 for r in step_returns) / n_steps
    down_std = math.sqrt(downside_sq)
    sortino = (mean_r / down_std) * math.sqrt(1440.0) if down_std > 1e-6 else 0.0

    calmar = total_net_bps / effective_mdd_bps

    gross_wins = sum(p for p in all_trade_pnls if p > 0)
    gross_losses = abs(sum(p for p in all_trade_pnls if p < 0))
    if gross_losses > 1e-6:
        profit_factor = min(9.99, gross_wins / gross_losses)
    elif gross_wins > 0:
        profit_factor = 3.50
    else:
        profit_factor = 0.0

    win_rate = (
        100.0 * sum(1 for p in all_trade_pnls if p > 0) / len(all_trade_pnls)
        if all_trade_pnls
        else 0.0
    )

    # Mirror symmetry across paired episodes (EP-XX vs EP-XXM)
    sym_scores: List[float] = []
    for eid, ep in by_ep_id.items():
        if ep["is_mirror"]:
            continue
        mid = f"{eid}M"
        if mid not in by_ep_id:
            continue
        m_ep = by_ep_id[mid]
        for s1, s2 in zip(ep["steps"], m_ep["steps"]):
            a1, a2 = s1["action"], s2["action"]
            inv_match = (
                (a1 == "long" and a2 == "short")
                or (a1 == "short" and a2 == "long")
                or (a1 == "flat" and a2 == "flat")
            )
            prob_sym = max(0.0, 1.0 - abs((s1["up_edge"] + s2["up_edge"]) - 1.0))
            sym_scores.append(0.6 * (1.0 if inv_match else 0.0) + 0.4 * prob_sym)

    mirror_symmetry_pct = 100.0 * (sum(sym_scores) / len(sym_scores)) if sym_scores else 50.0

    cal = compute_calibration(all_preds, all_targets)
    sorted_lat = sorted(all_latencies)
    p50_ms = _percentile(sorted_lat, 0.50)
    p95_ms = _percentile(sorted_lat, 0.95)
    cost_per_1k_usd = (total_cost_usd / max(1, total_steps)) * 1000.0

    exposure_pct = 100.0 * (long_steps + short_steps) / max(1, total_steps)
    long_bias_pct = (
        100.0 * long_steps / max(1, long_steps + short_steps)
        if (long_steps + short_steps) > 0
        else 50.0
    )

    # Composite ScalpScore (0 - 100)
    # 1. Alpha & Risk-Adjusted Return (0..45)
    alpha_norm = 1.0 / (1.0 + math.exp(-total_net_bps / 45.0))
    sharpe_norm = 1.0 / (1.0 + math.exp(-sharpe / 2.2))
    alpha_pts = 45.0 * (0.60 * alpha_norm + 0.40 * sharpe_norm)

    # 2. Drawdown & Profit Factor Discipline (0..20)
    dd_norm = math.exp(-max(0.0, portfolio_mdd_bps - 12.0) / 75.0)
    pf_norm = min(1.0, profit_factor / 2.0)
    risk_pts = 20.0 * (0.55 * dd_norm + 0.45 * pf_norm)

    # 3. Probability Calibration (0..20)
    cal_norm = max(0.0, 1.0 - cal["ece"] * 2.5)
    brier_norm = max(0.0, min(1.0, (0.30 - cal["brier"]) / 0.12))
    cal_pts = 20.0 * (0.65 * cal_norm + 0.35 * brier_norm)

    # 4. Mirror Symmetry & Speed (0..15)
    sym_norm = mirror_symmetry_pct / 100.0
    lat_norm = math.exp(-max(0.0, p50_ms - 250.0) / 2500.0)
    exec_pts = 15.0 * (0.65 * sym_norm + 0.35 * lat_norm)

    raw_composite = alpha_pts + risk_pts + cal_pts + exec_pts
    # Activity penalty only for near-zero-trade strategies (<3 trades or <0.5% exposure) gaming zero drawdown
    if total_trades < 3 or exposure_pct < 0.5:
        raw_composite *= 0.55

    return {
        "scalp_score": round(raw_composite, 2),
        "net_pnl_bps": round(total_net_bps, 2),
        "gross_pnl_bps": round(total_gross_bps, 2),
        "spread_cost_bps": round(total_spread_bps, 2),
        "slippage_cost_bps": round(total_slip_bps, 2),
        "orig_net_pnl_bps": round(orig_net_bps, 2),
        "mirror_net_pnl_bps": round(mirror_net_bps, 2),
        "max_drawdown_bps": round(portfolio_mdd_bps, 2),
        "worst_ep_dd_bps": round(worst_ep_mdd_bps, 2),
        "sharpe": round(sharpe, 2),
        "sortino": round(sortino, 2),
        "calmar": round(calmar, 2),
        "profit_factor": round(profit_factor, 2),
        "win_rate_pct": round(win_rate, 1),
        "trades_count": total_trades,
        "exposure_pct": round(exposure_pct, 1),
        "long_ratio_pct": round(long_bias_pct, 1),
        "mirror_symmetry_pct": round(mirror_symmetry_pct, 1),
        "ece": cal["ece"],
        "brier": cal["brier"],
        "calibration_bins": cal["bins"],
        "latency_p50_ms": round(p50_ms, 1),
        "latency_p95_ms": round(p95_ms, 1),
        "cost_per_1k_usd": round(cost_per_1k_usd, 4),
        "total_cost_usd": round(total_cost_usd, 5),
        "total_decisions": total_steps,
        "action_mix": {
            "long_pct": round(100.0 * long_steps / max(1, total_steps), 1),
            "short_pct": round(100.0 * short_steps / max(1, total_steps), 1),
            "flat_pct": round(100.0 * flat_steps / max(1, total_steps), 1),
        },
    }
