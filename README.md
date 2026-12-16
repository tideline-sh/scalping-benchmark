# ScalpBench

**Sequential 1-Minute Intraday Scalping & Probability Calibration Benchmark for System One Decision Models**

Live Workbench & Leaderboard: **[https://scalpbench.org](https://scalpbench.org)**

---

## Overview

Traditional autoregressive LLMs decode Chain-of-Thought prose token-by-token—incurring multi-second latency, output-token billing, and stochastic schema drift. **System One Decision Models** (such as Google DeepMind's `gemini-decision-2` & `gemini-decision-1`, TypeSafe AI's `jev-1.14`, OpenAI's `gpt-6-luna-decisions`, Liquid AI's `d1.3-ultra`, Microsoft's `microsoft-decision-1.1`, Cloudflare `clef`, and Upstage `solar-decide`) evaluate structured context against closed, typed decision primitives (`choice`, `score`, `noul`) in a single forward pass with zero output tokens.

While existing static benchmarks (e.g., *JevBench*, *When2Call*) measure single-turn routing accuracy, **ScalpBench v1.0** evaluates System One models in a **closed-loop sequential environment**:

1. **Multi-Asset 1-Minute Microstructure:** 4 liquid global markets—**Gold (`XAUUSD`)**, **Silver (`XAGUSD`)**, **Bitcoin (`BTCUSDT`)**, and **Nasdaq-100 (`NAS100`)**—stratified across **Trend Breakout**, **Mean Reversion**, and **Volatility Spike** regimes.
2. **Anti-Leakage Affine Normalization (`P₀ = 1000.00`):** Instrument names and historical dates are stripped; prices are scaled proportionally to `1000.00` at active episode onset so basis-point returns, ATR, VWAP, RSI, and candle geometry remain invariant while preventing historical price-level memorization.
3. **12 + 12 Multiplicative Mirror Twins (`P' = 10⁶ / P`):** Every real historical episode (`EP-01..EP-12`) is paired with its exact log-return-inverted mirror twin (`EP-01M..EP-12M`). Models relying on unconditional bull bias forfeit their gains on the mirror suite.
4. **Realistic Transaction Friction & Latency Slippage:** Position changes pay institutional ECN half-spread per unit turnover plus adverse-selection latency slippage (`max(0, (latency_ms - 250) / 1000) * 0.25 bps`).
5. **Calibration Meets Position Sizing:** Each step queries three primitives simultaneously—`action` (`choice`), `size` (`score` rubric mapping `[0.35x .. 1.00x]` exposure), and `up_edge` (`noul` 10-bar `±1.0 ATR` barrier forecast)—scoring 10-bin **Expected Calibration Error (ECE)** and **Brier Score** alongside **Net PnL**, **Max Drawdown**, **Sharpe**, and **Calmar**.

---

## Repository Structure

```text
scalping-benchmark/
├── scalpbench/              # Zero-bloat Python 3 benchmark harness & API adapters
│   ├── config.py            # Market spread specs & Decision Model registry
│   ├── data_pipeline.py     # 1m ingestion, indicators, stratification & mirror inversion
│   ├── env.py               # Closed-loop portfolio simulator & structured state formatter
│   ├── baselines.py         # Deterministic quant baselines (EMA, VWAP, Donchian-ATR)
│   ├── providers.py         # Unified TypeSafe, OpenRouter & Google Decisions API client
│   ├── metrics.py           # Net PnL, MDD, Sharpe, Mirror Symmetry & 10-bin ECE
│   └── cli.py               # CLI commands: build-dataset, run, export-web
├── data/
│   └── episodes_v1.json     # Reproducible 24-episode v1.0 benchmark suite (720 steps/model)
├── results/
│   ├── runs/                # Verified per-model trajectory logs
│   └── leaderboard_v1.json  # Master aggregated leaderboard artifact
└── web/                     # Vite + React + TypeScript + Lightweight Charts workbench
```

---

## Quickstart: Reproduce or Add a Model

### 1. Configure API Credentials

```bash
cp .env.example .env
```

Populate `.env` with one or more provider keys:
- `JEV_API_KEY` — Native TypeSafe SystemOne endpoint (`https://api.typesafe.ai/v1/systemone`)
- `OPENROUTER_API_KEY` — Unified OpenRouter SystemOne endpoint (`https://openrouter.ai/api/v1/systemone`)
- `GEMINI_API_KEY` — Direct Google Gemini Decisions API (`https://generativelanguage.googleapis.com/v1beta/decisions`)

### 2. Run the Closed-Loop Evaluation

Because System One models emit zero output tokens, evaluating **all 10 commercial models across 720 sequential steps (7,200 decisions)** costs roughly **~$1.15 USD** in total. A built-in SHA-256 disk cache (`bench/cache/`) and real-time spend cap (`--max-spend-usd`) prevent duplicate billing:

```bash
# Evaluate all registered Decision Models and Quant Baselines
python3 -m scalpbench run --workers 12 --max-spend-usd 2.00

# Or evaluate specific models only
python3 -m scalpbench run --models google-gemini-decision-2 google-gemini-decision-1 typesafe-jev-1.14

# Export static JSON bundles for the web workbench
python3 -m scalpbench export-web
```

### 3. Run the Interactive Workbench Locally

```bash
cd web
npm install
npm run dev
```

---

## 6-Axis Capability Hexagon (0–100 Scale)

| Trait | Weight | Empirical Basis |
| :--- | :---: | :--- |
| **Judgment** | **42%** | Net directional signal capture (bps after spread & latency slippage), scaled by active recall |
| **Restraint** | **16%** | Impulse control — abstaining from low-edge chop, bounding worst-case drawdown & turnover churn |
| **Calibration** | **16%** | Probabilistic honesty via 10-bin Expected Calibration Error (`1 - ECE`) on `up_edge` |
| **Reflex** | **10%** | Median single-pass inference latency (`P50 ms`) |
| **Objectivity** | **10%** | Decision & probability symmetry across upside-down mirror episodes (`10⁶ / P`) |
| **Efficiency** | **6%** | Outcome economy per API inference dollar (`$/1k calls`) and turnover friction |

### v1.0 Highlights (720 Closed-Loop Steps / Contender)

- **Highest Commercial Overall Score, Raw Return & Calibration (`87.2`):** [Gemini Decision 2](https://scalpbench.org/models/google-gemini-decision-2/) (`+583.5 bps` net, `0.025` ECE, `705 ms` P50, `-146.6 bps` max loss)
- **Runner-Up Commercial Overall Score (`78.9`):** [Liquid d1.2 Ultra](https://scalpbench.org/models/liquid-d1.2-ultra/) (`+443.7 bps` net)
- **Strongest Impulse Restraint (`74.4`):** [Gemini Decision 1](https://scalpbench.org/models/google-gemini-decision-1/) (`-47.4 bps` max loss, `+146.0 bps` net)
- **Highest Commercial Mirror Symmetry (`67.9`):** [GPT-6 Luna Decisions](https://scalpbench.org/models/openai-gpt-6-luna-decisions/) (`91.6%` mirror symmetry, `0.045` ECE)
- **Fastest System One Reflex (`57.6`):** [TypeSafe Jev 1.14](https://scalpbench.org/models/typesafe-jev-1.14/) (`577 ms` P50 latency)

Machine-readable endpoints: [`llms.txt`](https://scalpbench.org/llms.txt) · [`llms-full.txt`](https://scalpbench.org/llms-full.txt) · [`leaderboard.json`](https://scalpbench.org/data/leaderboard.json)

---

## License

Released under the [MIT License](./LICENSE). For empirical AI systems research only; nothing in this repository constitutes financial or investment advice.
