# RetroLab OS — Specifica Tecnica Web Companion (`rgr-web`)

> **Servizio:** `rgr-web` (RetroLab Web Companion)  
> **URL Locale:** `http://retrolab.local` (mDNS via Avahi) / `http://<ip-cabinato>:8080`  
> **Stack:** Python 3.11+ · FastAPI · Uvicorn · WebSockets · SPA Mobile-First  
> **Target Runtime:** Raspberry Pi 5 (produzione) & Windows 11 (sviluppo con mock adapter)

---

## 1. Panoramica & Architettura

**RetroLab Web Companion (`rgr-web`)** è l'applicazione web locale che trasforma qualsiasi smartphone, tablet o PC connesso alla stessa rete Wi-Fi nel pannello di controllo completo del cabinato RetroLab OS. Permette di caricare ROM via drag & drop, lanciare lo scraping automatico con rilevamento della rotazione verticale, personalizzare i temi di SpinCade, configurare Wi-Fi/Bluetooth/Audio e testare in tempo reale microswitch, porta DB15, spinner ottico e motore di rotazione dello schermo.

### 1.1 Architettura del Sistema

```mermaid
flowchart LR
    subgraph Client["Client LAN (Smartphone / Tablet / PC)"]
        UI["RetroLab Web UI (PWA Mobile-First / Desktop)"]
    end

    subgraph RGRWeb["Servizio rgr-web (Python FastAPI + Uvicorn)"]
        API["REST API (/api/v1/*)"]
        WSHub["WebSocket Hub (/ws/v1)"]
        ROMMgr["ROM & Gamelist Manager"]
        Scraper["Async Scraper Engine"]
        ThemeMgr["SpinCade Theme Manager"]
        SysCtrl["System Controller (nmcli / bluetoothctl / wpctl)"]
        HWBridge["Hardware Bridge Adapter"]
    end

    subgraph OS["RetroLab OS (Raspberry Pi 5 / NVMe)"]
        NVMe[("Storage NVMe\n/mnt/nvme/{roms,media,gamelists,themes}")]
        DB[("SQLite Index & Jobs\n/var/lib/retrolab/rgr-web.db")]
        RGRHW["rgr-hardware\n(Unix Socket / IPC)"]
        SpinCade["rgr-spincade\n(IPC Reload & Preview)"]
        NetBT["NetworkManager · BlueZ · PipeWire"]
    end

    subgraph Cloud["Servizi Esterni (Opzionali per Scraping)"]
        SS["ScreenScraper API v2"]
        TGDB["TheGamesDB API"]
    end

    UI <-->|"HTTP / REST + Multipart Upload"| API
    UI <-->|"WebSocket JSON (Live Telemetry & Progress)"| WSHub

    API --> ROMMgr & Scraper & ThemeMgr & SysCtrl & HWBridge
    WSHub <--> Scraper & HWBridge

    ROMMgr <--> NVMe
    ROMMgr <--> DB
    ROMMgr -.->|"Notifica hot-reload"| SpinCade
    ThemeMgr <--> NVMe
    ThemeMgr -.->|"Switch / Override live"| SpinCade
    Scraper <--> NVMe
    Scraper <--> DB
    Scraper <--> SS & TGDB
    SysCtrl <--> NetBT
    HWBridge <-->|"IPC Low-Latency"| RGRHW
```

### 1.2 Backend (`Python FastAPI` + `Uvicorn` + `WebSockets`)

Il backend è progettato per avere un footprint minimo su Raspberry Pi 5 (~45–65 MB RAM a riposo, <2% CPU idle) e garantire **parità 1:1 in sviluppo su Windows**:

| Componente | Tecnologia | Ruolo |
| :--- | :--- | :--- |
| **Web Framework** | `FastAPI` + `Pydantic v2` | Routing REST tipizzato, validazione schema, OpenAPI auto-generata (`/api/docs` in dev). |
| **ASGI Server** | `Uvicorn` (`uvloop` su Linux, `asyncio` su Windows) | Singolo processo asincrono leggero, gestione concorrente HTTP + WebSockets. |
| **I/O Asincrono** | `aiofiles`, `httpx` | Streaming upload ROM su NVMe senza saturare RAM; client HTTP asincrono per scraping. |
| **Database Locale** | `aiosqlite` (WAL mode) | Indice rapido ROM, hash duplicati, coda job scraper persistente, cache MAME XML. |
| **Parser XML** | `lxml` / `xml.etree.ElementTree` | Lettura/scrittura atomica di `gamelist.xml` (compatibile ES-DE) e database `mame.xml`. |
| **Zero-Conf LAN** | `avahi-daemon` (Linux) | Annuncio mDNS `retrolab.local` su porta `80` (via reverse proxy leggero o `CAP_NET_BIND_SERVICE`). |
| **Hardware/OS Layer** | Provider Pattern (`LINUX_PI5` / `WINDOWS_MOCK`) | Astrazione di `nmcli`, `bluetoothctl`, `wpctl` e socket `rgr-hardware` con simulatore interattivo su Windows. |

