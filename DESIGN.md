# RetroLab OS + SpinCade — Master Project Blueprint

> **Mini-Cabinato Arcade Motorizzato TATE / Landscape su Raspberry Pi 5**  
> **OS:** `RetroLab OS` (`http://retrolab.local`)  
> **Frontend:** `SpinCade`  
> **Stato:** Blueprint completato dallo staff multidisciplinare (5 reparti)

---

## 1. Visione del Progetto

**RetroLab** è un mini-cabinato arcade da scrivania di livello commerciale, progettato con precisione millimetrica per unire:
* **Rotazione fisica automatica dello schermo 7" IPS DSI (`800×480` ↔ `480×800` TATE, `0°` ↔ `90°`)** silenziosa e fluida (`NEMA 17 slim + TMC2209 + cinghia GT2 4:1 + 2 finecorsa Hall` — *da acquistare; sviluppo iniziale con MockDriver*), con modalità **Smart Stay**.
* **Comandi arcade autentici full-size:** joystick stile americano (*bat-top*), 6 pulsanti concavi americani da `28 mm`, **spinner ottico senza scatti** (`360–600 PPR`) per *Arkanoid* / *Tempest*, e **porta fisica DB15 stile Neo Geo** sul lato per il Player 2 plug & play (tutto gestito via GPIO/I2C senza encoder USB).
* **Architettura hardware pulita & raffreddamento serio:** **Raspberry Pi 5 (8GB)** + **Pimoroni NVMe Base** (`85×56 mm`, fori `58×49 mm` M2.5, standoff `7 mm`) fissi nella base con **Active Cooler** + **ventola silenziosa di estrazione sul case** + **2 altoparlanti stereo integrati** (I2S `2× MAX98357A`); un solo cavo HDMI *ultra-thin* (estensione passiva DSI-to-HDMI) attraversa l'albero cavo su doppio cuscinetto `6808-2RS`.
* **RetroLab OS:** Raspberry Pi OS Lite (64-bit) su NVMe, zero desktop, boot silenzioso `< 10s` con splash Plymouth, compositor Wayland minimale (`labwc`/`cage`) + `wlr-randr`, supporto completo per 15+ sistemi incluso **Commodore 64 (`VICE x64`) zero-tastiera con Pulsante 2 = `UP` (Salto dedicato)**.
* **SpinCade + Web Companion:** frontend 60fps calibrato su **`800×480` / `480×800`** con animazioni spettacolari (*Arcade Neo-Luxury*), navigazione con joystick e spinner *clickwheel*, temi plug & play e dashboard web remota (`http://retrolab.local`) per ROM, scraping automatico, Wi-Fi/Bluetooth e diagnostica hardware live.

---

## 2. Documentazione dei 5 Reparti

| Reparto / Agente | Documento | Contenuto Principale |
| :--- | :--- | :--- |
| **1. Electronics & Pinout Engineer** | [`docs/01-hardware-electronics.md`](docs/01-hardware-electronics.md) | Schema a blocchi, alimentazione dual-rail (5.1V 5A + 12V 2A), pinout completo 40-pin Pi 5, mappatura `2× MCP23017`, porta **DB15 Neo Geo** + ESD, BOM e smoke test. |
| **2. Industrial & Mechanical CAD Engineer** | [`docs/02-industrial-design-mechanics.md`](docs/02-industrial-design-mechanics.md) | Concept estetico (~280×315×410 mm), bezel circolare rotante Ø 240 mm, cinematica `6808-2RS` + GT2 4:1 + Hall endstops, piano multi-macchina (**H2D Laser 40W + P1S + Kobra + xTool M1 Ultra**), provini fit-test e **checklist misure calibro**. |
| **3. RetroLab OS & Embedded Engineer** | [`docs/03-retrolab-os-and-hardware-daemon.md`](docs/03-retrolab-os-and-hardware-daemon.md) | Boot `< 10s` Plymouth, Wayland `labwc` + `wlr-randr`, configurazione emulatori e **profilo C64 Salto=`UP`**, architettura demone `rgr-hardware` (`libgpiod`/`uinput`/`TMC2209` + `MockDriver` Windows) e contratto WebSocket `ws://127.0.0.1:8765/ws`. |
| **4. SpinCade UI & Motion Architect** | [`docs/04-spincade-ui-motion-spec.md`](docs/04-spincade-ui-motion-spec.md) | Stack 60fps (React + Vite + TypeScript + Framer Motion + Web Audio), 3 temi di serie (*Cyber Neon*, *Classic Wood & CRT*, *Taito Clean White*), Coverflow 3D, fisica spinner clickwheel, coreografia TATE sincronizzata col motore e **Simulatore Desktop Windows**. |
| **5. Web Companion & Backend Engineer** | [`docs/05-web-companion-api-spec.md`](docs/05-web-companion-api-spec.md) | Backend `FastAPI` + WebSockets (`http://retrolab.local`), gestore ROM & `gamelist.xml`, scraper asincrono (MAME XML + ScreenScraper/TheGamesDB), gestore temi, Wi-Fi/Bluetooth e **Hardware Live Tester**. |

---

## 3. Roadmap Operativa

### Fase 1 — Software Core & Simulatore su Windows *(avviabile subito)*
* [ ] Struttura monorepo (`apps/spincade`, `apps/web-companion`, `services/rgr-hardware`, `services/rgr-web`, `os/retrolab-os`, `cad/`).
* [ ] **SpinCade Frontend:** UI 60fps con animazioni spettacolari, temi plug & play, navigazione tastiera/gamepad/rotella mouse (spinner) e **Simulatore visivo del cabinato 8" che ruota fisicamente** su Windows.
* [ ] **`rgr-hardware` (MockDriver) + `rgr-web`:** backend FastAPI + WebSocket + dashboard web funzionante in locale con test live pulsanti, rotazione virtuale e gestione ROM/temi.

### Fase 2 — CAD 3D Parametrico & File Laser *(appena disponibili le misure al calibro)*
* [ ] Compilazione checklist misure fisiche (Sezioni A–F in `docs/02-industrial-design-mechanics.md`).
* [ ] Script CAD parametrici + esportazione dei **5 provini fit-test** da 10–15 min.
* [ ] Esportazione definitiva `.stl`/`.step` (H2D / P1S / Kobra) e `.svg`/`.dxf` (H2D Laser 40W / xTool M1 Ultra).

### Fase 3 — Elettronica & Cablaggio
* [ ] Ordine componenti da BOM (`docs/01-hardware-electronics.md`).
* [ ] Assemblaggio dual-rail PSU, `2× MCP23017`, porta DB15, spinner ottico, TMC2209 + finecorsa Hall e smoke test.

### Fase 4 — Deploy RetroLab OS su Raspberry Pi 5 + NVMe
* [ ] Esecuzione script automatico `setup-pi.sh` su Raspberry Pi OS Lite (64-bit).
* [ ] Calibrazione finale finecorsa, rotazione `wlr-randr`, test C64 (`Salto = UP`), spinner su *Arkanoid* e giochi TATE!
