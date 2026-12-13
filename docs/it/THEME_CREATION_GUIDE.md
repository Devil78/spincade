# Guida alla Creazione di Temi Personalizzati per SpinCade

> **SpinCade v0.4.3 — Theme Authoring Guide (Italiano)**  
> **by Davide A. Cusano — RetroLab © 2026**

SpinCade supporta **8 temi integrati con sfondi animati `<canvas>` a 60 FPS** (`cyber-neon`, `classic-crt`, `taito-white`, `kingdom-8bit`, `green-speed` **SONIC**, `heavy-slugger` **World Warrior '91**, `maze-1980`, `doom` **DooM**) e temi personalizzati **plug & play** con layout **Dual-Orientation** (Landscape `800×480`, Portrait TATE `480×800` e Desktop fluido), token CSS completi, musica di sottofondo (**MP3/OGG** oppure **playlist MIDI `.mid`** riprodotte tramite motore **SpessaSynth AudioWorklet + `TimGM6mb.sf2`**), effetti sonori personalizzati (SFX) e loghi console drop-in.

---

## 1. Struttura della Cartella del Tema

Ogni tema risiede in una cartella con il proprio `id` (solo lettere minuscole, numeri e trattini, es. `outrun-1986`):

- **Su Raspberry Pi 5 (RetroLab OS):** `/data/themes/<theme-id>/` (accessibile da Windows via `\\retrolab\themes\<theme-id>\`)
- **In sviluppo su Windows:** `apps/spincade/public/themes/<theme-id>/`

```text
outrun-1986/
├── theme.json                  # Manifest obbligatorio del tema (metadati + token CSS + audio)
├── preview.jpg                 # Anteprima 800×480 per il Theme Store / Selettore Temi
├── backgrounds/
│   ├── landscape.webp          # Sfondo 0° Orizzontale (800×480 o 1600×960 @2x)
│   └── portrait.webp           # Sfondo 90° Verticale TATE (480×800 o 960×1600 @2x)
├── audio/
│   ├── bgm.ogg                 # Musica di sottofondo in loop (supportati: .ogg, .mp3)
│   └── sfx/
│       ├── move.ogg            # Movimento cursore / joystick
│       ├── select.ogg          # Conferma / selezione sistema o gioco
│       ├── back.ogg            # Indietro / annulla
│       ├── launch.ogg          # Avvio gioco
│       └── rotate.ogg          # Inizio rotazione motorizzata TATE
└── assets/
    └── systems/                # Loghi console drop-in personalizzati (SVG o PNG trasparente)
        ├── arcade.svg
        ├── fbneo.svg
        ├── neogeo.svg
        ├── c64.svg
        ├── nes.svg
        ├── snes.svg
        ├── megadrive.svg
        ├── pcengine.svg
        ├── gba.svg
        ├── wonderswan.svg
        ├── psx.svg
        ├── n64.svg
        ├── dreamcast.svg
        └── psp.svg
```

> **Nota:** Tutti i file multimediali oltre a `theme.json` sono opzionali. Se un SFX o un logo console non è presente nel tuo tema, SpinCade utilizza automaticamente il fallback integrato (WebAudio synth + artwork vettoriale di default).

---

## 2. Formato del File `theme.json`

Il file `theme.json` definisce metadati, anteprima colori (`swatch`), variabili CSS, sfondi Dual-Orientation e tracce audio.

```json
{
  "schemaVersion": 1,
  "id": "outrun-1986",
  "name": "OutRun Sunset 1986",
  "shortName": "OUTRUN",
  "subtitle": "Synthwave Palm Grid • Magenta & Sunset Gold",
  "author": "Il Tuo Nome",
  "version": "1.0.0",
  "minSpincadeVersion": "0.2.0",
  "swatch": ["#ff2a85", "#ffb800", "#00e5ff"],
  "backgrounds": {
    "landscape": "backgrounds/landscape.webp",
    "portrait": "backgrounds/portrait.webp",
    "overlayOpacity": 0.45
  },
  "audio": {
    "bgm": "audio/bgm.ogg",
    "bgmVolume": 0.35,
    "sfx": {
      "move": "audio/sfx/move.ogg",
      "select": "audio/sfx/select.ogg",
      "back": "audio/sfx/back.ogg",
      "launch": "audio/sfx/launch.ogg",
      "rotate": "audio/sfx/rotate.ogg"
    }
  },
  "assets": {
    "systemsDir": "assets/systems"
  },
  "tokens": {
    "--bg-desk": "radial-gradient(circle at 50% 35%, #2a0a2e 0%, #12041a 65%, #06010a 100%)",
    "--bg-screen": "linear-gradient(155deg, #160524 0%, #24083a 55%, #0e0318 100%)",
    "--bg-panel": "rgba(28, 8, 46, 0.76)",
    "--bg-panel-strong": "rgba(18, 4, 30, 0.92)",
    "--bg-card": "linear-gradient(145deg, rgba(44, 12, 70, 0.86), rgba(16, 4, 28, 0.94))",
    "--bg-item-hover": "rgba(255, 42, 133, 0.18)",

    "--accent-primary": "#ff2a85",
    "--accent-secondary": "#00e5ff",
    "--accent-tertiary": "#a855f7",
    "--accent-gold": "#ffb800",
    "--accent-success": "#00f5a0",

    "--text-primary": "#fff5fb",
    "--text-secondary": "#d8b4fe",
    "--text-muted": "#9368b7",
    "--text-on-accent": "#0c0214",

    "--border-subtle": "rgba(255, 42, 133, 0.24)",
    "--border-strong": "rgba(255, 42, 133, 0.78)",
    "--glow-primary": "0 0 18px rgba(255, 42, 133, 0.5), 0 0 40px rgba(255, 42, 133, 0.18)",
    "--glow-secondary": "0 0 18px rgba(0, 229, 255, 0.45)",

    "--scanline-opacity": "0.22",
    "--crt-grille-opacity": "0.06",
    "--cabinet-ring-1": "#ff2a85",
    "--cabinet-ring-2": "#00e5ff",
    "--cabinet-chassis": "linear-gradient(160deg, #271038 0%, #140720 55%, #0a0311 100%)",
    "--cabinet-bezel": "radial-gradient(circle at 30% 25%, #34164a 0%, #160824 65%, #090310 100%)"
  }
}
```

---

## 3. Riferimento Completo dei Token CSS Supportati

Tutti i token corrispondono direttamente al motore temi di SpinCade (`apps/spincade/src/styles/themes.css`):

| Gruppo | Token CSS | Descrizione |
| :--- | :--- | :--- |
| **Superfici** | `--bg-desk` | Sfondo esterno del simulatore Windows (attorno al cabinet) |
| | `--bg-screen` | Sfondo base dello schermo DSI (usato se non c'è immagine o come fallback) |
| | `--bg-panel` | Pannelli semitrasparenti (barra superiore, hint inferiori, card info) |
| | `--bg-panel-strong` | Pannelli ad alta leggibilità (overlay in-game, modali) |
| | `--bg-card` | Gradiente card sistemi nel carosello e riquadri giochi |
| | `--bg-item-hover` | Evidenziazione riga selezionata nella lista giochi |
| **Accenti** | `--accent-primary` | Colore primario attivo (focus, bordi selezionati, badge principali) |
| | `--accent-secondary` | Colore secondario (badge TATE, accenti LED) |
| | `--accent-tertiary` | Colore terziario (tag C64, elementi decorativi) |
| | `--accent-gold` | Stelle rating, preferiti, badge speciali |
| | `--accent-success` | Indicatori connesso / pronto / homing completato |
| **Tipografia** | `--text-primary` | Testo principale ad alto contrasto |
| | `--text-secondary` | Sottotitoli, metadati (anno, sviluppatore, genere) |
| | `--text-muted` | Etichette secondarie e hint discreti |
| | `--text-on-accent` | Colore testo su pulsanti o badge riempiti con `--accent-primary` |
| **Bordi & Glow** | `--border-subtle` | Bordo a riposo di pannelli e card |
| | `--border-strong` | Bordo attivo dell'elemento selezionato |
| | `--glow-primary` | `box-shadow` luminoso primario (effetto neon/fosforo) |
| | `--glow-secondary` | `box-shadow` luminoso secondario |
| **CRT & Cabinet** | `--scanline-opacity` | Intensità scanlines UI (`0.0` = spento, `0.18` = bilanciato, `0.34` = CRT intenso) |
| | `--crt-grille-opacity` | Intensità aperture grille RGB (`0.0` – `0.20`) |
| | `--cabinet-ring-1` | Colore LED 1 dell'anello motorizzato nel simulatore |
| | `--cabinet-ring-2` | Colore LED 2 dell'anello motorizzato nel simulatore |
| | `--cabinet-chassis` | Materiale/gradiente scocca cabinet nel simulatore |
| | `--cabinet-bezel` | Materiale/gradiente cornice monitor nel simulatore |

---

## 4. Sfondi Dual-Orientation (`800×480` e `480×800`)

Poiché il display di RetroLab OS ruota fisicamente tra **0° Landscape** e **90° Portrait (TATE)**, fornisci **entrambe** le varianti per evitare tagli o distorsioni:

| Orientamento | Risoluzione Nativa | Risoluzione Consigliata (@2x) | Formato | Peso Massimo Consigliato |
| :--- | :---: | :---: | :---: | :---: |
| **Landscape (`0°`)** | `800 × 480 px` | `1600 × 960 px` | `.webp` (o `.jpg`/`.png`) | `< 400 KB` |
| **Portrait TATE (`90°`)** | `480 × 800 px` | `960 × 1600 px` | `.webp` (o `.jpg`/`.png`) | `< 400 KB` |

### Consigli di Composizione
- Lascia una **zona sicura scura o pulita** nei `44px` superiori (barra di stato) e `36px` inferiori (hint comandi).
- Regola `backgrounds.overlayOpacity` (`0.30` – `0.60`) in `theme.json` per garantire che la lista giochi rimanga sempre perfettamente leggibile.

---

## 5. Musica di Sottofondo (`bgm`) e SFX Personalizzati

- **Musica BGM:** salva `audio/bgm.ogg` (preferito per loop perfetto senza gap) oppure `audio/bgm.mp3`.
  - Bitrate consigliato: **128–160 kbps Stereo, 48 kHz**.
  - Normalizzazione consigliata: **-14 LUFS** (con `bgmVolume: 0.35` in `theme.json`).
  - La musica si mette automaticamente in fade-out all'avvio di un gioco e riprende al ritorno in SpinCade.
- **Effetti Sonori (SFX):** file brevi (`< 400 ms`) in formato `.ogg` o `.wav` a 48 kHz:
  - `move.ogg`, `select.ogg`, `back.ogg`, `launch.ogg`, `rotate.ogg`.

---

## 6. Loghi Console Drop-In (`assets/systems/`)

Puoi sostituire l'artwork di qualsiasi console semplicemente inserendo un file con il nome dello **slug sistema** nella cartella `assets/systems/`:

- **Formati supportati:** `.svg` *(preferito: nitido a qualsiasi scala)* oppure `.png` con sfondo trasparente (`512 × 200 px`).
- **Slug ufficiali SpinCade:**
  `arcade`, `fbneo`, `mame`, `neogeo`, `c64`, `nes`, `snes`, `megadrive`, `pcengine`, `gb`, `gbc`, `gba`, `wonderswan`, `psx`, `n64`, `dreamcast`, `psp`.

---

## 7. Test Locale (Windows & Pi 5)

1. **Su Windows:** copia la cartella del tema in `apps/spincade/public/themes/<theme-id>/`, avvia `.\start-dev.ps1` e apri `http://localhost:5173`.
   - Testa **entrambi gli orientamenti** premendo il pulsante **Ruota 0° ↔ 90°** nel simulatore.
   - Verifica la leggibilità di: Carosello Sistemi, Lista Giochi, Barra di Stato, Hint Inferiori e Overlay In-Game.
2. **Su Raspberry Pi 5:** copia la cartella direttamente via Samba in `\\retrolab\themes\<theme-id>\` e seleziona il tema dal Web Companion (`http://retrolab.local`) o da SpinCade.

---

## 8. Packaging `.zip` & Pubblicazione sul Theme Store GitHub

### Creare il Pacchetto `.zip`
Comprimi **la cartella radice del tema** (in modo che `theme.json` sia al primo livello dentro `<theme-id>/theme.json`):
```bash
zip -r outrun-1986-v1.0.0.zip outrun-1986/
```

### Checklist Prima della Pubblicazione (Pull Request sul Theme Store)
- [ ] `theme.json` valido (`JSON.parse` senza errori) con `id`, `name`, `author`, `version` e `swatch`.
- [ ] Presenti sia `backgrounds/landscape.webp` (`800×480` / `1600×960`) che `backgrounds/portrait.webp` (`480×800` / `960×1600`).
- [ ] Immagine `preview.jpg` (`800×480`) inclusa.
- [ ] Contrasto testo/sfondo verificato in Landscape e in Portrait TATE.
- [ ] Nessun contenuto protetto da copyright non autorizzato (usa musica royalty-free / CC0 o composta da te).
- [ ] Dimensione totale del pacchetto `.zip` inferiore a **15 MB**.

Apri una **Pull Request** sul repository ufficiale del **SpinCade Theme Store** aggiungendo la voce del tuo tema in `themes-index.json`: una volta approvata, il tuo tema apparirà istantaneamente nel Theme Store di tutti i cabinet RetroLab OS!

---

*SpinCade Theme Creation Guide — by Davide A. Cusano — RetroLab © 2026*
