<p align="center">
  <img src="screenshots/spincade-icon.png" width="120" alt="SpinCade Logo" />
</p>

# SpinCade v1.5.0-alpha — Manuale Utente Completo (IT)
**RetroLabOS (Linux x64 / Raspberry Pi 5) & Windows Desktop**  
*by Davide A. Cusano — RetroLab © 2026*

---

## 1. Panoramica & Carosello Sistemi (41 Piattaforme)

![Carosello Sistemi SpinCade](screenshots/01_carousel.png)

**SpinCade** è un frontend arcade a 60 FPS progettato per cabinati, mini-PC (come **Intel N100**), **Raspberry Pi 5** e **PC Windows**, completamente navigabile da gamepad senza bisogno di tastiera.

### 41 Sistemi Supportati
- **Arcade & 3D SEGA:** Arcade (FBNeo / MAME), Neo Geo AES/MVS, Daphne/Singe, **SEGA Model 1**, **SEGA Model 2**, **SEGA Model 3** *(motore nativo **Keisho** 60 FPS GPU + Supermodel/MAME alternativi)*, **SEGA Naomi / Atomiswave**.
- **Console Nintendo:** NES, SNES, Nintendo 64, **GameCube** *(Dolphin, lingua italiana)*, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, **Nintendo 3DS**.
- **Console SEGA:** Master System, Mega Drive / Genesis, SEGA CD, SEGA 32X, Game Gear, SEGA Saturn, Dreamcast *(Flycast `.chd`, lingua italiana)*.
- **Console Sony & Altre:** PlayStation 1, **PlayStation 2**, PSP, PC Engine / TurboGrafx-16, **3DO**, Atari 2600, Atari 7800, Atari Lynx, ColecoVision, Intellivision, WonderSwan, Neo Geo Pocket Color.
- **Home Computer & Indie:** Commodore 64, Amiga, MSX, **DOS**, **ZX Spectrum**, **PICO-8**, **OpenBOR**, ScummVM.

---

## 2. Lista Giochi, Anteprime Video & Cambio Emulatore

![Lista Giochi SpinCade](screenshots/02_gamelist.png)

