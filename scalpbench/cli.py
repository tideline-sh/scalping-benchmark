"""CLI runner for ScalpBench: dataset build, parallel model evaluation, and web artifact export."""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

from .baselines import evaluate_quant_baseline
from .config import ACTIVE_BARS, ALL_CONTENDERS, ASSETS, ModelSpec, WARMUP_BARS
from .data_pipeline import generate_v1_dataset
from .env import ScalpPortfolio, format_decision_state
from .metrics import compute_slice_metrics
from .providers import DecisionClient, load_dotenv


def run_single_episode(
    spec: ModelSpec,
    episode: Dict[str, Any],
    client: DecisionClient | None,
) -> Dict[str, Any]:
    portfolio = ScalpPortfolio(spread_bps=episode["spread_bps"])
    bars = episode["bars"]
    up_targets = episode["up_edge_targets"]
    step_logs: List[Dict[str, Any]] = []
    resolved_model_name = spec.api_model

    for s in range(ACTIVE_BARS):
        cur_idx = WARMUP_BARS + s
        c_now = bars[cur_idx]["close"]
        c_next = bars[cur_idx + 1]["close"]

        if spec.provider == "baseline":
            dec = evaluate_quant_baseline(spec.api_model, episode, s, portfolio)
        else:
            assert client is not None
            state_str = format_decision_state(episode, s, portfolio)
            dec = client.decide(spec, state_str)

        resolved_model_name = dec["resolved_model"]
        step_fin = portfolio.step(
            action=dec["action"],
            size_score=dec["size_score"],
            close_now=c_now,
            close_next=c_next,
            latency_ms=dec["latency_ms"],
            is_final_bar=(s == ACTIVE_BARS - 1),
        )

        step_logs.append(
            {
                "step": s,
                "bar_idx": cur_idx,
                "close": round(c_now, 3),
                "next_close": round(c_next, 3),
                "action": dec["action"],
                "signed_size": step_fin["signed_size"],
                "probabilities": dec["probabilities"],
                "confidence": dec["confidence"],
                "size_score": dec["size_score"],
                "up_edge": dec["up_edge"],
                "up_edge_gt": up_targets[s],
                "latency_ms": dec["latency_ms"],
                "step_gross_bps": step_fin["step_gross_bps"],
                "step_spread_bps": step_fin["step_spread_bps"],
                "step_slip_bps": step_fin["step_slip_bps"],
                "step_net_bps": step_fin["step_net_bps"],
                "cum_net_bps": step_fin["cum_net_bps"],
                "drawdown_bps": step_fin["drawdown_bps"],
                "input_tokens": dec["input_tokens"],
                "cost_usd": dec["cost_usd"],
            }
        )

    return {
        "episode_id": episode["id"],
        "pair_id": episode["pair_id"],
        "asset": episode["asset"],
        "regime": episode["regime"],
        "is_mirror": episode["is_mirror"],
        "resolved_model": resolved_model_name,
        "net_pnl_bps": round(portfolio.net_pnl_bps, 2),
        "gross_pnl_bps": round(portfolio.gross_pnl_bps, 2),
        "spread_cost_bps": round(portfolio.spread_cost_bps, 2),
        "slippage_cost_bps": round(portfolio.slippage_cost_bps, 2),
        "max_drawdown_bps": round(portfolio.max_drawdown_bps, 2),
        "trades_opened": portfolio.trades_opened,
        "trade_pnls": [round(x, 3) for x in portfolio.trade_pnls],
        "steps": step_logs,
    }


