---
name: seo-check
description: Automated 8-point technical & content SEO verification audit for ScalpBench static builds and localized routes. Use whenever shipping new pages, translations, metadata, or structured data.
---

# SEO Check — 8-Point Empirical Verification Skill

Run this 8-point SEO audit across every generated HTML page in `web/dist/` before deploying to `https://scalpbench.org/`. Every check is binary pass/fail—fix failures before publishing.

## The 8 Mandatory Checks

1. **Title Tag (`< 60` Characters + Target Query)**
   - Every page `<title>` must be strictly **under 60 characters** (`length <= 59`) so Google SERPs never truncate the brand or model name.
   - The title must include the primary search intent (e.g., `ScalpBench — AI Decision Model Benchmark`, `<Model> Benchmark | ScalpBench`).

2. **Single `<h1>` + Two-Sentence Direct Answer Lead**
   - Every rendered route (both static SSR fallback HTML and hydrated React DOM) must contain **exact 1 `<h1>` element** (never put `<h1>` in the global site navbar).
   - Immediately beneath `<h1>`, provide a concise **2-sentence direct answer** stating concrete empirical numbers (sample size, rank/score, net return, drawdown, calibration ECE, and latency) so both human readers and AI Overviews / LLM citations extract the answer immediately.

3. **Answer Real Searcher Questions**
   - Include concise, factual Q&A addressing real practitioner queries (what System One decision models are, which model leads overall vs. restraint vs. calibration vs. speed, how mirror inversion prevents bull-market memorization, and per-model strengths/tradeoffs).

4. **Original First-Party Empirical Element**
   - Every page must feature original first-party data or visualization unavailable elsewhere on the web: live 720-step closed-loop API telemetry, 6-axis hexagonal capability geometry, 10-bin Expected Calibration Error curves, or `10^6 / P` mirror-symmetry measurements.

5. **Internal Link Integrity & Minimum 3 Incoming Links Per Page**
   - Every internal `<a href="...">` must resolve cleanly (`200` / existing route in `web/dist/`) with zero broken links.
   - Every indexable page (`/` and `/models/<id>`, `/replay`, `/matrix`, `/methodology` in each locale) must receive **at least 3 incoming internal links** from other pages in the same locale.

6. **Valid Schema.org JSON-LD (`WebSite`, `Dataset`/`SoftwareApplication`, `BreadcrumbList`, `FAQPage`)**
   - Every `<script type="application/ld+json">` block must parse with zero syntax errors.
   - Include `FAQPage` structured data matching visible on-page FAQ questions and answers, alongside `Dataset` (suite pages), `SoftwareApplication` (model pages), and `BreadcrumbList`.
   - Every localized route must emit a self-referencing `<link rel="canonical">` plus complete bidirectional `<link rel="alternate" hreflang="...">` tags (`12` languages + `x-default`).

7. **Zero Placeholders or Unsourced Claims**
   - Zero `TODO`, `TBD`, `[CHECK]`, `Lorem ipsum`, or unverified claims anywhere in HTML, JSON-LD, or `llms.txt`. Every metric must trace directly to `web/public/data/leaderboard.json`.

8. **Desktop (`1440px`) + Mobile (`390px`) Visual & Overflow Verification**
   - Verify both desktop and `390px` mobile viewports (including RTL `ar`) render cleanly with `document.documentElement.scrollWidth <= window.innerWidth` and legible contrast.

## Automated Audit Command

Run the built-in verifier from the repository root after `cd web && npm run build`:

```bash
node web/scripts/verify-seo.mjs
```