Ogni piattaforma mostra la lista giochi con copertina, logo wheel, descrizione, valutazione e **anteprima video MP4** (che si silenzia e si arresta automaticamente all'avvio del gioco).

### Comandi Principali (Gamepad & Tastiera)

| Azione | Gamepad (PS3 / Xbox) | Tastiera |
| :--- | :--- | :--- |
| **Naviga / Scorri** | D-Pad / Stick Sinistro | Frecce Direzionali |
| **Conferma / Avvia Gioco** | **Croce** (`X`) / **A** | `Invio` / `Spazio` |
| **Indietro** | **Cerchio** (`O`) / **B** | `ESC` / `Backspace` |
| **Cambia Emulatore / Core** *(salvato per singolo gioco)* | **Quadrato** (`□`) / **X** | **`C`** |
| **Aggiungi / Rimuovi Preferiti** | **Triangolo** (`△`) / **Y** | **`F`** |
| **Apri Impostazioni** | **Start** / **Select** | `F2` / `Tab` |
| **Esci da QUALSIASI Emulatore** | **`Select + Start`** *(insieme)* | `ESC` |
| **Menu Rapido RetroArch** | `L1 + R1 + Select + Start` | `F1` |

> **Auto-Switch intelligente:**
> - **SEGA Model 1 / 2 / 3** usano automaticamente **Keisho** (60 FPS GPU nativo); premi **Quadrato / X / `C`** per passare a *Supermodel* o *MAME*.
> - I grandi classici **Arcade Lightgun** (*Point Blank*, *Time Crisis*, *Area 51*, *Operation Wolf*, *Jurassic Park*) vengono indirizzati automaticamente su **`mame_libretro`**.

---

## 3. 6 Collezioni di Genere Separate

Oltre a *Preferiti*, *Top Rated*, *TATE (Verticali)* e *Giocati di Recente*, SpinCade genera automaticamente **6 collezioni di genere** (attivabili/disattivabili in *Impostazioni → Generali*):

1. **Combattimento 1v1 (`FIGHTING`)** — Street Fighter, Tekken, King of Fighters, Virtua Fighter, Mortal Kombat.
2. **Picchiaduro (`BEAT EM UP`)** — Final Fight, Streets of Rage, Spikeout, Dynamite Cop, TMNT, Golden Axe.
3. **Sparatutto (`SHOOTER`)** — Metal Slug, R-Type, Contra, Gradius, Ikaruga, Doom, Raiden.
4. **Corse & Racing (`RACING`)** — OutRun, Daytona USA, Sega Rally, Mario Kart, Ridge Racer, Manx TT (auto, moto, kart, rally).
5. **Sport (`SPORTS`)** — Calcio, Basket, Tennis, Boxe, Windjammers, Virtua Striker.
6. **Lightgun — Sinden Ready (`LIGHTGUN`)** — House of the Dead, Virtua Cop, Time Crisis, Point Blank, Duck Hunt.

---

## 4. Impostazioni, Temi & Diagnostica BIOS

![Impostazioni SpinCade](screenshots/03_settings.png)

- **11 Temi Animati a 60 FPS + MIDI:** include *Cyber Neon*, *Classic CRT*, *Taito White*, *Kingdom 8-Bit*, *SONIC (7 MIDI)*, *World Warrior '91*, *Maze 1980*, *DooM (23 MIDI)*, *Hyrule Quest (9 MIDI)*, *OutRun '86 (5 MIDI)* e *Metal Mission (18 MIDI)*, oltre al **Theme Store live** collegato a GitHub.
- **Diagnostica BIOS ricorsiva:** controlla automaticamente i BIOS reali in `Emulation/bios/` e in tutte le sue sottocartelle (`Arcade/MAME`, `dc`, `ps2`, ecc.).
- **Filtro automatico liste:** nasconde automaticamente i file BIOS arcade (`neogeo.zip`, `model1io.zip`, `segabill.zip`, `naomi.zip`, ecc.) e tutti i file `zzz(notgame)*`.
- **Screensaver Attract-Mode:** si attiva solo a riposo (mai durante il gioco) e si risveglia premendo qualsiasi tasto del gamepad.

---

## 5. Sinden Lightgun (P1 + P2) — Supporto Iniziale Automatico

![Poligono di Test e Calibrazione Sinden](screenshots/05_sinden_calibration.png)

SpinCade integra il rilevamento automatico USB per **1 o 2 Sinden Lightgun** (sia su **Linux RetroLabOS** che su **Windows**):

- **Attivazione 100% automatica:** se almeno una Sinden è collegata via USB, SpinCade avvia da solo il driver (`LightgunMono.exe` su Linux / `SindenLightgun.exe` su Windows) + il **bordo bianco** quando lanci un gioco Lightgun, e li spegne all'uscita. Se nessuna Sinden è collegata, lascia libero il **mouse** o il **gamepad**.
- **Poligono di Test & Calibrazione integrato:** in *Impostazioni → Controller & Input* seleziona **🎯 Apri Poligono Test & Calibrazione Sinden (P1 / P2)** (oppure premi **`G`**). Include:
  - 5 bersagli (Centro + 4 angoli) con mirino live e segni dei colpi sparati.
  - **Spessore Bordo Bianco:** *Sottile / Medio / Largo*.
  - **Stabilizzazione Anti-Jitter:** *Bassa / Media / Alta*.
  - **Rinculo (Recoil) P1 & P2:** `OFF` / `25%` / `50%` / `75%` / `100%` + modalità *Colpo Singolo / Raffica*.
  - **Offset X / Y** per P1 e P2.

---

## 6. Web Companion (`/companion`) — Controllo da Smartphone

![Web Companion RetroLabOS — Sistema e Sinden](screenshots/06_companion_system_sinden.png)

Apri dal browser del telefono o del PC `http://<IP-CABINATO>:8080/companion`:

- **Dashboard & Temi:** cambio tema in tempo reale (11 temi integrati + community), temperatura e carico CPU. *(Su Raspberry Pi 5 mostra anche il controllo rotazione motore 0°/90° e l'Hardware Live Tester; su PC/N100 li nasconde automaticamente.)*
- **ROM & Scraper:** scansione ROM globale o **per singolo emulatore** su tutti i 41 sistemi.
- **Sistema (Wi-Fi / BT / Audio / Sinden):**
  - Su Linux gestisce **Wi-Fi reale (`nmcli`)**, **Bluetooth reale (`bluetoothctl`)** e **Audio HDMI (`pactl`)**.
  - Card **🔫 Sinden Lightgun (P1 / P2)** per regolare Bordo Bianco, Stabilizzazione e Recoil comodamente dallo smartphone.

---
*SpinCade v1.5.0-alpha — by Davide A. Cusano — RetroLab © 2026*
