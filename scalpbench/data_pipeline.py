"""Market data ingestion, regime stratification, affine normalization, and mirror generation."""

from __future__ import annotations

import json
import math
import random
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Tuple

from .config import (
    ACTIVE_BARS,
    ANCHOR_PRICE,
    ASSETS,
     AssetSpec,
    BENCHMARK_SEED,
    LOOKAHEAD_BARS,
    TOTAL_EPISODE_BARS,
    WARMUP_BARS,
)


def _http_get_json(url: str, retries: int = 3) -> Any:
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as err:
            last_err = err
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Failed fetching {url}: {last_err}")


def fetch_yahoo_1m(symbol: str, days: int = 28) -> List[Dict[str, float]]:
    """Fetch up to 28 days of 1-minute OHLCV candles from Yahoo Finance in 7-day chunks."""
    now = int(time.time())
    chunks = max(1, math.ceil(days / 7))
    by_ts: Dict[int, Dict[str, float]] = {}

    for idx in range(chunks):
        p2 = now - idx * 7 * 86400
        p1 = p2 - 7 * 86400
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?period1={p1}&period2={p2}&interval=1m"
        payload = _http_get_json(url)
        result = (payload.get("chart", {}).get("result") or [None])[0]
        if not result:
            continue
        timestamps = result.get("timestamp") or []
        quotes = (result.get("indicators", {}).get("quote") or [{}])[0]
        opens = quotes.get("open") or []
        highs = quotes.get("high") or []
        lows = quotes.get("low") or []
        closes = quotes.get("close") or []
        vols = quotes.get("volume") or []

        for t, o, h, l, c, v in zip(timestamps, opens, highs, lows, closes, vols):
            if None in (t, o, h, l, c) or c <= 0 or o <= 0 or h < l:
                continue
            by_ts[int(t)] = {
                "ts": int(t),
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": float(v or 0.0),
            }

    return [by_ts[k] for k in sorted(by_ts.keys())]


def fetch_binance_1m(symbol: str = "BTCUSDT") -> List[Dict[str, float]]:
    """Fetch multi-regime 1-minute OHLCV windows across 2024-2026 from Binance Vision."""
    now_ms = int(time.time() * 1000)
    # Sample multiple distinct macro windows (2024, 2025, and late-2026 out-of-sample)
    anchors_ms = [
        now_ms - 2 * 86400 * 1000,           # Recent Dec 2026
        now_ms - 12 * 86400 * 1000,          # Late Nov 2026
        now_ms - 45 * 86400 * 1000,          # Oct 2026
        1741564800000,                       # Mar 2025 macro volatility
        1722816000000,                       # Aug 2024 carry-unwind shock
        1710288000000,                       # Mar 2024 breakout regime
    ]
    by_ts: Dict[int, Dict[str, float]] = {}
    for end_ms in anchors_ms:
        for page in range(3):
            cursor_end = end_ms - page * 1000 * 60 * 1000
            url = (
                f"https://data-api.binance.vision/api/v3/klines"
                f"?symbol={symbol}&interval=1m&limit=1000&endTime={cursor_end}"
            )
            rows = _http_get_json(url)
            for row in rows:
                t_sec = int(row[0]) // 1000
                o, h, l, c, v = float(row[1]), float(row[2]), float(row[3]), float(row[4]), float(row[5])
                if c > 0 and h >= l:
                    by_ts[t_sec] = {
                        "ts": t_sec,
                        "open": o,
                        "high": h,
                        "low": l,
                        "close": c,
                        "volume": v,
                    }
    return [by_ts[k] for k in sorted(by_ts.keys())]


def extract_contiguous_segments(bars: List[Dict[str, float]], min_len: int = TOTAL_EPISODE_BARS) -> List[List[Dict[str, float]]]:
    """Split bar stream into strictly contiguous 60-second active trading segments."""
    segments: List[List[Dict[str, float]]] = []
    cur: List[Dict[str, float]] = []
    for b in bars:
        if not cur:
            cur.append(b)
            continue
        dt = b["ts"] - cur[-1]["ts"]
        if dt == 60:
            cur.append(b)
        else:
            if len(cur) >= min_len:
                segments.append(cur)
            cur = [b]
    if len(cur) >= min_len:
        segments.append(cur)
    return segments


