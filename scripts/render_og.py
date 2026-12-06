"""Generate minimal, high-impact 1200x630 OpenGraph poster cards:
1. web/public/og-image.png — Minimalist Homepage Podium Card
2. web/public/og/models/<id>.png — Minimalist Per-Model Hexagon Poster Cards
"""

from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
import html as html_lib
import json
import math
import shutil
import subprocess
from pathlib import Path


def clamp(v: float, lo: float = 12.0, hi: float = 98.0) -> float:
    return max(lo, min(hi, v))


def compute_traits(c: dict) -> tuple[float, list[float]]:
    s = c["overall"]
    is_base = c["family"] == "quant_baseline"
    net_norm = s["net_pnl_bps"]
    cov = min(1.0, 0.62 + 0.38 * (s["exposure_pct"] / 8.0))
    eff_net = net_norm * cov if net_norm > 0 else net_norm
    judgment = clamp(
        54.0 + min(43.0, (eff_net / 340.0) * 43.0)
        if eff_net >= 0
        else 54.0 - min(42.0, (abs(eff_net) / 290.0) * 42.0)
    )
    mdd_norm = s["max_drawdown_bps"]
    churn_norm = s["spread_cost_bps"] + s["slippage_cost_bps"]
    restraint = clamp(97.0 - mdd_norm / 8.2 - churn_norm / 14.0)
    calibration = clamp(102.0 - s["ece"] * 275.0)
    p50 = s["latency_p50_ms"]
    if is_base or p50 <= 10:
        reflex = 96.0
    elif p50 <= 650:
        reflex = 90.0 - ((p50 - 300.0) / 350.0) * 6.0
    elif p50 <= 1050:
        reflex = 81.0 - ((p50 - 650.0) / 400.0) * 14.0
    elif p50 <= 1600:
        reflex = 65.0 - ((p50 - 1050.0) / 550.0) * 16.0
    elif p50 <= 3500:
        reflex = 47.0 - ((p50 - 1600.0) / 1900.0) * 15.0
    else:
        reflex = 22.0
    reflex = clamp(reflex)
    objectivity = clamp(32.0 + ((s["mirror_symmetry_pct"] - 62.0) / 32.0) * 60.0)
    efficiency = (
        clamp(92.0 - min(25.0, churn_norm / 5.0))
        if is_base
        else clamp(95.0 - s["cost_per_1k_usd"] * 110.0 - max(0.0, (churn_norm - 35.0) / 8.0))
    )
    vals = [judgment, restraint, calibration, reflex, objectivity, efficiency]
    ovr = (
        0.42 * judgment
        + 0.16 * restraint
        + 0.16 * calibration
        + 0.10 * reflex
        + 0.10 * objectivity
        + 0.06 * efficiency
    )
    return ovr, vals


def vtx(cx: float, cy: float, r: float, idx: int) -> tuple[float, float]:
    ang = math.radians(-90.0 + idx * 60.0)
    return cx + r * math.cos(ang), cy + r * math.sin(ang)


def poly_pts(cx: float, cy: float, max_r: float, vals: list[float]) -> str:
    pts = []
    for i, val in enumerate(vals):
        r = (max(8.0, min(100.0, val)) / 100.0) * max_r
        x, y = vtx(cx, cy, r, i)
        pts.append(f"{x:.1f},{y:.1f}")
    return " ".join(pts)


def mini_hex_svg(vals: list[float], size: int = 46) -> str:
    c = size / 2.0
    max_r = c - 3.5
    outer = poly_pts(c, c, max_r, [100] * 6)
    mid = poly_pts(c, c, max_r, [55] * 6)
    poly = poly_pts(c, c, max_r, vals)
    spokes = []
    for i in range(3):
        x1, y1 = vtx(c, c, max_r, i)
        x2, y2 = vtx(c, c, max_r, i + 3)
        spokes.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#ECE9E0" stroke-width="0.9"/>'
        )
    return (
        f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
        f'<polygon points="{outer}" fill="#FFFFFF" stroke="#C8C4B8" stroke-width="1.15"/>'
        f'<polygon points="{mid}" fill="none" stroke="#E6E3DA" stroke-width="0.85"/>'
        f'{"".join(spokes)}'
        f'<polygon points="{poly}" fill="rgba(27,77,137,0.20)" stroke="#1B4D89" stroke-width="1.8" stroke-linejoin="round"/>'
        f"</svg>"
    )