### 1.3 Web UI Responsive (Mobile-First + Desktop)

La Web UI è una SPA statica (React/Preact + TypeScript + Tailwind CSS) compilata in bundle leggero (<300 KB gzip) e servita direttamente da FastAPI (`StaticFiles`) sulla root `/`, installabile come **PWA** ("Aggiungi a schermata Home").

- **Design System condiviso con SpinCade:** dark arcade theme (`#0B0F19` fondo, superfici glassmorphism `#131B2E/80`, accenti Cyan `#00E5FF`, Amber `#FFB300`, Magenta `#FF2A85`, stato OK `#00E676`, stato Allarme `#FF3D57`), tipografia leggibile ad alto contrasto (`Inter` / `Space Grotesk` + `JetBrains Mono` per telemetria e percorsi).
- **Layout adattivo:**
  - **Mobile (`< 768px`):** navigazione inferiore fissa (5 tab: *Dashboard*, *ROM*, *Scraper*, *Temi*, *Hardware*), pulsanti touch >= `44×44 px`, azioni critiche (es. rotazione motore) protette da conferma o *press-and-hold*.
  - **Desktop (`>= 1024px`):** sidebar laterale persistente, viste multi-colonna (es. lista giochi + editor metadati affiancati), drag & drop full-window per upload massivi di ROM.
- **Accesso rapido:** SpinCade espone nel menu di sistema un **QR Code** con `http://retrolab.local` (e IP di fallback) per aprire la companion app dal telefono in 2 secondi.

---

## 2. Gestore ROM & Metadati (`gamelist.xml` ES-DE Compatible)

### 2.1 Struttura Storage su NVMe

```text
/mnt/nvme/
├── roms/
│   ├── arcade/          # MAME / FBNeo (.zip, .7z, .chd)
│   ├── c64/             # Commodore 64 (.d64, .prg, .crt, .t64, .tap, .zip)
│   ├── snes/            # Super Nintendo (.sfc, .smc, .zip)
│   ├── megadrive/       # Sega Mega Drive (.md, .gen, .bin, .zip)
│   └── ...
├── media/
│   └── <system>/
│       ├── covers/
│       ├── marquees/
│       ├── screenshots/
│       ├── videos/
│       └── wheels/
└── gamelists/
    └── <system>/
        └── gamelist.xml # Formato ES-DE standard + estensioni RetroLab
```

### 2.2 Upload Drag & Drop Multi-File

- **Streaming Multipart & Chunked Upload:** i file vengono scritti in streaming su un file temporaneo (`.part`) su NVMe e spostati atomicamente solo al completamento, supportando immagini disco pesanti (`.chd`, `.iso`, `.bin`) senza picchi di RAM.
- **Validazione Automatica:**
  - Verifica dell'estensione consentita per il sistema selezionato (es. `.d64/.prg/.crt/.t64/.zip` per `c64`; `.zip/.7z/.chd` per `arcade`). I file non validi vengono segnalati per-file senza bloccare il resto del batch.
  - Calcolo incrementale di **CRC32 + SHA-1** durante lo stream di upload per rilevare duplicati esatti (stesso hash) o collisioni di nome file.
  - Politica di conflitto configurabile per batch: `skip` (default), `overwrite`, `rename`.
- **Sincronizzazione Automatica:** al termine dell'upload, il backend aggiorna l'indice SQLite, crea una voce base in `gamelist.xml`, esegue il lookup istantaneo nel DB MAME XML locale (se sistema arcade) per pre-popolare l'orientamento rilevato e invia un evento IPC `library.refresh` a SpinCade.

### 2.3 Editor Metadati per Singolo Gioco

Ogni gioco può essere modificato singolarmente dalla Web UI. I campi standard vengono scritti nel `gamelist.xml` ES-DE compatible; i campi specifici di RetroLab OS vengono persistiti sia come tag dedicati nel `gamelist.xml` (ignorati in modo sicuro da ES-DE standard) sia nel file sidecar `/mnt/nvme/gamelists/<system>/retrolab_overrides.json` letto da `rgr-spincade` e dal launcher.

#### Schema JSON Metadati Gioco (`GameMetadata`)

