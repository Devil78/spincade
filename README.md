# RetroLab OS & SpinCade

> **RetroLabOS & SpinCade by Davide A. Cusano — RetroLab © 2026**  
> Embedded Linux Arcade Appliance OS & Motorized TATE Frontend for **Raspberry Pi 5 + NVMe** — with a full **Windows Cabinet Simulator**.

[![Version](https://img.shields.io/badge/version-v0.5.0-00f5ff?style=for-the-badge)](#)
[![Raspberry Pi 5](https://img.shields.io/badge/Raspberry%20Pi%205-64--bit%20NVMe-ff00aa?style=for-the-badge)](#)
[![Windows Sim](https://img.shields.io/badge/Windows-Dev%20%26%20Simulator-a855f7?style=for-the-badge)](#)
[![Docs](https://img.shields.io/badge/Docs-IT%20%7C%20EN-00f5a0?style=for-the-badge)](#documentation--documentazione)

---

## Platform Support & Roadmap (v0.5.0)

> **What's New in v0.5.0:** 8 bespoke **60 FPS HTML5 `<canvas>` animated theme backgrounds** (`ThemeBackgroundCanvas.tsx`) including **`DooM`** (Phobos E1M1 corridor + procedural pixel Hellfire), **`SONIC`** (3D spinning golden rings + emerald checkerboard hills) & **`World Warrior '91`** (Sunset Dojo + VS diagonal beams); **SpessaSynth AudioWorklet MIDI + `TimGM6mb.sf2`** SoundFont engine with automatic multi-track playlists (**DooM 23 MIDI**, **SONIC 7 MIDI**) and loudness-matched soft limiter; **EmulationStation-style preview layout** (dedicated top-center `Wheel` logo, straddling bottom-left `Box Art` with anti-duplicate Screenshot logic, configurable toggles, and `SPINCADE × Platform — NO MEDIA` vector card); **`🏆 Top Rated (5★)`** multilingual collection; **Smart Incremental Scan (`~0.32s` on 5,690+ ROMs)** with auto-refresh on `F5` and **per-system selective scan** in Settings.

> **What's New in v0.4.0 (Hardware):** 100% 3D-printed modern curved **SEGA Astro City-style tabletop arcade cabinet** (12 watertight STLs for Bambu Lab H2D & P1S Combo AMS, heat-set brass inserts M2.5/M3/M4, **Industrias Lorenzo PSL-L** controls, flush removable rear service hatch) + complete 12-page vector PDF Technical Manual ([RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf](./hardware/RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf)).

> **What's New in v0.3.5:** Attract-Mode MP4 Video Screensaver with custom SpinCade bezel & copyright bar, Quick Power Menu (`START` 3s hold + Standby + `/api/v1/system/power` with auto-0° Pi 5 shutdown), fast multi-thousand ROM navigation (`◄/►` A–Z letter jump, accelerated Spinner, `SELECT/HOTKEY` Quick Search with OSK), universal Console/Arcade button prompts (`A/B/X/Y/L1/R1/START/HOTKEY`), and Windows Desktop standalone launcher (`desktop_launcher.py`).

* **Reference Target (Current Release):** **Raspberry Pi 5 (8GB) + RetroLab OS** — focuses on the **29 verified platforms** that run smoothly at full speed on Pi 5 (Arcade/MAME/FBNeo, Neo Geo, Daphne, NES, SNES, N64, Master System, Mega Drive, Mega-CD, 32X, Saturn, Dreamcast, PC Engine, PS1, PSP, GB/GBC/GBA, NDS, Game Gear, Lynx, NGP/NGPC, WonderSwan, Atari 2600, C64, Amiga, MSX, ScummVM).
* **Multi-Platform Builds (`Windows`, `macOS`, `Linux Desktop`, `Android`):** SpinCade supports clean standalone desktop/mobile builds (`npm run build:desktop` / `npm run build:android`) with zero Raspberry Pi / RetroLabOS references, responsive full-viewport UI (up to 1080p/4K), custom collections (Favorites, Top Rated 5★, Playable ROMs, TATE, Recent), and future support for higher-tier systems (GameCube, Wii, PS2, 3DS) where host hardware allows.

---

## Documentation / Documentazione

| Language / Lingua | Complete Guide / Guida Completa | Custom Theme Guide / Guida Temi |
| :--- | :--- | :--- |
| **Italiano (IT)** | [docs/it/README.md](./docs/it/README.md) | [docs/it/THEME_CREATION_GUIDE.md](./docs/it/THEME_CREATION_GUIDE.md) |
| **English (EN)** | [docs/en/README.md](./docs/en/README.md) | [docs/en/THEME_CREATION_GUIDE.md](./docs/en/THEME_CREATION_GUIDE.md) |

---

## Highlights

- **Sub-10s Console-Grade Boot:** Raspberry Pi OS Lite (64-bit) on NVMe PCIe Gen3, silent Plymouth `RetroLabOS` splash, zero desktop bloat (`labwc` Wayland kiosk + `wlr-randr --output DSI-1`).
- **Motorized TATE Auto-Rotation & Smart Stay:** `TMC2209 StealthChop` stepper with smooth ease-in/ease-out ramps, Hall endstops, and zero double-rotation in RetroArch.
- **14 Libretro Cores + CRT/LCD Shaders:** `fbneo`, `mame2003_plus`, `mame`, `vice_x64`, `snes9x`, `genesis_plus_gx`, `mednafen_pce_fast`, `mgba`, `mednafen_wswan`, `swanstation`, `mupen64plus_next`, `flycast`, `ppsspp`, `nestopia` + `zfast-crt`, `crt-geom`, `lcd3x`.
- **Zero-Keyboard Commodore 64 (`VICE x64`):** Dedicated **Button 2 = Joystick UP (Jump!)**, `FIRE`, `SPACE`, `F1`, `VKBD`, `Warp Mode`, and instant `Joyport 1 ↔ 2` swap.
- **Web Companion (`http://retrolab.local`) & Samba (`\\retrolab\roms`, `\\retrolab\bios`):** Upload ROMs/BIOS, configure per-game cores & shaders, live-test hardware, and switch themes from any browser.

---

## Quick Start

### Windows (Dev & Cabinet Simulator)
```powershell
cd services\retrolab-backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

cd ..\..\apps\spincade
npm install

cd ..\..
.\start-dev.ps1
```
- **SpinCade Simulator:** `http://localhost:5173`
- **Web Companion:** `http://127.0.0.1:8080`

### Raspberry Pi 5 + Pimoroni NVMe Base (Raspberry Pi OS Lite 64-bit)
```bash
git clone https://github.com/retrolab/RetroLabOS.git
cd RetroLabOS
sudo bash os/retrolab-os/setup-pi.sh
sudo reboot
```

---

<p align="center">
  <strong>RetroLabOS & SpinCade by Davide A. Cusano — RetroLab © 2026</strong>
</p>
