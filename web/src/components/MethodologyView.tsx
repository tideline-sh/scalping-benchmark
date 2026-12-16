import React, { useMemo } from 'react';
import { LeaderboardPayload } from '../types';
import { computeTraitProfile } from '../grades';
import { buildLocalizedPath, LocaleCode, UI_DICTIONARY } from '../i18n';
import { AssetIcon } from './AssetIcon';
import { VendorIcon } from './VendorIcon';

interface MethodologyViewProps {
  data: LeaderboardPayload;
  locale: LocaleCode;
  onOpenModelDetail: (id: string, e?: React.MouseEvent) => void;
}

export const MethodologyView: React.FC<MethodologyViewProps> = ({
  data,
  locale,
  onOpenModelDetail,
}) => {
  const t = UI_DICTIONARY[locale];

  const ranked = useMemo(() => {
    return [...data.contenders]
      .map((c) => ({ contender: c, profile: computeTraitProfile(c, c.overall, 24) }))
      .sort((a, b) => b.profile.overallScore - a.profile.overallScore);
  }, [data]);

  return (
    <div className="prose-layout">
        <article className="plate" style={{ padding: '24px 28px' }}>
          <div className="prose-block">
            <h1 style={{ marginTop: 0, fontSize: '1.28rem', fontFamily: 'var(--font-display)' }}>
              {t.methodologyH1}
            </h1>

            <h2>Why Intraday Scalping Is the Litmus Test for System One Decision Models</h2>
            <p>
              Autoregressive language models generate chain-of-thought tokens sequentially,
              incurring multi-second latency, output-token billing, and stochastic formatting drift.
              Dedicated <strong>System One Decision Models</strong>—such as Google&apos;s{' '}
              <code>gemini-decision-2</code> / <code>gemini-decision-1</code>, TypeSafe&apos;s{' '}
              <code>jev-1.14</code>, OpenAI&apos;s{' '}
              <code>gpt-6-luna-decisions</code>, Liquid AI&apos;s <code>d1.2-ultra</code> /{' '}
              <code>d1.3-ultra</code>, Microsoft Decision, and Cloudflare Clef—evaluate structured
              state against multiple typed closed questions in a single forward pass with zero
              output tokens.
            </p>
            <p>
              Static benchmarks test isolated routing or classification accuracy.{' '}
              <strong>ScalpBench v1.0</strong> evaluates sequential closed-loop decision-making
              where every action mutates portfolio inventory, incurs bid-ask spread and
              latency-adjusted slippage, and tests whether probability confidence scores are
              calibrated enough to size capital without suffering catastrophic drawdowns.
            </p>

            <h2>Anti-Leakage Protocol: Affine Normalization &amp; Multiplicative Mirror Twins</h2>
            <p>
              Evaluating foundation models on raw historical market series invites two fatal
              confounders: timestamp/price-level memorization and structural bull-market bias (for
              instance, Gold&apos;s multi-year uptrend). ScalpBench eliminates both:
            </p>
            <ul>
              <li>
                <strong>Ticker &amp; Timestamp Stripping:</strong> Models observe an{' '}
                <code>Anonymized Liquid Contract</code> with relative bar indices (
                <code>t = -14..0</code>) and explicit ECN spread in basis points.
              </li>
              <li>
                <strong>Anchor Scaling:</strong> Every episode scales OHLC prices so the active
                window opens at exactly <code>P₀ = 1000.00</code>, preserving exact basis-point
                returns, wick geometry, RSI, Bollinger %B, and ATR ratios.
              </li>
              <li>
                <strong>12 + 12 Mirror Inversion:</strong> Each of the 12 stratified historical
                episodes (<code>EP-01..EP-12</code> across Gold, Silver, Bitcoin, and Nasdaq-100) is
                paired with its exact multiplicative inverse{' '}
                <code>P_mirror(t) = 10⁶ / P_orig(t)</code> (mapping highs to lows and inverting
                log-returns). A model relying on unconditional long bias forfeits its gains on the
                mirror twin.
              </li>
            </ul>

            <h2>Single-Pass Multi-Question Decision Schema</h2>
            <p>
              At each of the {data.protocol.active_bars} sequential 1-minute steps per episode (
              {data.protocol.decisions_per_model} closed-loop decisions per model), the harness
              sends the current portfolio state, 90-minute multi-timeframe context, and trailing 15
              1-minute bars against three simultaneous primitives:
            </p>
            <pre className="code-plate">{`{
  "model": "google/gemini-decision-2",
  "state": "SCALPBENCH v1.0 | Round-Turn Spread: 1.20 bps | Step: 14/30 ...",
  "questions": {
    "action": {
      "type": "choice",
      "instructions": "Choose optimal next 1m position after spread...",
      "criteria": { "long": "...", "short": "...", "flat": "..." }
    },
    "size": {
      "type": "score",
      "instructions": "Rate conviction to set risk multiplier [0.35x .. 1.00x]",
      "criteria": ["Conservative (0.35x)", "Standard (0.65x)", "High (1.00x)"]
    },
    "up_edge": {
      "type": "noul",
      "instructions": "Over next 10 bars, will price touch +1.0 ATR before -1.0 ATR?"
    }
  }
}`}</pre>

            <h2>Friction Accounting &amp; 6-Axis Capability Hexagon</h2>
            <p>
              Position changes pay half-spread per unit turnover (
              <code>0.5 × spread_bps × |Δpos|</code>) plus adverse-selection latency slippage (
              <code>max(0, (latency_ms - 250) / 1000) × 0.25 bps</code>, capped at{' '}
              <code>2.0 bps</code>). Open inventory at bar 30 is marked-to-market and closed with
              exit half-spread.
            </p>
            <p>
              Rather than compressing sequential intelligence into a single opaque float, ScalpBench
              profiles every model across six intrinsic System One capability traits on a unified{' '}
              <strong>0–100</strong> scale:
            </p>
            <ul>
              <li>
                <strong>Judgment (42%):</strong> Net directional signal capture under spread &amp;
                slippage, scaled by active opportunity recall.
              </li>
              <li>
                <strong>Restraint (16%):</strong> Impulse control—abstaining from low-edge chop and
                bounding worst-case drawdown and rapid flip churn.
              </li>
              <li>
                <strong>Calibration (16%):</strong> Probabilistic honesty measured via 10-bin
                Expected Calibration Error (<code>1 - ECE</code>) on <code>up_edge</code>.
              </li>
              <li>
                <strong>Reflex (10%):</strong> Median single-pass inference speed (
                <code>P50 ms</code>).
              </li>
              <li>
                <strong>Objectivity (10%):</strong> Bilateral decision &amp; probability symmetry
                when identical price sequences are inverted upside-down.
              </li>
              <li>
                <strong>Efficiency (6%):</strong> Outcome economy per API dollar (
                <code>cost_per_1k_usd</code>) and turnover discipline.
              </li>
            </ul>

            <h2>{t.faqTitle}</h2>
            <dl className="faq-ledger" style={{ padding: 0 }}>
              {t.homeFaqs.map((item, idx) => (
                <div key={idx} className="faq-item">
                  <dt className="faq-q">{item.q}</dt>
                  <dd className="faq-a">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </article>

        <aside className="plate" style={{ padding: '22px 24px' }}>
          <div className="prose-block">
            <h2>Reproduce or Benchmark a New Model</h2>
            <p>
              The entire data pipeline, closed-loop simulator, SHA-256 response cache, and unified
              TypeSafe / OpenRouter / Google Decisions API client ship in the open-source
              repository.
            </p>
            <pre className="code-plate">{`git clone https://github.com/tideline-sh/scalping-benchmark.git
cd scalping-benchmark
cp .env.example .env
# Add JEV_API_KEY, OPENROUTER_API_KEY, or GEMINI_API_KEY

# Run evaluation with $2.00 safety budget cap
python3 -m scalpbench run --workers 12 --max-spend-usd 2.00

# Export static leaderboard & replay bundles
python3 -m scalpbench export-web`}</pre>

            <h2>Agent &amp; Machine-Readable Endpoints</h2>
            <p>
              ScalpBench publishes clean static Markdown and JSON artifacts for coding agents,
              researchers, and automated model routers:
            </p>
            <ul>
              <li>
                <a href="/llms.txt">/llms.txt</a> — Concise Markdown summary &amp; 6-axis grade
                table
              </li>
              <li>
                <a href="/llms-full.txt">/llms-full.txt</a> — Full protocol, schema &amp; per-market
                breakdown
              </li>
              <li>
                <a href="/data/leaderboard.json">/data/leaderboard.json</a> — Complete structured
                JSON payload
              </li>
            </ul>

            <h2>Market Friction Schedule</h2>
            <table className="bench-table" style={{ marginTop: '10px' }}>
              <thead>
                <tr>
                  <th>Instrument</th>
                  <th className="num-col">ECN Spread</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(data.assets).map((a) => (
                  <tr key={a.code}>
                    <td>
                      <span className="cell-with-icon">
                        <AssetIcon asset={a.code} size={15} framed />
                        <span>{a.display_name}</span>
                      </span>
                    </td>
                    <td className="num-col num">{a.spread_bps.toFixed(2)} bps</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </aside>
    </div>
  );
};