def resolve_vendor_logo_data_uri(logos_dir: Path, vendor: str, model_id: str) -> str | None:
    v = vendor.lower()
    mid = model_id.lower()
    fname = None
    if "google" in v or "gemini" in mid:
        fname = "google.svg"
    elif "openai" in v or "gpt" in mid:
        fname = "openai.svg"
    elif "cloudflare" in v or "clef" in mid:
        fname = "cloudflare.svg"
    elif "microsoft" in v:
        fname = "microsoft.svg"
    elif "liquid" in v:
        fname = "liquid.svg"
    elif "typesafe" in v or "jev" in mid:
        fname = "typesafe.svg"
    elif "upstage" in v or "solar" in mid:
        fname = "upstage.svg"
    if not fname:
        return None
    raw = (logos_dir / fname).read_bytes()
    return "data:image/svg+xml;base64," + base64.b64encode(raw).decode("ascii")


SHARP_LOGO_SVG = """<svg class="logo-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="og-steel" gradientUnits="userSpaceOnUse" x1="6" y1="46" x2="58" y2="18">
      <stop stop-color="#658492"/><stop offset=".37" stop-color="#94B5C1"/>
      <stop offset=".64" stop-color="#577788"/><stop offset="1" stop-color="#C1D2D6"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="13" fill="#172631" stroke="#355064" stroke-width="1.8"/>
  <path fill="#14B87A" d="M22 15H32.9V7.5H35.1V15H46V21.9L22 34.7Z"/>
  <path fill="#E04F38" d="M18 42.1L42 29.3V49H31.1V56.5H28.9V49H18Z"/>
  <path fill="#86E5BF" d="M22 33.65L46 20.85V21.9L22 34.7Z"/>
  <path fill="#F4907E" d="M18 42.1L42 29.3V30.1L18 42.9Z"/>
  <path fill="url(#og-steel)" d="M6 46.4C20.1 36.1 42 24.1 58 17.6C43.7 27.95 21.9 39.8 6 46.4Z"/>
  <path fill="#F6F5F0" d="M6 46.4C20.1 36.1 42 24.1 58 17.6C43.4 26.05 21.1 38.85 6 46.4Z"/>
</svg>"""


def build_homepage_og_html(
    ai_models: list[tuple[float, list[float], dict]],
    logos_dir: Path,
    fonts: tuple[str, str, str],
) -> str:
    archivo_path, psans_path, jbmono_path = fonts
    rows_html = []
    for idx, (ovr, vals, c) in enumerate(ai_models[:5], 1):
        nm = html_lib.escape(c["display_name"])
        logo_uri = resolve_vendor_logo_data_uri(logos_dir, c["vendor"], c["id"])
        logo_tag = (
            f'<span class="vendor-badge"><img src="{logo_uri}" width="22" height="22" /></span>'
            if logo_uri
            else ""
        )
        sc_cls = "podium-score is-high" if ovr >= 72 else "podium-score"
        rows_html.append(
            f"""<div class="podium-row">
              <div class="podium-left">
                <span class="podium-rank">{idx}</span>
                {logo_tag}
                <span class="podium-name">{nm}</span>
              </div>
              <div class="podium-right">
                {mini_hex_svg(vals, 44)}
                <span class="{sc_cls}">{ovr:.1f}</span>
              </div>
            </div>"""
        )

    return f"""<!doctype html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  @font-face {{ font-family: "Archivo"; font-weight: 500 700; src: url("{archivo_path}") format("woff2"); }}
  @font-face {{ font-family: "Public Sans"; font-weight: 400 600; src: url("{psans_path}") format("woff2"); }}
  @font-face {{ font-family: "JetBrains Mono"; font-weight: 400 600; src: url("{jbmono_path}") format("woff2"); }}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1200px; height: 630px; overflow: hidden;
    background-color: #111C24;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.028) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.028) 1px, transparent 1px);
    background-size: 64px 64px;
    color: #F6F5F0;
    font-family: "Public Sans", sans-serif;
  }}
  .frame {{
    width: 1200px; height: 630px; padding: 56px 60px;
    display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 48px; align-items: center;
  }}
  .left {{
    display: flex; flex-direction: column; justify-content: space-between; height: 100%;
    padding: 8px 0;
  }}
  .logo-svg {{ width: 92px; height: 92px; display: block; }}
  .hero-copy {{ margin: auto 0; }}
  h1 {{
    margin: 0 0 14px;
    font-family: "Archivo", sans-serif;
    font-size: 86px; font-weight: 700; line-height: 0.96; letter-spacing: -0.035em;
    color: #FFFFFF;
  }}
  .tagline {{
    margin: 0;
    font-size: 28px; font-weight: 500; line-height: 1.3; color: #9BB0C1;
  }}
  .domain-bar {{
    font-family: "JetBrains Mono", monospace; font-size: 22px; font-weight: 600; color: #DAE4EC;
    display: flex; align-items: center; gap: 11px;
  }}
  .dot {{ width: 9px; height: 9px; border-radius: 50%; background: #14B87A; }}

  .right-card {{
    background: #F6F5F0; color: #111C24;
    border-radius: 20px; padding: 20px;
    border: 1.5px solid #2A3F50;
    display: flex; flex-direction: column; gap: 10px;
  }}
  .podium-row {{
    display: flex; align-items: center; justify-content: space-between; gap: 14px;
    background: #FFFFFF; border: 1px solid #DFDCD2; border-radius: 12px;
    padding: 12px 18px;
  }}
  .podium-left {{ display: flex; align-items: center; gap: 13px; min-width: 0; }}
  .podium-rank {{
    font-family: "JetBrains Mono", monospace; font-size: 16px; font-weight: 700;
    color: #687785; width: 18px; text-align: center; flex-shrink: 0;
  }}
  .vendor-badge {{
    width: 36px; height: 36px; border-radius: 8px;
    border: 1px solid #E5E2D8; background: #FFFFFF;
    display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  }}
  .podium-name {{
    font-family: "Archivo", sans-serif; font-size: 21px; font-weight: 700; color: #111C24;
    white-space: nowrap;
  }}
  .podium-right {{ display: flex; align-items: center; gap: 14px; flex-shrink: 0; }}
  .podium-score {{
    font-family: "JetBrains Mono", monospace; font-size: 25px; font-weight: 700;
    color: #111C24; min-width: 58px; text-align: right;
  }}
  .podium-score.is-high {{ color: #0B6B49; }}
</style>
</head>
<body>
  <div class="frame">
    <div class="left">
      {SHARP_LOGO_SVG}
      <div class="hero-copy">
        <h1>ScalpBench</h1>
        <p class="tagline">Decision Model Benchmark</p>
      </div>
      <div class="domain-bar">
        <span class="dot"></span>
        <span>scalpbench.org</span>
      </div>
    </div>

    <div class="right-card">
      {''.join(rows_html)}
    </div>
  </div>
</body>
</html>
"""