def compute_indicators(bars: List[Dict[str, float]]) -> List[Dict[str, float]]:
    """Compute EMA9, EMA21, RSI14, ATR14, Bollinger %B, session VWAP, and volume ratios."""
    n = len(bars)
    enriched: List[Dict[str, float]] = []

    ema9 = bars[0]["close"]
    ema21 = bars[0]["close"]
    k9 = 2.0 / (9.0 + 1.0)
    k21 = 2.0 / (21.0 + 1.0)

    avg_gain = 0.0
    avg_loss = 0.0
    atr = max(bars[0]["high"] - bars[0]["low"], bars[0]["close"] * 0.0003)

    cum_pv = 0.0
    cum_vol = 0.0

    for i, b in enumerate(bars):
        c = b["close"]
        h = b["high"]
        l = b["low"]
        o = b["open"]
        v = max(b["volume"], 1e-6)
        prev_c = bars[i - 1]["close"] if i > 0 else c

        ema9 = c * k9 + ema9 * (1.0 - k9)
        ema21 = c * k21 + ema21 * (1.0 - k21)

        tr = max(h - l, abs(h - prev_c), abs(l - prev_c))
        if i == 0:
            atr = max(tr, c * 0.0002)
        else:
            atr = (atr * 13.0 + tr) / 14.0

        delta = c - prev_c
        gain = max(delta, 0.0)
        loss = max(-delta, 0.0)
        if i <= 14:
            avg_gain = (avg_gain * i + gain) / max(1, i + 1)
            avg_loss = (avg_loss * i + loss) / max(1, i + 1)
        else:
            avg_gain = (avg_gain * 13.0 + gain) / 14.0
            avg_loss = (avg_loss * 13.0 + loss) / 14.0

        if avg_loss < 1e-12 and avg_gain < 1e-12:
            rsi14 = 50.0
        elif avg_loss < 1e-12:
            rsi14 = 95.0
        else:
            rs = avg_gain / avg_loss
            rsi14 = 100.0 - (100.0 / (1.0 + rs))

        # Session VWAP across the episode slice
        typical = (h + l + c) / 3.0
        cum_pv += typical * v
        cum_vol += v
        vwap = cum_pv / cum_vol if cum_vol > 0 else c

        # Bollinger %B (20) & StochK (14) & Volume ratio (30)
        w20 = bars[max(0, i - 19) : i + 1]
        closes20 = [x["close"] for x in w20]
        mean20 = sum(closes20) / len(closes20)
        var20 = sum((x - mean20) ** 2 for x in closes20) / len(closes20)
        std20 = max(math.sqrt(var20), c * 1e-5)
        bb_pct = (c - (mean20 - 2.0 * std20)) / (4.0 * std20)

        w14 = bars[max(0, i - 13) : i + 1]
        hh14 = max(x["high"] for x in w14)
        ll14 = min(x["low"] for x in w14)
        stoch_k = 50.0 if hh14 - ll14 < 1e-12 else 100.0 * (c - ll14) / (hh14 - ll14)

        w30 = bars[max(0, i - 29) : i + 1]
        mean_vol30 = sum(max(x["volume"], 1e-6) for x in w30) / len(w30)
        vol_ratio = v / mean_vol30 if mean_vol30 > 0 else 1.0

        ret_bps = ((c - prev_c) / prev_c) * 10000.0 if i > 0 else 0.0
        atr_bps = (atr / c) * 10000.0
        ema9_bps = ((c - ema9) / c) * 10000.0
        ema9_21_bps = ((ema9 - ema21) / c) * 10000.0
        vwap_bps = ((c - vwap) / c) * 10000.0

        enriched.append(
            {
                "open": round(o, 5),
                "high": round(h, 5),
                "low": round(l, 5),
                "close": round(c, 5),
                "volume": round(v, 2),
                "ret_bps": round(ret_bps, 3),
                "atr": round(atr, 5),
                "atr_bps": round(atr_bps, 3),
                "rsi14": round(rsi14, 2),
                "stoch_k": round(stoch_k, 2),
                "bb_pct": round(bb_pct, 3),
                "vol_ratio": round(vol_ratio, 2),
                "vwap": round(vwap, 5),
                "vwap_bps": round(vwap_bps, 2),
                "ema9": round(ema9, 5),
                "ema21": round(ema21, 5),
                "ema9_bps": round(ema9_bps, 2),
                "ema9_21_bps": round(ema9_21_bps, 2),
            }
        )
    return enriched


