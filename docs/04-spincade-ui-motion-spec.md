# 04 — SpinCade: Specifica di Direzione Artistica, Motion Design e Architettura Frontend

> **Prodotto:** SpinCade (Frontend Flagship di **RetroLab OS**)  
> **Target Hardware:** Raspberry Pi 5 (8GB/4GB) + Display 8" IPS DSI Motorizzato (`1280×800` Landscape / `800×1280` Portrait TATE) + Joystick Arcade + Optical Spinner USB/GPIO  
> **Target Dev:** Windows 11/10 (con modalità **Desktop Cabinet Twin** integrata)  
> **Obiettivo Prestazionale:** **60 FPS granitici** (frame budget `< 16.6ms`), zero stuttering, zero utilizzo del mouse su cabinato, estetica da console arcade di lusso.

---

## 1. Visione & Principi di Design ("Arcade Neo-Luxury")

**SpinCade** raccoglie l'eredità strutturale di **EmulationStation Desktop Edition (ES-DE)** — piena compatibilità con `gamelist.xml` e la gerarchia media standard (`covers`, `marquees`, `videos`, `fanart`, `bezels`) — ma la reinterpreta come un'esperienza **AAA Console-Grade** costruita intorno al pezzo forte hardware di RetroLab: **lo schermo 8" motorizzato che ruota fisicamente tra Orizzontale e Verticale (TATE)** e lo **Spinner Ottico ad alta risoluzione**.

