# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Python 3 benchmark runner & market data pipeline + Vite, React, TypeScript, and Lightweight Charts static frontend deployed to GitHub Pages (chosen to pair Python's quantitative data/indicator ecosystem with a zero-backend static web workbench).

## Users

AI engineers, model researchers, and quantitative developers evaluating System One / Decision Models (such as TypeSafe Jev, Google Gemini Decision 1, OpenAI GPT-6 Luna Decisions, Liquid d1, Perplexity Decider, and Microsoft Decision) for low-latency, calibrated sequential decision-making under real-world friction.

## Product Purpose

ScalpBench is an open-source, reproducible benchmark and interactive leaderboard that evaluates Decision Models on 1-minute intraday scalping across four liquid markets: Gold (XAUUSD), Silver (XAGUSD), Bitcoin (BTCUSDT), and Nasdaq-100 (NAS100). Success means enabling visitors to compare models fairly on risk-adjusted returns, drawdown control, probability calibration (ECE), latency, and cost—and verify behavior bar-by-bar in replay.

## Positioning

Unlike static single-turn classification benchmarks (e.g., JevBench or When2Call) or slow text-generating LLM trading demos, ScalpBench tests zero-output-token System One models on sequential, multi-question (`choice`, `score`, `noul`) decisions over anonymized, price-anchored, and mirror-inverted 1-minute market episodes with realistic bid-ask spread and latency-adjusted slippage.

## Operating Context

Visitors arrive from GitHub, X, Hacker News, or AI research discussions to inspect the live leaderboard, filter rankings by asset class or market regime (Trend Breakout, Mean-Reverting Range, Volatility Spike, Mirror Inversion), compare System One models against classical quantitative baselines, and step through 1-minute candlestick trade replays with probability distributions and equity/drawdown curves. Maintainers and contributors run the open-source CLI locally with provider API keys (`JEV_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY`) to reproduce results or add new models.

## Capabilities and Constraints

- Pure English interface, documentation, and SEO metadata targeting the global AI benchmark community.
- Pure text / structured numerical state inputs only (no chart-image multimodal inputs in v1).
- Unified Decision API adapter supporting TypeSafe SystemOne API (`/v1/systemone`), OpenRouter Decisions/SystemOne API (`/api/alpha/decisions` and `/api/v1/systemone`), and Google Gemini Decisions API (`/v1beta/decisions`).
- Four benchmarked markets: Gold (`XAUUSD`), Silver (`XAGUSD`), Bitcoin (`BTCUSDT`), and Nasdaq-100 (`NAS100`).
- All benchmarked episodes are price-normalized (`P_0 = 1000.00`) and date-anonymized to prevent historical memorization, paired with price-inverted mirror episodes to neutralize directional bull/bear bias.
- Static hosting on GitHub Pages (`tideline-sh/scalping-benchmark`) with custom domain support, full OpenGraph (`og:image`), Twitter Card, JSON-LD dataset/leaderboard metadata, `sitemap.xml`, `robots.txt`, and vector/raster favicons.
- `.env` API credentials must remain strictly git-ignored; only verified live API runs and deterministic quantitative baselines are published as real benchmark scores.

## Brand Commitments

- Brand name: **ScalpBench**
- Canonical custom domain: **`https://scalpbench.org`** (purchased by user; deployed via GitHub Pages on `tideline-sh/scalping-benchmark` with `CNAME` set to `scalpbench.org`).
- Voice: rigorous, empirical, transparent, quant-grade—no retail trading hype or fabricated claims.

## Evidence on Hand

- Live TypeSafe API connectivity verified (`jev-latest` -> `jev-1.14.0`, `jev-preview`).
- OpenRouter and Google Decisions API keys pending update in local `.env` before executing full live multi-model evaluation.
- Historical 1-minute market data pipeline and deterministic quantitative baselines (`EMA Crossover`, `VWAP Mean Reversion`, `ATR Breakout`, `Hold/Flat`) to be generated locally and committed as anonymized episode fixtures and verifiable run logs.

## Product Principles

1. **Empirical Integrity Above All:** Never fabricate model scores; prevent historical leakage via affine normalization and mirror-inverted episodes, and account for spread and latency slippage.
2. **Calibration Meets Capital Allocation:** Evaluate Decision Models not just on top-1 action choice, but on whether their output probabilities (`noul` / `choice` / `score`) are calibrated enough to size risk without blowing up drawdown.
3. **Inspectable Proof Over Black-Box Tables:** Every aggregate leaderboard row must trace directly to bar-by-bar episode replays showing exact entries, exits, confidence distributions, and equity curves.
4. **Zero-Friction Reproducibility:** Keep the web experience 100% static and instant on GitHub Pages while making the CLI evaluation reproducible in minutes for pennies of input-token cost.