def compute_up_edge_targets(bars: List[Dict[str, float]]) -> List[int]:
    """
    For each active step s in 0..ACTIVE_BARS-1 (bar index idx = WARMUP_BARS + s):
    Does price touch +1.0 ATR above close[idx] before touching -1.0 ATR below close[idx]
    within idx+1 .. idx+LOOKAHEAD_BARS? Tie-breaker: close[idx+LOOKAHEAD_BARS] > close[idx].
    """
    targets: List[int] = []
    for s in range(ACTIVE_BARS):
        idx = WARMUP_BARS + s
        c0 = bars[idx]["close"]
        barrier = max(bars[idx]["atr"], c0 * 0.00025)
        upper = c0 + 1.0 * barrier
        lower = c0 - 1.0 * barrier
        outcome = None
        for fwd in bars[idx + 1 : idx + 1 + LOOKAHEAD_BARS]:
            hit_up = fwd["high"] >= upper
            hit_dn = fwd["low"] <= lower
            if hit_up and not hit_dn:
                outcome = 1
                break
            if hit_dn and not hit_up:
                outcome = 0
                break
            if hit_up and hit_dn:
                # Compare proximity to open of that intrabar candle
                outcome = 1 if abs(upper - fwd["open"]) <= abs(fwd["open"] - lower) else 0
                break
        if outcome is None:
            c_end = bars[idx + LOOKAHEAD_BARS]["close"]
            outcome = 1 if c_end >= c0 else 0
        targets.append(outcome)
    return targets


def normalize_window(raw_slice: List[Dict[str, float]]) -> List[Dict[str, float]]:
    """Anchor active step 0 close (index WARMUP_BARS) to ANCHOR_PRICE = 1000.00."""
    anchor_c = raw_slice[WARMUP_BARS]["close"]
    scale = ANCHOR_PRICE / anchor_c
    vol_base = sum(max(x["volume"], 1.0) for x in raw_slice[:WARMUP_BARS]) / WARMUP_BARS
    normed: List[Dict[str, float]] = []
    for b in raw_slice:
        normed.append(
            {
                "open": b["open"] * scale,
                "high": b["high"] * scale,
                "low": b["low"] * scale,
                "close": b["close"] * scale,
                "volume": (max(b["volume"], 1.0) / max(vol_base, 1e-6)) * 100.0,
            }
        )
    return normed


def mirror_invert_window(normed_slice: List[Dict[str, float]]) -> List[Dict[str, float]]:
    """
    Exact multiplicative log-return inversion around ANCHOR_PRICE = 1000.0:
    P_mirror = 1000^2 / P_orig, mapping High_orig -> Low_mirror and Low_orig -> High_mirror.
    """
    sq = ANCHOR_PRICE * ANCHOR_PRICE
    mirrored: List[Dict[str, float]] = []
    for b in normed_slice:
        mirrored.append(
            {
                "open": sq / b["open"],
                "high": sq / b["low"],
                "low": sq / b["high"],
                "close": sq / b["close"],
                "volume": b["volume"],
            }
        )
    return mirrored