### I 5 Pilastri Esperienziali
1. **Tattilità Fisica-Digitale:** Ogni rotazione dello spinner, ogni colpo di microswitch del joystick e ogni grado percorso dal motore dello schermo produce una risposta immediata visiva (luce, inerzia, parallasse) e sonora (SFX sintetizzati a latenza zero).
2. **Nativo Dual-Orientation (Mai "adattato"):** SpinCade non si limita a "stringere" l'interfaccia in verticale. Ogni vista dispone di una composizione nativa dedicata per `1280×800` (Landscape) e `800×1280` (Portrait TATE), con transizione fluida governata dalla modalità **Smart Stay**.
3. **Leggibilità da Cabinato (45 cm su 8" IPS):** Densità `~189 PPI`. Nessun testo microscopico, nessun menu annidato da PC: gerarchia tipografica monumentale, contrasto elevato, focus ring inequivocabile.
4. **Ambient Intelligence:** L'interfaccia non è statica — estrae la palette cromatica dominante del gioco selezionato per tingere in tempo reale i bagliori ambientali, i riflessi sul vetro e gli indicatori LED/HUD.
5. **Zero-Mouse 100% Arcade:** Ogni singola schermata (inclusi Quick Settings e selettore temi) è progettata per essere pilotata esclusivamente con **Joystick 8-vie + 6/8 Pulsanti + Optical Spinner**.

---

## 2. Scelta dello Stack Tecnologico & Performance Budget (Pi 5 + Windows)

Per ottenere animazioni cinematografiche a **60fps costanti** sia sul Raspberry Pi 5 (GPU VideoCore VII) sia su Windows in fase di sviluppo, lo stack deve massimizzare il **GPU Compositing hardware** evitando ricalcoli di layout (reflow) nel main thread.

### 2.1 Stack Frontend Consigliato

| Layer | Tecnologia | Motivazione Tecnica |
| :--- | :--- | :--- |
| **Core UI** | **React 19 + TypeScript + Vite 6** | Ecosystem maturo, HMR istantaneo su Windows, bundle di produzione ultra-compatto e tree-shaken. |
| **State Management** | **Zustand** (con selector atomici) | Zero boilerplate, aggiornamenti selettivi fuori dal ciclo di render React quando necessario (es. angolo motore e posizione spinner a 60Hz). |
| **Animazioni Dichiarative** | **Motion (ex Framer Motion)** | Gestione magistrale di `layoutId` (FLIP morphing), spring physics, `AnimatePresence` per transizioni tra viste e orientamenti. |
| **Motore Inerziale Spinner** | **Custom `requestAnimationFrame` Physics Loop** | Lo spinner ottico invia impulsi ad alta frequenza: un loop rAF dedicato aggiorna direttamente `transform: translate3d(...)` su una lista virtualizzata, bypassando il re-render di React durante lo spin veloce. |
| **Styling & Theming** | **CSS Modules + CSS Custom Properties (`tokens.css`)** | Zero runtime CSS-in-JS overhead. Cambio tema istantaneo in `< 1ms` via switch di attributo `data-theme` sul root. |
| **Audio Tattile** | **Web Audio API** (Custom Synth + AudioBuffer pool) | Latenza `< 10ms`. Permette di generare *click* dello spinner pitch-shifted dinamicamente in base alla velocità angolare senza saturare i canali audio. |
| **Comunicazione OS/Motore** | **WebSocket (`ws://localhost:8765`)** | Ponte bidirezionale a bassa latenza con il demone Python/Rust di RetroLab OS (telemetria motore in tempo reale, lancio RetroArch/MAME, eventi evdev, hot-reload temi dalla Dashboard Web). |

### 2.2 Runtime su Raspberry Pi 5 vs Windows

* **Su Raspberry Pi 5 (Produzione — RetroLab OS):**
  * **Compositor:** `cage` (Wayland single-application kiosk compositor, leggerissimo, ~15MB RAM).
  * **Browser Engine:** **Chromium Kiosk nativo Wayland/Ozone** con accelerazione GPU VideoCore VII:
    ```bash
    cage -s -- chromium \
      --kiosk --app=http://127.0.0.1:4173 \
      --ozone-platform=wayland \
      --enable-gpu-rasterization \
      --enable-zero-copy \
      --ignore-gpu-blocklist \
      --use-gl=angle --use-angle=gles-egl \
      --enable-features=VaapiVideoDecodeLinuxGL,UseSkiaRenderer \
      --autoplay-policy=no-user-gesture-required \
      --disable-pinch --overscroll-history-navigation=0
    ```
  * *Perché `cage` + Chromium Kiosk batte Electron/Tauri su Pi 5:* Electron duplica Chromium e aggiunge overhead IPC inutile quando esiste già un demone locale RetroLab OS; Tauri su Linux usa WebKitGTK che su ARM64/VideoCore VII soffre storicamente di regressioni su `backdrop-filter`, decodifica video hardware H.264 e WebGL/CSS 3D. Chromium su Wayland/Ozone con `cage` offre la massima fluidità 60fps e un handoff pulito verso RetroArch (sospensione rendering del frontend quando il gioco è in esecuzione).
* **Su Windows (Sviluppo):**
  * `npm run dev` (Vite dev server) aperto in Chrome/Edge con **Desktop Cabinet Twin Simulator** attivo di default (`VITE_SIMULATOR=true`).

### 2.3 Regole Ferree del Budget 60fps su VideoCore VII (Pi 5)
1. **Solo proprietà GPU-Composited:** Animare esclusivamente `transform` (`translate3d`, `scale`, `rotate`), `opacity` e `clip-path`. Vietato animare `top`, `left`, `width`, `height`, `box-shadow` o `filter: blur()`.
2. **Glow senza Blur costosi:** I bagliori neon animati usano pseudo-elementi pre-sfocati o radial-gradient statici di cui si anima solo `opacity` e `scale`.
3. **Budget `backdrop-filter`:** Massimo **2 layer attivi contemporaneamente** con `backdrop-filter: blur(16px)` (es. pannello metadati + HUD bar) e mai animati durante lo scorrimento ad alta velocità.
4. **Virtualizzazione Lista:** Nella Game List vengono montati nel DOM solo i `9–11` elementi visibili nel viewport + overscan di 2 elementi sopra/sotto, anche con librerie da 5.000+ ROM.
5. **Video Preview Smart-Delay:** Il tag `<video muted loop playsInline>` carica e avvia il video preview solo dopo **320ms di sosta** su un titolo; durante lo spin veloce mostra esclusivamente la boxart/screenshot statica pre-caricata (zero decode stutter).

---

## 3. Direzione Artistica, Design System & Sistema di Temi

### 3.1 Ergonomia Visiva per 8" IPS (Distanza 45 cm)

Su uno schermo da 8 pollici (`~172mm × 107mm` in landscape), la leggibilità immediata senza affaticamento è prioritaria:

* **Safe Margin (Overscan Cabinato):** `24px` su tutti i lati (per compensare eventuali cornici/bezel fisici stampati in 3D del mini-cabinato).
* **Scala Tipografica Calibrata (px fisici @ 1280×800 / 800×1280):**
  * **Display / Titolo Gioco Hero:** `36px–44px` Bold/Black, tracking `-0.02em` (leggibile anche da 1 metro).
  * **Elemento Attivo Game List:** `24px` SemiBold.
  * **Elementi Adiacenti Game List:** `18px` Medium (opacità scalata `0.70 -> 0.40`).
  * **Badge & Metadati (Anno, Genere, Orientamento):** `13px–14px` Monospace Uppercase, tracking `+0.08em`.
  * **Footer Prompts (Icone Pulsanti Arcade):** `14px` Bold.
  * *Regola minima:* **Mai scendere sotto `13px`** in nessuna schermata.

### 3.2 Dynamic Ambient Color Extraction
Ogni gioco possiede nel cache index di RetroLab OS (generato allo scrape o calcolato una tantum via canvas `16×16`) due colori estratti dalla boxart/marquee:
* `--game-accent-primary`: colore vibrante dominante (es. `#FF2A85` per *DoDonPachi*, `#00E5FF` per *OutRun*).
* `--game-accent-secondary`: colore complementare profondo per il gradiente di sfondo.

Al cambio di gioco selezionato, un layer di sfondo radiale esegue un crossfade di `450ms` (`transition: opacity 450ms ease-out` su doppio buffer CSS) che avvolge l'interfaccia in un'aura cromatica coerente col titolo, lasciando sempre intatto il contrasto del testo (`WCAG AAA >= 7:1`).

### 3.3 Architettura dei Temi Plug-and-Play

Ogni tema vive in `/themes/<theme-id>/` (sincronizzato e selezionabile live dalla Dashboard Web di RetroLab OS) ed è composto da:
1. `theme.json` — Manifest con metadati, configurazione effetti (scanlines, glow, curvature, audio profile) e layout overrides.
2. `tokens.css` — Variabili CSS standardizzate.
3. `assets/` — Font opzionali, texture di sfondo (es. legno/carbonio/vetro), suoni custom (`.wav`/`.ogg`).

#### Schema `theme.json`
```json
{
  "id": "cyber-neon",
  "name": "Cyber Neon",
  "author": "RetroLab Studio",
  "version": "1.0.0",
  "dynamicAmbientColor": true,
  "effects": {
    "scanlines": { "enabled": true, "opacity": 0.08, "pitchPx": 3 },
    "vignette": { "enabled": true, "intensity": 0.45 },
    "bloomGlow": { "enabled": true, "strength": 1.0 },
    "glassBlurPx": 18
  },
  "audioProfile": "synth-tactile",
  "fonts": {
    "display": "'Orbitron', 'Rajdhani', sans-serif",
    "ui": "'Plus Jakarta Sans', sans-serif",
    "mono": "'JetBrains Mono', monospace"
  }
}
```

### 3.4 I 3 Temi di Serie (Pronti al Lancio)

| Caratteristica | 1. **Cyber Neon** *(Default)* | 2. **Classic Wood & CRT** | 3. **Taito Clean White** |
| :--- | :--- | :--- | :--- |
| **Vibe** | Tokyo Arcade 2099, vetro fumé, neon reattivi, dark neo-luxury. | Cabinato sala giochi anni '80, noce scuro, ottone, fosforo caldo. | Candy Cabinet giapponese (Vewlix/Astro City), bianco ceramico, ultra-minimal. |
| **Sfondo (`--bg-base`)** | `#070913` (Obsidian Midnight) | `#140F0C` (Espresso Wood) | `#F2F4F8` (Ceramic Pearl) |
| **Superficie Glass (`--surface-glass`)** | `rgba(16, 22, 42, 0.62)` + bordo neon `1px` | `rgba(34, 24, 18, 0.78)` + bordo ottone `#C99A49` | `rgba(255, 255, 255, 0.82)` + bordo `#D8DEE9` |
| **Accento Primario (`--accent`)** | Dinamico (fallback `#00F0FF` & `#FF2A85`) | `#FFB000` (Amber Phosphor) & `#E04F26` | `#E60012` (Arcade Red) & `#0070F3` |
| **Tipografia** | `Orbitron` + `Plus Jakarta Sans` | `Bungee` / `Chakra Petch` + `Inter` | `Space Grotesk` + `Inter` |
| **Effetti Overlay** | Scanlines micro `8%`, Ambient Bloom, Griglia prospettica sottile | Scanlines CRT `16%`, Vignette calda, Grana fosforo, Bezel legno | Zero scanlines, ombre morbide di studio, micro-riflesso acrilico |
| **Profilo Audio SFX** | Tick cristallino hi-tech, whoosh sintetico sub-bass | Click meccanico microswitch Sanwa, chime 8-bit caldo | Click ceramico asciutto stile iPod/Sony, toni minimali puri |

---

## 4. Coreografia delle Animazioni (L'Effetto WOW)

Ogni transizione in SpinCade risponde a curve fisiche calibrate (spring physics) e mai a movimenti lineari piatti.

### 4.1 System Carousel 3D / Coverflow
* **Disposizione:** Carosello orizzontale (in Landscape) o ad arco verticale/orizzontale compatto (in Portrait) con prospettiva `perspective: 1200px`.
* **Parallasse Multi-Livello (3 layer sincronizzati):**
  1. **Layer 0 (Sfondo Atmosferico):** Fanart o video loop sfocato del sistema (`MAME`, `Neo Geo`, `Cave`, `CPS-2`, `SNES`, `Mega Drive`) che si muove a `0.25×` rispetto al carosello.
  2. **Layer 1 (Card & Logo Console):** La console attiva scala a `1.08×` al centro con `rotateY(0deg)` e alone luminoso inferiore; le console laterali ruotano progressivamente (`rotateY(±28deg)`, `scale(0.82)`, `opacity: 0.55`).
  3. **Layer 2 (Hardware Silhouette & Badge):** Micro-levitazione sinusoidale (`translateY ±4px` in `4s`) del render/SVG della console e badge pillola luminosi che mostrano in colpo d'occhio:
     * Totale giochi (es. `142 GAMES`)
     * Composizione orientamento: `[ ▬ 98 H ] [ ▮ 44 TATE ]` + icona spinner `[ ◎ 12 SPIN ]`.
* **Transizione di Ingresso alla Game List (`Confirm`):** La card del sistema si espande verso l'alto trasformandosi nel **Header Logo** della Game List (FLIP `layoutId="system-logo"`), mentre il resto della schermata scivola in ingresso sfalsato (*stagger* di `35ms` per riga).

### 4.2 Game List con Optical Spinner Clickwheel (Feel "iPod / Arcade Dial")
Lo spinner ottico è un'esperienza sensoriale unica. Non deve mai sembrare una rotella di mouse a scatti:

* **Modello Fisico Inerziale:**
  * Ogni impulso dell'encoder ottico aggiunge momento angolare `velocity += delta * sensitivity`.
  * A ogni frame (`16.6ms`), la lista avanza di `velocity` con attrito esponenziale (`velocity *= 0.91`).
  * Quando `|velocity|` scende sotto la soglia di aggancio, una **molla magnetica (Magnetic Detent Spring)** allinea con precisione millimetrica il gioco più vicino al centro del Focus Beam (`stiffness: 320, damping: 28`).
* **Tick Audio Tattili (Web Audio API):**
  * Ogni volta che la posizione virtuale attraversa il confine di un titolo (`Math.floor(pos)` cambia), viene scatenato un impulso audio sintetizzato (burst filtrato passa-banda da `12ms` + armonica morbida).
  * **Pitch dinamico:** Più velocemente giri lo spinner, più il pitch del tick sale leggermente (`+0%` a `+22%`) e la durata si accorcia, restituendo la sensazione fisica di una ruota di precisione in metallo!
* **Accelerazione Alfabetica A-Z (Warp Dial):**
  * Se la velocità dello spinner supera una soglia (`> 18 titoli/sec` per `> 250ms`), appare al centro/lato dello schermo un **HUD Radiale Traslucido** con la lettera alfabetica gigante (`A ... M ... Z`) che scorre fluidamente. Rallentando lo spinner, l'HUD svanisce in `200ms` e il gioco selezionato carica immediatamente il suo video preview.

### 4.3 Transizione di Rotazione Fisica ("TATE Choreography")
Questo è il **momento firma** di RetroLab OS. Quando l'utente lancia un gioco che richiede un orientamento diverso da quello fisico attuale (es. schermo a `0°` Landscape e viene lanciato *DoDonPachi* verticale a `90°` TATE):

```mermaid
sequenceDiagram
    participant UI as SpinCade UI
    participant WS as RetroLab Daemon (WebSocket)
    participant MOT as Motore Schermo 8"
    participant EMU as RetroArch / MAME

    UI->>WS: launch_game(id, targetOrientation="vertical")
    WS-->>UI: rotation_start(from=0, to=90, estMs=2200)
    Note over UI: Fase 1: Dissolvenza UI + Ingresso Anello Giroscopico
    loop Telemetria Motore (~30-60Hz)
        MOT-->>WS: currentAngle (0° -> 90°)
        WS-->>UI: rotation_progress(angle, rpm, state)
        Note over UI: Fase 2: Anello neon + Contro-rotazione Logo Gioco
    end
    MOT-->>WS: limit_switch_locked(angle=90)
    WS->>WS: wlr-randr transform 90 (Wayland)
    WS-->>UI: rotation_complete(angle=90)
    Note over UI: Fase 3: Lock-in Pulse + CRT Ignition Flash
    WS->>EMU: Avvia emulatore fullscreen TATE
```

#### Le 4 Fasi Visive della Coreografia:
1. **Fase 1 — Ingaggio (`0ms – 250ms`):** La Game List si sfoca e si ritrae leggermente (`scale: 0.94`, `opacity: 0`). Rimangono visibili solo lo sfondo ambientale cromatico del gioco e la sua **Boxart/Marquee** al centro. Suono: *power-up charge* profondo.
2. **Fase 2 — Rotazione Sincronizzata (`angle: 0° -> 90°` in tempo reale):**
   * Un **Anello Giroscopico Neon** (SVG a 2 archi concentrici + tacche graduate ogni `5°`) circonda il centro dello schermo e si riempie seguendo l'angolo reale riportato dal motore via WebSocket.
   * Il display numerico al centro mostra i gradi in tempo reale (`00°` → `45°` → `90°`) con badge di stato `ROTATING TO TATE MODE`.
   * **Magia Ottica (Contro-Rotazione):** Mentre il pannello fisico ruota di `+θ°` in senso orario, il logo/boxart del gioco può applicare una rotazione coordinata (`-θ°` fino al lock) così da sembrare **sospeso e livellato nello spazio** rispetto agli occhi del giocatore mentre la cornice del cabinato gli gira intorno! *(Opzione attivabile/disattivabile nei settings: "Gyro-Stabilized Artwork").*
3. **Fase 3 — Lock-In & Handoff (`90°` raggiunto):**
   * Al segnale di finecorsa (`limit_switch_locked`), l'anello emette un'onda d'urto luminosa circolare (*shockwave ring*) accompagnata da un suono meccanico/futuristico di aggancio (*magnetic clunk + chime*).
   * Il compositor Wayland applica il transform del display e SpinCade esegue un **CRT Ignition Flash** di `180ms` (linea orizzontale bianca che si apre verticalmente e svanisce a nero puro), cedendo istantaneamente il framebuffer a RetroArch/MAME.
4. **Gestione Fallback Sicurezza:** Se il motore segnala stallo o timeout (`rotation_error`), l'anello vira istantaneamente in **Amber/Red Warning**, vibra orizzontalmente (`shake` 300ms), avvisa l'utente (`MOTOR OBSTRUCTION DETECTED — PRESS B TO CANCEL / A TO LAUNCH WITHOUT ROTATING`) senza mai bloccare il sistema.

### 4.4 Modalità "Smart Stay" (Rientro dal Gioco)
Quando il giocatore esce da una ROM verticale (*Ikaruga*, *Pac-Man*, *1942*):
* **Nessuna rotazione forzata e rumorosa al rientro!**
* Lo schermo resta fisicamente a `90°` (Portrait TATE).
* SpinCade si risveglia direttamente nel proprio **Layout Portrait TATE nativo** (`800×1280`), evidenziando il gioco appena concluso.
* L'utente può navigare l'intera libreria (o il filtro rapido "TATE Games") comodamente in verticale.
* Il motore ruoterà di nuovo a `0°` **solo** se l'utente lancia un gioco orizzontale oppure preme la scorciatoia manuale di rotazione (es. `Hotkey + R` o pulsante fisico dedicato).

---

## 5. Layout Dual-Orientation Nativi

SpinCade utilizza un attributo radice `data-orientation="landscape" | "portrait"` sincronizzato con lo stato reale del motore (non solo con `aspect-ratio` CSS), garantendo transizioni prevedibili anche nel Simulatore Windows.

### 5.1 Vista Game List — Landscape (`1280×800`)
Proporzione aurea `42% Lista / 58% Hero Media Stage`.

```text
+------------------------------------------------------------------------------+
| [LOGO SISTEMA: ARCADE MAME]      [● H: 98 | V: 44]      [THEME] [14:32] [⚙] |  <- 64px Header Glass
+-------------------------------+----------------------------------------------+
|  🔍 ALL GAMES   < A - Z >     |  +----------------------------------------+  |
|                               |  |                                        |  |
|    Metal Slug X         [H]   |  |          [ VIDEO PREVIEW 16:9 / 4:3 ]  |  |
|    OutRun               [H]◎  |  |             con cornice neon           |  |
|  ╔═════════════════════════╗  |  |        e marquee flottante in alto     |  |
|  ║▶ DODONPACHI      [TATE] ║  |  +----------------------------------------+  |
|  ╚═════════════════════════╝  |                                              |
|    Pac-Man          [TATE]    |  DODONPACHI                                  |
|    Street Fighter II    [H]   |  CAVE · 1997 · Shoot 'em Up · 2 Players      |
|    Tempest          [TATE]◎   |  [ ▮ VERTICAL TATE ]  [ ★ 4.9 ]  [ ⏱ 3h 12m ]|
|    Windjammers          [H]   |                                              |
|                               |  "Bullet hell leggendario di Cave. Al lancio |
|  [A][B]..[D]..[Z] (Spin HUD)  |   lo schermo ruoterà automaticamente a 90°." |
+-------------------------------+----------------------------------------------+
|  [A] PLAY (ROTATE 90°)   [B] BACK   [Y] FAVORITE   [X] FILTER   [◎] SPIN    |  <- 52px Footer Bar
+------------------------------------------------------------------------------+
```

### 5.2 Vista Game List — Portrait TATE (`800×1280`)
Sfrutta la straordinaria verticalità dello schermo 8" ruotato per mettere in scena artwork verticali e video preview a piena larghezza nella metà superiore, e una lista ultra-leggibile con dial dello spinner nella metà inferiore.

```text
+--------------------------------------------------+
| [MAME]     [TATE MODE 90° ▮]     [14:32]  [⚙]   |  <- 60px Header
+--------------------------------------------------+
|  +--------------------------------------------+  |
|  |         [ MARQUEE LOGO FLOTTANTE ]         |  |
|  |                                            |  |
|  |                                            |  |
|  |       [ VIDEO PREVIEW / BEZEL STAGE ]      |  |  <- 500px Hero Media
|  |         (Perfetto per 3:4 TATE!)           |  |
|  |                                            |  |
|  |                                            |  |
|  +--------------------------------------------+  |
|  DODONPACHI                          [ ★ 4.9 ]   |
|  CAVE · 1997 · Shoot 'em Up · [ ▮ TATE READY ]   |  <- 110px Info Strip
+--------------------------------------------------+
|    Metal Slug X                           [H ↻]  |
|    OutRun                                [H ↻]◎  |
|  ╔════════════════════════════════════════════╗  |
|  ║▶ DODONPACHI                        [TATE]  ║  |  <- 540px Virtualized
|  ╚════════════════════════════════════════════╝  |     Spinner List
|    Ikaruga                            [TATE]     |
|    Pac-Man                            [TATE]     |
|    Raiden DX                          [TATE]     |
|    Tempest                            [TATE]◎    |
+--------------------------------------------------+
| [A] PLAY   [B] BACK   [X] TATE ONLY   [◎] SPIN   |  <- 70px Footer
+--------------------------------------------------+
```
*Nota di UX:* In modalità Portrait TATE, i giochi orizzontali mostrano il badge `[H ↻]` (che avvisa che lanciarli riporterà lo schermo a `0°`), mentre i giochi verticali mostrano `[TATE]` in verde/ciano pronto al lancio istantaneo!

### 5.3 Vista Quick Settings Overlay (Slide-Over Drawer)
Accessibile in qualsiasi momento con `START` (o `Hotkey + Start`), si apre con animazione spring sul lato destro (Landscape) o dal basso (Portrait):
* **Orientamento Schermo:** Toggle manuale `Ruota a 0° / 90°` + Switch `Smart Stay (ON/OFF)` + Switch `Gyro-Stabilized Artwork`.
* **Tema Rapido:** Anteprima istantanea *Cyber Neon / Classic Wood / Taito Clean White*.
* **Audio & Feedback:** Volume Master, Volume SFX Spinner, Intensità Scanlines.
* **Stato Sistema:** Temperatura CPU Pi 5, IP Wi-Fi per Dashboard Web, Riavvio / Spegnimento sicuro.

---

## 6. Architettura Frontend, Input Engine & Compatibilità ES-DE

### 6.1 Struttura Modulare del Progetto (`spincade/`)

```text
spincade/
├── src/
│   ├── app/
│   │   ├── App.tsx                  # Root + ThemeProvider + SimulatorWrapper
│   │   └── RouterState.ts           # Macchina a stati (CAROUSEL | GAMELIST | ROTATING | SETTINGS | ATTRACT)
│   ├── engine/
│   │   ├── input/
│   │   │   ├── InputManager.ts      # Unified Gamepad + Keyboard + Evdev WS + Spinner
│   │   │   └── SpinnerPhysics.ts    # Motore inerziale rAF + magnetic detent + A-Z warp
│   │   ├── audio/
│   │   │   └── SoundEngine.ts       # Web Audio API synth ticks + theme SFX buffers
│   │   ├── ws/
│   │   │   └── RetroLabSocket.ts    # Client WebSocket + mock automatico in dev
│   │   └── media/
│   │       └── GamelistParser.ts    # Compatibilità ES-DE gamelist.xml + media resolver
│   ├── store/
│   │   ├── useLibraryStore.ts       # Sistemi, ROM, filtri (All / Favorites / TATE / Spinner)
│   │   ├── useHardwareStore.ts      # Angolo reale motore, stato Smart Stay, telemetria Pi 5
│   │   └── useThemeStore.ts         # Tema attivo, token override, dynamic game accent
│   ├── views/
│   │   ├── SystemCarousel/          # Carosello 3D Coverflow
│   │   ├── GameList/                # Virtualized list + Hero Video Stage (Dual-Orientation)
│   │   ├── RotationInterstitial/    # Coreografia giroscopica TATE + CRT Flash
│   │   ├── QuickSettings/           # Drawer arcade-navigable
│   │   └── AttractMode/             # Screensaver video random dopo inattività
│   ├── simulator/                   # Caricato SOLO in modalità Windows Dev
│   │   ├── CabinetSimulator.tsx     # Cornice 3D/2D rotante del mini-cabinato 8"
│   │   ├── VirtualMotor.ts          # Simula accelerazione/decelerazione motore reale + finecorsa
│   │   └── DevTelemetryHUD.tsx      # Pannello controlli test + FPS monitor
│   └── themes/
│       ├── cyber-neon/
│       ├── classic-wood-crt/
│       └── taito-clean-white/
└── package.json
```

### 6.2 Unified Arcade Input Engine (Zero-Mouse)
Per eliminare qualsiasi latenza o conflitto tra controller, `InputManager` unifica tutte le sorgenti in azioni semantiche (`UP`, `DOWN`, `LEFT`, `RIGHT`, `CONFIRM`, `BACK`, `FAVORITE`, `FILTER`, `MENU`, `ROTATE_MANUAL`, `SPIN_DELTA`):

| Azione Semantica | Cabinato Pi 5 (Gamepad/GPIO) | Sviluppo Windows (Tastiera/Mouse) |
| :--- | :--- | :--- |
| **Navigazione** | Joystick 8-vie / D-Pad | Frecce / `W A S D` / Gamepad Xbox |
| **Optical Spinner** | Encoder USB (asse X relativo ad alta freq.) | **Rotella del Mouse** (con accelerazione simulata) |
| **Confirm / Play** | Pulsante Arcade `A` (Sud) | `Invio` / `Spazio` |
| **Back** | Pulsante Arcade `B` (Est) | `Esc` / `Backspace` |
| **Favorite** | Pulsante Arcade `Y` (Nord) | `F` |
| **Filtro (All/TATE/Spin)** | Pulsante Arcade `X` (Ovest) | `Tab` |
| **Quick Settings** | Pulsante `START` | `M` |
| **Rotazione Manuale** | `Hotkey + R` / Tasto dedicato | `R` (attiva rotazione fisica nel simulatore!) |

### 6.3 Compatibilità ES-DE (`gamelist.xml`) + Metadati RetroLab
SpinCade legge nativamente la struttura standard di **EmulationStation Desktop Edition**:
* `~/ES-DE/gamelists/<system>/gamelist.xml`
* `~/ES-DE/downloaded_media/<system>/{covers,marquees,videos,fanart,screenshots,miximages,bezels}/`

E arricchisce i record (tramite file sidecar `retrolab-meta.json` o tag opzionali senza rompere la compatibilità ES-DE) con:
* `orientation`: `"horizontal" | "vertical"` (auto-dedotto da MAME XML / database TATE o sovrascrivibile dalla Dashboard Web).
* `controls`: `["joystick", "spinner", "trackball"]`.
* `ambientPalette`: `{ primary: "#...", secondary: "#..." }`.

---

## 7. Modalità Simulatore su Windows ("Desktop Cabinet Twin")

Poiché lo sviluppo e il tuning estetico avvengono principalmente su PC Windows prima del deploy sul Raspberry Pi 5, SpinCade integra nativamente il **Desktop Cabinet Twin** (`VITE_SIMULATOR=true`, disattivato completamente nel build di produzione Pi 5 tramite tree-shaking).

### 7.1 Esperienza Visiva del Simulatore
* Al centro del monitor Windows viene renderizzato un **chassis realistico del mini-cabinato 8"** (bezel scuro con viti/finitura satinata, indicatore LED di stato del motore e leggera ombra ambient sul tavolo).
* Dentro la cornice vive il viewport esatto di SpinCade (`1280×800` scalato automaticamente per adattarsi al monitor Windows mantenendo il pixel ratio perfetto).
* **Rotazione Fisica Animata:** Quando lanci un gioco verticale (o premi `R`), il **VirtualMotor** emette pacchetti WebSocket identici a quelli del motore reale su Raspberry Pi (`0° -> 90°` in `~2.0s` con rampa trapezoidale di accelerazione/decelerazione):
  * L'intera **cornice del mini-cabinato** ruota fisicamente in 2D/3D (`rotateZ(0deg -> 90deg)` + leggero effetto prospettico `perspective` opzionale) sul monitor del PC!
  * Contemporaneamente, dentro lo schermo, si attiva la **TATE Choreography** (anello giroscopico + contro-rotazione artwork + CRT flash).
  * A rotazione completata, il simulatore mostra un breve mock "GAME RUNNING (TATE 90°)" con tasto `[ESC] EXIT GAME TO TEST SMART STAY` — premendolo, si verifica immediatamente il rientro fluido di SpinCade in **Portrait TATE**.

### 7.2 Pannello Dev & Telemetria (Collassabile con `F12`)
Un pannello laterale discreto fuori dalla cornice del cabinato permette di testare ogni scenario hardware senza toccare il Raspberry Pi:
* **Selettore Tema Live:** Switch istantaneo tra *Cyber Neon*, *Classic Wood & CRT* e *Taito Clean White*.
* **Controlli Motore Virtuale:**
  * Pulsante `Force Rotate 0° <-> 90°`
  * Slider velocità motore (`1.0s` – `4.0s`)
  * Pulsante `Simulate Motor Stall` (per testare l'UI di errore/sicurezza)
  * Toggle `Smart Stay ON/OFF`
* **Simulatore Spinner:** Indicatore grafico della velocità angolare (`RPM`) e dei tick audio scatenati dalla rotella del mouse.
* **Performance Overlay:** Grafico FPS in tempo reale, frame time (`ms`) e contatore nodi DOM attivi (per validare il budget 60fps del Pi 5).
* **Mock Library Switcher:** Carica istantaneamente un dataset di prova ricco (con mix di titoli iconici Orizzontali, Verticali TATE e Spinner come *Arkanoid* e *Tempest*) per testare subito tutte le animazioni e i filtri.
