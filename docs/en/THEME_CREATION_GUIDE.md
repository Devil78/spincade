# SpinCade Custom Theme Creation Guide

> **SpinCade v0.4.2 — Theme Authoring Guide (English)**  
> **by Davide A. Cusano — RetroLab © 2026**

SpinCade includes **8 built-in themes with 60 FPS animated `<canvas>` backgrounds** (`cyber-neon`, `classic-crt`, `taito-white`, `kingdom-8bit`, `green-speed` **SONIC**, `heavy-slugger` **World Warrior '91**, `maze-1980`, `doom` **DooM**) and supports **plug & play custom themes** with **Dual-Orientation** layouts (Landscape `800×480`, Portrait TATE `480×800`, and fluid Desktop), full CSS design tokens, looping background music (**MP3/OGG** or **multi-track `.mid` MIDI playlists** powered by **SpessaSynth AudioWorklet + `TimGM6mb.sf2`**), custom UI sound effects (SFX), and drop-in console logos.

---

## 1. Theme Folder Structure

Every theme lives inside a folder named after its unique `id` (lowercase letters, numbers, and hyphens only, e.g., `outrun-1986`):

- **On Raspberry Pi 5 (RetroLab OS):** `/data/themes/<theme-id>/` (accessible over SMB at `\\retrolab\themes\<theme-id>\`)
- **On Windows (Local Dev):** `apps/spincade/public/themes/<theme-id>/`

```text
outrun-1986/
├── theme.json                  # Required theme manifest (metadata + CSS tokens + audio)
├── preview.jpg                 # 800×480 preview thumbnail for the Theme Store / Picker
├── backgrounds/
│   ├── landscape.webp          # 0° Horizontal background (800×480 or 1600×960 @2x)
│   └── portrait.webp           # 90° Vertical TATE background (480×800 or 960×1600 @2x)
├── audio/
│   ├── bgm.ogg                 # Looping background music (.ogg or .mp3 supported)
│   └── sfx/
│       ├── move.ogg            # Cursor / joystick navigation
│       ├── select.ogg          # Confirm / enter system or game
│       ├── back.ogg            # Back / cancel
│       ├── launch.ogg          # Launch game
│       └── rotate.ogg          # Motorized TATE rotation start
└── assets/
    └── systems/                # Drop-in custom console logos (SVG or transparent PNG)
        ├── arcade.svg
        ├── fbneo.svg
        ├── neogeo.svg
        ├── c64.svg
        ├── nes.svg
        ├── snes.svg
        ├── megadrive.svg
        ├── pcengine.svg
        ├── gba.svg
        ├── wonderswan.svg
        ├── psx.svg
        ├── n64.svg
        ├── dreamcast.svg
        └── psp.svg
```

> **Tip:** Every asset other than `theme.json` is optional. If an SFX file or system logo is omitted, SpinCade automatically falls back to its built-in WebAudio synth and vector console artwork.

---

## 2. `theme.json` Manifest Format

`theme.json` defines metadata, preview color swatches, CSS tokens, Dual-Orientation backgrounds, and audio paths.

```json
{
  "schemaVersion": 1,
  "id": "outrun-1986",
  "name": "OutRun Sunset 1986",
  "shortName": "OUTRUN",
  "subtitle": "Synthwave Palm Grid • Magenta & Sunset Gold",
  "author": "Your Name",
  "version": "1.0.0",
  "minSpincadeVersion": "0.2.0",
  "swatch": ["#ff2a85", "#ffb800", "#00e5ff"],
  "backgrounds": {
    "landscape": "backgrounds/landscape.webp",
    "portrait": "backgrounds/portrait.webp",
    "overlayOpacity": 0.45
  },
  "audio": {
    "bgm": "audio/bgm.ogg",
    "bgmVolume": 0.35,
    "sfx": {
      "move": "audio/sfx/move.ogg",
      "select": "audio/sfx/select.ogg",
      "back": "audio/sfx/back.ogg",
      "launch": "audio/sfx/launch.ogg",
      "rotate": "audio/sfx/rotate.ogg"
    }
  },
  "assets": {
    "systemsDir": "assets/systems"
  },
  "tokens": {
    "--bg-desk": "radial-gradient(circle at 50% 35%, #2a0a2e 0%, #12041a 65%, #06010a 100%)",
    "--bg-screen": "linear-gradient(155deg, #160524 0%, #24083a 55%, #0e0318 100%)",
    "--bg-panel": "rgba(28, 8, 46, 0.76)",
    "--bg-panel-strong": "rgba(18, 4, 30, 0.92)",
    "--bg-card": "linear-gradient(145deg, rgba(44, 12, 70, 0.86), rgba(16, 4, 28, 0.94))",
    "--bg-item-hover": "rgba(255, 42, 133, 0.18)",

    "--accent-primary": "#ff2a85",
    "--accent-secondary": "#00e5ff",
    "--accent-tertiary": "#a855f7",
    "--accent-gold": "#ffb800",
    "--accent-success": "#00f5a0",

    "--text-primary": "#fff5fb",
    "--text-secondary": "#d8b4fe",
    "--text-muted": "#9368b7",
    "--text-on-accent": "#0c0214",

    "--border-subtle": "rgba(255, 42, 133, 0.24)",
    "--border-strong": "rgba(255, 42, 133, 0.78)",
    "--glow-primary": "0 0 18px rgba(255, 42, 133, 0.5), 0 0 40px rgba(255, 42, 133, 0.18)",
    "--glow-secondary": "0 0 18px rgba(0, 229, 255, 0.45)",

    "--scanline-opacity": "0.22",
    "--crt-grille-opacity": "0.06",
    "--cabinet-ring-1": "#ff2a85",
    "--cabinet-ring-2": "#00e5ff",
    "--cabinet-chassis": "linear-gradient(160deg, #271038 0%, #140720 55%, #0a0311 100%)",
    "--cabinet-bezel": "radial-gradient(circle at 30% 25%, #34164a 0%, #160824 65%, #090310 100%)"
  }
}
```

---

## 3. Complete CSS Token Reference

All tokens map directly to SpinCade's theme engine (`apps/spincade/src/styles/themes.css`):

| Group | CSS Token | Description |
| :--- | :--- | :--- |
| **Surfaces** | `--bg-desk` | Outer simulator backdrop (behind the cabinet on Windows) |
| | `--bg-screen` | Base DSI display background (fallback when no image is set) |
| | `--bg-panel` | Semi-transparent panels (top status bar, bottom hints, info cards) |
| | `--bg-panel-strong` | High-legibility panels (in-game overlay, modals) |
| | `--bg-card` | System carousel cards and game preview boxes |
| | `--bg-item-hover` | Highlighted row in the game list |
| **Accents** | `--accent-primary` | Primary active focus color, active borders, main badges |
| | `--accent-secondary` | Secondary accent (TATE badges, LED rings) |
| | `--accent-tertiary` | Tertiary accent (C64 badges, decorative highlights) |
| | `--accent-gold` | Star ratings, favorites, special tags |
| | `--accent-success` | Connected / ready / locked endstop indicators |
| **Typography** | `--text-primary` | High-contrast primary text |
| | `--text-secondary` | Subtitles and metadata (year, developer, genre) |
| | `--text-muted` | Subtle labels and secondary hints |
| | `--text-on-accent` | Text color placed on `--accent-primary` backgrounds |
| **Borders & Glow** | `--border-subtle` | Idle border for cards and panels |
| | `--border-strong` | Focused / active element border |
| | `--glow-primary` | Primary `box-shadow` glow (neon/phosphor halo) |
| | `--glow-secondary` | Secondary `box-shadow` glow |
| **CRT & Cabinet** | `--scanline-opacity` | UI scanline intensity (`0.0` = off, `0.18` = balanced, `0.34` = heavy CRT) |
| | `--crt-grille-opacity` | RGB aperture grille overlay intensity (`0.0` – `0.20`) |
| | `--cabinet-ring-1` | Motorized ring LED color 1 in the simulator |
| | `--cabinet-ring-2` | Motorized ring LED color 2 in the simulator |
| | `--cabinet-chassis` | Cabinet chassis gradient/finish in the simulator |
| | `--cabinet-bezel` | Display bezel gradient/finish in the simulator |

---

## 4. Dual-Orientation Backgrounds (`800×480` & `480×800`)

Because RetroLab OS physically rotates the display between **0° Landscape** and **90° Portrait (TATE)**, always include **both** background variants so artwork never stretches or crops awkwardly:

| Orientation | Native Resolution | Recommended (@2x) | Format | Target File Size |
| :--- | :---: | :---: | :---: | :---: |
| **Landscape (`0°`)** | `800 × 480 px` | `1600 × 960 px` | `.webp` (or `.jpg`/`.png`) | `< 400 KB` |
| **Portrait TATE (`90°`)** | `480 × 800 px` | `960 × 1600 px` | `.webp` (or `.jpg`/`.png`) | `< 400 KB` |

### Composition Guidelines
- Keep a **clean safe zone** along the top `44px` (status bar) and bottom `36px` (control hints).
- Tune `backgrounds.overlayOpacity` (`0.30` – `0.60`) in `theme.json` so game titles stay effortlessly readable over detailed artwork.

---

## 5. Custom Background Music (`bgm`) & SFX

- **Background Music (BGM):** save `audio/bgm.ogg` (recommended for seamless gapless looping) or `audio/bgm.mp3`.
  - Recommended encoding: **128–160 kbps Stereo, 48 kHz**.
  - Target loudness: **-14 LUFS** (paired with `bgmVolume: 0.35` in `theme.json`).
  - BGM automatically fades out when launching a game and fades back in when returning to SpinCade.
- **Sound Effects (SFX):** short clips (`< 400 ms`) in `.ogg` or `.wav` at 48 kHz:
  - `move.ogg`, `select.ogg`, `back.ogg`, `launch.ogg`, `rotate.ogg`.

---

## 6. Drop-In Console Logos (`assets/systems/`)

Replace any console's artwork simply by dropping a file named after its **system slug** into `assets/systems/`:

- **Supported formats:** `.svg` *(preferred — razor sharp at any scale)* or transparent `.png` (`512 × 200 px`).
- **Official SpinCade slugs:**
  `arcade`, `fbneo`, `mame`, `neogeo`, `c64`, `nes`, `snes`, `megadrive`, `pcengine`, `gb`, `gbc`, `gba`, `wonderswan`, `psx`, `n64`, `dreamcast`, `psp`.

---

## 7. Local Testing (Windows & Raspberry Pi 5)

1. **On Windows:** drop your theme folder into `apps/spincade/public/themes/<theme-id>/`, run `.\start-dev.ps1`, and open `http://localhost:5173`.
   - Test **both orientations** using the simulator's **Rotate 0° ↔ 90°** button.
   - Verify legibility across: System Carousel, Game List, Top Status Bar, Bottom Control Hints, and In-Game Overlay.
2. **On Raspberry Pi 5:** copy your theme folder via Samba to `\\retrolab\themes\<theme-id>\` and activate it from the Web Companion (`http://retrolab.local`) or SpinCade.

---

## 8. Packaging `.zip` & Publishing to the GitHub Theme Store

### Create the `.zip` Archive
Zip **the theme root folder** so `theme.json` is located at `<theme-id>/theme.json`:
```bash
zip -r outrun-1986-v1.0.0.zip outrun-1986/
```

### Pre-Submission Checklist (GitHub Theme Store PR)
- [ ] Valid `theme.json` with `id`, `name`, `author`, `version`, and `swatch`.
- [ ] Both `backgrounds/landscape.webp` (`800×480` / `1600×960`) and `backgrounds/portrait.webp` (`480×800` / `960×1600`) included.
- [ ] `preview.jpg` (`800×480`) included.
- [ ] Text contrast verified in both Landscape (`0°`) and Portrait TATE (`90°`).
- [ ] No unauthorized copyrighted audio/artwork (use original or royalty-free/CC0 assets).
- [ ] Total `.zip` package size under **15 MB**.

Open a **Pull Request** on the official **SpinCade Theme Store** repository adding your entry to `themes-index.json` — once merged, your theme will appear automatically in the Theme Store on every RetroLab OS cabinet!

---

*SpinCade Theme Creation Guide — by Davide A. Cusano — RetroLab © 2026*