```json
{
  "id": "arcade:donpachi.zip",
  "system": "arcade",
  "path": "./donpachi.zip",
  "filename": "donpachi.zip",
  "size_bytes": 4829104,
  "sha1": "a1b2c3d4e5f6...",
  "name": "DonPachi",
  "desc": "Shoot 'em up verticale sviluppato da Cave (1995)...",
  "developer": "Cave",
  "publisher": "Atlus",
  "genre": "Shoot'em Up",
  "players": "1-2",
  "releasedate": "19950501T000000",
  "rating": 0.92,
  "favorite": true,
  "hidden": false,
  "playcount": 14,
  "lastplayed": "2026-12-08T21:40:00Z",
  "media": {
    "cover": "/media/arcade/covers/donpachi.png",
    "marquee": "/media/arcade/marquees/donpachi.png",
    "screenshot": "/media/arcade/screenshots/donpachi.png",
    "video": "/media/arcade/videos/donpachi.mp4",
    "wheel": "/media/arcade/wheels/donpachi.png"
  },
  "retrolab": {
    "detected_orientation": "vertical_270",
    "orientation_override": "auto",
    "effective_orientation": "vertical_270",
    "core_override": "fbneo",
    "c64_jump_on_button": false
  }
}
```

#### Controlli Specifici dell'Editor

| Campo | Valori Supportati | Comportamento su RetroLab OS |
| :--- | :--- | :--- |
| **Orientamento (`orientation_override`)** | `auto` · `horizontal_0` · `vertical_90` · `vertical_270` | `auto` usa `detected_orientation` (da MAME XML o default sistema). Gli altri valori forzano la rotazione del motore e di RetroArch/Wayland al lancio del titolo. |
| **Core Emulatore (`core_override`)** | `default` oppure ID core installato (es. `fbneo`, `mame2003_plus`, `mame`, `vice_x64`, `snes9x`, `genesis_plus_gx`) | Sovrascrive il core di default del sistema solo per questo gioco. |
| **Flag C64 Jump-on-Button (`c64_jump_on_button`)** | `true` / `false` (visibile per `c64` / `amiga`) | Attiva il profilo di rimappatura automatica su VICE/RetroArch che assegna la direzione *Su* del joystick a un pulsante arcade dedicato (es. pulsante `B`), rendendo i platform Commodore 64 naturali su stick 8-vie. |
| **Favorite / Hidden** | `true` / `false` | Aggiorna `<favorite>` e `<hidden>` in `gamelist.xml` con effetto immediato sul carosello SpinCade. |

#### Esempio Serializzazione `gamelist.xml` (ES-DE Compatible)

```xml
<game>
  <path>./donpachi.zip</path>
  <name>DonPachi</name>
  <desc>Shoot 'em up verticale sviluppato da Cave (1995)...</desc>
  <image>./../../media/arcade/screenshots/donpachi.png</image>
  <video>./../../media/arcade/videos/donpachi.mp4</video>
  <marquee>./../../media/arcade/marquees/donpachi.png</marquee>
  <thumbnail>./../../media/arcade/covers/donpachi.png</thumbnail>
  <rating>0.92</rating>
  <releasedate>19950501T000000</releasedate>
  <developer>Cave</developer>
  <publisher>Atlus</publisher>
  <genre>Shoot'em Up</genre>
  <players>1-2</players>
  <favorite>true</favorite>
  <hidden>false</hidden>
  <retrolab_orientation>auto</retrolab_orientation>
  <retrolab_detected_orientation>vertical_270</retrolab_detected_orientation>
  <retrolab_core>fbneo</retrolab_core>
  <retrolab_c64_jump_on_button>false</retrolab_c64_jump_on_button>
</game>
```

---

## 3. Motore di Scraping Automatico in Background

Lo scraper opera in modo completamente asincrono in background, permettendo all'utente di chiudere il browser o continuare a usare il cabinato mentre i media vengono scaricati.

### 3.1 Pipeline Asincrona

```mermaid
flowchart TD
    Start["Avvio Job Scraping\n(Tutti / Sistema / Giochi selezionati)"] --> Queue["Coda Persistente SQLite\n(Stato: queued)"]
    Queue --> MAME["Step 1: Lookup Locale MAME XML\n(Solo sistemi Arcade)"]
    MAME --> DetectRot["Estrazione rotate='0'|'90'|'270'\n-> detected_orientation"]
    DetectRot --> Provider["Step 2: Query API Esterna\n(ScreenScraper v2 -> fallback TheGamesDB)"]
    Provider --> Match["Match per CRC32/SHA-1 -> Filename"]
    Match --> Download["Step 3: Download Parallelo Asset\n(Cover, Marquee, Screenshot, Video, Wheel)"]
    Download --> Cache["Step 4: Salvataggio & Ottimizzazione su NVMe\n(Cache locale + verifica integrità)"]
    Cache --> XML["Step 5: Aggiornamento Atomico gamelist.xml\n(Preserva override manuali utente)"]
    XML --> WS["Broadcast Evento WebSocket\n(scraper.progress + scraper.game_done)"]
    WS --> Reload["Fine Job -> Notifica Hot-Reload SpinCade"]
```

### 3.2 Rilevamento Automatico Rotazione Arcade (MAME XML)