def evaluate_contender(
    spec: ModelSpec,
    episodes: List[Dict[str, Any]],
    client: DecisionClient | None,
    workers: int = 12,
) -> Dict[str, Any]:
    t0 = time.perf_counter()
    print(f"[bench] Starting {spec.display_name} ({spec.provider}:{spec.api_model}) across {len(episodes)} episodes...")

    ep_results_map: Dict[str, Dict[str, Any]] = {}
    max_w = 1 if spec.provider == "baseline" else workers

    with concurrent.futures.ThreadPoolExecutor(max_workers=max_w) as pool:
        fut_to_ep = {
            pool.submit(run_single_episode, spec, ep, client): ep["id"]
            for ep in episodes
        }
        done_cnt = 0
        for fut in concurrent.futures.as_completed(fut_to_ep):
            eid = fut_to_ep[fut]
            res = fut.result()
            ep_results_map[eid] = res
            done_cnt += 1
            if done_cnt % 8 == 0 or done_cnt == len(episodes):
                print(
                    f"[bench]   {spec.display_name}: {done_cnt}/{len(episodes)} episodes complete "
                    f"(latest {eid}: {res['net_pnl_bps']:+.1f} bps)"
                )

    ordered_runs = [ep_results_map[ep["id"]] for ep in episodes]
    overall = compute_slice_metrics(ordered_runs)

    by_asset = {
        asset_code: compute_slice_metrics([r for r in ordered_runs if r["asset"] == asset_code])
        for asset_code in ASSETS.keys()
    }
    by_regime = {
        reg: compute_slice_metrics([r for r in ordered_runs if r["regime"] == reg])
        for reg in ("trend_breakout", "mean_reversion", "volatility_spike")
    }

    resolved_id = ordered_runs[0]["resolved_model"] if ordered_runs else spec.api_model
    elapsed_s = time.perf_counter() - t0
    print(
        f"[bench] Finished {spec.display_name} in {elapsed_s:.1f}s | "
        f"ScalpScore={overall['scalp_score']:.2f} | NetPnL={overall['net_pnl_bps']:+.1f} bps | "
        f"MDD={overall['max_drawdown_bps']:.1f} bps | ECE={overall['ece']:.3f} | "
        f"P50={overall['latency_p50_ms']:.0f}ms | Cost=${overall['total_cost_usd']:.4f}"
    )

    return {
        "id": spec.id,
        "display_name": spec.display_name,
        "vendor": spec.vendor,
        "family": spec.family,
        "provider": spec.provider,
        "api_model": spec.api_model,
        "resolved_model": resolved_id,
        "overall": overall,
        "by_asset": by_asset,
        "by_regime": by_regime,
        "episodes": ordered_runs,
    }


