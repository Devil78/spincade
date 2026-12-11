"""
Generatore Manuale Tecnico PDF Completo per RetroLab OS & SpinCade v0.4.0
(Case 100% Stampato in 3D Curvo stile Astro City — Bambu Lab H2D + P1S Combo AMS)
Assembla:
  - Pag. 1: Copertina, Specifiche v0.4.0, 8 Misure Calibro & 5 Regole Sicurezza
  - Pag. 2: Render 3D Reale Multi-Angolo + Tabella 12 STL (H2D / P1S AMS) + Inserti Ottone
  - Pag. 3: Tavola Meccanica 01 — Esploso & Funzionamento Rotazione 0° <-> 90° TATE
  - Pag. 4: Tavola Meccanica 02 — Dettaglio Tutte le Piccole Parti 3D & Scheda Funzione
  - Pag. 5: Schema Elettrico 01 — Alimentazione Dual-Rail 12V -> 5.10V & Star-GND
  - Pag. 6: Schema Elettrico 02 — Header 40-Pin Pi 5, TMC2209/Hall & Audio Stereo I2S
  - Pag. 7: Schema Elettrico 03 — 2x MCP23017, Plancia IL PSL-L, DB15 ESD & Spinner BSS138
  - Pag. 8+: Nota Spesa / BOM Completa con caratteristiche, prezzi e keyword di ricerca
Esporta in PDF vettoriale A4 Landscape tramite Microsoft Edge Headless.
"""

from __future__ import annotations

import base64
import html
import re
import subprocess
from pathlib import Path
from typing import List, Tuple

ROOT = Path(r"c:\Users\david\Desktop\RetroGames ROOM")
HW_DIR = ROOT / "hardware"
SVG_DIR = HW_DIR / "datasheet" / "svg"
BOM_MD = HW_DIR / "electronics" / "BOM-ACQUISTI.md"
PREVIEW_PNG = HW_DIR / "cad" / "3d_curved_stl" / "PREVIEW_3D_MULTIANGOLO.png"
HTML_OUT = HW_DIR / "datasheet" / "RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.html"
PDF_OUT = HW_DIR / "RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf"
ICON_PATH = ROOT / "assets" / "branding" / "spincade-icon.jpg"
EDGE_EXE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def load_svg_inline(filename: str) -> str:
    p = SVG_DIR / filename
    raw = p.read_text(encoding="utf-8")
    raw = re.sub(r"<\?xml[^>]*\?>\s*", "", raw)
    raw = re.sub(r"<svg\b", '<svg class="tech-svg"', raw, count=1)
    return raw


def img_to_data_uri(path: Path, mime: str = "image/jpeg") -> str:
    if not path.is_file():
        return ""
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def md_inline_to_html(text: str) -> str:
    s = html.escape(text.strip())
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
    return s


def parse_bom_sections(md_path: Path) -> List[Tuple[str, List[str], List[List[str]]]]:
    lines = md_path.read_text(encoding="utf-8").splitlines()
    sections: List[Tuple[str, List[str], List[List[str]]]] = []
    current_heading = "Elenco Componenti"
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("## ") or line.startswith("### "):
            current_heading = re.sub(r"^#+\s*", "", line).strip()
            i += 1
            continue
        if line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|\s*:?-{1,}", lines[i + 1].strip()):
            headers = [c.strip() for c in line.strip("|").split("|")]
            i += 2
            rows: List[List[str]] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cols = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if len(cols) < len(headers):
                    cols += [""] * (len(headers) - len(cols))
                rows.append(cols[: len(headers)])
                i += 1
            sections.append((current_heading, headers, rows))
            continue
        i += 1
    return sections


