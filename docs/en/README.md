# RetroLab OS & SpinCade v0.5.0 — Complete Guide

> **RetroLab OS & SpinCade v0.5.0**  
> **by Davide A. Cusano — RetroLab © 2026**  
> Embedded Linux Arcade Appliance OS & Motorized Frontend for **Raspberry Pi 5 + NVMe**, featuring a built-in cross-platform Windows Cabinet Simulator.

[![Version](https://img.shields.io/badge/version-v0.5.0-00f5ff?style=flat-square)](#)
[![Platform](https://img.shields.io/badge/platform-Raspberry%20Pi%205%20%7C%20Windows%20Dev-ff00aa?style=flat-square)](#)
[![Copyright](https://img.shields.io/badge/copyright-RetroLab%20%C2%A9%202026-a855f7?style=flat-square)](#)

---

## Table of Contents

1. [Overview](#1-overview)
2. [Hardware & Software Architecture](#2-hardware--software-architecture)
3. [Windows Setup (Development & 3D Cabinet Simulator)](#3-windows-setup-development--3d-cabinet-simulator)
4. [Raspberry Pi 5 Installation (`setup-pi.sh`)](#4-raspberry-pi-5-installation-setup-pish)
5. [RetroArch, Per-Game Cores, CRT Shaders & Scanlines](#5-retroarch-per-game-cores-crt-shaders--scanlines)
6. [BIOS Management & ROMset Verification](#6-bios-management--romset-verification)
7. [Zero-Keyboard Commodore 64 (`VICE x64`)](#7-zero-keyboard-commodore-64-vice-x64)
8. [Automatic TATE Rotation & Smart Stay](#8-automatic-tate-rotation--smart-stay)
9. [Custom Themes & GitHub Updates](#9-custom-themes--github-updates)

---

## 1. Overview

**RetroLab OS** turns a **Raspberry Pi 5** equipped with a **Pimoroni NVMe Base** into a dedicated, zero-bloat arcade console with **sub-10-second cold boot** and motorized automatic display rotation between **0° (Landscape)** and **90° (Portrait TATE)**.

**SpinCade v0.5.0** is the native frontend of RetroLab OS (also available as a standalone Desktop/Android app):
- Dual-orientation fluid UI (`800×480` Landscape, `480×800` Portrait TATE, and full-viewport desktop up to 4K).
- **8 built-in themes with 60 FPS animated `<canvas>` scenes** (`cyber-neon`, `classic-crt`, `taito-white`, `kingdom-8bit`, `green-speed` **SONIC**, `heavy-slugger` **World Warrior '91**, `maze-1980`, `doom` **DooM**) plus **SpessaSynth (`AudioWorklet`) + `TimGM6mb.sf2` SoundFont** engine for automatic multi-track **MIDI playlists** (e.g., 23 DooM tracks, 7 SONIC tracks), MP3/OGG playback, and automatic 5% BGM ducking during MP4 video previews.
- **EmulationStation-style preview layout:** dedicated top-center `Wheel` logo above the video, straddling bottom-left `Box Art` (with automatic anti-duplicate Screenshot logic), `SPINCADE × [Platform] — NO MEDIA` vector fallback card, HTTP `206` MP4 streaming, and Attract-Mode video screensaver.
- **Fast 5,000+ ROM Navigation & Collections:** A–Z letter jump (`◄/►`), accelerated Spinner (`1/5/25`), Quick Search (`SELECT` / `/`) with on-screen keyboard, auto collections (**Favorites**, **🏆 Top Rated 5★**, **Ready to Play**, **Vertical TATE**, **Recent**), **Smart Incremental Scan (`~0.3s`)**, and **per-system selective scan** in Settings.
- **Hardware v0.4.0:** 100% 3D-printed modern curved SEGA Astro City tabletop cabinet (12 watertight STLs for Bambu Lab H2D/P1S, **Industrias Lorenzo PSL-L** controls) documented in [RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf](../../hardware/RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf).
- **Web Companion (`http://retrolab.local`) & Windows Cabinet Simulator:** upload ROMs/BIOS, configure per-game cores & shaders, live-test inputs/motor, and develop themes with zero physical hardware required.

---

## 2. Hardware & Software Architecture

```mermaid
flowchart TB
    subgraph HW["Cabinet Hardware (Raspberry Pi 5 + NVMe)"]
        PI5["Raspberry Pi 5 (ARM64)"]
        NVME["Pimoroni NVMe Base (PCIe Gen3)"]
        DSI["Rotating DSI Display 0°/90°"]
        MCP["MCP23017 I2C-1 (400kHz) — P1 & Hot-Plug DB15 P2"]
        SPIN["Optical Quadrature Spinner (REL_X)"]
        TMC["TMC2209 StealthChop + 2 Hall Endstops"]
    end

    subgraph OS["RetroLab OS (Raspberry Pi OS Lite 64-bit)"]
        HWD["rgr-hardware.service (GPIO/I2C/uinput/Stepper)"]
        WEB["rgr-web.service (FastAPI + WS Hub :8080 / Nginx :80)"]
        FE["rgr-frontend.service (labwc Wayland + SpinCade)"]
        EMU["RetroArch Vulkan (14 Libretro Cores + CRT Shaders)"]
    end

    MCP --> HWD
    SPIN --> HWD
    TMC <--> HWD
    HWD <-->|"WebSocket /ws"| WEB
    WEB <-->|"WebSocket /ws"| FE
    FE -->|"wlr-randr DSI-1"| DSI
    FE -->|"Launch ROM"| EMU
```

### Core Services
| Service / Layer | Responsibility | Port / Path |
| :--- | :--- | :--- |
| **`rgr-hardware.service`** | `RealPi5Driver` (Pi 5) or `MockDriver` (Windows). Drives `MCP23017`, hot-plug DB15 P2, `REL_X` optical spinner, and `TMC2209` stepper with smooth ease-in/ease-out ramps and idle coil power-off (`EN` HIGH). | `uinput` (`/dev/input/js0`, `js1`) |
| **`rgr-web.service`** | Unified FastAPI backend: `/ws` WebSocket Hub, `/api/v1/*` REST API, Web Companion SPA, ES-DE catalog manager, BIOS validator, and ROM uploader. | `http://retrolab.local` (`:80` → `:8080`) |
| **`rgr-frontend.service`** | Minimal `labwc` Wayland kiosk (no X11, no desktop environment), launches **SpinCade** fullscreen + live `wlr-randr --output DSI-1` display rotation. | `/dev/tty1` (`http://127.0.0.1/spincade/`) |
| **NVMe Storage (`/data`)** | Auto-shared via Samba as `\\retrolab\roms`, `\\retrolab\bios`, `\\retrolab\saves`, `\\retrolab\themes`. | `/data/{roms,bios,saves,media,themes,config}` |

---

## 3. Windows Setup (Development & 3D Cabinet Simulator)

Thanks to the built-in **`MockDriver`**, you can run the entire RetroLab OS + SpinCade stack on Windows 10/11 to test UI, custom themes, TATE rotation, and the Web Companion.

### Prerequisites
- **Node.js 20+** and **npm**
- **Python 3.11+**
- **PowerShell 7 (`pwsh`)**

### Initial Setup
```powershell
# 1. Create the Python virtual environment for the backend
cd "services\retrolab-backend"
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# 2. Install SpinCade frontend dependencies
cd "..\..\apps\spincade"
npm install
```

### Quick Launch
From the repository root, run:
```powershell
.\start-dev.ps1
```
This launches both services automatically:
- **SpinCade Frontend (with Cabinet Simulator):** `http://localhost:5173`
- **RetroLab Web Companion & API:** `http://127.0.0.1:8080`

---

## 4. Raspberry Pi 5 Installation (`setup-pi.sh`)

### Base Image Preparation
1. Flash **Raspberry Pi OS Lite (64-bit, Debian 12 Bookworm)** onto your NVMe SSD (mounted on a **Pimoroni NVMe Base**).
2. Enable **SSH** (and optionally Wi-Fi) in Raspberry Pi Imager.
3. Boot the Raspberry Pi 5, connect via SSH, clone this repository, and run the provisioning script:
   ```bash
   git clone https://github.com/retrolab/RetroLabOS.git
   cd RetroLabOS
   sudo bash os/retrolab-os/setup-pi.sh
   ```

### What `setup-pi.sh` Configures Automatically
The script is **fully idempotent** and executes 11 provisioning stages:
1. Creates the `retrolab` user (hardware groups `video`, `render`, `audio`, `input`, `i2c`, `spi`, `gpio`, `bluetooth`) and `/data/{roms,bios,saves,media,themes,config}`.
2. Removes disk swap (`dphys-swapfile`) to protect NVMe endurance and enables **LZ4 ZRAM (25%)**.
3. Configures hostname `retrolab`, **Avahi mDNS (`retrolab.local`)**, **Samba** (`\\retrolab\roms`, `\\retrolab\bios`, `\\retrolab\saves`, `\\retrolab\themes`), **NetworkManager**, and **BlueZ**.
4. Enables **I2C-1 at 400 kHz**, **SPI**, **`uinput`**, and **low-latency PipeWire** (`256/48000`, ~5.3 ms) with automatic Bluetooth A2DP headphone switching.
5. Configures sub-10s silent boot (`config.txt` PCIe Gen3 + silent `cmdline.txt` + LZ4 initramfs) and the custom **`RetroLabOS` Plymouth splash screen**.
6. Installs **RetroArch (Vulkan)** + **14 essential Libretro cores** (via APT with automatic Libretro Buildbot ARM64 fallback).
7. Installs **GLSL & Slang CRT/LCD shaders** (`zfast-crt`, `crt-geom`, `lcd3x`).
8. Generates `retroarch.cfg`, `tate_override.cfg`, and the **Zero-Keyboard Commodore 64 (`VICE x64`)** profile.
9. Builds **SpinCade** and deploys `retrolab-backend` to `/opt/retrolab`.
10. Sets up the **`labwc`** Wayland kiosk (`wlr-randr --output DSI-1`) and **Nginx (:80)** reverse proxy.
11. Enables **`rgr-hardware.service`**, **`rgr-web.service`**, and **`rgr-frontend.service`**.

Finish with `sudo reboot` — SpinCade will boot directly fullscreen in under 10 seconds.

---

## 5. RetroArch, Per-Game Cores, CRT Shaders & Scanlines

### Included 14 Libretro Cores
| System | `/data/roms/` Folder | Default Libretro Core | Notes |
| :--- | :--- | :--- | :--- |
| **Arcade (CPS1/2/3, Cave, Neo Geo)** | `fbneo`, `neogeo` | `fbneo_libretro` | 1-frame Run-Ahead, auto TATE |
| **Classic Arcade / Spinner** | `arcade`, `mame` | `mame2003_plus_libretro` / `mame_libretro` | Native optical Spinner (`REL_X` dial) |
| **Commodore 64** | `c64` | `vice_x64_libretro` | Zero-Keyboard profile (`Button 2 = UP`) |
| **NES / Famicom** | `nes` | `nestopia_libretro` | 1-frame Run-Ahead |
| **SNES / Super Famicom** | `snes` | `snes9x_libretro` | 1–2 frames Run-Ahead |
| **Sega Mega Drive / Genesis** | `megadrive` | `genesis_plus_gx_libretro` | 6-button pad enabled |
| **PC Engine / TurboGrafx-16** | `pcengine` | `mednafen_pce_fast_libretro` | CD-ROM support |
| **Game Boy / Color / Advance** | `gb`, `gbc`, `gba` | `mgba_libretro` | Auto `lcd3x` handheld shader |
| **WonderSwan / Color** | `wonderswan` | `mednafen_wswan_libretro` | Auto 90° TATE for vertical games |
| **PlayStation 1** | `psx` | `swanstation_libretro` | 2x Vulkan rendering + PGXP |
| **Nintendo 64** | `n64` | `mupen64plus_next_libretro` | GLideN64 Vulkan |
| **Sega Dreamcast / NAOMI** | `dreamcast` | `flycast_libretro` | TATE SHMUP support |
| **Sony PSP** | `psp` | `ppsspp_libretro` | 2x Vulkan rendering |

### Per-Game Core Overrides
In the **Web Companion (`http://retrolab.local`)** or SpinCade game options, set `core_override` on any individual title to force a specific core (for example, `mame_libretro` instead of `fbneo_libretro`).

### CRT Shaders & Scanlines
Pre-configured Vulkan Slang presets live in `/data/config/retroarch/shaders/presets/`:
- **`retrolab-zfast-crt.slangp`** *(Default)*: crisp scanlines and lightweight aperture mask with zero frame drops even with Run-Ahead enabled.
- **`retrolab-crt-geom.slangp`**: authentic curved CRT tube geometry, halation, and warm phosphor glow.
- **`retrolab-lcd3x.slangp`**: authentic handheld sub-pixel LCD grid, automatically enabled for `mGBA` and `Beetle WonderSwan`.

---

## 6. BIOS Management & ROMset Verification

Drop your BIOS files into **`\\retrolab\bios`** (or `/data/bios/` via SSH or Web Companion).

| System | Required BIOS Files |
| :--- | :--- |
| **Neo Geo** | `neogeo.zip` (also accepted in `/data/roms/neogeo/` — UniBIOS 4.0 supported) |
| **PlayStation 1 (`swanstation`)** | `scph5500.bin`, `scph5501.bin`, `scph5502.bin` |
| **Sega Dreamcast (`flycast`)** | `dc/dc_boot.bin`, `dc/dc_flash.bin` |
| **PC Engine CD (`mednafen_pce_fast`)** | `syscard3.pce` |
| **Game Boy Advance (`mgba`)** | `gba_bios.bin` *(optional, improves compatibility)* |

### ROMset Verification
- For **FBNeo**, use **Non-Merged** ROMsets matching the current FinalBurn Neo release so every `.zip` is self-contained.
- For **MAME 2003-Plus**, use `0.78+` ROMsets.
- Use the **Catalog & BIOS** tab in the Web Companion to verify missing/valid BIOS files, rescan `/data/roms/<system>`, verify TATE/Landscape tags, and rebuild `gamelist.xml`.

---

## 7. Zero-Keyboard Commodore 64 (`VICE x64`)

Playing Commodore 64 on a keyboardless arcade cabinet is effortless thanks to RetroLab OS's deterministic **`vice_x64_libretro`** profile (`/data/config/retroarch/config/VICE x64/VICE x64.opt` & `remaps/VICE x64/VICE x64.rmp`):

| P1 Control Panel | C64 Function | Purpose |
| :--- | :--- | :--- |
| **8-Way Joystick** | C64 Joystick Directions | Classic 8-way movement |
| **Button 1 (`B`)** | **FIRE** | Primary action / shoot |
| **Button 2 (`A`)** | **JOYSTICK UP (Dedicated Jump!)** | **Instant platformer jump (*Giana Sisters*, *Turrican*, *Bubble Bobble*)** |
| **Button 3 (`Y`)** | **`SPACE`** | Grenades, smart bombs, pause, skip intros |
| **Button 4 (`X`)** | **`F1`** | Start game / trainer menus |
| **Button 5 (`L1`)** | **Virtual Keyboard (`VKBD`)** | Toggle on-screen C64 keyboard for high scores |
| **Button 6 (`R1`)** | **Warp Mode (`WARP`)** | 1000% speed boost for `.d64`/`.t64` loading |
| **`Select + Button 6` (`R2`)** | **Swap Joyport `1 ↔ 2`** | Instant Port 1 / Port 2 switch (default: Port 2) |

> `vice_autoloadwarp` and `vice_autostart_warp` are enabled by default so disk/tape images fast-load automatically and drop back to smooth 50 Hz PAL as soon as gameplay begins.

---

## 8. Automatic TATE Rotation & Smart Stay

When launching a vertical game (e.g., *DoDonPachi*, *Galaga*, *Ikaruga*, *Gunpey*):
1. SpinCade checks the game's `orientation` metadata (`portrait` = `90°`, `landscape` = `0°`).
2. If rotation is needed, SpinCade sends `rotate(90)` to `rgr-hardware` over `/ws`.
3. The **TMC2209 StealthChop** stepper smoothly rotates the display with an **ease-in / ease-out** profile until hitting the `LOCKED_90°` Hall endstop, then cuts coil current (`EN` HIGH) for silent, cool operation.
4. SpinCade runs `wlr-randr --output DSI-1 --transform 90` and launches RetroArch with `--appendconfig /data/config/retroarch/tate_override.cfg` (`video_allow_rotate = "false"`, `video_rotation = "0"`), preventing double-rotation and filling the entire 3:4 portrait screen.

### **Smart Stay** Mode
- **Smart Stay ON (recommended):** when exiting a TATE (`90°`) game, the screen **stays vertical** and SpinCade seamlessly renders its `480×800` portrait UI. Launching another vertical shmup starts immediately with zero unnecessary mechanical rotation! The screen only returns to `0°` when you pick a horizontal game.
- **Smart Stay OFF:** exiting any vertical game automatically rotates the display back to `0°` (Landscape).

---

## 9. Custom Themes & GitHub Updates

### Creating & Installing Custom Themes
Want to build your own SpinCade theme with Dual-Orientation artwork, BGM, custom SFX, and console logos?  
Read the full guide: **[SpinCade Theme Creation Guide (`THEME_CREATION_GUIDE.md`)](./THEME_CREATION_GUIDE.md)**.

### Updating via GitHub
To update **RetroLab OS** and **SpinCade** to the latest GitHub release:
```bash
cd ~/RetroLabOS
git pull --ff-only
sudo bash os/retrolab-os/setup-pi.sh
sudo reboot
```
All your ROMs (`/data/roms`), BIOS (`/data/bios`), saves (`/data/saves`), and custom themes (`/data/themes`) are preserved safely.

---

*RetroLab OS & SpinCade v0.2.0 — by Davide A. Cusano — RetroLab © 2026*