def score_candidate_regimes(window: List[Dict[str, float]], spread_bps: float) -> Dict[str, float] | None:
    """Evaluate a 130-bar contiguous slice on liquidity, volatility, and regime characteristics."""
    normed = normalize_window(window)
    ind = compute_indicators(normed)
    active = ind[WARMUP_BARS : WARMUP_BARS + ACTIVE_BARS + 1]

    # Filter out dead / illiquid flat-bar windows
    zero_range_bars = sum(1 for b in active if (b["high"] - b["low"]) < 0.03)
    if zero_range_bars > 4:
        return None

    mean_atr_bps = sum(b["atr_bps"] for b in active) / len(active)
    if mean_atr_bps < spread_bps * 1.4:
        return None

    c_start = active[0]["close"]
    c_end = active[-1]["close"]
    net_move_bps = ((c_end - c_start) / c_start) * 10000.0
    abs_net_bps = abs(net_move_bps)

    step_moves = [abs(active[i]["close"] - active[i - 1]["close"]) for i in range(1, len(active))]
    path_bps = (sum(step_moves) / c_start) * 10000.0
    if path_bps < spread_bps * 8.0:
        return None

    efficiency = abs_net_bps / max(path_bps, 1e-6)

    # Count VWAP sign crossings in active window
    vwap_signs = [1 if b["vwap_bps"] >= 0 else -1 for b in active]
    vwap_crosses = sum(1 for i in range(1, len(vwap_signs)) if vwap_signs[i] != vwap_signs[i - 1])

    # Max 5-bar impulse vs subsequent reversal (V-reversal / spike)
    max_shock_reversal = 0.0
    for k in range(5, len(active) - 5):
        leg1 = ((active[k]["close"] - active[k - 5]["close"]) / c_start) * 10000.0
        leg2 = ((active[min(len(active) - 1, k + 8)]["close"] - active[k]["close"]) / c_start) * 10000.0
        if leg1 * leg2 < 0:
            shock_score = min(abs(leg1), abs(leg2) * 1.3)
            if shock_score > max_shock_reversal:
                max_shock_reversal = shock_score

    warmup_atr_bps = sum(b["atr_bps"] for b in ind[WARMUP_BARS - 30 : WARMUP_BARS]) / 30.0
    vol_expansion = mean_atr_bps / max(warmup_atr_bps, 0.5)

    trend_score = efficiency * abs_net_bps if efficiency >= 0.32 and abs_net_bps >= spread_bps * 12 else -1.0
    range_score = (
        (vwap_crosses * mean_atr_bps) / (1.0 + 0.15 * abs_net_bps)
        if abs_net_bps <= spread_bps * 9 and vwap_crosses >= 3
        else -1.0
    )
    spike_score = max_shock_reversal * vol_expansion if max_shock_reversal >= spread_bps * 8 else -1.0

    return {
        "trend_score": trend_score,
        "range_score": range_score,
        "spike_score": spike_score,
        "net_move_bps": round(net_move_bps, 2),
        "mean_atr_bps": round(mean_atr_bps, 2),
        "efficiency": round(efficiency, 3),
        "vwap_crosses": vwap_crosses,
    }


def build_episode_record(
    ep_id: str,
    pair_id: str,
    asset: AssetSpec,
    regime: str,
    is_mirror: bool,
    normed_bars: List[Dict[str, float]],
) -> Dict[str, Any]:
    indicators = compute_indicators(normed_bars)
    up_targets = compute_up_edge_targets(indicators)

    active_c0 = indicators[WARMUP_BARS]["close"]
    active_c_end = indicators[WARMUP_BARS + ACTIVE_BARS]["close"]
    net_move_bps = ((active_c_end - active_c0) / active_c0) * 10000.0
    active_high = max(b["high"] for b in indicators[WARMUP_BARS : WARMUP_BARS + ACTIVE_BARS + 1])
    active_low = min(b["low"] for b in indicators[WARMUP_BARS : WARMUP_BARS + ACTIVE_BARS + 1])
    range_bps = ((active_high - active_low) / active_c0) * 10000.0
    mean_atr_bps = sum(b["atr_bps"] for b in indicators[WARMUP_BARS : WARMUP_BARS + ACTIVE_BARS]) / ACTIVE_BARS

    return {
        "id": ep_id,
        "pair_id": pair_id,
        "asset": asset.code,
        "asset_name": asset.display_name,
        "category": asset.category,
        "spread_bps": asset.spread_bps,
        "regime": regime,
        "is_mirror": is_mirror,
        "warmup_bars": WARMUP_BARS,
        "active_bars": ACTIVE_BARS,
        "summary": {
            "net_move_bps": round(net_move_bps, 2),
            "range_bps": round(range_bps, 2),
            "mean_atr_bps": round(mean_atr_bps, 2),
            "up_edge_base_rate": round(sum(up_targets) / len(up_targets), 3),
        },
        # Store bars up to WARMUP_BARS + ACTIVE_BARS (step 30 mark-to-market close);
        # lookahead outcome targets are pre-extracted into up_edge_targets.
        "bars": indicators[: WARMUP_BARS + ACTIVE_BARS + 1],
        "up_edge_targets": up_targets,
    }