def build_model_og_html(
    rank_idx: int,
    ovr: float,
    vals: list[float],
    median_vals: list[float],
    contender: dict,
    logos_dir: Path,
    fonts: tuple[str, str, str],
) -> str:
    archivo_path, psans_path, jbmono_path = fonts
    nm = html_lib.escape(contender["display_name"])
    vd = html_lib.escape(contender["vendor"])

    logo_uri = resolve_vendor_logo_data_uri(logos_dir, contender["vendor"], contender["id"])
    vendor_pill_html = (
        f'<div class="vendor-row"><span class="vendor-logo-box"><img src="{logo_uri}" width="26" height="26"/></span><span>{vd}</span></div>'
        if logo_uri
        else f'<div class="vendor-row"><span>{vd}</span></div>'
    )

    w, h = 520, 420
    cx, cy, max_r = 260.0, 210.0, 138.0
    rings_svg = []
    for r_idx, pct in enumerate([100, 75, 50, 25]):
        pts = poly_pts(cx, cy, max_r, [pct] * 6)
        is_outer = r_idx == 0
        fill = "#FFFFFF" if is_outer else "none"
        stroke = "#C2BEB0" if is_outer else "#ECE9E0"
        sw = 1.5 if is_outer else 1.0
        dash = 'stroke-dasharray="4 4"' if r_idx == 2 else ""
        rings_svg.append(
            f'<polygon points="{pts}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {dash} />'
        )

    spokes_svg = []
    for i in range(6):
        vx, vy = vtx(cx, cy, max_r, i)
        spokes_svg.append(
            f'<line x1="{cx}" y1="{cy}" x2="{vx:.1f}" y2="{vy:.1f}" stroke="#E6E3DA" stroke-width="1.1" />'
        )

    poly_a = poly_pts(cx, cy, max_r, vals)
    poly_med = poly_pts(cx, cy, max_r, median_vals)

    dots_a = []
    for i, val in enumerate(vals):
        px, py = vtx(cx, cy, (val / 100.0) * max_r, i)
        dots_a.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="5.2" fill="#FFFFFF" stroke="#1B4D89" stroke-width="2.6" />'
        )

    axis_names = ["Judgment", "Restraint", "Calibration", "Reflex", "Objectivity", "Efficiency"]
    labels_svg = []
    for i, name in enumerate(axis_names):
        sc = int(round(vals[i]))
        vx, vy = vtx(cx, cy, max_r, i)
        if i in (0, 3):
            ly = vy - 20 if i == 0 else vy + 30
            labels_svg.append(
                f'<text x="{cx:.1f}" y="{ly:.1f}" text-anchor="middle" font-size="17" font-weight="700" fill="#111C24" font-family="Archivo">{name} <tspan fill="#1B4D89" font-family="JetBrains Mono" font-size="16">{sc}</tspan></text>'
            )
        elif i in (1, 2):
            labels_svg.append(
                f'<text x="{vx + 14:.1f}" y="{vy + 6:.1f}" text-anchor="start" font-size="17" font-weight="700" fill="#111C24" font-family="Archivo">{name} <tspan fill="#1B4D89" font-family="JetBrains Mono" font-size="16">{sc}</tspan></text>'
            )
        else:
            labels_svg.append(
                f'<text x="{vx - 14:.1f}" y="{vy + 6:.1f}" text-anchor="end" font-size="17" font-weight="700" fill="#111C24" font-family="Archivo"><tspan fill="#1B4D89" font-family="JetBrains Mono" font-size="16">{sc}</tspan> {name}</text>'
            )

    title_size = "58px" if len(contender["display_name"]) <= 18 else "46px"

    return f"""<!doctype html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  @font-face {{ font-family: "Archivo"; font-weight: 500 700; src: url("{archivo_path}") format("woff2"); }}
  @font-face {{ font-family: "Public Sans"; font-weight: 400 600; src: url("{psans_path}") format("woff2"); }}
  @font-face {{ font-family: "JetBrains Mono"; font-weight: 400 600; src: url("{jbmono_path}") format("woff2"); }}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0; width: 1200px; height: 630px; overflow: hidden;
    background-color: #111C24;
    background-image:
      linear-gradient(to right, rgba(255,255,255,0.028) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255,255,255,0.028) 1px, transparent 1px);
    background-size: 64px 64px;
    color: #F6F5F0;
    font-family: "Public Sans", sans-serif;
  }}
  .frame {{
    width: 1200px; height: 630px; padding: 54px 58px;
    display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 40px; align-items: center;
  }}
  .left {{
    display: flex; flex-direction: column; justify-content: space-between; height: 100%;
    padding: 6px 0;
  }}
  .brand-head {{ display: flex; align-items: center; gap: 14px; }}
  .logo-svg {{ width: 48px; height: 48px; flex-shrink: 0; }}
  .brand-word {{
    font-family: "Archivo", sans-serif; font-size: 24px; font-weight: 700;
    letter-spacing: -0.02em; color: #DAE4EC;
  }}
  .hero-block {{ margin: auto 0; }}
  .vendor-row {{
    display: flex; align-items: center; gap: 12px;
    font-size: 23px; font-weight: 600; color: #9BB0C1;
    margin-bottom: 14px;
  }}
  .vendor-logo-box {{
    width: 42px; height: 42px; border-radius: 10px; background: #FFFFFF;
    display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  }}
  h1 {{
    margin: 0 0 26px;
    font-family: "Archivo", sans-serif;
    font-size: {title_size}; font-weight: 700; line-height: 1.04; letter-spacing: -0.03em;
    color: #FFFFFF;
  }}
  .score-line {{
    display: inline-flex; align-items: baseline; gap: 16px;
  }}
  .score-num {{
    font-family: "JetBrains Mono", monospace; font-size: 64px; font-weight: 700;
    line-height: 1; color: #5CE8B5; letter-spacing: -0.03em;
  }}
  .rank-tag {{
    font-family: "JetBrains Mono", monospace; font-size: 22px; font-weight: 600;
    color: #8EA4B5;
  }}
  .domain-bar {{
    font-family: "JetBrains Mono", monospace; font-size: 21px; font-weight: 600; color: #DAE4EC;
    display: flex; align-items: center; gap: 10px;
  }}
  .dot {{ width: 9px; height: 9px; border-radius: 50%; background: #14B87A; flex-shrink: 0; }}

  .right-card {{
    background: #F6F5F0;
    border-radius: 22px;
    padding: 28px 18px;
    display: flex; align-items: center; justify-content: center;
  }}
</style>
</head>
<body>
  <div class="frame">
    <div class="left">
      <div class="brand-head">
        {SHARP_LOGO_SVG}
        <span class="brand-word">ScalpBench</span>
      </div>

      <div class="hero-block">
        {vendor_pill_html}
        <h1>{nm}</h1>
        <div class="score-line">
          <span class="score-num">{ovr:.1f}</span>
          <span class="rank-tag">#{rank_idx}</span>
        </div>
      </div>

      <div class="domain-bar">
        <span class="dot"></span>
        <span>scalpbench.org</span>
      </div>
    </div>

    <div class="right-card">
      <svg viewBox="0 0 {w} {h}" width="{w}" height="{h}">
        <defs>
          <radialGradient id="og-hex-grad" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#1B4D89" stop-opacity="0.06"/>
            <stop offset="100%" stop-color="#1B4D89" stop-opacity="0.22"/>
          </radialGradient>
        </defs>
        {''.join(rings_svg)}
        {''.join(spokes_svg)}
        <polygon points="{poly_med}" fill="rgba(138,133,120,0.08)" stroke="#8A8578" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" />
        <polygon points="{poly_a}" fill="url(#og-hex-grad)" stroke="#1B4D89" stroke-width="3.2" stroke-linejoin="round" />
        {''.join(dots_a)}
        {''.join(labels_svg)}
      </svg>
    </div>
  </div>
</body>
</html>
"""


