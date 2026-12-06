"""Unified Decision API adapter for TypeSafe SystemOne, OpenRouter SystemOne, and Google Decisions API."""

from __future__ import annotations

import hashlib
import json
import os
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict

from .config import ModelSpec
from .env import QUESTIONS_SPEC


def load_dotenv(dotenv_path: Path) -> Dict[str, str]:
    vals: Dict[str, str] = {}
    if dotenv_path.exists():
        for line in dotenv_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                vals[k.strip()] = v.strip().strip('"').strip("'")
    for k in ("JEV_API_KEY", "TYPESAFE_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        if os.environ.get(k):
            vals[k] = os.environ[k]
    return vals


class BudgetExceededError(RuntimeError):
    """Raised when cumulative live API spend exceeds the configured safety cap."""


class DecisionClient:
    def __init__(
        self,
        env_vars: Dict[str, str],
        cache_dir: Path,
        max_spend_usd: float = 2.00,
    ) -> None:
        self.env = env_vars
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.max_spend_usd = max_spend_usd
        self._spend_lock = threading.Lock()
        self.live_spend_usd = 0.0

    def _check_and_record_spend(self, delta_usd: float) -> None:
        with self._spend_lock:
            if self.live_spend_usd + delta_usd > self.max_spend_usd:
                raise BudgetExceededError(
                    f"Safety budget cap (${self.max_spend_usd:.2f}) reached at ${self.live_spend_usd:.4f}"
                )
            self.live_spend_usd += delta_usd

    def decide(self, spec: ModelSpec, state_text: str) -> Dict[str, Any]:
        cache_key_payload = json.dumps(
            {
                "provider": spec.provider,
                "model": spec.api_model,
                "state": state_text,
                "questions": QUESTIONS_SPEC,
            },
            sort_keys=True,
        )
        digest = hashlib.sha256(cache_key_payload.encode("utf-8")).hexdigest()[:24]
        model_cache_dir = self.cache_dir / spec.id
        model_cache_dir.mkdir(parents=True, exist_ok=True)
        cache_file = model_cache_dir / f"{digest}.json"

        if cache_file.exists():
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            cached["cached"] = True
            return cached

        with self._spend_lock:
            if self.live_spend_usd >= self.max_spend_usd:
                raise BudgetExceededError(
                    f"Safety budget cap (${self.max_spend_usd:.2f}) already reached (${self.live_spend_usd:.4f})"
                )

        if spec.provider == "typesafe":
            result = self._call_systemone(
                url="https://api.typesafe.ai/v1/systemone",
                api_key=self.env.get("JEV_API_KEY") or self.env.get("TYPESAFE_API_KEY") or "",
                spec=spec,
                state_text=state_text,
            )
        elif spec.provider == "openrouter":
            result = self._call_systemone(
                url="https://openrouter.ai/api/v1/systemone",
                api_key=self.env.get("OPENROUTER_API_KEY") or "",
                spec=spec,
                state_text=state_text,
            )
        elif spec.provider == "google":
            result = self._call_google_decisions(
                api_key=self.env.get("GEMINI_API_KEY") or self.env.get("GOOGLE_API_KEY") or "",
                spec=spec,
                state_text=state_text,
            )
        else:
            raise ValueError(f"Unsupported provider: {spec.provider}")

        if spec.provider == "openrouter":
            self._check_and_record_spend(result.get("cost_usd", 0.0))

        cache_file.write_text(json.dumps(result), encoding="utf-8")
        return result

    def _call_systemone(
        self,
        url: str,
        api_key: str,
        spec: ModelSpec,
        state_text: str,
    ) -> Dict[str, Any]:
        if not api_key:
            raise RuntimeError(f"Missing API key for provider '{spec.provider}' ({spec.id})")

        payload = json.dumps(
            {
                "model": spec.api_model,
                "state": state_text,
                "questions": QUESTIONS_SPEC,
            }
        ).encode("utf-8")

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "ScalpBench/1.0 (+https://scalpbench.org)",
            "HTTP-Referer": "https://scalpbench.org",
            "X-Title": "ScalpBench",
        }

        last_err = None
        for attempt in range(4):
            t0 = time.perf_counter()
            req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=45) as resp:
                    latency_ms = (time.perf_counter() - t0) * 1000.0
                    raw = json.loads(resp.read().decode("utf-8"))
                return self._normalize_response(raw, spec, latency_ms)
            except urllib.error.HTTPError as err:
                body = err.read().decode("utf-8", errors="replace")[:300]
                last_err = f"HTTP {err.code}: {body}"
                if err.code in (429, 500, 502, 503, 504):
                    time.sleep(1.2 * (attempt + 1))
                    continue
                raise RuntimeError(f"API error [{spec.id}]: {last_err}") from err
            except Exception as err:
                last_err = str(err)
                time.sleep(1.0 * (attempt + 1))

        raise RuntimeError(f"Retries exhausted for {spec.id}: {last_err}")

    def _call_google_decisions(
        self,
        api_key: str,
        spec: ModelSpec,
        state_text: str,
    ) -> Dict[str, Any]:
        """Direct native Google Gemini Decisions API (/v1beta/decisions) adapter."""
        if not api_key:
            raise RuntimeError("Missing GEMINI_API_KEY for native Google Decisions API")

        google_questions: Dict[str, Any] = {}
        for qk, qv in QUESTIONS_SPEC.items():
            if qv["type"] == "score":
                google_questions[qk] = {
                    "type": "score",
                    "instructions": qv["instructions"],
                    "legend": qv["criteria"],
                }
            else:
                google_questions[qk] = dict(qv)

        url = f"https://generativelanguage.googleapis.com/v1beta/decisions?key={api_key}"
        payload = json.dumps(
            {
                "model": spec.api_model,
                "input": state_text,
                "questions": google_questions,
            }
        ).encode("utf-8")

        t0 = time.perf_counter()
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json", "User-Agent": "ScalpBench/1.0"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            latency_ms = (time.perf_counter() - t0) * 1000.0
            raw = json.loads(resp.read().decode("utf-8"))
        return self._normalize_response(raw, spec, latency_ms)

    def _normalize_response(
        self,
        raw: Dict[str, Any],
        spec: ModelSpec,
        latency_ms: float,
    ) -> Dict[str, Any]:
        answers = raw.get("answers") or {}
        act_obj = answers.get("action") or {}
        size_obj = answers.get("size") or {}
        edge_obj = answers.get("up_edge") or {}

        probs_raw = act_obj.get("probabilities") or {}
        probs = {
            "long": round(float(probs_raw.get("long", 0.0)), 4),
            "short": round(float(probs_raw.get("short", 0.0)), 4),
            "flat": round(float(probs_raw.get("flat", 0.0)), 4),
        }
        choice = str(act_obj.get("choice") or act_obj.get("answer") or "").lower()
        if choice not in ("long", "short", "flat"):
            choice = max(probs.items(), key=lambda kv: kv[1])[0]

        confidence = float(act_obj.get("confidence", max(probs.values())))
        size_score = float(size_obj.get("score", size_obj.get("expected_value", 1.0)))
        up_edge = float(edge_obj.get("noul", edge_obj.get("probability", 0.5)))

        usage = raw.get("usage") or raw.get("usageMetadata") or {}
        input_tokens = int(usage.get("input_tokens") or usage.get("prompt_tokens") or usage.get("promptTokenCount") or 520)
        explicit_cost = usage.get("cost")
        if explicit_cost is not None:
            cost_usd = float(explicit_cost)
        else:
            cost_usd = (input_tokens / 1_000_000.0) * spec.fallback_cost_per_1m_input

        return {
            "resolved_model": str(raw.get("model") or spec.api_model),
            "action": choice,
            "probabilities": probs,
            "confidence": round(confidence, 4),
            "size_score": round(size_score, 4),
            "up_edge": round(max(0.001, min(0.999, up_edge)), 4),
            "latency_ms": round(latency_ms, 1),
            "input_tokens": input_tokens,
            "cost_usd": round(cost_usd, 7),
            "cached": False,
        }
