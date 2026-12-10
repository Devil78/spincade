# 03 — Specifica Tecnica: RetroLab OS & Demone Hardware (`rgr-hardware`)

> **Versione:** 1.0  
> **Target Hardware:** Raspberry Pi 5 (BCM2712 / RP1, 4GB/8GB RAM) + NVMe SSD PCIe Gen3 + Display DSI Rotante  
> **Target Sviluppo:** Cross-platform Windows 11 / Linux x86_64 tramite `MockDriver` integrato  
> **Obiettivi Non-Funzionali:** Cold Boot `< 10s`, Zero Desktop Bloat, Input Lag `< 1ms` (polling/interrupt hardware), Controllo Meccanico Deterministico e Fail-Safe.

---

## Indice

1. [Architettura di RetroLab OS](#1-architettura-di-retrolab-os)
   - [1.1 Base OS, Storage NVMe e Layout Partizioni](#11-base-os-storage-nvme-e-layout-partizioni)
   - [1.2 Boot Silenzioso e Splash Screen Plymouth (< 10s)](#12-boot-silenzioso-e-splash-screen-plymouth--10s)
   - [1.3 Stack Grafico "Zero Desktop" (Wayland + Rotazione DSI a Caldo)](#13-stack-grafico-zero-desktop-wayland--rotazione-dsi-a-caldo)
   - [1.4 Servizi di Sistema (`systemd`), Rete, Storage e Audio](#14-servizi-di-sistema-systemd-rete-storage-e-audio)
2. [Configurazione Emulatori & Sistemi Inclusi](#2-configurazione-emulatori--sistemi-inclusi)
   - [2.1 Matrice Sistemi e Core Libretro / Standalone](#21-matrice-sistemi-e-core-libretro--standalone)
   - [2.2 Orchestrazione Rotazione Dinamica (SpinCade ↔ Wayland ↔ Emulatore)](#22-orchestrazione-rotazione-dinamica-spincade--wayland--emulatore)
   - [2.3 Sezione Dedicata: Commodore 64 (`VICE x64`) Zero-Tastiera](#23-sezione-dedicata-commodore-64-vice-x64-zero-tastiera)
   - [2.4 Profilo Base `retroarch.cfg` per Bassa Latenza su Pi 5](#24-profilo-base-retroarchcfg-per-bassa-latenza-su-pi-5)
3. [Specifica Dettagliata del Demone `rgr-hardware`](#3-specifica-dettagliata-del-demone-rgr-hardware)
   - [3.1 Architettura Modulare e Driver Intercambiabili (`RealPi5Driver` vs `MockDriver`)](#31-architettura-modulare-e-driver-intercambiabili-realpi5driver-vs-mockdriver)
   - [3.2 Modulo Input (`libgpiod` v2 + `MCP23017` + `uinput`)](#32-modulo-input-libgpiod-v2--mcp23017--uinput)
   - [3.3 Modulo Rotazione Motore (`TMC2209` + 2 Finecorsa)](#33-modulo-rotazione-motore-tmc2209--2-finecorsa)
   - [3.4 Contratto API Locale (WebSocket & IPC)](#34-contratto-api-locale-websocket--ipc)

---

## 1. Architettura di RetroLab OS

**RetroLab OS** è un'immagine Embedded Linux derivata da **Raspberry Pi OS Lite (64-bit, Debian 12 Bookworm)**, spogliata di qualsiasi ambiente desktop (niente X11, niente PIXEL/LXDE/GNOME, niente Display Manager pesanti) e ottimizzata per comportarsi come una console/arcade appliance dedicata.

```mermaid
flowchart TB
    subgraph HW["Hardware Raspberry Pi 5 + Custom Carrier"]
        NVME["NVMe SSD PCIe Gen3"]
        DSI["Display DSI (Rotante 0°/90°)"]
        RP1["RP1 GPIO + I2C-1 (400kHz)"]
        I2S["DAC Audio I2S"]
    end

    subgraph KERNEL["Linux Kernel 6.6+ ARM64"]
        DRM["DRM/KMS + vc4 / v3d (Vulkan)"]
        UINPUT["uinput (/dev/input/js0, js1, spinner)"]
        GPIOD["libgpiod v2 + i2c-dev"]
        PWK["ALSA / PipeWire"]
    end

    subgraph SYSTEMD["systemd User/System Services"]
        HWD["rgr-hardware.service<br/>(Driver Pi5 / IPC WS :8765)"]
        WEB["rgr-web.service<br/>(Admin WebUI :80)"]
        FE["rgr-frontend.service<br/>(labwc + SpinCade Fullscreen)"]
        NET["Avahi (retrolab.local) / Samba / NM / BlueZ"]
    end

    subgraph EMU["Runtime Emulazione"]
        RA["RetroArch (Vulkan + PipeWire)"]
        MAME["MAME Standalone"]
    end

    RP1 --> GPIOD --> HWD
    HWD --> UINPUT
    HWD <-->|"WebSocket ws://127.0.0.1:8765"| FE
    HWD <-->|"WebSocket ws://127.0.0.1:8765"| WEB
    DRM --> FE
    FE -->|"wlr-randr DSI-1"| DRM
    FE -->|"Launch ROM"| RA
    FE -->|"Launch Arcade"| MAME
    UINPUT --> FE
    UINPUT --> RA
    UINPUT --> MAME
    I2S --> PWK
```

### 1.1 Base OS, Storage NVMe e Layout Partizioni

L'esecuzione diretta da **NVMe SSD su PCIe Gen3** elimina il collo di bottiglia delle microSD e riduce drasticamente il rischio di corruzione del filesystem in caso di spegnimento improvviso del cabinet.

| Partizione | Mountpoint | Filesystem | Dimensione | Opzioni Mount (`/etc/fstab`) | Scopo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/dev/nvme0n1p1` | `/boot/firmware` | `vfat` (FAT32) | 512 MB | `defaults,noatime` | Firmware EEPROM, kernel, DTB, `config.txt`, `cmdline.txt` |
| `/dev/nvme0n1p2` | `/` | `ext4` | 16 GB | `defaults,noatime,nodiratime,commit=60` | OS, emulatori, frontend SpinCade, `rgr-hardware` |
| `/dev/nvme0n1p3` | `/data` | `ext4` | Restante | `defaults,noatime,nodiratime,commit=30` | ROMs, BIOS, salvataggi, scraped media, configurazioni utente |

> **Ottimizzazione Memoria:** Nessun file di swap su NVMe (`dphys-swapfile` rimosso). Abilitazione di **`zram-tools`** (compressione LZ4, 25% RAM) per gestire picchi rari di emulazione (es. shader cache Dreamcast/PSP) senza usura SSD.

Struttura directory su `/data`:
```text
/data/
├── roms/           # Esposto via Samba come \\retrolab\roms
├── bios/           # Esposto via Samba come \\retrolab\bios
├── saves/          # Salvataggi SRAM/Memory Card e Save States
├── media/          # Boxart, wheel, snap video per SpinCade
└── config/         # Override persistenti (rgr-hardware.yaml, retroarch overrides)
```

---

### 1.2 Boot Silenzioso e Splash Screen Plymouth (< 10s)

#### Budget Temporale Cold Boot (Target `< 10.0s`)

| Fase | Tempo Stimato | Ottimizzazioni Applicate |
| :--- | :---: | :--- |
| **1. Bootloader EEPROM + PCIe NVMe Init** | `1.6s` | `BOOT_ORDER=0xf416` (NVMe prioritario), `PCIE_PROBE=1`, `boot_delay=0` |
| **2. Kernel Linux + Initramfs (LZ4)** | `1.4s` | Compressione initramfs `lz4` in `/etc/initramfs-tools/initramfs.conf` |
| **3. Plymouth Splash + `systemd` Core** | `2.4s` | Disabilitazione servizi inutili, rete asincrona (no `wait-online`) |
| **4. `rgr-hardware` + `labwc` + SpinCade** | `2.6s` | Avvio parallelo `rgr-hardware` (homing) e compositor Wayland |
| **Totale Cold Boot → Interfaccia Pronta** | **`~8.0s`** | **Margine di sicurezza: ~2.0s sotto il target** |

#### Configurazione `/boot/firmware/config.txt`
```ini
[all]
# Storage NVMe PCIe Gen3
dtparam=pciex1
dtparam=pciex1_gen=3

# Grafica KMS nativa e boot silenzioso
dtoverlay=vc4-kms-v3d
disable_splash=1
boot_delay=0
max_framebuffers=2

# Display DSI (adattare al pannello specifico, es. vc4-kms-dsi-7inch o generico)
dtoverlay=vc4-kms-dsi-generic

# Bus I2C-1 a 400kHz Fast Mode per MCP23017 (Player 1 & Player 2)
dtparam=i2c_arm=on,i2c_arm_baudrate=400000

# Audio I2S DAC integrato nel cabinet (es. MAX98357A / PCM5102A)
dtparam=audio=off
dtoverlay=hifiberry-dac

# Disabilita LED attività superflui se necessario
dtparam=pwr_led_trigger=none
dtparam=act_led_trigger=none
```

#### Configurazione `/boot/firmware/cmdline.txt`
```text
console=tty3 root=PARTUUID=<ROOT_PARTUUID> rootfstype=ext4 fsck.repair=yes rootwait quiet splash loglevel=3 rd.systemd.show_status=auto rd.udev.log_level=3 vt.global_cursor_default=0 logo.nologo plymouth.ignore-serial-consoles
```

#### Tema Plymouth Personalizzato `"RetroLab OS"`
Installato in `/usr/share/plymouth/themes/retrolab/` e attivato tramite `plymouth-set-default-theme -R retrolab`:

- **`retrolab.plymouth`**:
  ```ini
  [Plymouth Theme]
  Name=RetroLab OS
  Description=Console-grade splash screen for RetroLab OS
  ModuleName=script

  [script]
  ImageDir=/usr/share/plymouth/themes/retrolab
  ScriptFile=/usr/share/plymouth/themes/retrolab/retrolab.script
  ```
- **`retrolab.script`**: sfondo `#050508`, logo vettoriale rasterizzato `retrolab-logo.png` centrato con fade-in fluido (60fps) e barra di avanzamento neon minimale in basso. Il passaggio da Plymouth a `labwc` avviene **flicker-free** tramite `plymouth quit --retain-splash` eseguito un istante prima del primo frame di SpinCade.

#### Potatura Servizi `systemd` (Zero Bloat)
```bash
sudo systemctl disable --now \
  systemd-networkd-wait-online.service \
  NetworkManager-wait-online.service \
  apt-daily.timer apt-daily-upgrade.timer \
  triggerhappy.service ModemManager.service \
  avahi-daemon.socket # Avahi avviato asincrono dopo multi-user
```

---

### 1.3 Stack Grafico "Zero Desktop" (Wayland + Rotazione DSI a Caldo)

Per garantire latenza minima, tearing zero e rotazione dinamica del pannello DSI senza riavviare la sessione grafica, RetroLab OS adotta **`labwc`** (micro-compositor `wlroots` stacking, footprint RAM `< 18 MB`) preferendolo a `cage` per due motivi ingegneristici chiave:
1. Supporto completo al protocollo `wlr-output-management-unstable-v1` (necessario per **`wlr-randr`** a caldo).
2. Transizione senza flash nero tra **SpinCade** e gli emulatori (**RetroArch** / **MAME**) mantenendo SpinCade in background mentre l'emulatore gira in fullscreen esclusivo.

> *Nota:* `cage` resta supportato come profilo alternativo ultra-minimale in caso di singolo processo monolitico (`cage -s -- spincade`).

#### Configurazione `labwc` (`/home/retrolab/.config/labwc/`)

- **`environment`**:
  ```ini
  XDG_CURRENT_DESKTOP=wlroots
  SDL_VIDEODRIVER=wayland
  QT_QPA_PLATFORM=wayland
  MOZ_ENABLE_WAYLAND=1
  WLR_NO_HARDWARE_CURSORS=1
  ```
- **`rc.xml`** (nessuna decorazione finestra, cursore nascosto, fullscreen forzato):
  ```xml
  <?xml version="1.0"?>
  <labwc_config>
    <core>
      <decoration>server</decoration>
    </core>
    <windowRules>
      <windowRule identifier="*">
        <action name="ToggleFullscreen" />
      </windowRule>
    </windowRules>
  </labwc_config>
  ```
- **`autostart`**:
  ```bash
  # Nasconde il puntatore del mouse di sistema (lo spinner usa evdev diretto negli emulatori)
  seat - cursor hide &
  # Avvia SpinCade in fullscreen kiosk
  exec /opt/retrolab/spincade/spincade --fullscreen --ws-url ws://127.0.0.1:8765/ws
  ```

#### Rotazione Display DSI a Caldo (`wlr-randr`)
Al termine (o all'inizio sincronizzato) della rotazione fisica del monitor da parte di `rgr-hardware`, il frontend esegue:

```bash
# Orientamento Orizzontale (0°)
wlr-randr --output DSI-1 --transform normal

# Orientamento Verticale Standard TATE (90° antiorario)
wlr-randr --output DSI-1 --transform 90

# Orientamento Verticale Invertito (270° / 90° orario)
wlr-randr --output DSI-1 --transform 270
```
La trasformazione avviene in `< 16ms` (1 singolo frame VSync) direttamente nel pipeline DRM/KMS del VideoCore VII senza perdita del contesto OpenGL/Vulkan.

---

### 1.4 Servizi di Sistema (`systemd`), Rete, Storage e Audio

#### Unit File Core di RetroLab OS

**1. `/etc/systemd/system/rgr-hardware.service`**
```ini
[Unit]
Description=RetroLab Hardware Daemon (GPIO, MCP23017, uinput, TMC2209)
After=local-fs.target systemd-udev-settle.service
Before=rgr-frontend.service rgr-web.service

[Service]
Type=notify
User=root
ExecStart=/opt/retrolab/venv/bin/python -m rgr_hardware --config /data/config/rgr-hardware.yaml
Restart=always
RestartSec=1
CPUSchedulingPolicy=rr
CPUSchedulingPriority=50
IOSchedulingClass=realtime
Nice=-10
WatchdogSec=10

[Install]
WantedBy=multi-user.target
```

**2. `/etc/systemd/system/rgr-frontend.service`**
```ini
[Unit]
Description=RetroLab Wayland Kiosk & SpinCade Frontend
After=rgr-hardware.service systemd-user-sessions.service plymouth-quit-wait.service
Wants=rgr-hardware.service pipewire.service

[Service]
Type=simple
User=retrolab
PAMName=login
TTYPath=/dev/tty1
StandardInput=tty
StandardOutput=journal
Environment=XDG_RUNTIME_DIR=/run/user/1000
Environment=WLR_LIBINPUT_NO_DEVICES=1
ExecStartPre=/usr/bin/plymouth quit --retain-splash
ExecStart=/usr/bin/labwc -C /home/retrolab/.config/labwc
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

**3. `/etc/systemd/system/rgr-web.service`**
```ini
[Unit]
Description=RetroLab Web Management & ROM Uploader
After=network.target rgr-hardware.service

[Service]
Type=simple
User=retrolab
WorkingDirectory=/opt/retrolab/rgr-web
ExecStart=/opt/retrolab/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8080
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```
*(Un reverse proxy `caddy` o `nginx` minimale espone la porta `80` verso `127.0.0.1:8080` così da accedere semplicemente tramite `http://retrolab.local`.)*

#### Rete, Discovery e Condivisione File
- **Hostname & Avahi mDNS (`retrolab.local`):**
  - `/etc/hostname` = `retrolab`
  - `/etc/avahi/services/retrolab.service` annuncia sia `_http._tcp` (porta 80) sia `_smb._tcp` (porta 445) per scoperta immediata da Windows, macOS e smartphone.
- **Samba (`\\retrolab\roms` e `\\retrolab\bios`):**
  ```ini
  [global]
  workgroup = WORKGROUP
  netbios name = RETROLAB
  server string = RetroLab OS Storage
  map to guest = Bad User
  min protocol = SMB2
  socket options = TCP_NODELAY IPTOS_LOWDELAY

  [roms]
  path = /data/roms
  browseable = yes
  read only = no
  guest ok = yes
  force user = retrolab
  create mask = 0664
  directory mask = 0775

  [bios]
  path = /data/bios
  browseable = yes
  read only = no
  guest ok = yes
  force user = retrolab
  ```
- **NetworkManager (Wi-Fi):** gestito via D-Bus / `nmcli` direttamente da SpinCade e `rgr-web` (scansione SSID, connessione WPA2/WPA3, modalità fallback Hotspot `RetroLab-Setup` se nessuna rete nota è raggiungibile).
- **BlueZ (Bluetooth):** servizio `bluetooth.service` con auto-reconnect per gamepad wireless (8BitDo, Xbox, DualSense) e profilo A2DP per cuffie Bluetooth.
- **PipeWire Minimale (Audio I2S + Bluetooth):**
  - Pacchetti: `pipewire`, `pipewire-alsa`, `pipewire-pulse`, `wireplumber`, `libspa-0.2-bluetooth`.
  - Quantum configurato a `256/48000` (~5.3ms buffer) in `/etc/pipewire/pipewire.conf.d/10-lowlatency.conf`.
  - Policy `wireplumber`: uscita di default su DAC I2S interno; alla connessione di una cuffia Bluetooth A2DP, routing automatico sullo sink BT; alla disconnessione, ritorno immediato agli speaker I2S del cabinet.

---

## 2. Configurazione Emulatori & Sistemi Inclusi

### 2.1 Matrice Sistemi e Core Libretro / Standalone

Tutti i sistemi sono lanciati con pipeline **Vulkan** (VideoCore VII su Pi 5) e configurati con override per-core in `/data/config/retroarch/config/<CoreName>/`.

| Sistema | Cartella ROM | Motore / Core Primario | Core Alternativo | Orientamento Nativo | Note Specifiche |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **Arcade (Vertical & Horizontal)** | `arcade` / `mame` | **MAME Standalone** / `mame_libretro` | `fbneo_libretro` | **Auto (`0°`/`90°`/`270°`)** | Lettura rotazione da `mame.xml` / DB SpinCade; supporto nativo Spinner (`dial`) |
| **Arcade (CPS1/2/3, Cave, etc.)** | `fbneo` | `fbneo_libretro` | `mame_libretro` | **Auto (`0°`/`90°`/`270°`)** | Run-Ahead 1-2 frame, latenza minima |
| **Neo Geo (MVS/AES)** | `neogeo` | `fbneo_libretro` | `geolith_libretro` | `0°` | BIOS `neogeo.zip` (UniBIOS 4.0 supportato) |
| **NES / Famicom** | `nes` | `fceumm_libretro` | `mesen_libretro` | `0°` | Run-Ahead 1 frame |
| **SNES / Super Famicom** | `snes` | `snes9x_libretro` | `bsnes_libretro` | `0°` | Run-Ahead 1-2 frame |
| **Sega Mega Drive / Genesis** | `megadrive` | `genesis_plus_gx_libretro` | `picodrive_libretro` | `0°` | 6-button pad attivo di default |
| **PC Engine / TurboGrafx-16** | `pcengine` | `mednafen_pce_fast_libretro` | — | `0°` | Supporto CD-ROM (`syscard3.pce`) |
| **Game Boy / Color** | `gb` / `gbc` | `gambatte_libretro` | `sameboy_libretro` | `0°` | Palette LCD autentiche + integer scale |
| **Game Boy Advance** | `gba` | `mgba_libretro` | — | `0°` | Color correction LCD |
| **WonderSwan / Color** | `wonderswan` | `mednafen_wswan_libretro` | — | **Auto (`0°`/`90°`)** | Rotazione automatica 90° per titoli verticali (es. *Gunpey*, *Judgement Silversword*) |
| **PlayStation 1** | `psx` | `swanstation_libretro` | `pcsx_rearmed_libretro` | `0°` | Rendering Vulkan 2x/3x interno, PGXP attivo |
| **Nintendo 64** | `n64` | `mupen64plus_next_libretro` | — | `0°` | Plugin GLideN64 / ParaLLEl-RDP |
| **Sega Dreamcast** | `dreamcast` | `flycast_libretro` | — | `0°` (alcuni SHMUP `90°`) | Supporto NAOMI/Atomiswave TATE |
| **Sony PSP** | `psp` | `ppsspp_libretro` | — | `0°` | Rendering Vulkan 2x |
| **Commodore 64** | `c64` | **`vice_x64_libretro`** | `vice_x64sc_libretro` | `0°` | **Profilo Zero-Tastiera dedicato (Sez. 2.3)** |

---

### 2.2 Orchestrazione Rotazione Dinamica (SpinCade ↔ Wayland ↔ Emulatore)

Quando l'utente seleziona un gioco verticale (es. *DoDonPachi*, *Galaga*, *Ikaruga* TATE o *Gunpey* su WonderSwan):

1. **Lookup Metadati:** SpinCade legge il campo `orientation` (`0`, `90`, `270`) del titolo dal proprio database (estratto da `mame.xml` / `fbneo.dat` / `gamelist.xml`).
2. **Comando Hardware:** Se `orientation != current_angle`, SpinCade invia `rotate(angle)` a `rgr-hardware` via WebSocket e mostra un overlay di transizione fluido.
3. **Trasformazione Display:** Appena `rgr-hardware` emette `rotation_complete` con il campo `wayland_transform` (`"normal"`, `"90"`, `"270"`), SpinCade esegue `wlr-randr --output DSI-1 --transform <val>`.
4. **Lancio Emulatore senza Doppia Rotazione:**
   - Poiché il compositor Wayland ha **già ruotato fisicamente e logicamente** il display DSI-1 in portrait (`H > W`), l'emulatore **non deve ri-ruotare il framebuffer**:
     - **RetroArch:** avvio con appendconfig `--appendconfig /data/config/retroarch/tate_override.cfg`:
       ```ini
       video_allow_rotate = "false"
       video_rotation = "0"
       aspect_ratio_index = "22" # Core provided (3:4 verticale pieno schermo!)
       ```
     - **MAME Standalone:** flag `-norotate -autoror` disattivato (`-norotate` + `-keepaspect`), così MAME disegna il gioco 3:4 a piena risoluzione nativa sul pannello ruotato senza bande nere laterali.
5. **Ritorno a SpinCade:** Alla chiusura dell'emulatore, SpinCade mantiene l'orientamento corrente (se supporta UI adattiva verticale/orizzontale) oppure ruota automaticamente a `0°` secondo preferenza utente.

---

### 2.3 Sezione Dedicata: Commodore 64 (`VICE x64`) Zero-Tastiera

Su un cabinet arcade senza tastiera fisica, il **Commodore 64** presenta tre ostacoli storici: il salto affidato a "Joystick Su" (scomodo nei platform), l'uso frequente di `SPACE`/`F1`, il caricamento lento dei dischi e la scelta tra Porta Joystick 1 e Porta 2.

RetroLab OS risolve integralmente tutti questi aspetti con una configurazione **zero-tastiera deterministica** sul core **`vice_x64_libretro`**.

#### Mappatura Obbligatoria Plancia Arcade → Commodore 64

| Controllo Plancia P1 | RetroPad ID (`uinput`) | Funzione C64 Assegnata | Scopo d'Uso |
| :--- | :--- | :--- | :--- |
| **Joystick 8-vie** | `D-Pad Up/Down/Left/Right` | Direzioni Joystick C64 | Movimento classico 8 direzioni |
| **Pulsante 1** | `RetroPad B` (South) | **FIRE** | Azione / Sparo principale |
| **Pulsante 2** | **`RetroPad A` (East)** | **JOYSTICK UP (Salto Dedicato!)** | **Salto istantaneo nei platform (es. *Turrican*, *Giana Sisters*, *Bubble Bobble*)** |
| **Pulsante 3** | `RetroPad Y` (West) | **`SPACE`** | Granate, smart bomb, pausa, skip intro |
| **Pulsante 4** | `RetroPad X` (North) | **`F1`** | Start partita / selezione opzioni nei trainer |
| **Pulsante 5** | `RetroPad L1` | **Tastiera Virtuale (`VKBD`)** | Toggle overlay tastiera C64 per high-score o comandi speciali |
| **Pulsante 6** | `RetroPad R1` | **Warp Mode (`WARP`)** | Accelerazione 1000% per caricamenti istantanei `.d64`/`.t64` |
| **Combo `Select + Pulsante 6`** | `Select + R1` (o `Hotkey + R1`) | **Swap Porta Joystick 1 ↔ 2** | Cambio immediato tra Port 1 e Port 2 con notifica OSD |
| **Select + Start** | `Hotkey + Start` | Uscita a SpinCade | Chiusura pulita emulatore |

#### File Core Options: `/data/config/retroarch/config/VICE x64/VICE x64.opt`
```ini
# Modello PAL europeo (50Hz, compatibilità massima con libreria giochi C64)
vice_c64_model = "C64 PAL auto"
vice_sid_model = "6581"
vice_audio_options_display = "enabled"

# Caricamento rapido automatico + True Drive Emulation con Warp automatico al load
vice_autoloadwarp = "enabled"
vice_drive_true_emulation = "enabled"
vice_autostart_warp = "enabled"

# Porta Joystick di default (Port 2 è usata dall'~80% dei giochi)
vice_joyport = "2"
vice_joyport_type = "1"

# === MAPPATURA OBBLIGATORIA ZERO-TASTIERA ===
# Pulsante 2 (RetroPad A) = JUMP (Joystick UP dedicato!)
# Pulsante 1 (RetroPad B) = FIRE
vice_retropad_options = "jump"

# Mappatura tasti dedicati tramite RetroPad Mapper interno di VICE
vice_mapper_b = "---"
vice_mapper_a = "---"
vice_mapper_y = "RETROK_SPACE"
vice_mapper_x = "RETROK_F1"
vice_mapper_l = "TOGGLE_VKBD"
vice_mapper_r = "WARP_MODE"

# Combo / Tasto dedicato Swap Porta 1/2 (gestito anche via remap Hotkey/Select+R1)
vice_mapper_l2 = "SWITCH_JOYPORT"
vice_mapper_select = "TOGGLE_STATUSBAR"
vice_mapper_start = "RETROK_RETURN"

# Tastiera Virtuale leggibile su schermo DSI
vice_vkbd_theme = "auto"
vice_vkbd_transparency = "25%"
vice_vkbd_dimming = "50%"
```

#### Gestione Combo `Select + Pulsante 6` → `SWITCH_JOYPORT`
Poiché il core VICE mappa nativamente `SWITCH_JOYPORT` su un singolo input logico (es. `RetroPad L2` o un tasto dedicato), il demone **`rgr-hardware`** (o lo strato remap dedicato C64) implementa la combo hardware pulita:
- Quando `Select` è tenuto premuto e viene premuto `Pulsante 6 (R1)`, **`rgr-hardware`** emette l'evento virtuale `BTN_TL2` (`RetroPad L2`) anziché `R1` (sopprimendo `WARP_MODE` per quel ciclo).
- VICE intercetta `vice_mapper_l2 = "SWITCH_JOYPORT"`, inverte immediatamente **Porta 1 ↔ Porta 2** e mostra la statusbar OSD (`J1` / `J2`) per conferma visiva immediata.

#### File Remap Esplicito: `/data/config/retroarch/config/remaps/VICE x64/VICE x64.rmp`
```ini
input_libretro_device_p1 = "1"
input_player1_analog_dpad_mode = "0"
# Garantisce che nessun remap globale sovrascriva A=Jump, B=Fire, Y=Space, X=F1, L=VKBD, R=Warp, L2=PortSwap
input_player1_btn_b = "0"
input_player1_btn_a = "8"
input_player1_btn_y = "1"
input_player1_btn_x = "9"
input_player1_btn_l = "10"
input_player1_btn_r = "11"
input_player1_btn_l2 = "12"
```

---

### 2.4 Profilo Base `retroarch.cfg` per Bassa Latenza su Pi 5

```ini
# Video & Audio Pipeline
video_driver = "vulkan"
video_vsync = "true"
video_max_swapchain_images = "2"
video_hard_sync = "true"
audio_driver = "pipewire"
audio_latency = "16"

# Input & Hotplug
input_driver = "udev"
input_joypad_driver = "udev"
input_autodetect_enable = "true"
input_poll_type_behavior = "2" # Late polling per minima latenza

# Run-Ahead (abilitato selettivamente sui core 8/16-bit via override)
run_ahead_enabled = "false"
run_ahead_secondary_instance = "true"

# Mouse / Spinner per giochi Arcade Dial
input_player1_mouse_index = "0"
```

---

## 3. Specifica Dettagliata del Demone `rgr-hardware`

`rgr-hardware` è il singolo proprietario (Single Source of Truth) di tutto l'hardware fisico del cabinet: input arcade, hot-plug Player 2, spinner ottico e meccanismo di rotazione motorizzato.

### 3.1 Architettura Modulare e Driver Intercambiabili (`RealPi5Driver` vs `MockDriver`)

Il demone è scritto in **Python 3.11+ (`asyncio`)** con un modulo worker ad alta precisione (C-extension / thread real-time `SCHED_FIFO` per la generazione dei treni di impulsi `STEP` del TMC2209 e lettura quadratura dello spinner), progettato attorno a un'interfaccia astratta `HardwareDriver`.

```text
rgr_hardware/
├── main.py                  # Entrypoint, CLI (--mock / --config), watchdog systemd
├── config.py                # Schema Pydantic per /data/config/rgr-hardware.yaml
├── drivers/
│   ├── base.py              # ABC HardwareDriver (contratto unico)
│   ├── real_pi5.py          # Implementazione Linux ARM64 (libgpiod v2, smbus2, uinput)
│   └── mock_driver.py       # Implementazione cross-platform Windows/macOS/Linux
├── input/
│   ├── mapper.py            # Debounce eager-press, combo Select+P6, gestione hot-plug P2
│   └── uinput_manager.py    # Creazione/distruzione dinamica js0, js1, optical-spinner
├── motor/
│   ├── trajectory.py        # Generatore profili S-curve / ease-in-out
│   └── state_machine.py     # FSM rotazione, homing, timeout fail-safe
└── ipc/
    ├── ws_server.py         # Server WebSocket ws://127.0.0.1:8765/ws
    └── unix_socket.py       # Socket opzionale /run/rgr-hardware/ipc.sock (Linux)
```

#### Contratto Astratto `HardwareDriver`
```python
from abc import ABC, abstractmethod
from typing import Callable

class HardwareDriver(ABC):
    @abstractmethod
    async def start(self) -> None: ...

    @abstractmethod
    async def stop(self) -> None: ...

    @abstractmethod
    def read_p1_bitmask(self) -> int: ...

    @abstractmethod
    def read_p2_bitmask(self) -> int: ...

    @abstractmethod
    def is_p2_present(self) -> bool: ...

    @abstractmethod
    def read_endstops(self) -> tuple[bool, bool]:
        """Ritorna (at_horizontal_0, at_vertical_90)."""

    @abstractmethod
    async def move_stepper(
        self,
        direction: int,
        steps: int,
        max_freq_hz: float,
        stop_condition: Callable[[], bool],
        on_progress: Callable[[float, str], None],
    ) -> bool: ...

    @abstractmethod
    def set_motor_enable(self, enabled: bool) -> None: ...
```

#### Funzionamento del `MockDriver` su Windows (Zero-Friction Dev)
Avviando il demone su Windows con:
```powershell
python -m rgr_hardware --mock --ws-port 8765
```
- **Nessuna dipendenza Linux:** `gpiod`, `smbus2` e `evdev/uinput` non vengono importati.
- **Simulazione Fisica Motore:** `move_stepper()` simula realisticamente la curva S-curve (durata predefinita `2.0s`), emettendo gli stessi eventi `rotation_progress` (`0.0 → 1.0`) e aggiornando gli endstop virtuali.
- **Simulazione Input & Hot-Plug:** Accetta comandi `mock_inject` via WebSocket (o console interattiva) per simulare pressioni P1, collegamento/scollegamento a caldo del cavo DB15 P2 (`p2_connected`), rotazioni dello spinner e **fault injection** (es. simulazione mancato intervento finecorsa per testare gli alert su SpinCade e `rgr-web`).

---

### 3.2 Modulo Input (`libgpiod` v2 + `MCP23017` + `uinput`)

#### Assegnazione Bus I2C e Pin GPIO (Raspberry Pi 5 — RP1)

| Periferica | Interfaccia | Indirizzo / Pin BCM | Note Tecniche |
| :--- | :--- | :--- | :--- |
| **Player 1 Expander** | I2C-1 (`MCP23017`) | `0x20` + `GPIO 17` (`INT_P1`) | 16 I/O con pull-up interni 100kΩ (`GPPU=0xFFFF`), lettura su interrupt + fallback 1kHz |
| **Player 2 DB15 Expander** | I2C-1 (`MCP23017`) | `0x21` + `GPIO 27` (`INT_P2`) | 16 I/O con pull-up interni; letto solo quando `P2_DETECT == LOW` |
| **Pin Rilevamento P2** | GPIO (`libgpiod` v2) | `GPIO 22` (`P2_DETECT`) | Pull-up interno; pin DB15 dedicato cortocircuitato a GND nel connettore P2 |
| **Spinner Ottico** | GPIO (`libgpiod` v2) | `GPIO 5` (`ENC_A`), `GPIO 6` (`ENC_B`) | Edge-detection hardware su entrambi i fronti (decodifica 4x quadratura) |
| **TMC2209 Stepper** | GPIO (`libgpiod` v2) | `GPIO 12` (`STEP`), `GPIO 13` (`DIR`), `GPIO 16` (`EN`) | `EN` active-low (`HIGH` = driver spento) |
| **Finecorsa Rotazione** | GPIO (`libgpiod` v2) | `GPIO 23` (`ENDSTOP_H`), `GPIO 24` (`ENDSTOP_V`) | Contatto **NC (Normally Closed)** verso GND per sicurezza fail-safe |

#### Algoritmo Debounce "Eager-Press" (Input Lag < 1ms)
Per i controlli arcade non si usa un ritardo di conferma sul fronte di pressione:
- **Fronte di pressione (0 → 1):** propagato **immediatamente** a `uinput` (latenza `< 0.5ms`), attivando una finestra di lockout di `8ms` contro i rimbalzi meccanici dei microswitch Sanwa/Seimitsu.
- **Fronte di rilascio (1 → 0):** confermato dopo `6ms` di stabilità, garantendo zero doppi-click accidentali.

#### Esposizione Dispositivi Virtuali `uinput` + Regole `udev`
Il demone crea dispositivi virtuali con Vendor/Product ID univoci (`VID=0x1209`, `PID=0x5247`), fissati in modo deterministico tramite `/etc/udev/rules.d/99-retrolab-input.rules`:

1. **Player 1 (`RetroLab P1 Arcade`)** — sempre attivo all'avvio:
   - Mappato su `/dev/input/js0` e `/dev/input/by-id/retrolab-p1`.
   - Assi `ABS_X` / `ABS_Y` (o `ABS_HAT0X`/`Y`) + pulsanti `BTN_SOUTH` (P1), `BTN_EAST` (P2), `BTN_WEST` (P3), `BTN_NORTH` (P4), `BTN_TL` (P5), `BTN_TR` (P6), `BTN_SELECT`, `BTN_START`, `BTN_TL2` (combo virtuale `Select+P6` per C64 Swap Port).
2. **Player 2 DB15 Hot-Plug (`RetroLab P2 DB15`)** — creato/distrutto a caldo:
   - **Collegamento (`P2_DETECT` LOW stabile per 50ms):** `rgr-hardware` inizializza l'`MCP23017 @ 0x21`, registra il dispositivo `uinput` (mappato su `/dev/input/js1`) ed emette l'evento WebSocket `p2_connected: true`. RetroArch e SpinCade riconoscono immediatamente il Giocatore 2.
   - **Scollegamento (`P2_DETECT` HIGH stabile per 50ms):** azzera tutti gli stati dei pulsanti (anti-stuck), chiude il file descriptor `uinput` rimuovendo `/dev/input/js1` dal kernel ed emette `p2_connected: false`.
3. **Spinner Ottico (`RetroLab Optical Spinner`)**:
   - Decodifica in quadratura 4x tramite Lookup Table (LUT 16 stati) su eventi `libgpiod` v2 (`EDGE_BOTH`), immune a jitter direzionale.
   - Esposto come dispositivo puntatore virtuale `uinput` con `EV_REL` + `REL_X` (accumulatore inviato a 250Hz o per delta non nullo) con divisore di sensibilità configurabile live (`spinner_divider`, default `1`).

---

### 3.3 Modulo Rotazione Motore (`TMC2209` + 2 Finecorsa)

#### Cinematica Sicura e Gestione Angoli `0°`, `90°`, `270°`
Per evitare l'attorcigliamento del flat cable DSI e dei cavi di alimentazione:
- La meccanica compie una corsa fisica rigorosamente delimitata tra **0° (`ENDSTOP_H`)** e **90° (`ENDSTOP_V`)**.
- I 3 target logici richiesti via API sono risolti come segue:
  - `rotate(0)` → Posizione fisica **`0°` (`ENDSTOP_H`)** + `wlr-randr --transform normal`.
  - `rotate(90)` → Posizione fisica **`90°` (`ENDSTOP_V`)** + `wlr-randr --transform 90`.
  - `rotate(270)` → Posizione fisica **`90°` (`ENDSTOP_V`)** + `wlr-randr --transform 270` (se il display è già fisicamente a 90°, la rotazione avviene in `0ms` solo via Wayland!).

> *Nota:* Se la meccanica viene aggiornata in futuro con corsa fisica a 180°/270° (3 finecorsa), è sufficiente modificare il parametro `mechanical_travel_deg` in `rgr-hardware.yaml` senza cambiare il contratto API.

#### Profilo di Accelerazione S-Curve (*Ease-in / Ease-out*)
Per eliminare strappi meccanici, vibrazioni sul pannello DSI e rumore risonante, la frequenza degli impulsi `STEP` al TMC2209 (configurato in **StealthChop2**, microstepping **1/16**) segue una curva cosinusoidale di accelerazione/decelerazione:

$$f(t) = f_{\min} + \frac{f_{\max} - f_{\min}}{2} \cdot \left(1 - \cos\left(\pi \cdot \frac{t}{T_{\text{accel}}}\right)\right)$$

- **Fase 1 — Ease-In (25% della corsa):** salita morbida da $f_{\min} = 150\text{ Hz}$ a $f_{\max} = 2400\text{ Hz}$.
- **Fase 2 — Cruise (50% della corsa):** velocità costante silenziosa $f_{\max}$.
- **Fase 3 — Ease-Out (25% della corsa):** decelerazione progressiva fino a $f_{\text{approach}} = 200\text{ Hz}$ negli ultimi gradi fino al contatto morbido sul finecorsa target.
- **Settling & Power-Off:** raggiunto il finecorsa, il motore resta energizzato per **`300ms`** per smorzare eventuali micro-oscillazioni, quindi il pin **`EN` viene portato a `HIGH`** (corrente azzerata, motore freddo a temperatura ambiente, zero ronzio).

#### Macchina a Stati Finiti (FSM) e Protezioni Fail-Safe

```mermaid
stateDiagram-v2
    [*] --> UNHOMED
    UNHOMED --> HOMING : boot / home()
    HOMING --> IDLE_H : ENDSTOP_H attivo
    HOMING --> FAULT : Timeout Homing

    IDLE_H --> MOVING_TO_V : rotate(90|270)
    MOVING_TO_V --> IDLE_V : ENDSTOP_V attivo -> EN=HIGH
    MOVING_TO_V --> FAULT : Timeout / Ostacolo

    IDLE_V --> MOVING_TO_H : rotate(0)
    MOVING_TO_H --> IDLE_H : ENDSTOP_H attivo -> EN=HIGH
    MOVING_TO_H --> FAULT : Timeout / Ostacolo

    FAULT --> HOMING : clear_fault() + home()
```

**Sicurezze Hardware & Software Obbligatorie:**
1. **Finecorsa NC (Normally Closed):** in stato di riposo il circuito è chiuso verso GND (`LOW`). Quando il finecorsa è premuto (o se un cavo si scollega/spezza!) il segnale va a `HIGH` → il motore si ferma immediatamente anziché schiantarsi contro il telaio.
2. **Timeout di Movimento (`MAX_ROTATION_TIMEOUT_MS = 6000`):** se il finecorsa di destinazione non scatta entro il tempo massimo (o entro `1.25 × nominal_steps`), il demone interrompe gli impulsi, imposta `EN = HIGH`, entra in stato `FAULT` (`ENDSTOP_TIMEOUT`) e notifica SpinCade e `rgr-web`.
3. **Coerenza Finecorsa:** se entrambi `ENDSTOP_H` e `ENDSTOP_V` risultano attivi contemporaneamente (es. cablaggio finecorsa scollegato), il motore viene bloccato prima ancora di energizzare `EN` (`FAULT: BOTH_ENDSTOPS_TRIGGERED`).
4. **Homing Sicuro al Boot:** all'avvio del demone, se il monitor è già su `ENDSTOP_H` o `ENDSTOP_V`, viene semplicemente registrato lo stato corrente senza alcun movimento; se si trova in una posizione intermedia (es. blackout durante una rotazione), esegue un rientro lento (`f_homing = 400 Hz`) verso `ENDSTOP_H`.

---

### 3.4 Contratto API Locale (WebSocket & IPC)

- **Endpoint Primario (Linux Pi 5 & Windows Mock):** `ws://127.0.0.1:8765/ws`
- **Endpoint Secondario (opzionale Linux CLI `rgrctl`):** Unix Domain Socket `/run/rgr-hardware/ipc.sock` (stesso schema JSON newline-delimited).
- **Formato Messaggi:** JSON UTF-8 con campi `type`, `id` (opzionale per correlare request/response), `ts` (Unix timestamp in millisecondi) e `payload`.

#### 1. Comandi (Client → `rgr-hardware`)

##### `rotate` — Ruota lo schermo a `0°`, `90°` o `270°`
```json
{
  "type": "cmd.rotate",
  "id": "req-101",
  "payload": {
    "angle": 90,
    "force": false
  }
}
```
*Risposta immediata (ACK):*
```json
{
  "type": "resp.rotate",
  "id": "req-101",
  "ok": true,
  "payload": {
    "accepted": true,
    "already_at_target": false,
    "estimated_ms": 2100
  }
}
```

##### `get_status` — Snapshot completo stato hardware
```json
{
  "type": "cmd.get_status",
  "id": "req-102",
  "payload": {}
}
```
*Risposta:*
```json
{
  "type": "resp.get_status",
  "id": "req-102",
  "ok": true,
  "payload": {
    "driver": "real_pi5",
    "fsm_state": "IDLE_H",
    "logical_angle": 0,
    "physical_angle": 0,
    "wayland_transform": "normal",
    "motor_enabled": false,
    "endstops": { "horizontal_0": true, "vertical_90": false },
    "p2_connected": false,
    "spinner_divider": 1,
    "soc_temp_c": 46.2,
    "fault": null
  }
}
```

##### Altri Comandi di Controllo & Diagnostica
| Comando (`type`) | Payload | Descrizione |
| :--- | :--- | :--- |
| `cmd.home` | `{}` | Avvia homing sicuro verso `0°` (anche per ripristino da `FAULT`) |
| `cmd.emergency_stop` | `{}` | Arresto immediato motore (`EN = HIGH`), transizione a `FAULT` |
| `cmd.subscribe` | `{"topics": ["rotation_progress", "p2_connected", "input_state"]}` | Sottoscrizione selettiva agli stream (es. `input_state` attivo solo in diagnostica/menu per zero overhead in gioco) |
| `cmd.set_spinner` | `{"divider": 2}` | Regola live la sensibilità dello spinner ottico |
| `cmd.mock_inject` | `{"target": "p2_detect", "value": true}` | **Solo `MockDriver`:** inietta eventi P1, P2, spinner o fault di rotazione |

#### 2. Stream Eventi Live (`rgr-hardware` → Client Sottoscritti)

##### `event.rotation_progress` (emesso a 20 Hz durante il moto + evento finale a `1.0`)
```json
{
  "type": "event.rotation_progress",
  "ts": 1733762025410,
  "payload": {
    "from_angle": 0,
    "to_angle": 90,
    "progress": 0.65,
    "phase": "cruise",
    "fsm_state": "MOVING_TO_V",
    "completed": false,
    "wayland_transform": "normal"
  }
}
```
*(Al completamento: `"progress": 1.0`, `"phase": "done"`, `"completed": true`, `"wayland_transform": "90"` — segnale che istruisce SpinCade a invocare `wlr-randr`.)*

##### `event.p2_connected` (emesso su variazione hot-plug DB15)
```json
{
  "type": "event.p2_connected",
  "ts": 1733762030120,
  "payload": {
    "connected": true,
    "device_path": "/dev/input/js1",
    "device_name": "RetroLab P2 DB15"
  }
}
```

##### `event.input_state` (stream on-change per diagnostica `rgr-web` / test plancia)
```json
{
  "type": "event.input_state",
  "ts": 1733762035890,
  "payload": {
    "p1": {
      "up": false, "down": false, "left": false, "right": true,
      "b1": true, "b2": false, "b3": false, "b4": false, "b5": false, "b6": false,
      "select": false, "start": false
    },
    "p2": null,
    "spinner_delta": 14
  }
}
```

##### `event.hardware_fault` (emesso immediatamente in caso di errore critico)
```json
{
  "type": "event.hardware_fault",
  "ts": 1733762041000,
  "payload": {
    "code": "ENDSTOP_TIMEOUT",
    "message": "Finecorsa verticale (90°) non raggiunto entro 6000ms. Motore disalimentato.",
    "recoverable": true
  }
}
```
