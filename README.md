# SpinCade

> **SpinCade v1.0.0 — by Davide A. Cusano — RetroLab © 2026**  
> A modern, smooth and customizable RetroArch frontend for your retro game collection on **Windows** and **Linux**.

[![Version](https://img.shields.io/badge/version-v1.0.0-00f5ff?style=for-the-badge)](#)
[![Windows](https://img.shields.io/badge/Windows-64--bit%20EXE-a855f7?style=for-the-badge)](#)
[![Linux](https://img.shields.io/badge/Linux-x86__64%20Kiosk-00f5a0?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/UI-IT%20%7C%20EN%20%7C%20ES%20%7C%20DE%20%7C%20FR-ff2e93?style=for-the-badge)](#)

---

## Highlights (v1.0.0)

- **40 Supported Systems:** Arcade (MAME / FBNeo), Neo Geo, Daphne, SEGA Naomi / Atomiswave, SEGA Model 2, SEGA Model 3, PlayStation 1 & 2, Nintendo GameCube, N64, 3DS, NDS, SNES, NES, GBA/GBC/GB, SEGA Saturn, Dreamcast, Mega Drive, Mega-CD, 32X, Master System, Game Gear, PC Engine, 3DO, PSP, Atari 2600, Lynx, Neo Geo Pocket / Color, WonderSwan, Commodore 64, Amiga, MSX, ZX Spectrum, MS-DOS (DOSBox Pure), ScummVM, PICO-8, and OpenBOR.
- **8 Animated Themes & Multi-Track Audio:** Built-in 60 FPS animated themes (*Cyber Neon*, *Classic CRT*, *Taito White*, *Kingdom 8-Bit*, *SONIC*, *World Warrior '91*, *Maze 1980*, *DooM*) with integrated MIDI SoundFont synthesizer and DRM-free remake soundtracks.
- **Dynamic Collections:** Favorites, Top Rated (`5★`), Playable ROMs, Recent, Vertical (`TATE`), plus **4 toggleable Genre Collections** (**Fighting**, **Racing**, **Sports**, **Lightgun — Sinden Ready**).
- **Rich Media Previews:** EmulationStation-style layout with Wheel logo, Box Art overlay, Screenshots, and MP4 Video Previews + Attract-Mode Screensaver.
- **Live RetroArch Shaders & Per-Game Core Switching:** Instant CRT / Scanlines / LCD Grid shader selection, Integer Scaling, and per-game Libretro core switcher (`X`).
- **Controller-First UX & Bluetooth:** Full gamepad/keyboard navigation, 10-step Controller Mapping Wizard, Live Input Tester, On-Screen Keyboard search, and integrated Bluetooth controller pairing on Linux.
- **Web Companion (`/companion`):** Manage themes, shaders, selective per-system ROM scans, and MD5 BIOS verification from any phone or browser on your local network.
- **5-Language Interface:** 100% localized in **Italian, English, Spanish, German, and French**, with illustrated PDF user manuals included in `docs/manuals/`.

---

## User Manuals / Manuali Utente

- [Manuale Italiano (PDF)](./docs/manuals/SpinCade-Manual-IT.pdf)
- [English Manual (PDF)](./docs/manuals/SpinCade-Manual-EN.pdf)
- [Manual Español (PDF)](./docs/manuals/SpinCade-Manual-ES.pdf)
- [Deutsches Handbuch (PDF)](./docs/manuals/SpinCade-Manual-DE.pdf)
- [Manuel Français (PDF)](./docs/manuals/SpinCade-Manual-FR.pdf)

---

## Quick Start

### Windows
Download the latest standalone `SpinCade.exe` from **Releases** (or run from source with `npm run build -- --mode desktop` + PyInstaller).

### Linux (x86_64)
Run the automated setup script on Ubuntu Server 24.04 LTS / Debian 12:
```bash
sudo bash scripts/install-linux-kiosk.sh
sudo reboot
```

---

## License

Released under the **MIT License** — **SpinCade by Davide A. Cusano — RetroLab © 2026**.
