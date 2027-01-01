<p align="center">
  <img src="screenshots/spincade-icon.png" width="120" alt="SpinCade Logo" />
</p>

# SpinCade v1.5.0-alpha — Complete User Manual (EN)
**RetroLabOS (Linux x64 / Raspberry Pi 5) & Windows Desktop**  
*by Davide A. Cusano — RetroLab © 2026*

---

## 1. Overview & System Carousel (41 Platforms)

![SpinCade System Carousel](screenshots/01_carousel.png)

**SpinCade** is a 60 FPS arcade frontend built for cabinets, mini-PCs (such as **Intel N100**), **Raspberry Pi 5**, and **Windows PCs**, designed to be navigated 100% with a gamepad without needing a keyboard.

### 41 Supported Systems
- **Arcade & SEGA 3D:** Arcade (FBNeo / MAME), Neo Geo AES/MVS, Daphne/Singe, **SEGA Model 1**, **SEGA Model 2**, **SEGA Model 3** *(native **Keisho** 60 FPS GPU engine + Supermodel/MAME alternatives)*, **SEGA Naomi / Atomiswave**.
- **Nintendo:** NES, SNES, Nintendo 64, **GameCube** *(Dolphin)*, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, **Nintendo 3DS**.
- **SEGA:** Master System, Mega Drive / Genesis, SEGA CD, SEGA 32X, Game Gear, SEGA Saturn, Dreamcast *(Flycast `.chd`)*.
- **Sony & Classics:** PlayStation 1, **PlayStation 2**, PSP, PC Engine / TurboGrafx-16, **3DO**, Atari 2600, Atari 7800, Atari Lynx, ColecoVision, Intellivision, WonderSwan, Neo Geo Pocket Color.
- **Home Computers & Indie:** Commodore 64, Amiga, MSX, **DOS**, **ZX Spectrum**, **PICO-8**, **OpenBOR**, ScummVM.

---

## 2. Game List, Video Previews & Per-Game Core Switching

![SpinCade Game List](screenshots/02_gamelist.png)

Every platform displays box art, wheel logos, metadata, ratings, and **MP4 video previews** (which automatically pause and mute when a game launches).

### Controls Reference (Gamepad & Keyboard)

| Action | Gamepad (PS / Xbox) | Keyboard |
| :--- | :--- | :--- |
| **Navigate / Scroll** | D-Pad / Left Stick | Arrow Keys |
| **Confirm / Launch Game** | **Cross** (`X`) / **A** | `Enter` / `Space` |
| **Back** | **Circle** (`O`) / **B** | `ESC` / `Backspace` |
| **Switch Emulator / Core** *(saved per game)* | **Square** (`□`) / **X** | **`C`** |
| **Toggle Favorite** | **Triangle** (`△`) / **Y** | **`F`** |
| **Open Settings** | **Start** / **Select** | `F2` / `Tab` |
| **Exit ANY Emulator** | **`Select + Start`** *(together)* | `ESC` |
| **RetroArch Quick Menu** | `L1 + R1 + Select + Start` | `F1` |

> **Smart Auto-Switching:**
> - **SEGA Model 1 / 2 / 3** launch natively on **Keisho** (60 FPS GPU); press **Square / X / `C`** to switch to *Supermodel* or *MAME*.
> - Classic **Arcade Lightgun** titles (*Point Blank*, *Time Crisis*, *Area 51*, *Operation Wolf*, *Jurassic Park*) automatically use **`mame_libretro`**.

---

## 3. 6 Distinct Genre Collections

In addition to *Favorites*, *Top Rated*, *TATE (Vertical)*, and *Recently Played*, SpinCade automatically builds **6 genre collections** (toggleable in *Settings → General*):