def render_bom_html(sections: List[Tuple[str, List[str], List[List[str]]]]) -> str:
    blocks: List[str] = []
    for title, headers, rows in sections:
        th_html = "".join(f"<th>{md_inline_to_html(h)}</th>" for h in headers)
        tr_list = []
        for r in rows:
            is_total = any("totale" in c.lower() for c in r[:2])
            cls = ' class="total-row"' if is_total else ""
            tds = "".join(f"<td>{md_inline_to_html(c)}</td>" for c in r)
            tr_list.append(f"<tr{cls}>{tds}</tr>")
        blocks.append(
            f"""
            <div class="bom-block">
              <h3>{md_inline_to_html(title)}</h3>
              <table class="bom-table">
                <thead><tr>{th_html}</tr></thead>
                <tbody>{''.join(tr_list)}</tbody>
              </table>
            </div>
            """
        )
    return "\n".join(blocks)


def build_html() -> str:
    icon_uri = img_to_data_uri(ICON_PATH, "image/jpeg")
    preview_uri = img_to_data_uri(PREVIEW_PNG, "image/png")
    bom_sections = parse_bom_sections(BOM_MD)
    bom_html = render_bom_html(bom_sections)

    svg_rot_exp = load_svg_inline("cad_rotation_exploded.svg")
    svg_small_parts = load_svg_inline("cad_small_parts_detail.svg")
    svg_pwr = load_svg_inline("schematic_power.svg")
    svg_pi5 = load_svg_inline("schematic_pi5_motion_audio.svg")
    svg_ctrl = load_svg_inline("schematic_controls_db15_spinner.svg")

    return f"""<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8" />
<title>RetroLab OS &amp; SpinCade v0.4.0 — Manuale Tecnico Completo, CAD 3D, Schemi Elettrici &amp; Nota Spesa</title>
<style>
  @page {{
    size: A4 landscape;
    margin: 9mm 11mm 10mm 11mm;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    padding: 0;
    font-family: "Segoe UI", Arial, Helvetica, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.2pt;
    line-height: 1.36;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}
  .page {{
    page-break-after: always;
    position: relative;
  }}
  .page:last-child {{
    page-break-after: auto;
  }}
  .cover-header {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 11px 16px;
    border-radius: 12px;
    background: linear-gradient(135deg, #0b1224 0%, #16233d 100%);
    color: #ffffff;
    border-left: 6px solid #0ea5e9;
    margin-bottom: 10px;
  }}
  .cover-brand {{
    display: flex;
    align-items: center;
    gap: 14px;
  }}
  .cover-icon {{
    width: 60px;
    height: 60px;
    border-radius: 12px;
    border: 2px solid #38bdf8;
    object-fit: cover;
  }}
  .cover-title {{
    font-size: 20pt;
    font-weight: 900;
    letter-spacing: 0.04em;
    margin: 0;
    color: #ffffff;
  }}
  .cover-sub {{
    font-size: 9.6pt;
    color: #bae6fd;
    margin: 3px 0 0 0;
  }}
  .cover-meta {{
    text-align: right;
    font-size: 8.3pt;
    color: #cbd5e1;
    line-height: 1.48;
  }}
  .cover-meta strong {{ color: #38bdf8; }}

  .grid-2 {{
    display: grid;
    grid-template-columns: 1.04fr 0.96fr;
    gap: 11px;
    margin-bottom: 8px;
  }}
  .grid-3 {{
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 9px;
  }}
  .card {{
    border: 1px solid #cbd5e1;
    border-radius: 9px;
    padding: 8px 11px;
    background: #f8fafc;
  }}
  .card h2 {{
    margin: 0 0 6px 0;
    font-size: 10pt;
    font-weight: 800;
    color: #0369a1;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    border-bottom: 1.5px solid #e2e8f0;
    padding-bottom: 3px;
  }}
  .spec-list {{
    margin: 0;
    padding-left: 16px;
    font-size: 8.6pt;
  }}
  .spec-list li {{ margin-bottom: 3px; }}
  .kpi-box {{
    border: 1px solid #bae6fd;
    background: #f0f9ff;
    border-radius: 9px;
    padding: 7px 10px;
    text-align: center;
  }}
  .kpi-val {{
    font-size: 13.5pt;
    font-weight: 900;
    color: #0284c7;
  }}
  .kpi-lbl {{
    font-size: 7.6pt;
    color: #334155;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-top: 2px;
  }}

  .plate-header {{
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 2px solid #0284c7;
    padding-bottom: 4px;
    margin-bottom: 7px;
  }}
  .plate-title {{
    font-size: 12.5pt;
    font-weight: 900;
    color: #0f172a;
    margin: 0;
  }}
  .plate-tag {{
    font-family: Consolas, monospace;
    font-size: 8.2pt;
    font-weight: 700;
    color: #0369a1;
    background: #e0f2fe;
    padding: 2px 8px;
    border-radius: 4px;
  }}
  .svg-frame {{
    width: 100%;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #ffffff;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }}
  .tech-svg {{
    width: 100%;
    height: auto;
    max-height: 163mm;
    display: block;
  }}
  .render-img {{
    width: 100%;
    height: auto;
    max-height: 82mm;
    object-fit: contain;
    border-radius: 8px;
    border: 1.5px solid #1e293b;
    background: #0f172a;
    display: block;
    margin-bottom: 8px;
  }}
  .plate-note {{
    margin-top: 5px;
    font-size: 8pt;
    color: #475569;
    display: flex;
    justify-content: space-between;
  }}

  table {{
    width: 100%;
    border-collapse: collapse;
    font-size: 7.7pt;
    margin-bottom: 5px;
  }}
  th {{
    background: #0f172a;
    color: #ffffff;
    text-align: left;
    padding: 4px 5.5px;
    font-weight: 700;
    border: 1px solid #1e293b;
  }}
  td {{
    padding: 3.3px 5.5px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
  }}
  tbody tr:nth-child(even) {{
    background: #f8fafc;
  }}
  tr.total-row td {{
    background: #e0f2fe !important;
    font-weight: 800;
    color: #0c4a6e;
  }}
  code {{
    font-family: Consolas, monospace;
    font-size: 7.4pt;
    background: #e2e8f0;
    color: #0f172a;
    padding: 0.5px 3px;
    border-radius: 3px;
  }}
  .bom-block {{
    margin-bottom: 8px;
    break-inside: avoid;
  }}
  .bom-block h3 {{
    margin: 0 0 3.5px 0;
    font-size: 9.4pt;
    font-weight: 800;
    color: #0369a1;
    border-left: 3.5px solid #0284c7;
    padding-left: 7px;
  }}
  .alert-danger {{
    border: 1.5px solid #dc2626;
    background: #fef2f2;
    border-radius: 8px;
    padding: 6px 9px;
    margin-top: 6px;
  }}
  .alert-danger h3 {{
    margin: 0 0 4px 0;
    color: #b91c1c;
    font-size: 9pt;
    text-transform: uppercase;
  }}
  .alert-danger ul {{
    margin: 0;
    padding-left: 15px;
    font-size: 8.1pt;
    color: #7f1d1d;
  }}
  .alert-danger li {{ margin-bottom: 2px; }}

  .footer-bar {{
    margin-top: 6px;
    padding-top: 4px;
    border-top: 1px solid #cbd5e1;
    font-size: 7.6pt;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }}
</style>
</head>
<body>

<!-- ==================== PAGINA 1: COPERTINA & SPECIFICHE ==================== -->
<section class="page">
  <div class="cover-header">
    <div class="cover-brand">
      {f'<img class="cover-icon" src="{icon_uri}" alt="SpinCade" />' if icon_uri else ''}
      <div>
        <h1 class="cover-title">RETROLAB OS &amp; SPINCADE v0.4.0</h1>
        <p class="cover-sub">Manuale Tecnico Completo — Cabinato 100% Stampato in 3D Curvo (Stile Astro City), Meccanica Rotante 0&deg;&harr;90&deg;, Schemi Elettrici &amp; Nota Spesa</p>
      </div>
    </div>
    <div class="cover-meta">
      <div><strong>Progetto:</strong> RetroLab Arcade Tabletop 7&quot;</div>
      <div><strong>Autore:</strong> Davide A. Cusano — RetroLab &copy; 2026</div>
      <div><strong>Revisione:</strong> v0.4.0 (Case 3D Curvo + Sportello)</div>
      <div><strong>Stampanti:</strong> Bambu Lab H2D + P1S Combo AMS</div>
    </div>
  </div>

  <div class="grid-3">
    <div class="kpi-box">
      <div class="kpi-val">286 &times; 303 &times; 346 mm</div>
      <div class="kpi-lbl">Case 100% 3D Curvo Astro City (12 STL Watertight)</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-val">&Oslash; 210 mm / 0&deg; &harr; 90&deg;</div>
      <div class="kpi-lbl">Rotazione Silenziosa NEMA 17 + TMC2209 + 6806-2RS</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-val">~227 &euro; &ndash; 367 &euro;</div>
      <div class="kpi-lbl">Budget Stimato Componenti + Inserti Ottone (BOM)</div>
    </div>
  </div>

  <div class="grid-2">
    <div class="card">
      <h2>Architettura Hardware, Meccanica &amp; Controlli</h2>
      <ul class="spec-list">
        <li><strong>Scocca 100% Stampata 3D (Zero Colla):</strong> Guance laterali continue a S (<code>R9.5 mm</code>), marquee curvo sporgente <code>18&deg;</code> con <strong>logo SpinCade multicolore AMS</strong> a filo <code>0.000 mm</code>, vano schermo incassato a <code>16&deg;</code> e <strong>sportellino posteriore removibile</strong> (4 viti M3) con griglia ventola 60 mm.</li>
        <li><strong>Compute:</strong> Raspberry Pi 5 (8 GB) + <strong>Pimoroni NVMe Base</strong> (85&times;56 mm, distanziali 7 mm) + Active Cooler + ventola estrazione case PWM (<code>GPIO 12</code>).</li>
        <li><strong>Display 7&quot; Rotante:</strong> IPS DSI <code>800&times;480</code> (~165&times;102&times;12.3 mm), estensione passiva DSI-to-HDMI + cavo piatto FPC nell&apos;<strong>albero cavo &Oslash; 22 mm</strong> (zero torsione).</li>
        <li><strong>Rotazione TATE:</strong> NEMA 17 Pancake (&le;23 mm) + TMC2209 StealthChop (<code>1/16</code>, <code>Vref 0.80&ndash;0.85V</code>) + GT2 20T&rarr;80T + 2&times; <code>6806-2RS</code> + 2&times; Hall digitali <code>A3144</code> (0&deg; / 90&deg;).</li>
        <li><strong>Controlli Industrias Lorenzo (IL — Spagna, PSL-L):</strong> Eurojoystick verticale a sinistra, Spinner ottico <code>LPD3806</code> al centro-alto, 6&times; pulsanti concavi <code>&Oslash; 28.4 mm</code> a destra + <code>START</code> e <code>SELECT/HOTKEY (COIN)</code> sul frontale sotto-plancia (Faston 4.8 mm su <code>MCP23017 0x20</code>).</li>
        <li><strong>Player 2 &amp; Audio:</strong> Porta <strong>DB15 Neo Geo</strong> hot-plug su fianco DX (<code>MCP23017 0x21</code> + ESD <code>USBLC6-4SC6</code> + <code>PTC 500mA</code>) + Stereo I2S <code>2&times; MAX98357A</code> + 2&times; speaker 4&Omega; nel marquee.</li>
      </ul>
    </div>

    <div class="card">
      <h2>8 Misure col Calibro da Confermare Prima della Stampa</h2>
      <table>
        <thead>
          <tr><th>#</th><th>Parametro CAD</th><th>Valore Attuale</th><th>Da misurare</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td><code>display_w / h</code></td><td>165 &times; 102 mm</td><td>PCB esterno display 7&quot; DSI</td></tr>
          <tr><td>2</td><td><code>display_d</code></td><td>12.3 mm</td><td>Spessore totale con connettori</td></tr>
          <tr><td>3</td><td><code>display_mount</code></td><td>156 &times; 92 mm</td><td>Interasse 4 fori M3 sul retro</td></tr>
          <tr><td>4</td><td><code>il_button_d</code></td><td>28.4 mm</td><td>Filetto pulsanti IL PSL-L</td></tr>
          <tr><td>5</td><td><code>il_joy_mount</code></td><td>48 &times; 80 mm</td><td>Piastra IL Eurojoystick verticale</td></tr>
          <tr><td>6</td><td><code>bearing_od / id</code></td><td>42 / 30 mm</td><td>Cuscinetti 6806-2RS</td></tr>
          <tr><td>7</td><td><code>spinner_bcd</code></td><td>&Oslash; 30 mm (3&times;M3)</td><td>Collare &amp; fori LPD3806</td></tr>
          <tr><td>8</td><td><code>inserts_m3 / m4</code></td><td>&Oslash; 4.2 / 5.6 mm</td><td>Inserti ottone Ruthex/CNC Kitchen</td></tr>
        </tbody>
      </table>
      <div class="alert-danger">
        <h3>5 Regole di Sicurezza Elettronica Obbligatorie</h3>
        <ul>
          <li><strong>Spinner LPD3806 (5V):</strong> MAI collegare A/B al Pi 5 senza level shifter <code>BSS138</code> (verificare 3.30V al multimetro).</li>
          <li><strong>TMC2209 VMOT:</strong> condensatore <code>470&ndash;1000&mu;F 35V</code> vicino ai pin; mai staccare il NEMA 17 a caldo.</li>
          <li><strong>Pi 5 + NVMe:</strong> tarare il Buck a <code>5.10V</code> a vuoto prima di collegare il Pi 5; cavi <code>18 AWG</code> + Star-GND.</li>
          <li><strong>Cavo DSI Pi 5:</strong> usare FFC <code>22&rarr;15 pin DSI</code> (non CSI) + HDMI piatto FPC max 20&ndash;30 cm.</li>
          <li><strong>MAX98357A Stereo:</strong> misurare tensione pin <code>SD</code> (<code>~1.05V</code> Left, <code>~0.45V</code> Right) prima del fissaggio.</li>
        </ul>
      </div>
    </div>
  </div>

  <div class="footer-bar">
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Manuale Tecnico Ufficiale</span>
    <span>by Davide A. Cusano — RetroLab &copy; 2026 | Pagina 1</span>
  </div>
</section>

<!-- ==================== PAGINA 2: RENDER 3D REALE + ELENCO 12 STL ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">RENDER 3D FINALE &amp; DISTINTA STAMPA BAMBU LAB (H2D + P1S COMBO AMS)</h2>
    <span class="plate-tag">hardware/cad/3d_curved_stl/ &bull; 12/12 STL Watertight &bull; 42 Inserti Ottone</span>
  </div>
  {f'<img class="render-img" src="{preview_uri}" alt="Render 3D Multi-Angolo SpinCade v0.4.0" />' if preview_uri else ''}
  <table>
    <thead>
      <tr>
        <th>File .STL</th>
        <th>Stampante</th>
        <th>Ingombro (mm)</th>
        <th>Materiale / Layer</th>
        <th>Funzione &amp; Note Montaggio (Inserti in Ottone a Caldo)</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><code>01_fianco_SX_H2D.stl</code> &amp; <code>02_fianco_DX_H2D.stl</code></td><td><strong>H2D</strong></td><td>346 &times; 303 &times; 18</td><td>PLA+ / PETG &bull; 0.20</td><td>Guance continue a S con bordo curvo R9.5 mm, feritoie aria e taglio DB15 P2 sul fianco DX</td></tr>
      <tr><td><code>03_corpo_centrale_H2D.stl</code></td><td><strong>H2D</strong></td><td>250 &times; 289 &times; 318</td><td>PETG / ASA &bull; 0.20</td><td>Telaio monolitico: vano 16&deg;, 2&times; 6806-2RS, <code>START/SELECT</code> frontali, Pi 5 NVMe, finestra retro</td></tr>
      <tr><td><code>04a_marquee_AMS_P1S.stl</code> + <code>04b_logo...</code></td><td><strong>P1S AMS</strong></td><td>250 &times; 88 &times; 161</td><td>PLA+ / PETG &bull; 0.20</td><td>Tettoia sporgente 18&deg; + 2 speaker + <strong>logo SPINCADE AMS a filo 0.000 mm</strong> (stampa <em>face-down</em>)</td></tr>
      <tr><td><code>05_plancia_IL_PSL-L_H2D.stl</code></td><td><strong>H2D</strong></td><td>250 &times; 160 &times; 22</td><td>PETG / PLA+ &bull; 0.20</td><td>Plancia 7&deg; curva: IL Eurojoystick verticale + Spinner LPD3806 al centro + 6&times; IL PSL-L a destra</td></tr>
      <tr><td><code>06_bezel_P1S.stl</code> &amp; <code>07_culla_7pollici_P1S.stl</code></td><td><strong>P1S</strong></td><td>&Oslash;226 / &Oslash;204</td><td>PETG / PETG-CF &bull; 0.20</td><td>Ghiera frontale a filo + Culla rotante 7&quot; DSI con scarico cavo centrale e 4&times; inserti M3</td></tr>
      <tr><td><code>08_mozzo_cavo_GT2_80T_P1S.stl</code></td><td><strong>P1S</strong></td><td>&Oslash;70 &times; 52</td><td>ASA / PETG-CF &bull; <strong>0.16</strong></td><td>Albero cavo <strong>&Oslash; 22 mm</strong> passacavo + sede 2&times; 6806-2RS + puleggia GT2 80T + magnete Hall</td></tr>
      <tr><td><code>09_staffa_nema17_P1S.stl</code></td><td><strong>P1S</strong></td><td>64 &times; 54 &times; 36</td><td>ASA / PETG-CF &bull; 0.20</td><td>Staffa a L nervata NEMA 17 Pancake con 4 asole tensionamento cinghia &plusmn;4 mm</td></tr>
      <tr><td><code>10_sportello_posteriore_P1S.stl</code></td><td><strong>P1S</strong></td><td>189 &times; 174 &times; 12</td><td>PETG / PLA+ &bull; 0.20</td><td>Sportello curvo a filo con griglia ventola 60 mm, stampa piatta senza supporti, 4 viti M3</td></tr>
    </tbody>
  </table>
  <div class="plate-note">
    <span><strong>Inserti ottone a caldo:</strong> 4&times; M2.5 (Pi 5/NVMe) + 26&times; M3 (sede &Oslash;4.2 mm: culla, bezel, marquee, plancia, sportello) + 12&times; M4 (sede &Oslash;5.6 mm: guance + staffa).</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 2</span>
  </div>
</section>

<!-- ==================== PAGINA 3: MECCANICA 01 — ESPLOSO ROTAZIONE ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">TAVOLA MECCANICA 01 — Come Funziona &amp; Esploso del Meccanismo di Rotazione 0&deg; &harr; 90&deg;</h2>
    <span class="plate-tag">Albero Cavo &Oslash;22 mm &bull; 2&times; 6806-2RS &bull; GT2 20T&rarr;80T &bull; 2&times; Hall A3144</span>
  </div>
  <div class="svg-frame">{svg_rot_exp}</div>
  <div class="plate-note">
    <span>Il display ruota solo di 90&deg; avanti/indietro tra i 2 sensori Hall: il cavo piatto video nel foro &Oslash;22 mm flette dolcemente senza mai attorcigliarsi.</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 3</span>
  </div>
</section>

<!-- ==================== PAGINA 4: MECCANICA 02 — DETTAGLIO PICCOLE PARTI ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">TAVOLA MECCANICA 02 — Dettaglio di Tutte le Piccole Parti 3D &amp; Scheda Funzione</h2>
    <span class="plate-tag">Plancia IL PSL-L &bull; Marquee AMS &bull; Bezel &bull; Culla &bull; Mozzo GT2 &bull; Staffa &bull; Sportello</span>
  </div>
  <div class="svg-frame">{svg_small_parts}</div>
  <div class="plate-note">
    <span>Tutte le parti meccaniche e gli accessori entrano comodamente sul piatto Bambu Lab P1S (256&times;256 mm); i 3 gusci principali su H2D (350&times;320 mm).</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 4</span>
  </div>
</section>

<!-- ==================== PAGINA 5: SCHEMA ELETTRICO ALIMENTAZIONE ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">SCHEMA ELETTRICO 01 — Distribuzione Alimentazione Dual-Rail 12V &rarr; 5.10V &amp; Star-GND</h2>
    <span class="plate-tag">hardware/electronics/SCHEMI-CABLAGGIO.md &bull; Sezione Potenza</span>
  </div>
  <div class="svg-frame">{svg_pwr}</div>
  <div class="plate-note">
    <span>Cavi potenza 18 AWG | Tarare Buck a 5.10V a vuoto prima del collegamento Pi 5 | EEPROM Pi 5: PSU_MAX_CURRENT=5000.</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 5</span>
  </div>
</section>

<!-- ==================== PAGINA 6: SCHEMA PI 5 + MOTORE + AUDIO ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">SCHEMA ELETTRICO 02 — Header 40-Pin Pi 5, Rotazione TMC2209/Hall &amp; Audio Stereo I2S</h2>
    <span class="plate-tag">Zero Conflitti GPIO &bull; StealthChop 1/16 &bull; 2&times; MAX98357A</span>
  </div>
  <div class="svg-frame">{svg_pi5}</div>
  <div class="plate-note">
    <span>Finecorsa Hall: usare ESCLUSIVAMENTE sensori digitali A3144 / KY-003 (NO SS49E analogici) | Vref TMC2209: 0.80&ndash;0.85V.</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 6</span>
  </div>
</section>

<!-- ==================== PAGINA 7: SCHEMA CONTROLLI + DB15 + SPINNER ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">SCHEMA ELETTRICO 03 — Controlli 2&times; MCP23017, Plancia IL PSL-L, DB15 ESD &amp; Spinner LPD3806</h2>
    <span class="plate-tag">I2C1 0x20 / 0x21 &bull; ESD USBLC6-4SC6 &bull; Level Shifter BSS138</span>
  </div>
  <div class="svg-frame">{svg_ctrl}</div>
  <div class="plate-note">
    <span>Faston 4.8 mm per microswitch Industrias Lorenzo PSL-L | Hot-plug DB15 Player 2 con rilevamento automatico su Pin 2 (P2_DETECT).</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — Davide A. Cusano &copy; 2026 | Pagina 7</span>
  </div>
</section>

<!-- ==================== PAGINA 8+: NOTA SPESA / BOM COMPLETA ==================== -->
<section class="page">
  <div class="plate-header">
    <h2 class="plate-title">NOTA SPESA / BILL OF MATERIALS (BOM) — Componenti Posseduti &amp; Da Acquistare</h2>
    <span class="plate-tag">hardware/electronics/BOM-ACQUISTI.md &bull; Specifiche, Prezzi &amp; Keyword</span>
  </div>
  {bom_html}
  <div class="footer-bar">
    <span>Nota: prezzi indicativi EUR (Amazon/AliExpress/Mouser) — verificare sempre specifiche critiche prima dell&apos;ordine.</span>
    <span>RetroLab OS &amp; SpinCade v0.4.0 — by Davide A. Cusano — RetroLab &copy; 2026</span>
  </div>
</section>

</body>
</html>
"""


def main() -> None:
    HTML_OUT.parent.mkdir(parents=True, exist_ok=True)
    html_str = build_html()
    HTML_OUT.write_text(html_str, encoding="utf-8")
    print(f"Generated HTML: {HTML_OUT} ({HTML_OUT.stat().st_size:,} bytes)")

    if not EDGE_EXE.is_file():
        raise FileNotFoundError(f"Edge not found at {EDGE_EXE}")

    file_url = HTML_OUT.resolve().as_uri()
    cmd = [
        str(EDGE_EXE),
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        f"--print-to-pdf={PDF_OUT}",
        file_url,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    if res.returncode != 0 or not PDF_OUT.is_file():
        raise RuntimeError(f"Edge PDF export failed (rc={res.returncode}): {res.stderr}")
    print(f"Generated PDF : {PDF_OUT} ({PDF_OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