Per eliminare la configurazione manuale sui titoli arcade verticali (shoot 'em up, classici anni '80, ecc.), `rgr-web` mantiene un indice SQLite precompilato dal database **MAME XML** (`/var/lib/retrolab/mame_rotation.db`, aggiornato da `mame.xml` / `dat`):

1. Per ogni romset (es. `galaga.zip`, `1942.zip`, `donpachi.zip`), lo scraper legge il tag `<display rotate="..." />` del nodo `<machine name="...">` (risolvendo anche i cloni tramite attributo `cloneof`).
2. Mappatura deterministica:
   - `rotate="0"` o `rotate="180"` -> `detected_orientation = "horizontal_0"`
   - `rotate="90"` -> `detected_orientation = "vertical_90"`
   - `rotate="270"` -> `detected_orientation = "vertical_270"`
3. **Regola di non-sovrascrittura:** se l'utente ha impostato manualmente `orientation_override != "auto"`, lo scraper aggiorna `detected_orientation` a scopo informativo ma **non sovrascrive mai** la scelta manuale dell'utente.

### 3.3 Provider, Cache Locale NVMe e Resilienza

- **Provider Primario:** **ScreenScraper API v2** (supporto credenziali opzionali utente per thread multipli + quota standard, match accurato via CRC32/MD5/SHA-1 + `romnom` + `systemeid`).
- **Provider Fallback:** **TheGamesDB API** (utilizzato automaticamente se ScreenScraper non trova match o è in rate-limit/manutenzione).
- **Asset gestiti:** Copertina (`covers`), Marquee (`marquees`), Screenshot (`screenshots`), Logo/Wheel (`wheels`), Video Preview MP4 H.264 leggero (`videos`), Descrizione localizzata (`it` -> fallback `en`).
- **Cache locale NVMe:** prima di scaricare, lo scraper verifica se l'asset è già presente su `/mnt/nvme/media/<system>/` (con flag opzionale `force_overwrite=false`). I download vengono limitati con semaforo asincrono (max 2–4 worker concorrenti per non impattare le prestazioni di SpinCade in esecuzione).
- **Controlli live:** Pausa, Riprendi, Annulla job; barra di progresso in tempo reale su Web UI con gioco corrente, percentuale, ETA, contatori (`scraped`, `skipped`, `failed`) e log compatto degli errori.

---

## 4. Gestore Temi SpinCade

Permette di personalizzare l'aspetto del frontend SpinCade direttamente dal browser senza accedere via SSH.

### 4.1 Struttura di un Tema SpinCade (`/mnt/nvme/themes/<theme_id>/`)

```text
/mnt/nvme/themes/neon-arcade/
├── theme.json            # Manifesto, palette default, parametri personalizzabili
├── preview_h.webp        # Anteprima Orizzontale 16:9
├── preview_v.webp        # Anteprima Verticale 9:16
├── assets/               # Font, sfondi, frame, icone sistema, effetti audio UI
└── layout/               # Definizione viste SpinCade (carosello, griglia, dettaglio)
```

### 4.2 Funzionalità della Sezione Temi

1. **Galleria & Selezione Tema Attivo:** mostra tutti i temi installati con badge *Attivo* / *Sistema* / *Custom*, anteprima commutabile **16:9 Orizzontale / 9:16 Verticale** e pulsante **Applica** (invia comando IPC `theme.switch` a SpinCade per cambio istantaneo senza riavvio).
2. **Anteprima Live & Personalizzazione (`theme_overrides.json`):**
   - Color Picker per `accent_primary`, `accent_secondary`, `background_tint`, `text_highlight`.
   - Slider per intensità effetto CRT/Scanlines (`0–100%`), intensità Glow Neon, velocità animazione carosello, volume effetti sonori UI.
   - Selettore vista predefinita (`wheel` / `grid` / `list`) e toggle visualizzazione video preview in background.
   - Pulsante **Ripristina default tema** per resettare gli override.