def export_web_artifacts(
    dataset: Dict[str, Any],
    runs_dir: Path,
    results_out: Path,
    web_data_dir: Path,
) -> None:
    contender_entries: List[Dict[str, Any]] = []
    trajectories_by_ep: Dict[str, Dict[str, Any]] = {ep["id"]: {} for ep in dataset["episodes"]}

    for run_file in sorted(runs_dir.glob("*.json")):
        data = json.loads(run_file.read_text(encoding="utf-8"))
        cid = data["id"]
        ep_runs = data["episodes"]
        overall_fresh = compute_slice_metrics(ep_runs)
        by_asset_fresh = {
            ac: compute_slice_metrics([r for r in ep_runs if r["asset"] == ac])
            for ac in ASSETS.keys()
        }
        by_regime_fresh = {
            rg: compute_slice_metrics([r for r in ep_runs if r["regime"] == rg])
            for rg in ("trend_breakout", "mean_reversion", "volatility_spike")
        }
        by_asset_regime_fresh = {
            f"{ac}:{rg}": compute_slice_metrics(
                [r for r in ep_runs if r["asset"] == ac and r["regime"] == rg]
            )
            for ac in ASSETS.keys()
            for rg in ("trend_breakout", "mean_reversion", "volatility_spike")
        }
        data["overall"] = overall_fresh
        data["by_asset"] = by_asset_fresh
        data["by_regime"] = by_regime_fresh
        data["by_asset_regime"] = by_asset_regime_fresh
        run_file.write_text(json.dumps(data, indent=2), encoding="utf-8")

        # Compact summary for leaderboard & regime inspector
        ep_summaries = {
            ep_run["episode_id"]: {
                "net_pnl_bps": ep_run["net_pnl_bps"],
                "max_drawdown_bps": ep_run["max_drawdown_bps"],
                "trades_opened": ep_run["trades_opened"],
            }
            for ep_run in ep_runs
        }

        contender_entries.append(
            {
                "id": cid,
                "display_name": data["display_name"],
                "vendor": data["vendor"],
                "family": data["family"],
                "provider": data["provider"],
                "api_model": data["api_model"],
                "resolved_model": data["resolved_model"],
                "overall": overall_fresh,
                "by_asset": by_asset_fresh,
                "by_regime": by_regime_fresh,
                "by_asset_regime": by_asset_regime_fresh,
                "episode_summaries": ep_summaries,
            }
        )

        for ep_run in data["episodes"]:
            eid = ep_run["episode_id"]
            if eid in trajectories_by_ep:
                trajectories_by_ep[eid][cid] = {
                    "net_pnl_bps": ep_run["net_pnl_bps"],
                    "gross_pnl_bps": ep_run["gross_pnl_bps"],
                    "spread_cost_bps": ep_run["spread_cost_bps"],
                    "slippage_cost_bps": ep_run["slippage_cost_bps"],
                    "max_drawdown_bps": ep_run["max_drawdown_bps"],
                    "trades_opened": ep_run["trades_opened"],
                    "steps": [
                        {
                            "s": st["step"],
                            "a": st["action"],
                            "sz": st["signed_size"],
                            "p": [
                                round(st["probabilities"]["long"], 3),
                                round(st["probabilities"]["flat"], 3),
                                round(st["probabilities"]["short"], 3),
                            ],
                            "u": round(st["up_edge"], 3),
                            "ugt": st["up_edge_gt"],
                            "ms": st["latency_ms"],
                            "net": round(st["step_net_bps"], 2),
                            "eq": round(st["cum_net_bps"], 2),
                            "dd": round(st["drawdown_bps"], 2),
                        }
                        for st in ep_run["steps"]
                    ],
                }

    # Sort leaderboard by composite ScalpScore descending
    contender_entries.sort(key=lambda c: c["overall"]["scalp_score"], reverse=True)
    for rank_idx, entry in enumerate(contender_entries, start=1):
        entry["rank"] = rank_idx

    leaderboard_payload = {
        "benchmark": dataset["benchmark"],
        "version": dataset["version"],
        "seed": dataset["seed"],
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "protocol": dataset["protocol"],
        "assets": dataset["assets"],
        "episodes_index": [
            {
                "id": ep["id"],
                "pair_id": ep["pair_id"],
                "asset": ep["asset"],
                "asset_name": ep["asset_name"],
                "category": ep["category"],
                "spread_bps": ep["spread_bps"],
                "regime": ep["regime"],
                "is_mirror": ep["is_mirror"],
                "summary": ep["summary"],
            }
            for ep in dataset["episodes"]
        ],
        "contenders": contender_entries,
    }

    results_out.parent.mkdir(parents=True, exist_ok=True)
    results_out.write_text(json.dumps(leaderboard_payload, indent=2), encoding="utf-8")

    web_data_dir.mkdir(parents=True, exist_ok=True)
    (web_data_dir / "leaderboard.json").write_text(
        json.dumps(leaderboard_payload, separators=(",", ":")),
        encoding="utf-8",
    )

    ep_dir = web_data_dir / "episodes"
    ep_dir.mkdir(parents=True, exist_ok=True)
    for ep in dataset["episodes"]:
        eid = ep["id"]
        # Store last 40 warmup bars + 31 active bars for clean chart rendering in Trade Replay
        start_bar = max(0, WARMUP_BARS - 40)
        compact_bars = [
            {
                "t": idx - WARMUP_BARS,
                "o": round(b["open"], 3),
                "h": round(b["high"], 3),
                "l": round(b["low"], 3),
                "c": round(b["close"], 3),
                "v": round(b["volume"], 1),
                "vwap": round(b["vwap"], 3),
                "ema9": round(b["ema9"], 3),
                "ema21": round(b["ema21"], 3),
                "rsi": round(b["rsi14"], 1),
                "atr_bps": round(b["atr_bps"], 2),
            }
            for idx, b in enumerate(ep["bars"][start_bar:], start=start_bar)
        ]
        ep_bundle = {
            "id": eid,
            "pair_id": ep["pair_id"],
            "asset": ep["asset"],
            "asset_name": ep["asset_name"],
            "spread_bps": ep["spread_bps"],
            "regime": ep["regime"],
            "is_mirror": ep["is_mirror"],
            "summary": ep["summary"],
            "bars": compact_bars,
            "trajectories": trajectories_by_ep.get(eid, {}),
        }
        (ep_dir / f"{eid}.json").write_text(
            json.dumps(ep_bundle, separators=(",", ":")),
            encoding="utf-8",
        )

    print(
        f"[export] Exported {len(contender_entries)} contenders & {len(dataset['episodes'])} episode replay bundles "
        f"-> {web_data_dir}"
    )


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="ScalpBench v1.0 CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_data = sub.add_parser("build-dataset", help="Fetch 1m data and build normalized + mirror v1 episodes")
    p_data.add_argument("--out", default="data/episodes_v1.json")

    p_run = sub.add_parser("run", help="Evaluate Decision Models and Quant Baselines")
    p_run.add_argument("--dataset", default="data/episodes_v1.json")
    p_run.add_argument("--runs-dir", default="results/runs")
    p_run.add_argument("--cache-dir", default="bench/cache")
    p_run.add_argument("--models", nargs="*", default=None, help="Optional subset of model IDs")
    p_run.add_argument("--workers", type=int, default=12)
    p_run.add_argument("--max-spend-usd", type=float, default=2.00)

    p_exp = sub.add_parser("export-web", help="Export static leaderboard and replay bundles for web UI")
    p_exp.add_argument("--dataset", default="data/episodes_v1.json")
    p_exp.add_argument("--runs-dir", default="results/runs")
    p_exp.add_argument("--out", default="results/leaderboard_v1.json")
    p_exp.add_argument("--web-dir", default="web/public/data")

    args = parser.parse_args(argv)
    root = Path.cwd()

    if args.cmd == "build-dataset":
        generate_v1_dataset(root / args.out)
        return 0

    if args.cmd == "run":
        dataset_path = root / args.dataset
        if not dataset_path.exists():
            generate_v1_dataset(dataset_path)
        dataset = json.loads(dataset_path.read_text(encoding="utf-8"))
        episodes = dataset["episodes"]

        env_vars = load_dotenv(root / ".env")
        client = DecisionClient(
            env_vars=env_vars,
            cache_dir=root / args.cache_dir,
            max_spend_usd=args.max_spend_usd,
        )

        runs_dir = root / args.runs_dir
        runs_dir.mkdir(parents=True, exist_ok=True)

        selected = ALL_CONTENDERS
        if args.models:
            wanted = set(args.models)
            selected = [m for m in ALL_CONTENDERS if m.id in wanted]

        for spec in selected:
            res = evaluate_contender(spec, episodes, client, workers=args.workers)
            (runs_dir / f"{spec.id}.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
            print(f"[spend] Cumulative live OpenRouter spend so far: ${client.live_spend_usd:.4f} / ${args.max_spend_usd:.2f}")

        return 0

    if args.cmd == "export-web":
        dataset = json.loads((root / args.dataset).read_text(encoding="utf-8"))
        export_web_artifacts(
            dataset=dataset,
            runs_dir=root / args.runs_dir,
            results_out=root / args.out,
            web_data_dir=root / args.web_dir,
        )
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
