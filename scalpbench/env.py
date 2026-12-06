"""Closed-loop 1-minute Scalping Environment and State Formatter."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List

from .config import ACTIVE_BARS, WARMUP_BARS


QUESTIONS_SPEC: Dict[str, Any] = {
    "action": {
        "type": "choice",
        "instructions": (
            "Choose the optimal next 1-minute scalping position after accounting for the instrument's "
            "round-turn bid-ask spread and current portfolio exposure."
        ),
        "criteria": {
            "long": "Enter or hold a LONG position expecting immediate 1-10m upward continuation exceeding transaction spread.",
            "short": "Enter or hold a SHORT position expecting immediate 1-10m downward continuation exceeding transaction spread.",
            "flat": "Close open position or remain FLAT in cash when directional edge does not clear spread or noise is choppy.",
        },
    },
    "size": {
        "type": "score",
        "instructions": "Rate conviction to set position risk multiplier when entering or holding a directional trade.",
        "criteria": [
            "Conservative (0.35x risk allocation — marginal or counter-trend edge)",
            "Standard (0.65x risk allocation — clear intraday structure alignment)",
            "High Conviction (1.00x full allocation — strong multi-indicator breakout or reversal alignment)",
        ],
    },
    "up_edge": {
        "type": "noul",
        "instructions": (
            "Over the next 10 1-minute bars, will price touch +1.0 ATR(14) above current close "
            "before touching -1.0 ATR(14) below current close?"
        ),
    },
}


def compute_latency_slippage_bps(latency_ms: float) -> float:
    """Adverse-selection fill slippage accrued when decision latency exceeds 250ms."""
    if latency_ms <= 250.0:
        return 0.0
    return min(2.0, ((latency_ms - 250.0) / 1000.0) * 0.25)


@dataclass
class ScalpPortfolio:
    spread_bps: float
    position_dir: str = "flat"  # "long" | "short" | "flat"
    signed_size: float = 0.0    # in [-1.0, +1.0]
    entry_price: float = 0.0
    bars_held: int = 0
    gross_pnl_bps: float = 0.0
    spread_cost_bps: float = 0.0
    slippage_cost_bps: float = 0.0
    net_pnl_bps: float = 0.0
    peak_pnl_bps: float = 0.0
    max_drawdown_bps: float = 0.0
    trades_opened: int = 0
    winning_RoundTurns: int = 0
    closed_RoundTurns: int = 0
    cur_trade_net_bps: float = 0.0
    trade_pnls: List[float] = field(default_factory=list)

    def unrealized_bps(self, current_close: float) -> float:
        if self.position_dir == "flat" or abs(self.signed_size) < 1e-6 or self.entry_price <= 0:
            return 0.0
        raw_bps = ((current_close - self.entry_price) / self.entry_price) * 10000.0
        return raw_bps * self.signed_size

    def step(
        self,
        action: str,
        size_score: float,
        close_now: float,
        close_next: float,
        latency_ms: float,
        is_final_bar: bool = False,
    ) -> Dict[str, float]:
        action = action if action in ("long", "short", "flat") else "flat"
        # Map rubric score in [0, 2] -> [0.35, 1.00]
        clamped_score = max(0.0, min(2.0, float(size_score)))
        target_mag = round(0.35 + (clamped_score / 2.0) * 0.65, 2)

        if action == "long":
            new_signed = target_mag
        elif action == "short":
            new_signed = -target_mag
        else:
            new_signed = 0.0

        prev_dir = self.position_dir
        prev_signed = self.signed_size
        turnover = abs(new_signed - prev_signed)

        # Spread cost: half-spread per 1.0x notional turnover (round-turn 0 -> 1 -> 0 = 1.0 * spread_bps)
        step_spread = turnover * (0.5 * self.spread_bps)
        step_slip = turnover * compute_latency_slippage_bps(latency_ms) if turnover > 1e-6 else 0.0

        # Track discrete trade lifecycle for win-rate & profit factor
        if prev_dir != "flat" and action != prev_dir:
            # Closing previous directional trade (pay exit friction on prev_signed)
            exit_cost = abs(prev_signed) * (0.5 * self.spread_bps + compute_latency_slippage_bps(latency_ms))
            realized = self.cur_trade_net_bps - exit_cost
            self.trade_pnls.append(realized)
            self.closed_RoundTurns += 1
            if realized > 0:
                self.winning_RoundTurns += 1
            self.cur_trade_net_bps = 0.0
            self.bars_held = 0
            self.entry_price = 0.0

        if action != "flat":
            if prev_dir != action:
                self.trades_opened += 1
                self.entry_price = close_now
                self.bars_held = 1
                entry_cost = abs(new_signed) * (0.5 * self.spread_bps + compute_latency_slippage_bps(latency_ms))
                self.cur_trade_net_bps = -entry_cost
            else:
                self.bars_held += 1
                adj_cost = abs(new_signed - prev_signed) * (0.5 * self.spread_bps + compute_latency_slippage_bps(latency_ms))
                self.cur_trade_net_bps -= adj_cost

        self.position_dir = action
        self.signed_size = new_signed

        # Market move across [t -> t+1]
        bar_ret_bps = ((close_next - close_now) / close_now) * 10000.0
        step_gross = new_signed * bar_ret_bps
        if action != "flat":
            self.cur_trade_net_bps += step_gross

        # At episode boundary (after step 29 -> bar 30), flatten remaining position cleanly
        closeout_spread = 0.0
        if is_final_bar and abs(self.signed_size) > 1e-6:
            closeout_spread = abs(self.signed_size) * (0.5 * self.spread_bps)
            realized = self.cur_trade_net_bps - closeout_spread
            self.trade_pnls.append(realized)
            self.closed_RoundTurns += 1
            if realized > 0:
                self.winning_RoundTurns += 1
            self.cur_trade_net_bps = 0.0
            self.position_dir = "flat"
            self.signed_size = 0.0
            self.bars_held = 0

        total_step_spread = step_spread + closeout_spread
        step_net = step_gross - total_step_spread - step_slip

        self.gross_pnl_bps += step_gross
        self.spread_cost_bps += total_step_spread
        self.slippage_cost_bps += step_slip
        self.net_pnl_bps += step_net
        self.peak_pnl_bps = max(self.peak_pnl_bps, self.net_pnl_bps)
        dd = self.peak_pnl_bps - self.net_pnl_bps
        self.max_drawdown_bps = max(self.max_drawdown_bps, dd)

        return {
            "bar_ret_bps": round(bar_ret_bps, 3),
            "signed_size": round(new_signed, 2),
            "turnover": round(turnover, 2),
            "step_gross_bps": round(step_gross, 3),
            "step_spread_bps": round(total_step_spread, 3),
            "step_slip_bps": round(step_slip, 3),
            "step_net_bps": round(step_net, 3),
            "cum_net_bps": round(self.net_pnl_bps, 3),
            "drawdown_bps": round(dd, 3),
        }


def format_decision_state(episode: Dict[str, Any], step_idx: int, portfolio: ScalpPortfolio) -> str:
    """Render compact, leak-free structured microstructure state (~480 tokens) at active step_idx."""
    bars = episode["bars"]
    cur_idx = WARMUP_BARS + step_idx
    cur = bars[cur_idx]
    c_now = cur["close"]

    seen = bars[: cur_idx + 1]
    sess_high = max(b["high"] for b in seen)
    sess_low = min(b["low"] for b in seen)
    dist_high_bps = ((c_now - sess_high) / c_now) * 10000.0
    dist_low_bps = ((c_now - sess_low) / c_now) * 10000.0

    # Higher-timeframe slopes (15m & 5m)
    c_15m_ago = bars[cur_idx - 15]["close"]
    c_60m_ago = bars[cur_idx - 60]["close"]
    ret_15m_bps = ((c_now - c_15m_ago) / c_15m_ago) * 10000.0
    ret_60m_bps = ((c_now - c_60m_ago) / c_60m_ago) * 10000.0

    warmup_atr = sum(b["atr_bps"] for b in bars[WARMUP_BARS - 30 : WARMUP_BARS]) / 30.0
    vol_regime_ratio = cur["atr_bps"] / max(warmup_atr, 0.2)

    unreal = portfolio.unrealized_bps(c_now)
    pos_label = (
        "FLAT (0.00x)"
        if portfolio.position_dir == "flat"
        else f"{portfolio.position_dir.upper()} ({abs(portfolio.signed_size):.2f}x)"
    )

    lines = [
        "SCALPBENCH v1.0 | SEQUENTIAL 1-MINUTE SCALPING STATE",
        f"Instrument: Anonymized Liquid Contract | Round-Turn Spread: {episode['spread_bps']:.2f} bps | Decision Step: {step_idx + 1}/{ACTIVE_BARS}",
        (
            f"Portfolio: pos={pos_label} | held={portfolio.bars_held}m | unreal_pnl={unreal:+.2f} bps | "
            f"ep_net_pnl={portfolio.net_pnl_bps:+.2f} bps | ep_max_dd=-{portfolio.max_drawdown_bps:.2f} bps"
        ),
        "",
        "Multi-Timeframe Structure (Prior 90m Session + Current Bar):",
        (
            f"- Price: {c_now:.3f} | Session High: {sess_high:.3f} ({dist_high_bps:+.1f} bps) | "
            f"Session Low: {sess_low:.3f} ({dist_low_bps:+.1f} bps) | Session VWAP: {cur['vwap']:.3f} ({cur['vwap_bps']:+.1f} bps)"
        ),
        (
            f"- Momentum: 15m Return={ret_15m_bps:+.1f} bps | 60m Return={ret_60m_bps:+.1f} bps | "
            f"EMA9-EMA21 Spread={cur['ema9_21_bps']:+.2f} bps | Price-EMA9={cur['ema9_bps']:+.2f} bps"
        ),
        (
            f"- Oscillators & Volatility: ATR(14)={cur['atr_bps']:.2f} bps/bar ({vol_regime_ratio:.2f}x warmup) | "
            f"RSI(14)={cur['rsi14']:.1f} | StochK(14)={cur['stoch_k']:.1f} | Boll%B={cur['bb_pct']:.2f} | VolRatio={cur['vol_ratio']:.2f}x"
        ),
        "",
        "Recent 15 Completed 1m Bars (t-14 to t0):",
        "t   | Open     | High     | Low      | Close    | Ret_bps | VolRat | EMA9_bps | VWAP_bps | RSI14",
    ]

    for rel, b in enumerate(bars[cur_idx - 14 : cur_idx + 1], start=-14):
        lines.append(
            f"{rel:+3d} | {b['open']:8.3f} | {b['high']:8.3f} | {b['low']:8.3f} | {b['close']:8.3f} | "
            f"{b['ret_bps']:+7.2f} | {b['vol_ratio']:5.2f}x | {b['ema9_bps']:+8.2f} | {b['vwap_bps']:+8.2f} | {b['rsi14']:5.1f}"
        )

    return "\n".join(lines)
