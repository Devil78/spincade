# SpinCade v0.4.0 — Guida di Stampa 3D & Assemblaggio (Bambu Lab H2D & P1S Combo AMS)

> **Design:** Modern Curved Arcade Bartop (stile **SEGA Astro City / Curved Bartop**)  
> **Ingombro assemblato:** `286.1 × 303.1 × 346.2 mm` (L × P × H)  
> **Architettura:** Guance laterali continue a S (`18 mm`, bordo arrotondato `R9.5 mm`) + Corpo centrale monolitico con vano schermo **incassato e inclinato `16°`**, pulsanti **`START` / `SELECT (HOTKEY)` sul frontale sotto-plancia** (`2× Ø 28.4 mm` IL PSL-L) e **sportellino posteriore curvo a filo** (`190 × 175 mm`) per manutenzione rapida + Marquee sporgente **`18°`** con logo **`SPINCADE`** multicolore AMS a filo `0.000 mm` + Plancia pulita **`7°`** (Joystick IL verticale `48×80 mm` + Spinner `LPD3806` centrale + `6×` IL PSL-L) + meccanica rotante `0° ↔ 90° TATE` su cuscinetti `2× 6806-2RS`.  
> **Assemblaggio:** **100% Zero Colla** — inserti filettati in ottone a caldo (`M2.5 / M3 / M4`).

![Preview 3D Multiangolo SpinCade v0.4.0](PREVIEW_3D_MULTIANGOLO.png)

---

## 1. Inventario File `.STL` Verificati (12 File — 100% Watertight)

Tutti i **12 file** sono stati generati da `generate_curved_cabinet_stl.py` e verificati automaticamente (`is_watertight == True`, entro i limiti dei piatti **H2D `350×320×325 mm`** e **P1S `256×256×256 mm`**):

| # | File `.STL` | Stampante | Dimensioni di Stampa (mm) | Volume | Orientamento sul Piatto | Supporti |
|---|---|---|---|---:|---|---|
| **01** | `01_fianco_SX_H2D.stl` | **Bambu H2D** | `346.23 × 303.09 × 18.04` | `1304.5 cm³` | Sdraiato piatto su faccia interna (`Z=0`), bordo `R9.5` verso l'alto | **Nessuno** |
| **02** | `02_fianco_DX_H2D.stl` | **Bambu H2D** | `346.23 × 303.09 × 18.04` | `1293.7 cm³` | Sdraiato piatto su faccia interna (`Z=0`) + sede DB15 P2 | **Nessuno** |
| **03** | `03_corpo_centrale_H2D.stl` | **Bambu H2D** | `249.60 × 289.09 × 318.00` | `2174.1 cm³` | In piedi sul fondo (`Z=0`) | **Tree (solo build plate)** su apertura schermo e finestra retro |
| **04a** | `04a_marquee_AMS_P1S.stl` | **Bambu P1S AMS** | `249.60 × 87.60 × 160.59` | `458.8 cm³` | **FACE-DOWN** (faccia logo piatta su `Z=0.000 mm`) | **Tree (solo interno cavità)** se desiderato |
| **04b** | `04b_logo_spincade_AMS_P1S.stl` | **Bambu P1S AMS** | `126.91 × 17.29 × 0.60` | `0.5 cm³` | **FACE-DOWN** (stesse coordinate di `04a`, delta `0.0000 mm`) | **Nessuno** |
| **05** | `05_plancia_IL_PSL-L_H2D.stl` | **Bambu H2D** (o P1S) | `249.60 × 160.00 × 22.00` | `362.9 cm³` | Faccia superiore in alto (o faccia inferiore su `Z=0`) | **Tree (minimi)** sotto naso tondo `R11` |
| **06** | `06_bezel_P1S.stl` | **Bambu P1S** | `226.00 × 226.00 × 14.00` | `89.7 cm³` | Retro piatto su `Z=0` | **Nessuno** |
| **07** | `07_culla_7pollici_P1S.stl` | **Bambu P1S** | `204.00 × 204.00 × 19.00` | `417.5 cm³` | Retro piatto su `Z=0` | **Nessuno** |
| **08** | `08_mozzo_cavo_GT2_80T_P1S.stl` | **Bambu P1S** | `70.00 × 70.00 × 52.00` | `62.5 cm³` | Flangia frontale piatta su `Z=0` | **Nessuno** |
| **09** | `09_staffa_nema17_P1S.stl` | **Bambu P1S** | `64.00 × 54.00 × 36.00` | `33.6 cm³` | Faccia motore piatta su `Z=0` | **Nessuno** |
| **10** | `10_sportello_posteriore_P1S.stl` | **Bambu P1S** | `189.30 × 174.30 × 11.59` | `310.2 cm³` | Faccia interna piatta su `Z=0`, schiena curva verso l'alto | **Nessuno** |
| **00** | `00_ASSIEME_COMPLETO_PREVIEW.stl` | *Solo Preview* | `286.08 × 303.09 × 346.23` | `6508.1 cm³` | Assieme completo a scopo di ispezione 3D | *Non stampare* |

---

## 2. Parametri Consigliati Bambu Studio (Materiali, Pareti, Infill)