def render_one_card(job: tuple[Path, Path, str]) -> None:
    html_file, dst_png, prompt_meta = job
    shot_bin = "/Users/why/.agents/skills/impeccable/scripts/impeccable"
    out_dir = html_file.parent / f"out_{html_file.stem}"
    subprocess.run(
        [shot_bin, "shot", str(html_file), "--viewport", "1200x630", "--out", str(out_dir)],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    dst_png.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(out_dir / "1200x630.png", dst_png)
    subprocess.run(
        [shot_bin, "embed-prompt", str(dst_png), "--prompt", prompt_meta],
        check=True,
        stdout=subprocess.DEVNULL,
    )


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    lb_path = root / "results" / "leaderboard_v1.json"
    data = json.loads(lb_path.read_text(encoding="utf-8"))
    logos_dir = root / "web" / "public" / "logos"

    fonts = (
        (root / "web" / "src" / "fonts" / "archivo-latin.woff2").as_uri(),
        (root / "web" / "src" / "fonts" / "public-sans-latin.woff2").as_uri(),
        (root / "web" / "src" / "fonts" / "jetbrains-mono-latin.woff2").as_uri(),
    )

    scored_all = []
    ai_only = []
    for c in data["contenders"]:
        ovr, vals = compute_traits(c)
        scored_all.append((ovr, vals, c))
        if c["family"] == "decision_model":
            ai_only.append((ovr, vals, c))

    scored_all.sort(key=lambda x: x[0], reverse=True)
    ai_only.sort(key=lambda x: x[0], reverse=True)

    median_vals = []
    for axis_i in range(6):
        col = sorted(item[1][axis_i] for item in scored_all)
        mid = len(col) // 2
        median_vals.append(0.5 * (col[mid - 1] + col[mid]))

    tmp_dir = Path("/tmp/scalpbench-og-suite")
    tmp_dir.mkdir(parents=True, exist_ok=True)
    pub_dir = root / "web" / "public"

    jobs: list[tuple[Path, Path, str]] = []

    home_html_path = tmp_dir / "home_og.html"
    home_html_path.write_text(build_homepage_og_html(ai_only, logos_dir, fonts), encoding="utf-8")
    jobs.append(
        (
            home_html_path,
            pub_dir / "og-image.png",
            "origin: deterministic vector rasterization via scripts/render_og.py (ScalpBench minimalist homepage OG card)",
        )
    )

    for rank_idx, (ovr, vals, c) in enumerate(scored_all, 1):
        m_html_path = tmp_dir / f"model_{c['id']}.html"
        m_html_path.write_text(
            build_model_og_html(rank_idx, ovr, vals, median_vals, c, logos_dir, fonts),
            encoding="utf-8",
        )
        jobs.append(
            (
                m_html_path,
                pub_dir / "og" / "models" / f"{c['id']}.png",
                f"origin: deterministic vector rasterization via scripts/render_og.py (ScalpBench minimalist hexagon OG card for {c['id']})",
            )
        )

    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(render_one_card, jobs))

    brain = Path("/Users/why/.gemini/antigravity/brain/12478c7d-a78e-429d-bd12-f4a1e4f18a56")
    shutil.copyfile(pub_dir / "og-image.png", brain / "og_poster_preview.png")
    shutil.copyfile(pub_dir / "og" / "models" / "google-gemini-decision-1.png", brain / "og_model_gemini_preview.png")
    shutil.copyfile(pub_dir / "og" / "models" / "liquid-d1.2-ultra.png", brain / "og_model_liquid_preview.png")
    shutil.copyfile(pub_dir / "og" / "models" / "openai-gpt-6-luna-decisions.png", brain / "og_model_openai_preview.png")
    print(f"[og] Rendered {len(jobs)} minimalist OG cards.")


if __name__ == "__main__":
    main()
