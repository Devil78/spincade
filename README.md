# SpinCade

> **SpinCade v1.5.0-alpha — by Davide A. Cusano — RetroLab © 2026**  
> 🇬🇧 [English](#english) • 🇮🇹 [Italiano](#italiano)

[![Version](https://img.shields.io/badge/version-v1.5.0--alpha-00f5ff?style=for-the-badge)](https://github.com/Devil78/spincade/releases)
[![Windows](https://img.shields.io/badge/Windows-64--bit%20EXE-a855f7?style=for-the-badge)](https://github.com/Devil78/spincade/releases)
[![Linux](https://img.shields.io/badge/Linux-RetroLabOS%20x64%20%2F%20Pi5-00f5a0?style=for-the-badge)](https://github.com/Devil78/spincade/releases)
[![Sinden](https://img.shields.io/badge/Sinden%20Lightgun-P1%20%2B%20P2%20Ready-ff2e93?style=for-the-badge)](#english)

![SpinCade v1.5.0-alpha Carousel](docs/manuals/screenshots/07_carousel_v15.png)

---

## 🇬🇧 English

**SpinCade** is a modern, smooth, 60 FPS **arcade & console frontend** for **Windows**, **Linux x64 (RetroLabOS / Intel N100)**, and **Raspberry Pi 5**.

### Highlights (`v1.5.0-alpha`)
- **41 Supported Systems:** Arcade (FBNeo / MAME), Neo Geo, Daphne, **SEGA Model 1, Model 2 & Model 3** *(native **Keisho** 60 FPS GPU engine + Supermodel/MAME)*, SEGA Naomi / Atomiswave, PlayStation 1 & 2, GameCube, N64, 3DS, NDS, SNES, NES, GBA/GBC/GB, SEGA Saturn, Dreamcast (`.chd`), Mega Drive, Mega-CD, 32X, Master System, Game Gear, PC Engine, 3DO, PSP, Atari 2600/7800/Lynx, Neo Geo Pocket, WonderSwan, C64, Amiga, MSX, ZX Spectrum, DOS, ScummVM, PICO-8, OpenBOR.
- **Initial Sinden Lightgun Support (P1 + P2):** Automatic USB detection on Linux & Windows (activates only when connected, keeping mouse/gamepad free otherwise), built-in **Calibration & Shooting Range** (white border, anti-jitter stabilization, P1/P2 recoil, X/Y offset), automatic `--lightgun` on Keisho & `mame_libretro` for arcade lightgun classics.
- **6 Distinct Genre Collections:** **1v1 Fighting**, **Beat 'em Up**, **Shooter**, **Racing**, **Sports**, and **Lightgun (Sinden Ready)** — plus Favorites, Top Rated, TATE (Vertical), and Recent.
- **11 Animated 60 FPS Themes + MIDI:** *Cyber Neon*, *Classic CRT*, *Taito White*, *Kingdom 8-Bit*, *SONIC (MIDI)*, *World Warrior '91*, *Maze 1980*, *DooM (MIDI)*, *Hyrule Quest (MIDI)*, *OutRun '86 (MIDI)*, *Metal Mission (MIDI)* + live GitHub Theme Store.
- **Smart Web Companion (`/companion`):** Per-system ROM scan (all 41 systems), real Linux Wi-Fi (`nmcli`), Bluetooth (`bluetoothctl`), PipeWire HDMI Audio (`pactl`), and Sinden Lightgun controls from your smartphone.
- **Per-Game Core Switching & Uniform Exit:** Switch core per game with **Square / X / `C`**; exit any emulator with **`Select + Start`**.

### Screenshots
| Sinden Lightgun Calibration Range | Web Companion (System & Sinden) |
| :---: | :---: |
| ![Sinden Calibration](docs/manuals/screenshots/05_sinden_calibration.png) | ![Web Companion](docs/manuals/screenshots/06_companion_system_sinden.png) |

### Download & Manuals
- **Pre-Release `v1.5.0-alpha`:** [GitHub Releases](https://github.com/Devil78/spincade/releases/tag/v1.5.0-alpha)
- **User Manuals:** [English Manual (v1.5.0-alpha)](docs/manuals/SpinCade-Manual-EN-v1.5.0-alpha.md) • [PDF (v1.0)](docs/manuals/SpinCade-Manual-EN.pdf)

---

## 🇮🇹 Italiano

**SpinCade** è un **frontend arcade e console a 60 FPS** moderno, fluido e personalizzabile per **Windows**, **Linux x64 (RetroLabOS / Intel N100)** e **Raspberry Pi 5**.

### Novità Principali (`v1.5.0-alpha`)
- **41 Sistemi Supportati:** Arcade (FBNeo / MAME), Neo Geo, Daphne, **SEGA Model 1, Model 2 & Model 3** *(motore nativo **Keisho** 60 FPS GPU + Supermodel/MAME)*, SEGA Naomi / Atomiswave, PlayStation 1 & 2, GameCube, N64, 3DS, NDS, SNES, NES, GBA/GBC/GB, SEGA Saturn, Dreamcast (`.chd`), Mega Drive, Mega-CD, 32X, Master System, Game Gear, PC Engine, 3DO, PSP, Atari 2600/7800/Lynx, Neo Geo Pocket, WonderSwan, C64, Amiga, MSX, ZX Spectrum, DOS, ScummVM, PICO-8, OpenBOR.
- **Supporto Iniziale Sinden Lightgun (P1 + P2):** Rilevamento USB automatico su Linux e Windows (si attiva solo se almeno una pistola è collegata, altrimenti lascia libero mouse/gamepad), **Poligono di Test & Calibrazione integrato** (bordo bianco, stabilizzazione anti-jitter, recoil P1/P2, offset X/Y), `--lightgun` automatico su Keisho e `mame_libretro` sui classici Arcade Lightgun.
- **6 Collezioni di Genere Separate:** **Combattimento 1v1**, **Picchiaduro (Beat 'em Up)**, **Sparatutto (Shooter)**, **Corse & Racing**, **Sport** e **Lightgun (Sinden Ready)** — oltre a Preferiti, Top Rated, TATE (Verticali) e Recenti.
- **11 Temi Animati a 60 FPS + MIDI:** *Cyber Neon*, *Classic CRT*, *Taito White*, *Kingdom 8-Bit*, *SONIC (MIDI)*, *World Warrior '91*, *Maze 1980*, *DooM (MIDI)*, *Hyrule Quest (MIDI)*, *OutRun '86 (MIDI)*, *Metal Mission (MIDI)* + Theme Store live su GitHub.
- **Web Companion Smart (`/companion`):** Scansione ROM per singolo emulatore (41 sistemi), Wi-Fi (`nmcli`), Bluetooth (`bluetoothctl`), Audio HDMI PipeWire (`pactl`) e controlli Sinden Lightgun dallo smartphone.
- **Cambio Core per Gioco & Uscita Uniforme:** Cambia core con **Quadrato / X / `C`**; esci da qualsiasi emulatore con **`Select + Start`**.

### Download & Manuali
- **Pre-Release `v1.5.0-alpha`:** [GitHub Releases](https://github.com/Devil78/spincade/releases/tag/v1.5.0-alpha)
- **Manuali Utente:** [Manuale Italiano (v1.5.0-alpha)](docs/manuals/SpinCade-Manual-IT-v1.5.0-alpha.md) • [PDF (v1.0)](docs/manuals/SpinCade-Manual-IT.pdf)

---
*SpinCade — by Davide A. Cusano — RetroLab © 2026*
