"""Configuration, market specifications, and Decision Model registry for ScalpBench."""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class AssetSpec:
    code: str
    display_name: str
    category: str
    source: str
    source_symbol: str
    spread_bps: float  # Realistic institutional round-turn ECN spread in basis points


ASSETS: Dict[str, AssetSpec] = {
    "XAUUSD": AssetSpec(
        code="XAUUSD",
        display_name="Gold (XAU/USD)",
        category="Precious Metals",
        source="yahoo",
        source_symbol="GC=F",
        spread_bps=1.20,
    ),
    "XAGUSD": AssetSpec(
        code="XAGUSD",
        display_name="Silver (XAG/USD)",
        category="Precious Metals",
        source="yahoo",
        source_symbol="SI=F",
        spread_bps=2.00,
    ),
    "BTCUSDT": AssetSpec(
        code="BTCUSDT",
        display_name="Bitcoin (BTC/USDT)",
        category="Digital Assets",
        source="binance",
        source_symbol="BTCUSDT",
        spread_bps=1.50,
    ),
    "NAS100": AssetSpec(
        code="NAS100",
        display_name="Nasdaq-100 (NQ)",
        category="Equity Index",
        source="yahoo",
        source_symbol="NQ=F",
        spread_bps=1.00,
    ),
}


@dataclass(frozen=True)
class ModelSpec:
    id: str
    display_name: str
    vendor: str
    family: str  # "decision_model" | "quant_baseline"
    provider: str  # "typesafe" | "openrouter" | "google" | "baseline"
    api_model: str
    fallback_cost_per_1m_input: float = 0.10  # Used when native endpoint omits USD cost


DECISION_MODELS: List[ModelSpec] = [
    ModelSpec(
        id="google-gemini-decision-2",
        display_name="Gemini Decision 2",
        vendor="Google DeepMind",
        family="decision_model",
        provider="openrouter",
        api_model="google/gemini-decision-2",
        fallback_cost_per_1m_input=0.10,
    ),
    ModelSpec(
        id="google-gemini-decision-1",
        display_name="Gemini Decision 1",
        vendor="Google DeepMind",
        family="decision_model",
        provider="openrouter",
        api_model="google/gemini-decision-1",
        fallback_cost_per_1m_input=0.10,
    ),
    ModelSpec(
        id="typesafe-jev-1.14",
        display_name="Jev 1.14",
        vendor="TypeSafe AI",
        family="decision_model",
        provider="typesafe",
        api_model="jev-latest",
        fallback_cost_per_1m_input=0.075,
    ),
    ModelSpec(
        id="openai-gpt-6-luna-decisions",
        display_name="GPT-6 Luna Decisions",
        vendor="OpenAI",
        family="decision_model",
        provider="openrouter",
        api_model="openai/gpt-6-luna-decisions",
        fallback_cost_per_1m_input=0.15,
    ),
    ModelSpec(
        id="liquid-d1.3-ultra",
        display_name="Liquid d1.3 Ultra",
        vendor="Liquid AI",
        family="decision_model",
        provider="openrouter",
        api_model="liquid/d1.3-ultra",
        fallback_cost_per_1m_input=0.042,
    ),
    ModelSpec(
        id="microsoft-decision-1.1",
        display_name="Microsoft Decision 1.1",
        vendor="Microsoft",
        family="decision_model",
        provider="openrouter",
        api_model="microsoft/microsoft-decision-1.1",
        fallback_cost_per_1m_input=0.042,
    ),
    ModelSpec(
        id="cloudflare-clef",
        display_name="Cloudflare Clef",
        vendor="Cloudflare",
        family="decision_model",
        provider="openrouter",
        api_model="cloudflare/clef",
        fallback_cost_per_1m_input=0.24,
    ),
    ModelSpec(
        id="liquid-d1.2-ultra",
        display_name="Liquid d1.2 Ultra",
        vendor="Liquid AI",
        family="decision_model",
        provider="openrouter",
        api_model="liquid/d1.2-ultra",
        fallback_cost_per_1m_input=0.042,
    ),
    ModelSpec(
        id="typesafe-jev-1.13",
        display_name="Jev 1.13",
        vendor="TypeSafe AI",
        family="decision_model",
        provider="openrouter",
        api_model="typesafe/jev-1.13",
        fallback_cost_per_1m_input=0.075,
    ),
    ModelSpec(
        id="upstage-solar-decide",
        display_name="Solar Decide",
        vendor="Upstage",
        family="decision_model",
        provider="openrouter",
        api_model="upstage/solar-decide",
        fallback_cost_per_1m_input=0.10,
    ),
]

QUANT_BASELINES: List[ModelSpec] = [
    ModelSpec(
        id="baseline-ema-ribbon",
        display_name="EMA-9/21 Momentum Scalp",
        vendor="Quant Baseline",
        family="quant_baseline",
        provider="baseline",
        api_model="ema_ribbon",
        fallback_cost_per_1m_input=0.0,
    ),
    ModelSpec(
        id="baseline-vwap-reversion",
        display_name="VWAP Z-Score Reversion",
        vendor="Quant Baseline",
        family="quant_baseline",
        provider="baseline",
        api_model="vwap_reversion",
        fallback_cost_per_1m_input=0.0,
    ),
    ModelSpec(
        id="baseline-donchian-atr",
        display_name="Donchian-20 ATR Breakout",
        vendor="Quant Baseline",
        family="quant_baseline",
        provider="baseline",
        api_model="donchian_atr",
        fallback_cost_per_1m_input=0.0,
    ),
]

ALL_CONTENDERS: List[ModelSpec] = DECISION_MODELS + QUANT_BASELINES

WARMUP_BARS = 90
ACTIVE_BARS = 30
LOOKAHEAD_BARS = 10
TOTAL_EPISODE_BARS = WARMUP_BARS + ACTIVE_BARS + LOOKAHEAD_BARS
ANCHOR_PRICE = 1000.0
BENCHMARK_SEED = 20261206