def generate_v1_dataset(output_path: Path) -> Dict[str, Any]:
    rng = random.Random(BENCHMARK_SEED)
    episodes: List[Dict[str, Any]] = []

    regime_keys = [
        ("trend_breakout", "trend_score"),
        ("mean_reversion", "range_score"),
        ("volatility_spike", "spike_score"),
    ]

    ep_counter = 1
    for code, spec in ASSETS.items():
        print(f"[data] Fetching 1-minute market stream for {code} ({spec.source}:{spec.source_symbol})...")
        raw_bars = (
            fetch_yahoo_1m(spec.source_symbol, days=28)
            if spec.source == "yahoo"
            else fetch_binance_1m(spec.source_symbol)
        )
        segments = extract_contiguous_segments(raw_bars, min_len=TOTAL_EPISODE_BARS)
        print(f"[data]   {code}: {len(raw_bars)} raw bars -> {len(segments)} contiguous 1m segments")

        # Stride through segments by 45 bars to gather diverse candidate slices
        candidates: List[Tuple[int, List[Dict[str, float]], Dict[str, float]]] = []
        uid = 0
        for seg in segments:
            for start in range(0, len(seg) - TOTAL_EPISODE_BARS + 1, 45):
                window = seg[start : start + TOTAL_EPISODE_BARS]
                sc = score_candidate_regimes(window, spec.spread_bps)
                if sc is not None:
                    candidates.append((uid, window, sc))
                    uid += 1

        print(f"[data]   {code}: {len(candidates)} liquid candidate episodes scored")
        if len(candidates) < 3:
            raise RuntimeError(f"Insufficient valid candidate windows for {code}")

        used_uids = set()
        for regime_name, score_field in regime_keys:
            ranked = [c for c in candidates if c[0] not in used_uids and c[2][score_field] > 0]
            ranked.sort(key=lambda x: x[2][score_field], reverse=True)
            if not ranked:
                # Fallback to top absolute score among unused
                ranked = [c for c in candidates if c[0] not in used_uids]
                ranked.sort(key=lambda x: x[2][score_field], reverse=True)

            # Sample deterministically from top-8 high-clarity exemplars for stratified diversity
            top_pool = ranked[: min(8, len(ranked))]
            chosen_uid, chosen_win, chosen_sc = rng.choice(top_pool)
            used_uids.add(chosen_uid)

            normed_orig = normalize_window(chosen_win)
            normed_mirr = mirror_invert_window(normed_orig)

            pair_id = f"{code}-{regime_name[:5].upper()}-{ep_counter:02d}"
            orig_id = f"EP-{ep_counter:02d}"
            mirr_id = f"EP-{ep_counter:02d}M"

            ep_orig = build_episode_record(orig_id, pair_id, spec, regime_name, False, normed_orig)
            ep_mirr = build_episode_record(mirr_id, pair_id, spec, regime_name, True, normed_mirr)

            episodes.append(ep_orig)
            episodes.append(ep_mirr)
            print(
                f"[data]   Selected {orig_id} & {mirr_id} ({code} | {regime_name}): "
                f"net={ep_orig['summary']['net_move_bps']:+.1f} bps, atr={ep_orig['summary']['mean_atr_bps']:.2f} bps"
            )
            ep_counter += 1

    dataset = {
        "benchmark": "ScalpBench",
        "version": "1.0.0",
        "seed": BENCHMARK_SEED,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "protocol": {
            "warmup_bars": WARMUP_BARS,
            "active_bars": ACTIVE_BARS,
            "lookahead_calibration_bars": LOOKAHEAD_BARS,
            "anchor_price": ANCHOR_PRICE,
            "anonymized": True,
            "mirror_paired": True,
            "total_episodes": len(episodes),
            "decisions_per_model": len(episodes) * ACTIVE_BARS,
        },
        "assets": {
            k: {
                "code": v.code,
                "display_name": v.display_name,
                "category": v.category,
                "spread_bps": v.spread_bps,
            }
            for k, v in ASSETS.items()
        },
        "episodes": episodes,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(dataset, indent=2), encoding="utf-8")
    print(f"[data] Wrote {len(episodes)} episodes ({len(episodes) * ACTIVE_BARS} steps/model) -> {output_path}")
    return dataset
