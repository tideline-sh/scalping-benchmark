"""Classical deterministic quantitative scalping baselines for ScalpBench."""

from __future__ import annotations

import math
from typing import Any, Dict

from .config import WARMUP_BARS
from .env import ScalpPortfolio


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-max(-12.0, min(12.0, x))))


def evaluate_quant_baseline(
    strategy_name: str,
    episode: Dict[str, Any],
    step_idx: int,
    portfolio: ScalpPortfolio,
) -> Dict[str, Any]:
    bars = episode["bars"]
    idx = WARMUP_BARS + step_idx
    cur = bars[idx]
    spread = episode["spread_bps"]

    if strategy_name == "ema_ribbon":
        # Trend-following EMA9-EMA21 momentum with RSI filter & hysteresis to avoid spread churn
        ema_diff = cur["ema9_21_bps"]
        rsi = cur["rsi14"]
        z = ema_diff / max(cur["atr_bps"], 0.5)
        up_prob = round(_sigmoid(z * 1.15), 4)

        thresh = max(spread * 0.85, cur["atr_bps"] * 0.35)
        hold_thresh = thresh * 0.25

        if ema_diff > thresh and 48.0 <= rsi <= 78.0:
            action = "long"
        elif ema_diff < -thresh and 22.0 <= rsi <= 52.0:
            action = "short"
        elif portfolio.position_dir == "long" and ema_diff > hold_thresh and rsi < 82.0:
            action = "long"
        elif portfolio.position_dir == "short" and ema_diff < -hold_thresh and rsi > 18.0:
            action = "short"
        else:
            action = "flat"

        strength = min(2.0, abs(z) * 0.9)
        p_long = round(_sigmoid(z * 1.4) * 0.75, 4) if action == "long" else 0.20
        p_short = round(_sigmoid(-z * 1.4) * 0.75, 4) if action == "short" else 0.20
        p_flat = round(max(0.05, 1.0 - p_long - p_short), 4)

    elif strategy_name == "vwap_reversion":
        # Fade stretched deviations from session VWAP + Bollinger extremes
        vwap_dev = cur["vwap_bps"]
        atr = max(cur["atr_bps"], 0.5)
        stretch = vwap_dev / atr
        bb = cur["bb_pct"]
        up_prob = round(_sigmoid(-stretch * 0.65), 4)

        entry_band = max(2.2, (spread * 2.0) / atr)
        if stretch < -entry_band and bb < 0.15:
            action = "long"
        elif stretch > entry_band and bb > 0.85:
            action = "short"
        elif portfolio.position_dir == "long" and stretch < -0.35:
            action = "long"
        elif portfolio.position_dir == "short" and stretch > 0.35:
            action = "short"
        else:
            action = "flat"

        strength = min(2.0, max(0.2, (abs(stretch) - 1.0) * 0.7))
        p_long = 0.68 if action == "long" else 0.16
        p_short = 0.68 if action == "short" else 0.16
        p_flat = round(1.0 - p_long - p_short, 4)

    elif strategy_name == "donchian_atr":
        # 20-bar Donchian channel breakout confirmed by elevated volume ratio
        lookback = bars[idx - 20 : idx]
        hi20 = max(b["high"] for b in lookback)
        lo20 = min(b["low"] for b in lookback)
        c = cur["close"]
        atr_p = max(cur["atr"], c * 0.0002)

        if c > hi20 and cur["vol_ratio"] >= 1.05:
            action = "long"
            up_prob = 0.66
            strength = min(2.0, 1.0 + (cur["vol_ratio"] - 1.0) * 0.5)
        elif c < lo20 and cur["vol_ratio"] >= 1.05:
            action = "short"
            up_prob = 0.34
            strength = min(2.0, 1.0 + (cur["vol_ratio"] - 1.0) * 0.5)
        elif portfolio.position_dir == "long" and c > cur["ema21"] - 0.3 * atr_p:
            action = "long"
            up_prob = 0.58
            strength = 1.1
        elif portfolio.position_dir == "short" and c < cur["ema21"] + 0.3 * atr_p:
            action = "short"
            up_prob = 0.42
            strength = 1.1
        else:
            action = "flat"
            up_prob = 0.50
            strength = 0.3

        p_long = 0.70 if action == "long" else 0.15
        p_short = 0.70 if action == "short" else 0.15
        p_flat = round(1.0 - p_long - p_short, 4)

    else:
        action = "flat"
        strength = 0.0
        up_prob = 0.50
        p_long, p_short, p_flat = 0.0, 0.0, 1.0

    return {
        "resolved_model": f"quant/{strategy_name}",
        "action": action,
        "probabilities": {"long": p_long, "short": p_short, "flat": p_flat},
        "confidence": max(p_long, p_short, p_flat),
        "size_score": round(strength, 3),
        "up_edge": round(up_prob, 4),
        "latency_ms": 0.4,
        "input_tokens": 0,
        "cost_usd": 0.0,
        "cached": False,
    }
