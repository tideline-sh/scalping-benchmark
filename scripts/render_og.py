"""Generate 1200x630 OpenGraph social preview card (web/public/og-image.png) from live leaderboard data."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    lb_path = root / "results" / "leaderboard_v1.json"
    data = json.loads(lb_path.read_text(encoding="utf-8"))

    # Show top 6 Decision Models on the OG preview card
    decision_contenders = [c for c in data["contenders"] if c["family"] == "decision_model"][:6]
    max_abs_twin = max(
        60.0,
        *(
            max(abs(c["overall"]["orig_net_pnl_bps"]), abs(c["overall"]["mirror_net_pnl_bps"]))
            for c in decision_contenders
        ),
    )

    archivo_path = (root / "web" / "src" / "fonts" / "archivo-latin.woff2").as_uri()
    psans_path = (root / "web" / "src" / "fonts" / "public-sans-latin.woff2").as_uri()
    jbmono_path = (root / "web" / "src" / "fonts" / "jetbrains-mono-latin.woff2").as_uri()

    rows_html = []
    for idx, c in enumerate(decision_contenders, start=1):
        o = c["overall"]
        net = o["net_pnl_bps"]
        net_cls = "pos" if net >= 0 else "neg"
        net_str = f"{net:+.1f} bps"

        def twin_bar(val: float) -> str:
            pct = min(48.0, (abs(val) / max_abs_twin) * 48.0)
            if val >= 0:
                return f'<div class="tbar pos-bg" style="left:50%;width:{pct:.1f}%"></div>'
            return f'<div class="tbar neg-bg" style="left:{50.0 - pct:.1f}%;width:{pct:.1f}%"></div>'

        rows_html.append(
            f"""
            <tr>
              <td class="rk">{idx}</td>
              <td>
                <div class="mname">{c['display_name']}</div>
                <div class="mvend">{c['vendor']}</div>
              </td>
              <td class="num sc">{o['scalp_score']:.1f}</td>
              <td class="num {net_cls}">{net_str}</td>
              <td class="twin-cell">
                <div class="ttrack"><div class="tzero"></div>{twin_bar(o['orig_net_pnl_bps'])}</div>
                <div class="ttrack" style="margin-top:4px"><div class="tzero"></div>{twin_bar(o['mirror_net_pnl_bps'])}</div>
              </td>
              <td class="num">-{o['max_drawdown_bps']:.1f}</td>
              <td class="num">{o['ece']:.3f}</td>
              <td class="num">{o['latency_p50_ms']:.0f} ms</td>
            </tr>
            """
        )

    html = f"""<!doctype html>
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
    background: #F6F5F0; color: #111C24; font-family: "Public Sans", sans-serif;
  }}
  .top-shell {{
    background: #111C24; color: #F6F5F0; padding: 24px 40px 22px;
    border-bottom: 2px solid #2A3E4D;
    display: flex; justify-content: space-between; align-items: center;
  }}
  .brand {{ display: flex; align-items: center; gap: 18px; }}
  .brand h1 {{
    margin: 0; font-family: "Archivo", sans-serif; font-size: 36px; font-weight: 700;
    letter-spacing: -0.025em; color: #F6F5F0; display: flex; align-items: center; gap: 12px;
  }}
  .ver {{
    font-family: "JetBrains Mono", monospace; font-size: 14px; font-weight: 500;
    padding: 3px 9px; border-radius: 5px; background: #182732; border: 1px solid #334B5E; color: #B5C3CF;
  }}
  .sub {{ margin: 5px 0 0; font-size: 16px; color: #B5C3CF; }}
  .specs {{
    display: flex; border: 1px solid #2A3E4D; border-radius: 8px; overflow: hidden; background: #182732;
  }}
  .sp {{ padding: 10px 16px; border-right: 1px solid #2A3E4D; }}
  .sp:last-child {{ border-right: none; }}
  .sp-l {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #9FB1C1; }}
  .sp-v {{ font-family: "JetBrains Mono", monospace; font-size: 15px; font-weight: 600; color: #FFFFFF; margin-top: 2px; }}

  .body-wrap {{ padding: 22px 40px 20px; }}
  .plate {{
    background: #FFFFFF; border: 1px solid #C8C4B8; border-radius: 12px; overflow: hidden;
  }}
  table {{ width: 100%; border-collapse: collapse; }}
  th {{
    background: #ECEAE2; padding: 11px 14px; text-align: left;
    font-family: "Archivo", sans-serif; font-size: 13px; font-weight: 600; color: #374653;
    border-bottom: 1px solid #B6B2A5; border-right: 1px solid #DCD9CF;
  }}
  th:last-child, td:last-child {{ border-right: none; }}
  td {{
    padding: 11px 14px; border-bottom: 1px solid #E6E3DA; border-right: 1px solid #EFECE4;
    font-size: 15px; vertical-align: middle;
  }}
  tr:last-child td {{ border-bottom: none; }}
  .rk {{
    width: 44px; text-align: center; font-family: "JetBrains Mono", monospace;
    font-weight: 600; color: #374653;
  }}
  .mname {{ font-weight: 600; font-size: 16px; color: #111C24; }}
  .mvend {{ font-size: 12.5px; color: #4F606E; margin-top: 1px; }}
  .num {{ font-family: "JetBrains Mono", monospace; text-align: right; font-variant-numeric: tabular-nums; }}
  .sc {{ font-weight: 700; color: #174BB8; font-size: 16px; }}
  .pos {{ color: #0B6B49; font-weight: 600; }}
  .neg {{ color: #B43220; font-weight: 600; }}
  .twin-cell {{ width: 150px; }}
  .ttrack {{ position: relative; height: 7px; background: #ECEAE2; border-radius: 2px; overflow: hidden; }}
  .tzero {{ position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: #374653; z-index: 2; }}
  .tbar {{ position: absolute; top: 0; bottom: 0; }}
  .pos-bg {{ background: #12875D; }}
  .neg-bg {{ background: #CF402C; }}

  .foot {{
    display: flex; justify-content: space-between; align-items: center;
    padding: 13px 42px 0; font-size: 13.5px; color: #4F606E;
  }}
  .domain {{
    font-family: "JetBrains Mono", monospace; font-weight: 600; color: #111C24; font-size: 15px;
  }}
</style>
</head>
<body>
  <div class="top-shell">
    <div class="brand">
      <svg width="54" height="54" viewBox="0 0 64 64" fill="none">
        <rect width="64" height="64" rx="14" fill="#182732" stroke="#334B5E" stroke-width="2"/>
        <rect x="31.5" y="7" width="5" height="9" rx="2.3" fill="#18B77F"/>
        <path d="M22 18.2C22 16.43 23.43 15 25.2 15H42.8C44.57 15 46 16.43 46 18.2V20.6Q34 26.0 22 32.6V18.2Z" fill="#18B77F"/>
        <path d="M22 32.6Q34 26.0 46 20.6V22.1Q34 27.5 22 34.1V32.6Z" fill="#6FF2C3"/>
        <rect x="27.5" y="48" width="5" height="9" rx="2.3" fill="#E0523C"/>
        <path d="M18 43.4Q30 36.6 42 31.2V45.8C42 47.57 40.57 49 38.8 49H21.2C19.43 49 18 47.57 18 45.8V43.4Z" fill="#E0523C"/>
        <path d="M18 41.9Q30 35.1 42 29.7V31.2Q30 36.6 18 43.4V41.9Z" fill="#FF8E7A"/>
        <path d="M6.5 46.2Q29.8 29.8 57.5 17.8Q33.2 34.4 6.5 46.2Z" fill="#7CE7FF" fill-opacity="0.5"/>
        <path d="M6.5 45.8Q29.8 29.4 57.5 17.8Q32.2 33.4 6.5 45.8Z" fill="#FFFFFF"/>
      </svg>
      <div>
        <h1>ScalpBench <span class="ver">v1.0</span></h1>
        <p class="sub">Intraday 1m Scalping &amp; Calibration Benchmark for System One Decision Models</p>
      </div>
    </div>
    <div class="specs">
      <div class="sp"><div class="sp-l">Markets</div><div class="sp-v">XAU · XAG · BTC · NQ</div></div>
      <div class="sp"><div class="sp-l">Suite</div><div class="sp-v">24 Eps (12+12M)</div></div>
      <div class="sp"><div class="sp-l">Protocol</div><div class="sp-v">720 Closed-Loop Steps</div></div>
    </div>
  </div>

  <div class="body-wrap">
    <div class="plate">
      <table>
        <thead>
          <tr>
            <th style="text-align:center">#</th>
            <th>System One Decision Model</th>
            <th style="text-align:right">ScalpScore</th>
            <th style="text-align:right">Net PnL</th>
            <th>Orig vs Mirror PnL</th>
            <th style="text-align:right">Max DD</th>
            <th style="text-align:right">ECE</th>
            <th style="text-align:right">Latency</th>
          </tr>
        </thead>
        <tbody>
          {''.join(rows_html)}
        </tbody>
      </table>
    </div>
  </div>

  <div class="foot">
    <span>Zero-Output-Token Evaluation · ECN Spread &amp; Latency Slippage · Price-Inverted Anti-Bias Twins</span>
    <span class="domain">scalpbench.org</span>
  </div>
</body>
</html>
"""

    tmp_dir = Path("/tmp/scalpbench-og")
    tmp_dir.mkdir(parents=True, exist_ok=True)
    html_file = tmp_dir / "og.html"
    html_file.write_text(html, encoding="utf-8")

    shot_bin = Path("/Users/why/.agents/skills/impeccable/scripts/impeccable")
    subprocess.run(
        [str(shot_bin), "shot", str(html_file), "--viewport", "1200x630", "--out", str(tmp_dir / "out")],
        check=True,
    )
    target = root / "web" / "public" / "og-image.png"
    shutil.copyfile(tmp_dir / "out" / "1200x630.png", target)
    print(f"[og] Wrote {target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