### Palette Cromatica Consigliata ("SEGA Astro City Tribute")
- **Guance `01` + `02` & Marquee `04a`:** PETG o PLA+ **Bianco Perla / Bianco Satinato** (o ASA Bianco su P1S/H2D).
- **Logo `04b` (`SPINCADE`):** PETG/PLA **Rosso Arcade** (o Arancio/Ciano Neon) su slot AMS #2.
- **Corpo Centrale `03`:** PETG **Grigio Antracite / Nero Grafite Opaco**.
- **Sportello Posteriore `10`:** PETG **Grigio Antracite** (a filo tono-su-tono) oppure **Blu-Grigio Metallizzato** a contrasto; stampa piatta sulla faccia interna senza supporti su P1S!
- **Plancia `05`:** PETG **Blu Astro City** (oppure Nero Grafite + Grafica Vinyl xTool M1 Ultra).
- **Bezel `06`:** PLA Matte / PETG **Nero Opaco** (zero riflessi attorno al display 7").
- **Meccanica `07`, `08`, `09`:** **PETG o ABS/ASA** (resistenza termica e rigidità su cuscinetti e motore NEMA 17).

### Impostazioni di Slicing
| Categoria | Ugello | Altezza Layer | Pareti (Wall Loops) | Infill | Note Critiche |
|---|---|---:|---:|---:|---|
| **Scocca (`01`, `02`, `03`, `10`)** | `0.4 mm` | `0.20 mm` (oppure `0.16 mm` adaptive su `R9.5` e schiena curva) | **4 pareti** | `15% Gyroid` | **Variable Layer Height** consigliata su `01`/`02`/`10` per superfici curve lisce come vetro! |
| **Plancia (`05`)** | `0.4 mm` | `0.20 mm` | **5 pareti** | `25% Gyroid` | Rigidità assoluta per scossoni vigorosi del joystick americano IL. |
| **Marquee AMS (`04a` + `04b`)** | `0.4 mm` | `0.20 mm` | **3 pareti** | `15% Gyroid` | **Piatto PEI Liscio o Textured**; `04b` è alto esattamente `0.60 mm` (**3 layer esatti** a `0.20 mm`). |
| **Meccanica (`07`, `08`, `09`)** | `0.4 mm` | `0.16 mm` (denti GT2 80T!) | **5 pareti** | `35% Gyroid` | Su `08_mozzo_cavo_GT2_80T_P1S.stl` usa **`0.16 mm`** e **`Arachne` wall generator** per denti GT2 perfetti. |

---

## 3. Procedura Stampa Multicolore AMS — Marquee `04a` + Logo `04b` (P1S Combo)

1. Apri **Bambu Studio** con profilo **Bambu Lab P1S 0.4 nozzle**.
2. Seleziona contemporaneamente **`04a_marquee_AMS_P1S.stl`** e **`04b_logo_spincade_AMS_P1S.stl`** e trascinali insieme sul piatto.
3. Alla domanda *"Load these files as a single object with multiple parts?"* rispondi **SÌ (Yes)**.
   - I due file condividono lo stesso sistema di coordinate (`flush delta = 0.0000 mm`), entrambi già orientati **FACE-DOWN** (faccia frontale del marquee appoggiata piatta su `Z = 0.000 mm`!).
4. Nella scheda **Objects**, assegna:
   - `04a_marquee_AMS_P1S` → **Slot AMS 1 (Bianco)**
   - `04b_logo_spincade_AMS_P1S` → **Slot AMS 2 (Rosso Arcade / Ciano)**
5. Imposta **First Layer Sequence** con il colore del logo stampato **per primo** (così le lettere `SPINCADE` risultano affilatissime senza sbavature!).
6. Con `0.20 mm` di layer height, l'AMS esegue **solo 3 cambi colore** (layer 1, 2 e 3) con spreco minimo di filamento!

---

## 4. Distinta Viteria & Inserti in Ottone a Caldo (Zero Colla)

| Tipo Inserto | Foro nel CAD | Quantità | Posizione |
|---|---:|---:|---|
| **M2.5 × 4 mm** | `Ø 3.5 mm` | **4 pz** | Colonnine `7 mm` Raspberry Pi 5 + Pimoroni NVMe Base (`58 × 49 mm`) in `03` |
| **M3 × 5 mm** | `Ø 4.2 mm` | **26 pz** | `6×` plancia in `03`, `4×` tetto marquee in `03`, **`4×` battuta sportello retro in `03`**, `4×` bezel `06`, `4×` display 7" in `07`, `4×` flangia mozzo `08` |
| **M4 × 8 mm** | `Ø 5.6 mm` | **16 pz** | `6×` fianco SX + `6×` fianco DX in `03`, `4×` mensola motore NEMA 17 in `03` |

### Componenti Meccanici & Controlli Compatibili
- **Display:** 7" IPS DSI (`165 × 102 mm`, fori `156 × 92 mm`) con cavo HDMI flessibile passante nel foro cavo `Ø 22 mm`.
- **Cuscinetti:** `2× 6806-2RS` (`30 × 42 × 7 mm`) accoppiati nella paratia inclinata `16°`.
- **Trasmissione:** Motore `NEMA 17` pancake + driver silenzioso `TMC2209` + puleggia motore `GT2 20T` → puleggia integrata `GT2 80T` (rapporto `4:1`) + cinghia chiusa `GT2`.
- **Finecorsa:** `2×` sensori Hall Effect (`0°` Orizzontale e `90°` Verticale TATE) + `1×` magnete neodimio `Ø 6 × 2 mm` nella flangia del mozzo `08`.
- **Plancia Controlli (`05`):** Area anteriore 100% libera e visibile (zero fori sotto il vano schermo):
  - **Sinistra (`X = -78 mm`):** Joystick **Industrias Lorenzo (IL) Eurojoystick** con piastra orientata **IN VERTICALE** (`Ø 24 mm`, fori M4 svasati `48 × 80 mm`).
  - **Centro-alto (`X = -18, Y = +16 mm`):** Spinner ottico **LPD3806** (`Ø 12 mm` + `3× M3` su `Ø 30 mm BC`), arretrato rispetto ai pulsanti per non intralciare il polso.
  - **Destra (`X = +24..+96.5 mm`):** `6×` pulsanti concavi **IL PSL-L** (`Ø 28.4 mm`) su 2 file curve ergonomiche (`A/B/X` sotto, `Y/L1/R1` sopra, interasse `34.4–35.2 mm`).
- **Frontale Sotto-Plancia (`03`):** `2×` pulsanti **IL PSL-L (`Ø 28.4 mm`)** per **`START`** (`X = -42 mm`) e **`SELECT / HOTKEY`** (`X = +42 mm`), centrati a `Z = 32.5 mm` perpendicolari al frontale inclinato `8°` con pieno spazio interno per barilotto + microswitch Cherry.
- **Manutenzione & Raffreddamento (`10`):** Sportellino posteriore curvo a filo (`189.3 × 174.3 mm`, gioco `0.35 mm/lato`, fissaggio rapido `4× M3` svasate) con **ventola posteriore `60 mm`** (`50 × 50 mm M4`) integrata; I/O basso (`Pi 5`, `DC`, interruttore, `IEC C14`) fisso sotto la finestra. Porta **DB15 Neo Geo Player 2** sul fianco DX (`02`), `4×` piedini antiscivolo `Ø 22 mm` sul fondo.

---

## 5. Sequenza Rapida di Assemblaggio

1. **Inserti a caldo:** Pianta tutti gli inserti in ottone (`M2.5`, `M3`, `M4`) con saldatore a `230–250°C` prima di montare qualsiasi elettronica (inclusi i `4× M3` sulla battuta interna dello sportello posteriore in `03`).
2. **Meccanica schermo nel Corpo Centrale (`03`):**
   - Inserisci i `2×` cuscinetti `6806-2RS` nella sede `Ø 42.3 mm` della paratia inclinata `16°`.
   - Infila i `2×` sensori Hall nelle tasche `0°` e `90°` e monta la `09_staffa_nema17_P1S` sulla mensola interna (`4× M4`).
   - Passa il mozzo `08_mozzo_cavo_GT2_80T` (con magnete `Ø 6×2 mm`) nei cuscinetti, tensiona la cinghia `GT2` sulle asole della staffa NEMA 17, e avvita la culla `07_culla_7pollici` (`4× M3` svasate).
   - Monta il display 7" nella culla facendo passare il cavo flessibile nel foro cavo `Ø 22 mm`, poi fissa il `06_bezel_P1S` (`4× M3` da dietro la paratia frontale).
3. **Elettronica nel fondo & Sportello Posteriore (`10`):**
   - Avvita **Raspberry Pi 5 + Pimoroni NVMe Base** sulle 4 colonnine `7 mm` (`4× M2.5`) e fissa presa alimentazione/interruttore sul telaio inferiore fisso.
   - Monta la **ventola `60 mm`** sulla faccia interna piatta dello sportello `10_sportello_posteriore_P1S` (`4× M4`) e chiudi lo sportello sulla battuta posteriore con le `4× M3` svasate.
4. **Marquee (`04a`+`04b`), Frontale (`03`) e Plancia (`05`):**
   - Monta i 2 speaker nel marquee e avvitalo sul tetto del corpo centrale (`4× M3`).
   - Installa i 2 pulsanti IL PSL-L **`START` / `SELECT (HOTKEY)`** nei fori frontali sotto-plancia di `03`.
   - Cabla joystick IL (piastra verticale), Spinner `LPD3806` e i 6 pulsanti IL PSL-L sulla plancia `05` e fissala al corpo centrale (`6× M3` svasate).
5. **Chiusura a Sandwich con le Guance Scolpite (`01` SX e `02` DX):**
   - Fissa il connettore **DB15 Player 2** nella tasca incassata del fianco DX (`02`).
   - Chiudi le due guance laterali sul corpo centrale con le **`12×` viti `M4`** (6 per lato) → struttura monolitica a **flessione zero**! Per ogni futuro intervento interno, basta svitare le `4× M3` dello sportello posteriore `10` senza toccare guance né cavi di alimentazione.