3. **Upload Nuovi Temi (`.zip`):**
   - Drag & drop di pacchetti `.zip` (limite configurabile, default `150 MB`).
   - **Validazione di sicurezza obbligatoria:** protezione anti *Zip-Slip* (verifica percorsi relativi prima dell'estrazione), verifica presenza e schema valido di `theme.json`, controllo estensioni ammesse (immagini, font, audio, JSON/YAML/QML/CSS; blocco eseguibili).
   - Eliminazione consentita solo per temi custom (`is_builtin: false`).

---

## 5. Pannello Sistema & Diagnostica Hardware Live

### 5.1 Rete Wi-Fi (`nmcli`)

- **Scansione & Connessione:** elenco reti Wi-Fi con SSID, banda (`2.4GHz`/`5GHz`), intensità segnale (`0–100%` + dBm), tipo cifratura (`WPA2`/`WPA3`/`Open`), stato connessione.
- **Gestione Profili:** salvataggio nuove reti con password, rimozione reti memorizzate (`nmcli connection delete`), visualizzazione IP LAN, MAC address e stato mDNS `retrolab.local`.
- **Fallback Hotspot:** se il cabinato non trova alcuna rete nota all'avvio, espone automaticamente l'AP `RetroLab-Setup` permettendo di raggiungere `http://retrolab.local` e configurare il Wi-Fi di casa da smartphone.

### 5.2 Bluetooth (`bluetoothctl` / BlueZ)

- Gestione dedicata a **gamepad P2 wireless**, **cuffie/auricolari Bluetooth** e tastiere di servizio.
- **Scansione live (Discovery 15s):** streaming dei dispositivi rilevati via WebSocket con nome, indirizzo MAC, icona/classe (`gamepad`, `audio-headphones`, `keyboard`), RSSI.
- **Azioni one-tap:** `Pair & Connect` (esegue sequenza `pair` -> `trust` -> `connect`), `Disconnect`, `Forget` (`remove`).
- Visualizzazione stato batteria per i dispositivi che espongono il servizio GATT Battery.

### 5.3 Audio (PipeWire / `wpctl`) & Comportamento Rotazione

- **Controllo Audio:** slider volume Master (`0–100%`), toggle Mute istantaneo, selettore dispositivo di uscita (Sink PipeWire: `HDMI Audio`, `DAC / Jack 3.5mm`, `Cuffie Bluetooth` con switch automatico opzionale al collegamento BT) e pulsante *Test Suono*.
- **Policy Rotazione Schermo:**
  - **`Smart Stay` (Consigliata):** lo schermo mantiene l'orientamento corrente finché non viene avviato un gioco che richiede l'orientamento opposto. Riduce i cicli meccanici del motore e velocizza il cambio tra giochi verticali consecutivi.
  - **`Auto-Return`:** all'uscita da un gioco verticale, il cabinato ruota automaticamente lo schermo in Orizzontale `0°` prima di tornare al menu principale.
- **Parametri Avanzati Motore:** timeout di sicurezza rotazione (default `12s`), velocità/profilo PWM, direzione rotazione verticale preferita (`90°` o `270°` in base al montaggio meccanico).

### 5.4 Hardware Live Tester (Telemetria Real-Time da `rgr-hardware`)

La schermata **Hardware Live Tester** apre un canale WebSocket dedicato collegato direttamente al bridge IPC di `rgr-hardware` (frequenza event-driven fino a 60 Hz con throttling intelligente per lo spinner), permettendo di diagnosticare l'intero cablaggio del cabinato tenendo lo smartphone in mano davanti alla plancia.

#### Widget Diagnostici Inclusi

1. **Plancia P1 (GPIO Diretti):**
   - Schema visuale interattivo del joystick 4-vie (`UP`, `DOWN`, `LEFT`, `RIGHT`) e di tutti i microswitch (`BTN_1..BTN_6`, `START`, `COIN/SELECT`, `HOTKEY`).
   - Ogni pressione illumina in tempo reale (<20 ms) il relativo indicatore, mostra il numero GPIO BCM associato e incrementa un contatore di test per verificare eventuali falsi contatti o rimbalzi.
2. **Porta P2 DB15 (Plug & Play):**
   - Indicatore di presenza fisica (`PLUGGED` / `UNPLUGGED`) rilevato sul pin sense della porta DB15.
   - Griglia live di tutti gli input P2 (`P2_UP..RIGHT`, `P2_BTN_1..6`, `P2_START`, `P2_COIN`) che si attiva automaticamente al collegamento dello stick esterno.
3. **Spinner Ottico (Quadrature Encoder):**
   - Quadrante circolare animato (`0.0° – 359.9°`) con lancetta live, indicatore direzione (`CW` / `CCW`), velocità angolare (`RPM`), delta impulsi grezzi (`ticks`) e pulsante **Azzera Angolo** + regolazione sensibilità/inversione asse.
4. **Motore Rotazione & Sensori Finecorsa:**
   - LED di stato live per i finecorsa `LIMIT_HORIZ (0°)` e `LIMIT_VERT (90°/270°)`.
   - Badge di stato macchina a stati motore: `IDLE_H`, `IDLE_V`, `ROTATING_TO_H`, `ROTATING_TO_V`, `CALIBRATING`, `FAULT_TIMEOUT`, `FAULT_LIMIT`.
   - **Comandi Manuali Diretti dal Telefono:**
     - **`Ruota Orizzontale (0°)`** — comanda la rotazione verso il finecorsa orizzontale.
     - **`Ruota Verticale (90°)`** — comanda la rotazione verso il finecorsa verticale.
     - **`Calibra Finecorsa`** — esegue la routine di homing/calibrazione verificando entrambi i finecorsa e misurando il tempo di percorrenza.
     - **`STOP Emergenza`** — interrompe immediatamente l'alimentazione PWM al motore.
5. **Telemetria Sistema Pi 5:** CPU %, temperatura SoC (°C), uso RAM, spazio NVMe residuo, stato servizi `systemd` (`rgr-hardware`, `rgr-spincade`, `rgr-web`) e azioni sicure `Riavvia SpinCade`, `Riavvia Sistema`, `Spegni Cabinato`.

---

## 6. Tabella Endpoint REST (`/api/v1`)

Tutti gli endpoint rispondono in `application/json` (eccetto download/media statici). In caso di errore restituiscono formato standard RFC 7807 / FastAPI `{ "error": "<code>", "detail": "<messaggio>" }`.

### 6.1 ROM & Metadati (`gamelist.xml`)

| Metodo | Endpoint | Descrizione | Payload / Query Principali |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/systems` | Elenco sistemi configurati, conteggio ROM ed estensioni ammesse | — |
| `GET` | `/api/v1/roms/{system}` | Lista paginata/filtrata delle ROM del sistema | `?q=&favorite=&orientation=&missing_media=&page=1&limit=50` |
| `POST` | `/api/v1/roms/{system}/upload` | Upload drag & drop multi-file con streaming e check duplicati | `multipart/form-data` (`files[]`, `conflict_policy=skip\|overwrite\|rename`) |
| `GET` | `/api/v1/roms/{system}/{game_id}` | Dettaglio completo gioco + metadati RetroLab | — |
| `PATCH` | `/api/v1/roms/{system}/{game_id}` | Aggiorna metadati, `orientation_override`, `core_override`, `c64_jump_on_button`, `favorite`, `hidden` | JSON parziale `GameMetadataUpdate` |
| `POST` | `/api/v1/roms/{system}/{game_id}/media/{type}` | Carica/sostituisce artwork singolo (`cover`, `marquee`, `screenshot`, `video`, `wheel`) | `multipart/form-data` (`file`) |
| `DELETE` | `/api/v1/roms/{system}/{game_id}` | Elimina ROM e opzionalmente i relativi media su NVMe | `?delete_media=true` |
| `POST` | `/api/v1/roms/rescan` | Forza scansione filesystem NVMe e rigenerazione indice + hot-reload SpinCade | `{ "systems": ["arcade"] }` (opzionale) |

### 6.2 Motore di Scraping

| Metodo | Endpoint | Descrizione | Payload / Query Principali |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/scraper/jobs` | Avvia job di scraping asincrono in background | `{ "scope": "system"\|"all"\|"games", "system": "arcade", "game_ids": [], "providers": ["screenscraper", "thegamesdb"], "media_types": ["cover","marquee","screenshot","video"], "detect_mame_rotation": true, "overwrite_existing": false }` |
| `GET` | `/api/v1/scraper/jobs/active` | Stato del job corrente (o ultimo completato) | — |
| `POST` | `/api/v1/scraper/jobs/{job_id}/pause` | Mette in pausa lo scraping corrente | — |
| `POST` | `/api/v1/scraper/jobs/{job_id}/resume` | Riprende un job in pausa | — |
| `POST` | `/api/v1/scraper/jobs/{job_id}/cancel` | Annulla il job e salva i progressi già completati | — |
| `GET` | `/api/v1/scraper/config` | Legge impostazioni scraper (lingua, credenziali mascherate, stato DB MAME XML) | — |
| `PUT` | `/api/v1/scraper/config` | Aggiorna credenziali ScreenScraper/TheGamesDB e preferenze lingua | JSON `ScraperConfig` |

### 6.3 Gestore Temi SpinCade

| Metodo | Endpoint | Descrizione | Payload / Query Principali |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/themes` | Lista temi installati con anteprime e tema attualmente attivo | — |
| `POST` | `/api/v1/themes/{theme_id}/activate` | Imposta il tema attivo e invia hot-switch a SpinCade | — |
| `GET` | `/api/v1/themes/{theme_id}/config` | Legge schema personalizzabile e override correnti del tema | — |
| `PATCH` | `/api/v1/themes/{theme_id}/config` | Salva personalizzazioni colori/effetti/layout e aggiorna SpinCade live | JSON `ThemeOverrides` |
| `POST` | `/api/v1/themes/{theme_id}/reset` | Ripristina i valori predefiniti del tema | — |
| `POST` | `/api/v1/themes/upload` | Carica e valida un nuovo tema in formato `.zip` | `multipart/form-data` (`file`) |
| `DELETE` | `/api/v1/themes/{theme_id}` | Rimuove un tema custom installato | — |

### 6.4 Sistema, Rete, Bluetooth & Audio

| Metodo | Endpoint | Descrizione | Payload / Query Principali |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/system/status` | Telemetria Pi 5 (CPU, Temp, RAM, NVMe, IP, versione OS, stato servizi) | — |
| `GET` | `/api/v1/system/wifi/networks` | Scansiona reti Wi-Fi disponibili via `nmcli` | `?rescan=true` |
| `POST` | `/api/v1/system/wifi/connect` | Connette il cabinato a una rete Wi-Fi | `{ "ssid": "CasaWiFi", "password": "***", "autoconnect": true }` |
| `DELETE` | `/api/v1/system/wifi/saved/{ssid}` | Rimuove un profilo Wi-Fi salvato | — |
| `GET` | `/api/v1/system/bluetooth/devices` | Elenco dispositivi Bluetooth associati e connessi | — |
| `POST` | `/api/v1/system/bluetooth/scan` | Avvia o ferma discovery Bluetooth (`bluetoothctl`) | `{ "enabled": true, "duration_sec": 15 }` |
| `POST` | `/api/v1/system/bluetooth/action` | Esegue `pair`, `connect`, `disconnect` o `remove` su MAC | `{ "mac": "AA:BB:CC:DD:EE:FF", "action": "pair_and_connect" }` |
| `GET` | `/api/v1/system/audio` | Stato volume PipeWire, mute e elenco sink disponibili | — |
| `PATCH` | `/api/v1/system/audio` | Imposta volume (`0–100`), mute o sink attivo | `{ "volume": 75, "muted": false, "sink_id": "bluez_output.XX" }` |
| `POST` | `/api/v1/system/power` | Riavvia SpinCade, riavvia OS o spegne il cabinato | `{ "action": "restart_spincade"\|"reboot"\|"shutdown" }` |

### 6.5 Hardware & Controllo Motore (`rgr-hardware`)

| Metodo | Endpoint | Descrizione | Payload / Query Principali |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/hardware/state` | Snapshot completo di P1 GPIO, P2 DB15, Spinner, Finecorsa e Motore | — |
| `GET` | `/api/v1/hardware/rotation/config` | Legge policy rotazione (`smart_stay` vs `auto_return`) e parametri motore | — |
| `PATCH` | `/api/v1/hardware/rotation/config` | Aggiorna policy rotazione e parametri di calibrazione | `{ "policy": "smart_stay"\|"auto_return", "vertical_angle": 90, "timeout_sec": 12 }` |
| `POST` | `/api/v1/hardware/motor/rotate` | Comando manuale "Ruota Orizzontale" / "Ruota Verticale" | `{ "target": "horizontal_0"\|"vertical_90"\|"vertical_270" }` |
| `POST` | `/api/v1/hardware/motor/calibrate` | Avvia routine di calibrazione finecorsa | — |
| `POST` | `/api/v1/hardware/motor/stop` | Arresto immediato di emergenza del motore | — |
| `POST` | `/api/v1/hardware/spinner/zero` | Azzera l'angolo corrente dello spinner nel tester live | — |

---

## 7. Eventi WebSocket (`/ws/v1`)

La Web UI mantiene una singola connessione WebSocket multiplexata su `ws://retrolab.local/ws/v1` (con riconnessione automatica esponenziale). Il client si iscrive solo ai topic necessari alla schermata aperta per ridurre traffico e consumi.

### 7.1 Protocollo Messaggi

Ogni messaggio utilizza un envelope JSON uniforme:

```json
{
  "type": "hw.input.snapshot",
  "ts": 1765298025123,
  "data": { }
}
```

### 7.2 Tabella Eventi Principali

| Direzione | Evento (`type`) | Topic | Frequenza / Trigger | Payload `data` (Sintesi) |
| :--- | :--- | :--- | :--- | :--- |
| `C -> S` | `ws.subscribe` | — | Alla navigazione tra tab UI | `{ "topics": ["scraper", "hardware", "system", "bluetooth"] }` |
| `C -> S` | `ws.unsubscribe` | — | All'uscita da una schermata | `{ "topics": ["hardware"] }` |
| `S -> C` | `scraper.progress` | `scraper` | Ogni gioco elaborato / 500 ms | `{ "job_id": "j42", "status": "running", "current_game": "donpachi.zip", "processed": 48, "total": 120, "percent": 40.0, "eta_sec": 95 }` |
| `S -> C` | `scraper.game_done` | `scraper` | Al completamento singolo gioco | `{ "game_id": "arcade:donpachi.zip", "result": "ok", "detected_orientation": "vertical_270", "media_downloaded": ["cover","marquee","video"] }` |
| `S -> C` | `scraper.completed` | `scraper` | Fine job (o annullamento) | `{ "job_id": "j42", "scraped": 115, "skipped": 3, "failed": 2, "duration_sec": 184 }` |
| `S -> C` | `hw.p1.state` | `hardware` | Event-driven (cambio microswitch, <20 ms) | `{ "up": false, "down": false, "left": true, "right": false, "buttons": {"b1": true, "b2": false, "b3": false, "b4": false, "b5": false, "b6": false, "start": false, "coin": false, "hotkey": false} }` |
| `S -> C` | `hw.p2.db15` | `hardware` | Plug/Unplug o cambio pin DB15 | `{ "connected": true, "device_type": "db15_arcade", "up": false, "down": false, "left": false, "right": false, "buttons": {"b1": false, "b2": false, "b3": false, "b4": false, "b5": false, "b6": false, "start": false, "coin": false} }` |
| `S -> C` | `hw.spinner.update` | `hardware` | Max 30 Hz durante rotazione | `{ "angle_deg": 142.5, "delta_ticks": 18, "rpm": 64.2, "direction": "CW" }` |
| `S -> C` | `hw.motor.state` | `hardware` | Cambio stato motore / finecorsa | `{ "state": "ROTATING_TO_V", "current_orientation": "transitioning", "target_orientation": "vertical_90", "limit_horiz": false, "limit_vert": false, "progress_pct": 55, "fault_code": null }` |
| `S -> C` | `bt.device_found` | `bluetooth` | Durante discovery attivo | `{ "mac": "DC:A6:32:11:22:33", "name": "8BitDo Pro 2", "device_class": "gamepad", "rssi": -54, "paired": false }` |
| `S -> C` | `system.telemetry` | `system` | Periodico ogni `2 s` | `{ "cpu_pct": 14.2, "temp_c": 49.5, "ram_used_mb": 612, "ram_total_mb": 4096, "nvme_free_gb": 342.8, "services": {"rgr-hardware": "active", "rgr-spincade": "active"} }` |
| `S -> C` | `library.updated` | `system` | Dopo upload/edit/scraping | `{ "system": "arcade", "action": "refresh", "total_games": 312 }` |

---

## 8. Mappa Schermate UI & UX Mobile-First

| Schermata | Funzioni Principali | Adattamento Mobile vs Desktop |
| :--- | :--- | :--- |
| **1. Dashboard** | Stato rapido cabinato (orientamento attuale, temperatura Pi 5, spazio NVMe), scorciatoie *Ruota Schermo*, *Volume*, *Avvia Scraping*, stato servizi. | Mobile: card verticali compatte + quick bar. Desktop: griglia 3 colonne. |
| **2. Gestore ROM** | Selettore sistema, zona Drag & Drop upload con barra avanzamento per file, ricerca/filtri (Verticali, Preferiti, Senza Media), Editor laterale/modale per singolo gioco (Orientamento, Core, C64 Jump-on-Button). | Mobile: lista compatta -> bottom sheet / pagina dettaglio per editor. Desktop: master-detail affiancato. |
| **3. Scraper** | Configurazione rapida (Sistema/Tutti, asset da scaricare, toggle MAME XML Rotation), barra progresso live, feed ultimi giochi completati con miniatura e badge orientamento (`H` / `V90` / `V270`). | Mobile: progress card sticky in alto + controlli Pausa/Stop grandi. |
| **4. Temi SpinCade** | Galleria temi con toggle anteprima 16:9 / 9:16, pannello personalizzazione colori/CRT/glow con preview immediata, dropzone upload `.zip`. | Mobile: carosello temi + drawer personalizzazione. Desktop: preview grande + inspector laterale. |
| **5. Sistema & Hardware** | Tab interne: **Hardware Live Tester** (P1 + P2 DB15 + Spinner + Motore/Finecorsa), **Wi-Fi**, **Bluetooth**, **Audio & Rotazione**, **Sistema/Power**. | Mobile: layout ottimizzato per tenere il telefono davanti alla plancia durante il test microswitch e rotazione motore. |

---

## 9. Deployment, Sicurezza LAN & Modalità Sviluppo Windows

- **Unità Systemd (`rgr-web.service`):**
  - Avvio automatico dopo `network-online.target` e `rgr-hardware.service`.
  - Utente dedicato `retrolab` (con gruppi `audio`, `netdev`, `bluetooth` e permessi Polkit mirati per `nmcli`/`bluetoothctl`/reboot, evitando esecuzione come `root`).
  - `Restart=always`, `RestartSec=2`, `MemoryMax=256M`.
- **Sicurezza LAN:**
  - Binding su interfacce LAN locali; protezione opzionale con **PIN a 4–6 cifre** configurabile da SpinCade (utile in contesti festa/amici per bloccare cancellazione ROM o rotazione motore da telefoni altrui).
  - Validazione rigorosa path traversal su tutti gli endpoint file (`roms`, `media`, `themes`) e sanitizzazione ZIP.
- **Sviluppo su Windows (`RETROLAB_ENV=windows_mock`):**
  - Comando unico `uvicorn rgr_web.main:app --reload --port 8080`.
  - Usa una directory locale `./dev_nvme/` per ROM/gamelist/temi e un **Hardware Mock Simulator** integrato che genera eventi P1/DB15/Spinner e simula le transizioni temporizzate del motore (3 secondi da `0°` a `90°` con attivazione finecorsa), permettendo di sviluppare e testare l'intera Web UI su Windows prima del deploy su Raspberry Pi 5.