1. **1v1 Fighting (`FIGHTING`)** — Street Fighter, Tekken, King of Fighters, Virtua Fighter, Mortal Kombat.
2. **Beat 'em Up (`BEAT EM UP`)** — Final Fight, Streets of Rage, Spikeout, Dynamite Cop, TMNT, Golden Axe.
3. **Shooter (`SHOOTER`)** — Metal Slug, R-Type, Contra, Gradius, Ikaruga, Doom, Raiden.
4. **Racing (`RACING`)** — OutRun, Daytona USA, Sega Rally, Mario Kart, Ridge Racer, Manx TT (cars, bikes, karts, rally).
5. **Sports (`SPORTS`)** — Soccer, Basketball, Tennis, Boxing, Windjammers, Virtua Striker.
6. **Lightgun — Sinden Ready (`LIGHTGUN`)** — House of the Dead, Virtua Cop, Time Crisis, Point Blank, Duck Hunt.

---

## 4. Settings, Themes & Recursive BIOS Diagnostics

![SpinCade Settings](screenshots/03_settings.png)

- **11 Animated 60 FPS Themes + MIDI:** includes *Cyber Neon*, *Classic CRT*, *Taito White*, *Kingdom 8-Bit*, *SONIC (7 MIDI)*, *World Warrior '91*, *Maze 1980*, *DooM (23 MIDI)*, *Hyrule Quest (9 MIDI)*, *OutRun '86 (5 MIDI)*, and *Metal Mission (18 MIDI)*, plus a live GitHub **Theme Store**.
- **Recursive BIOS Diagnostics:** automatically scans `Emulation/bios/` and all subfolders (`Arcade/MAME`, `dc`, `ps2`, etc.) to verify your BIOS files.
- **Automatic List Cleanup:** automatically hides arcade BIOS files (`neogeo.zip`, `model1io.zip`, `segabill.zip`, `naomi.zip`, etc.) and any `zzz(notgame)*` files.
- **Attract-Mode Screensaver:** only triggers while idle (never during gameplay) and wakes on any gamepad input.

---

## 5. Sinden Lightgun (P1 + P2) — Initial Automatic Support

![Sinden Lightgun Calibration & Shooting Range](screenshots/05_sinden_calibration.png)

SpinCade includes automatic USB detection for **1 or 2 Sinden Lightguns** on both **Linux RetroLabOS** and **Windows**:

- **100% Automatic Activation:** if 1 or 2 Sinden Lightguns are plugged in via USB, SpinCade automatically starts the Sinden driver (`LightgunMono.exe` on Linux / `SindenLightgun.exe` on Windows) + **white border** when launching a Lightgun game, and stops them on exit. When no Sinden is connected, mouse and gamepad remain completely untouched.
- **Built-in Test & Calibration Shooting Range:** open *Settings → Controller & Input → **🎯 Open Sinden Test & Calibration Range (P1 / P2)*** (or press **`G`**). Features:
  - 5 calibration bullseyes (Center + 4 corners) with live crosshair and hit markers.
  - **White Border Width:** *Thin / Medium / Thick*.
  - **Anti-Jitter Stabilization:** *Low / Medium / High*.
  - **Recoil P1 & P2:** `OFF` / `25%` / `50%` / `75%` / `100%` + *Single Shot / Auto* mode.
  - **X / Y Offset** tuning for P1 and P2.

---

## 6. Web Companion (`/companion`) — Smartphone Remote Control

![RetroLabOS Web Companion — System & Sinden](screenshots/06_companion_system_sinden.png)

Open `http://<CABINET-IP>:8080/companion` from any phone or PC browser:

- **Dashboard & Themes:** live theme switcher (11 built-in + community themes), CPU temperature & load. *(On Raspberry Pi 5 it also displays the 0°/90° motor rotation controls and Hardware Live Tester; on PC/N100 these are hidden automatically.)*
- **ROM & Scraper:** full or **per-system ROM scan** across all 41 platforms.
- **System (Wi-Fi / BT / Audio / Sinden):**
  - On Linux: real **Wi-Fi (`nmcli`)**, **Bluetooth (`bluetoothctl`)**, and **HDMI PipeWire Audio (`pactl`)**.
  - **🔫 Sinden Lightgun (P1 / P2)** card to adjust White Border, Stabilization, and Recoil directly from your phone.

---
*SpinCade v1.5.0-alpha — by Davide A. Cusano — RetroLab © 2026*
