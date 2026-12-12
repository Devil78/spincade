# RetroLab OS & SpinCade v0.4.2 — Guida Completa

> **RetroLab OS & SpinCade v0.4.2**  
> **by Davide A. Cusano — RetroLab © 2026**  
> Sistema Operativo Embedded Linux & Frontend Arcade Motorizzato per **Raspberry Pi 5 + NVMe** con simulatore desktop cross-platform su Windows.

[![Versione](https://img.shields.io/badge/versione-v0.4.2-00f5ff?style=flat-square)](#)
[![Piattaforma](https://img.shields.io/badge/piattaforma-Raspberry%20Pi%205%20%7C%20Windows%20Dev-ff00aa?style=flat-square)](#)
[![Licenza](https://img.shields.io/badge/copyright-RetroLab%20%C2%A9%202026-a855f7?style=flat-square)](#)

---

## Indice

1. [Panoramica](#1-panoramica)
2. [Architettura Hardware & Software](#2-architettura-hardware--software)
3. [Installazione su Windows (Sviluppo & Simulatore 3D)](#3-installazione-su-windows-sviluppo--simulatore-3d)
4. [Installazione su Raspberry Pi 5 (`setup-pi.sh`)](#4-installazione-su-raspberry-pi-5-setup-pish)
5. [RetroArch, Core per Gioco, Shader CRT & Scanlines](#5-retroarch-core-per-gioco-shader-crt--scanlines)
6. [Gestione BIOS & Verifica ROMset](#6-gestione-bios--verifica-romset)
7. [Commodore 64 (`VICE x64`) Zero-Tastiera](#7-commodore-64-vice-x64-zero-tastiera)
8. [Rotazione Automatica TATE & Smart Stay](#8-rotazione-automatica-tate--smart-stay)
9. [Temi Personalizzati & Aggiornamenti via GitHub](#9-temi-personalizzati--aggiornamenti-via-github)

---

## 1. Panoramica

**RetroLab OS** trasforma un **Raspberry Pi 5** con **Pimoroni NVMe Base** in una vera appliance arcade da salotto con **cold boot inferiore ai 10 secondi**, zero desktop bloat e rotazione motorizzata automatica dello schermo tra **0° (Landscape)** e **90° (Portrait TATE)**.

**SpinCade v0.4.2** è il frontend nativo di RetroLab OS (disponibile anche come app desktop/Android):
- Interfaccia fluida dual-orientation (`800×480` orizzontale, `480×800` verticale TATE e fluid desktop fino a 4K).
- **8 temi integrati con scene `<canvas>` animate a 60 FPS** (`cyber-neon`, `classic-crt`, `taito-white`, `kingdom-8bit`, `green-speed` **SONIC**, `heavy-slugger` **World Warrior '91**, `maze-1980`, `doom` **DooM**) + motore audio **SpessaSynth (`AudioWorklet`) + SoundFont `TimGM6mb.sf2`** per playlist **MIDI** automatiche (es. 23 tracce DooM, 7 tracce SONIC) oltre ad MP3/OGG e ducking automatico al 5% durante i video preview.
- **Layout anteprima stile EmulationStation:** Logo `Wheel` centrato sopra al video, Box Art a cavallo in basso a sinistra (con anti-duplicato automatico sullo Screenshot), card vettoriale `SPINCADE × [Piattaforma] — NO MEDIA`, video MP4 in streaming HTTP `206` e screensaver *Attract Mode*.
- **Navigazione veloce su 5.000+ ROM & Collezioni:** salto lettera A–Z (`◄/►`), Spinner accelerato (`1/5/25`), Ricerca Rapida (`SELECT` / `/`) con tastiera su schermo, collezioni automatiche (**Preferiti**, **🏆 I Migliori 5★**, **Giochi Pronti**, **Verticali TATE**, **Ultimi Giocati**), **Scansione Incrementale (`~0,3s`)** e **scansione selettiva per singolo sistema** in Settings.
- **Hardware v0.4.0:** cabinato curvo 100% stampato in 3D (stile SEGA Astro City, 12 STL per Bambu Lab H2D/P1S, controlli **Industrias Lorenzo PSL-L**) documentato in [RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf](../../hardware/RetroLab-SpinCade-Manuale-Tecnico-v0.4.0.pdf).
- **Web Companion (`http://retrolab.local`) & Simulatore Windows:** dashboard per ROM/BIOS, core/shader per gioco, test hardware live e sviluppo senza hardware collegato.

---

## 2. Architettura Hardware & Software

```mermaid
flowchart TB
    subgraph HW["Hardware Cabinet (Raspberry Pi 5 + NVMe)"]
        PI5["Raspberry Pi 5 (ARM64)"]
        NVME["Pimoroni NVMe Base (PCIe Gen3)"]
        DSI["Display DSI Rotante 0°/90°"]
        MCP["MCP23017 I2C-1 (400kHz) — P1 & DB15 P2"]
        SPIN["Spinner Ottico Quadrature (REL_X)"]
        TMC["TMC2209 StealthChop + 2 Finecorsa Hall"]
    end

    subgraph OS["RetroLab OS (Raspberry Pi OS Lite 64-bit)"]
        HWD["rgr-hardware.service (GPIO/I2C/uinput/Stepper)"]
        WEB["rgr-web.service (FastAPI + WS Hub :8080 / Nginx :80)"]
        FE["rgr-frontend.service (labwc Wayland + SpinCade)"]
        EMU["RetroArch Vulkan (14 Core Libretro + Shader CRT)"]
    end

    MCP --> HWD
    SPIN --> HWD
    TMC <--> HWD
    HWD <-->|"WebSocket /ws"| WEB
    WEB <-->|"WebSocket /ws"| FE
    FE -->|"wlr-randr DSI-1"| DSI
    FE -->|"Lancio ROM"| EMU
```

### Componenti Principali
| Servizio / Layer | Ruolo | Porta / Percorso |
| :--- | :--- | :--- |
| **`rgr-hardware.service`** | Driver `RealPi5Driver` (su Pi 5) o `MockDriver` (su Windows). Gestisce `MCP23017`, hot-plug DB15 P2, Spinner `REL_X`, stepper `TMC2209` con rampe ease-in/ease-out e spegnimento bobine a riposo (`EN` HIGH). | `uinput` (`/dev/input/js0`, `js1`) |
| **`rgr-web.service`** | Backend FastAPI unificato: WebSocket Hub `/ws`, API REST `/api/v1/*`, Web Companion SPA, gestione catalogo ES-DE, BIOS e upload ROM. | `http://retrolab.local` (`:80` → `:8080`) |
| **`rgr-frontend.service`** | Compositor Wayland minimale `labwc` senza X11/desktop, avvio diretto **SpinCade** fullscreen + controllo live `wlr-randr --output DSI-1`. | `/dev/tty1` (`http://127.0.0.1/spincade/`) |
| **Storage NVMe (`/data`)** | Condivisioni Samba automatiche `\\retrolab\roms`, `\\retrolab\bios`, `\\retrolab\saves`, `\\retrolab\themes`. | `/data/{roms,bios,saves,media,themes,config}` |

---

## 3. Installazione su Windows (Sviluppo & Simulatore 3D)

Grazie al **`MockDriver`** integrato, puoi eseguire l'intero ecosistema RetroLab OS + SpinCade su Windows 10/11 per testare UI, temi, rotazione TATE e Web Companion.

### Prerequisiti
- **Node.js 20+** e **npm**
- **Python 3.11+**
- **PowerShell 7 (`pwsh`)**

### Setup Iniziale
```powershell
# 1. Prepara l'ambiente virtuale Python del backend
cd "services\retrolab-backend"
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# 2. Installa le dipendenze del frontend SpinCade
cd "..\..\apps\spincade"
npm install
```

### Avvio Rapido
Dalla root del repository esegui:
```powershell
.\start-dev.ps1
```
Verranno avviati automaticamente:
- **SpinCade Frontend (con Simulatore Cabinet):** `http://localhost:5173`
- **RetroLab Web Companion & API:** `http://127.0.0.1:8080`

---

## 4. Installazione su Raspberry Pi 5 (`setup-pi.sh`)

### Preparazione Immagine Base
1. Flasha **Raspberry Pi OS Lite (64-bit, Debian 12 Bookworm)** direttamente sull'SSD NVMe (montato su **Pimoroni NVMe Base**).
2. In Raspberry Pi Imager abilita **SSH** e (opzionale) il Wi-Fi iniziale.
3. Avvia il Pi 5, collegati via SSH e clona il repository:
   ```bash
   git clone https://github.com/retrolab/RetroLabOS.git
   cd RetroLabOS
   sudo bash os/retrolab-os/setup-pi.sh
   ```

### Cosa Configura Automaticamente `setup-pi.sh`
Lo script è **idempotente** (può essere rieseguito in sicurezza) e svolge 11 fasi:
1. Crea l'utente `retrolab` (gruppi `video`, `render`, `audio`, `input`, `i2c`, `spi`, `gpio`, `bluetooth`) e l'albero `/data/{roms,bios,saves,media,themes,config}`.
2. Disattiva lo swap su NVMe (`dphys-swapfile`) e attiva **ZRAM LZ4 (25%)**.
3. Imposta hostname `retrolab`, **Avahi mDNS (`retrolab.local`)**, **Samba** (`\\retrolab\roms`, `\\retrolab\bios`, `\\retrolab\saves`, `\\retrolab\themes`), **NetworkManager** e **BlueZ**.
4. Abilita **I2C-1 a 400 kHz**, **SPI**, **`uinput`** e **PipeWire low-latency** (`256/48000` ~5.3 ms) con switch automatico verso cuffie Bluetooth A2DP.
5. Configura boot silenzioso `< 10s` (`config.txt` PCIe Gen3 + `cmdline.txt` silent + initramfs LZ4) e tema **Plymouth `RetroLabOS`**.
6. Installa **RetroArch (Vulkan)** + **14 Core Libretro** (APT + fallback automatico da Libretro Buildbot ARM64).
7. Scarica e configura gli **Shader CRT & Handheld** (`zfast-crt`, `crt-geom`, `lcd3x`).
8. Genera `retroarch.cfg`, `tate_override.cfg` e il profilo **Commodore 64 Zero-Tastiera**.
9. Compila **SpinCade** e installa `retrolab-backend` in `/opt/retrolab`.
10. Configura il kiosk Wayland **`labwc`** + `wlr-randr --output DSI-1` + reverse proxy **Nginx (:80)**.
11. Abilita le unit systemd **`rgr-hardware.service`**, **`rgr-web.service`** e **`rgr-frontend.service`**.

Al termine esegui `sudo reboot`: in meno di 10 secondi il cabinet avvierà SpinCade a schermo intero.

---

## 5. RetroArch, Core per Gioco, Shader CRT & Scanlines

### Matrice dei 14 Core Libretro Installati
| Sistema | Cartella `/data/roms/` | Core Libretro Predefinito | Note |
| :--- | :--- | :--- | :--- |
| **Arcade (CPS1/2/3, Cave, Neo Geo)** | `fbneo`, `neogeo` | `fbneo_libretro` | Run-Ahead 1 frame, TATE automatico |
| **Arcade Classici / Spinner** | `arcade`, `mame` | `mame2003_plus_libretro` / `mame_libretro` | Supporto nativo Spinner (`REL_X` dial) |
| **Commodore 64** | `c64` | `vice_x64_libretro` | Profilo Zero-Tastiera (`Pulsante 2 = UP`) |
| **NES / Famicom** | `nes` | `nestopia_libretro` | Run-Ahead 1 frame |
| **SNES / Super Famicom** | `snes` | `snes9x_libretro` | Run-Ahead 1–2 frame |
| **Sega Mega Drive / Genesis** | `megadrive` | `genesis_plus_gx_libretro` | Pad 6 pulsanti attivo |
| **PC Engine / TurboGrafx-16** | `pcengine` | `mednafen_pce_fast_libretro` | Supporto CD-ROM |
| **Game Boy / Color / Advance** | `gb`, `gbc`, `gba` | `mgba_libretro` | Shader `lcd3x` automatico |
| **WonderSwan / Color** | `wonderswan` | `mednafen_wswan_libretro` | Rotazione TATE automatica per titoli verticali |
| **PlayStation 1** | `psx` | `swanstation_libretro` | Rendering Vulkan 2x + PGXP |
| **Nintendo 64** | `n64` | `mupen64plus_next_libretro` | GLideN64 Vulkan |
| **Sega Dreamcast / NAOMI** | `dreamcast` | `flycast_libretro` | Supporto TATE SHMUP |
| **Sony PSP** | `psp` | `ppsspp_libretro` | Rendering Vulkan 2x |

### Override Core per Singolo Gioco
Dal **Web Companion (`http://retrolab.local`)** o dal menu opzioni di SpinCade puoi forzare il core per un singolo titolo (es. usare `mame_libretro` invece di `fbneo_libretro` per uno specifico romset) tramite il campo `core_override` (salvato nel catalogo ES-DE).

### Shader CRT & Scanlines
RetroLab OS include preset Slang/GLSL pronti in `/data/config/retroarch/shaders/presets/`:
- **`retrolab-zfast-crt.slangp`** *(Default)*: scanlines nitide e mask CRT leggerissima, zero drop di frame anche su Pi 5 con Run-Ahead attivo.
- **`retrolab-crt-geom.slangp`**: curvatura tubo catodico autentica, halation e fosforo caldo.
- **`retrolab-lcd3x.slangp`**: griglia sub-pixel LCD autentica, applicata automaticamente a `mGBA` e `Beetle WonderSwan`.

---

## 6. Gestione BIOS & Verifica ROMset

Copia i file BIOS in **`\\retrolab\bios`** (oppure `/data/bios/` via SSH o Web Companion).

| Sistema | File BIOS Principali Richiesti |
| :--- | :--- |
| **Neo Geo** | `neogeo.zip` (anche in `/data/roms/neogeo/` — UniBIOS 4.0 supportato) |
| **PlayStation 1 (`swanstation`)** | `scph5500.bin`, `scph5501.bin`, `scph5502.bin` |
| **Sega Dreamcast (`flycast`)** | `dc/dc_boot.bin`, `dc/dc_flash.bin` |
| **PC Engine CD (`mednafen_pce_fast`)** | `syscard3.pce` |
| **Game Boy Advance (`mgba`)** | `gba_bios.bin` *(opzionale, migliora compatibilità)* |

### Verifica ROMset (Arcade MAME / FBNeo)
- Per **FBNeo** utilizza ROMset **Non-Merged** allineati alla versione corrente di FinalBurn Neo (ogni `.zip` contiene tutte le dipendenze necessarie).
- Per **MAME 2003-Plus** utilizza ROMset `0.78+`.
- **Verifica integrità:** dalla sezione **Catalogo & BIOS** del Web Companion puoi controllare la presenza dei file BIOS obbligatori (stato verde/rosso), scansionare le cartelle `/data/roms/<sistema>`, verificare l'orientamento TATE/Landscape e rigenerare `gamelist.xml`.

---

## 7. Commodore 64 (`VICE x64`) Zero-Tastiera

Su un cabinet arcade senza tastiera, RetroLab OS configura automaticamente **`vice_x64_libretro`** con un profilo **Zero-Tastiera** (generato in `/data/config/retroarch/config/VICE x64/VICE x64.opt` e `remaps/VICE x64/VICE x64.rmp`):

| Controllo Plancia P1 | Funzione C64 Assegnata | Scopo |
| :--- | :--- | :--- |
| **Joystick 8-vie** | Direzioni Joystick C64 | Movimento classico |
| **Pulsante 1 (`B`)** | **FIRE** | Azione / sparo principale |
| **Pulsante 2 (`A`)** | **JOYSTICK UP (Salto Dedicato!)** | **Salto istantaneo nei platform (*Giana Sisters*, *Turrican*, *Bubble Bobble*)** |
| **Pulsante 3 (`Y`)** | **`SPACE`** | Granate, smart bomb, pausa, skip intro |
| **Pulsante 4 (`X`)** | **`F1`** | Avvio partita / menu trainer |
| **Pulsante 5 (`L1`)** | **Tastiera Virtuale (`VKBD`)** | Inserimento nome high-score o comandi speciali |
| **Pulsante 6 (`R1`)** | **Warp Mode (`WARP`)** | Accelerazione 1000% per caricamenti `.d64`/`.t64` |
| **`Select + Pulsante 6` (`R2`)** | **Swap Porta Joystick `1 ↔ 2`** | Cambio immediato Porta 1 / Porta 2 (default: Porta 2) |

> Inoltre sono attivi `vice_autoloadwarp = "enabled"` e `vice_autostart_warp = "enabled"`: il caricamento dei floppy/cassette avviene automaticamente alla massima velocità e torna a 50 Hz PAL appena parte il gioco.

---

## 8. Rotazione Automatica TATE & Smart Stay

Quando lanci un gioco verticale (es. *DoDonPachi*, *Galaga*, *Ikaruga*, *Gunpey*):
1. SpinCade verifica l'orientamento del gioco (`portrait` = `90°`, `landscape` = `0°`).
2. Se lo schermo non è già nell'orientamento corretto, invia `rotate(90)` a `rgr-hardware` via WebSocket `/ws`.
3. Il driver stepper **TMC2209 StealthChop** ruota il display con rampa **ease-in / ease-out** silenziosa fino al finecorsa Hall `LOCKED_90°`, quindi disalimenta le bobine (`EN` HIGH) per zero calore e zero ronzio.
4. SpinCade esegue `wlr-randr --output DSI-1 --transform 90` e lancia RetroArch con `--appendconfig /data/config/retroarch/tate_override.cfg` (`video_allow_rotate = "false"`, `video_rotation = "0"`), evitando la doppia rotazione e riempiendo l'intero pannello 3:4 verticale.

### Modalità **Smart Stay**
- **Smart Stay ON (consigliato):** all'uscita da un gioco TATE (`90°`), lo schermo **resta in verticale** e SpinCade adatta automaticamente la propria UI a `480×800`. Se avvii subito un altro shoot-'em-up verticale, parte istantaneamente senza alcuna rotazione meccanica inutile! Torna a `0°` solo quando scegli un gioco orizzontale.
- **Smart Stay OFF:** all'uscita da qualsiasi gioco verticale, il monitor torna automaticamente a `0°` (Landscape).

---

## 9. Temi Personalizzati & Aggiornamenti via GitHub

### Creare & Installare Temi Personalizzati
Vuoi creare il tuo tema SpinCade con sfondi Dual-Orientation, musica BGM, SFX e loghi console personalizzati?  
Leggi la guida completa: **[Guida alla Creazione Temi (`THEME_CREATION_GUIDE.md`)](./THEME_CREATION_GUIDE.md)**.

### Aggiornamenti via GitHub
Per aggiornare **RetroLab OS** e **SpinCade** all'ultima versione rilasciata su GitHub:
```bash
cd ~/RetroLabOS
git pull --ff-only
sudo bash os/retrolab-os/setup-pi.sh
sudo reboot
```
Tutte le tue ROM (`/data/roms`), BIOS (`/data/bios`), salvataggi (`/data/saves`) e temi custom (`/data/themes`) rimangono intatti.

---

*RetroLab OS & SpinCade v0.2.0 — by Davide A. Cusano — RetroLab © 2026*
