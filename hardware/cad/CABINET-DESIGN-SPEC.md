# RetroLab / SpinCade 7" Tabletop — Specifica di Industrial Design, Meccanica e Produzione Ibrida

> **Progetto:** RetroLab Arcade Tabletop (Raspberry Pi 5 + Display 7" DSI Motorizzato 0° ↔ 90°)  
> **Committente:** Davide A. Cusano  
> **Revisione:** 2.0 — Specifica Costruttiva Ibrida (Laser 40W + Stampa 3D)  
> **File CAD associato:** [`spincade_cabinet_parametric.scad`](spincade_cabinet_parametric.scad)

---

## 1. Filosofia Costruttiva Ibrida (Laser 40W + Stampa 3D)

Per massimizzare rigidità strutturale (*zero-flex*), velocità di produzione e qualità da prodotto boutique sfruttando al 100% il laboratorio di Davide, la scocca adotta un'**architettura ibrida**:

* **Struttura portante e pannelli piani → Taglio Laser 40W (Bambu Lab H2D Full Laser Combo):** fianchi laterali, base, schienale I/O, paratia schermo, plancia comandi e marquee tagliati in **compensato di betulla 6 mm** (o MDF 6 mm / acrilico colato nero 4–5 mm per il top plancia) con incastri **finger-joint** calibrati sul kerf laser.
* **Cinematica di precisione e supporti elettronici → Stampa 3D (Bambu Lab P1S Combo / H2D):** culla rotante del display 7", mozzo albero cavo con puleggia GT2 integrata, staffa NEMA 17 asolata, slitta Raspberry Pi 5 + Pimoroni NVMe Base, supporti finecorsa Hall e cornice frontale circolare copri-rotazione stampati in **PETG / PETG-CF / ASA** (resistenza termica > 80 °C).
* **Grafiche e finitura → xTool M1 Ultra 10W:** side-art laterali in vinile laminato opaco, maschera marquee backlit e icone porte posteriori.

---

## 2. Dimensioni Esterne di Ingombro e Cerchio di Rotazione del 7"

Il cabinato è dimensionato per essere compatto su scrivania ma pienamente ergonomico per mani adulte, pulsanti americani concavi da 28 mm (~65 mm di profondità sotto-plancia), joystick bat-top **OmiRetro** e spinner ottico **LPD3806**.

### 2.1 Ingombri Generali del Cabinato

| Parametro | Valore Nominale | Note Ingegneristiche |
| :--- | :---: | :--- |
| **Larghezza esterna (L)** | **304 mm** | Luce interna **292 mm** (con pannelli da 6 mm). Ospita comodamente joystick + 6 pulsanti 28 mm + spinner senza affollamento. |
| **Profondità esterna (P)** | **300 mm** | Plancia anteriore ~175 mm + corpo testata e vano meccanica/Pi 5 posteriore ~125 mm. |
| **Altezza esterna (H)** | **355 mm** | Base plancia anteriore **92 mm** (luce utile interna ≥ 80 mm per pulsanti da 65 mm + faston + zavorra), zona schermo centrale, testata marquee + speaker. |
| **Inclinazione Plancia** | **7°** | Riduce l'affaticamento dei polsi durante il gioco su scrivania. |
| **Inclinazione Schermo** | **12°** *(indietro)* | Angolo di visione ottimale da seduti su scrivania. |
| **Peso Target Finale** | **3.2 – 4.0 kg** | Con zavorra sul fondo (+1.2–1.5 kg) e 4 piedini antiscivolo in gomma/TPU per resistere alle spinte del bat-top. |

### 2.2 Verifica Geometrica del Cerchio di Rotazione (Display 7" DSI)

Il display 7" IPS DSI `800×480` driver-free ha dimensioni nominali di **`165.0 × 102.0 × 12.3 mm`** (area attiva `~154 × 86 mm`).

$$\text{Diagonale reale} = \sqrt{165^2 + 102^2} = \sqrt{27225 + 10404} = \mathbf{193.98\text{ mm}}$$

| Quota di Rotazione | Valore | Margine / Funzione |
| :--- | :---: | :--- |
| **Diagonale pannello 7"** | `194.0 mm` | Ingombro teorico massimo degli spigoli del PCB/vetro. |
| **Diametro culla rotante 3D** | **`204.0 mm`** | `+5.0 mm` radiali di parete strutturale protettiva attorno agli spigoli. |
| **Foro circolare paratia laser** | **`210.0 mm`** | **`+3.0 mm` di luce radiale** (`6 mm` sul diametro) per rotazione libera senza sfregamenti. |
| **Diametro esterno Bezel frontale** | **`224.0 mm`** | Ricopre di `7.0 mm` per lato il taglio laser sulla paratia, creando l'effetto oblò/monolite pulito. |
| **Margine laterale interno** | `34.0 mm` / lato | `(292 - 224) / 2 = 34 mm` di struttura piena sui fianchi della paratia. |

### 2.3 Layout Ergonomico Plancia Controlli (Top 292 × 175 mm utili)

* **Joystick Bat-Top OmiRetro (Sinistra):** asse a **`X = 64 mm`** dal bordo interno sinistro, **`Y = 85 mm`** dal bordo anteriore. Area libera ≥ 45 mm attorno all'asta per impugnatura piena.
* **6× Pulsanti Americani Concavi 28 mm (Centro):** layout curvo ergonomico 2×3 (ispirazione Vewlix/American), interasse **`36 mm`** orizzontale e **`36 mm`** verticale (garantisce ≥ 3 mm liberi tra le ghiere di serraggio inferiori):
  * Colonna 1: `X = 146 mm` (`Y = 66 / 102 mm`)
  * Colonna 2: `X = 182 mm` (`Y = 74 / 110 mm`)
  * Colonna 3: `X = 218 mm` (`Y = 70 / 106 mm`)
* **Spinner Ottico `LPD3806` (Destra-Alto):** centro a **`X = 260 mm`**, **`Y = 128 mm`**. Fuori dalla traiettoria del palmo destro sui 6 pulsanti, immediatamente raggiungibile per *Arkanoid*, *Tempest* e *Tron*.
* **Pulsanti di Servizio (Start / Select / Coin-Hotkey):** 3× pulsanti da `24 mm` (o `16 mm`) sulla fascia frontale alta sotto-plancia o sul bordo superiore sinistro della plancia (`Y = 148 mm`, `X = 115 / 147 / 179 mm`) per evitare pressioni accidentali.
* **Connettività Esterna:**
  * **Fianco Destro:** taglio laser incassato per porta **DB15 femmina** (Player 2 Neo-Geo/SuperGun).
  * **Pannello Posteriore:** presa alimentazione **DC / IEC C14**, interruttore generale a bilanciere, griglia estrazione ventola **40/60 mm**, porta servizio **USB + microSD**.
  * **Frontale Alto / Marquee:** 2× **speaker stereo** (`Ø 40–50 mm`) incassati ai lati o sotto il marquee retroilluminato.

---

## 3. Spaccato Meccanico dell'Asse di Rotazione (0° ↔ 90°)

Tutta l'elettronica pesante e calda (**Raspberry Pi 5 + Pimoroni NVMe Base + Active Cooler + TMC2209**) rimane **stazionaria sulla base**. Attraverso l'asse di rotazione passa **un solo cavo video flessibile** (cavo FPC/HDMI ultra-sottile su adattatore passivo DSI-HDMI), con torsione distribuita su 90° praticamente nulla.

### 3.1 Diagramma Architetturale (Flusso Meccanico e Cavi)

```mermaid
flowchart LR
    subgraph FRONT["Lato Anteriore (Rotante 0° <-> 90°)"]
        BEZEL["Cornice Circolare 3D\n+ Vetro Acrilico Fumé 2mm"]
        DISP["Display 7&quot; IPS DSI\n(165x102x12.3 mm)"]
        CRADLE["Culla Stampata 3D\n(PETG/ASA, Ø 204 mm)"]
        BEZEL --> DISP --> CRADLE
    end
    subgraph AXIS["Paratia Fissa + Albero Cavo"]
        BAFFLE["Paratia Legno 6mm\n(Foro Ø 210 mm)"]
        BEAR["2x Cuscinetti 6806-2RS\n(30x42x7 mm, distanziati 16 mm)"]
        HUB["Mozzo Albero Cavo 3D\n(Ø est 30 mm / Ø int 22 mm)"]
        PULLEY["Puleggia GT2 80T (o 60T)\nIntegrata sul Mozzo"]
        CRADLE ==>|"4x Viti M3 su flangia"| HUB
        HUB ---|"Scorrimento rotazionale"| BEAR
        BEAR ---|"Sede fissa avvitata"| BAFFLE
        HUB --- PULLEY
    end
    subgraph DRIVE["Trasmissione & Elettronica Fissa"]
        NEMA["NEMA 17 Pancake\n+ Puleggia 20T + Cinghia GT2"]
        HALL["2x Sensori Hall (0° / 90°)\n+ Battute TPU (-2° / +92°)"]
        PI5["Raspberry Pi 5 + Pimoroni NVMe\n(Fisso su Base)"]
        NEMA -->|"Cinghia chiusa GT2 (4:1 o 3:1)"| PULLEY
        HALL -.->|"Magnete Ø 6x2 mm"| PULLEY
        PI5 -->|"Cavo FPC/HDMI nel foro Ø 22 mm"| DISP
    end
```

### 3.2 Sezione Assiale Strato per Strato (Vista in Sezione Laterale)

```text
  LATO GIOCATORE (Fronte, inclinato 12°)              LATO INTERNO CABINATO (Retro)
  ==================================================================================
  [1] Vetro Acrilico Fumé 2mm (Laser)
   | [2] Bezel Circolare Frontale (3D PETG)
   |  | [3] Display 7" DSI (165x102x12.3mm)
   |  |  | [4] Culla Rotante 3D (PETG/ASA)
   |  |  |  |                                    [7] Cuscinetto B (6806-2RS)
   |  |  |  | [5] Paratia Legno 6mm (Fissa)       |  [8] Puleggia GT2 80T (integrata)
   |  |  |  |  | [6] Cuscinetto A (6806-2RS)      |   |
   |  |  |  |  |  |                               |   |    === Cinghia GT2 ===> [NEMA 17 20T]
   +--+--+--+--+--+-------------------------------+---+
               |  [=== Mozzo Albero Cavo Ø30 ===]     |
               |     (Foro passacavo libero Ø22)  <======= Cavo HDMI/FPC Ultra-Thin ===> [Pi 5]
               |  [=== Mozzo Albero Cavo Ø30 ===]     |
   +--+--+--+--+--+-------------------------------+---+
               ^                                  ^
               |____ Alloggiamento Doppio Cuscinetto (3D, avvitato alla paratia) ____|
```

### 3.3 Sequenza di Montaggio dell'Asse di Rotazione

1. **Paratia Fissa (Laser 6 mm):** fissare il supporto fisso porta-cuscinetti (3D) sul retro della paratia mediante 4× viti M4 + dadi autobloccanti/inserti.
2. **Inserimento Cuscinetti:** inserire a pressione controllata i **2× cuscinetti `6806-2RS`** (`30×42×7 mm`, oppure `6805-2RS` `25×37×7 mm` modificando il parametro CAD) nelle rispettive sedi distanziate di **16 mm** (elimina completamente il gioco/beccheggio del display).
3. **Mozzo Albero Cavo + Puleggia GT2:** inserire il mozzo cavo dal retro attraverso entrambi i cuscinetti fino in battuta; serrare la flangia anteriore della **Culla Display 7"** sul mozzo con 4× viti **M3×12** su inserti a caldo in ottone (bloccando assialmente il pacco cuscinetti).
4. **Trasmissione GT2:** montare la staffa **NEMA 17 Pancake** sulla paratia fissa tramite le 4 asole di tensionamento, calzare la cinghia chiusa GT2 (larghezza 6 mm) tra puleggia motore **20T** e puleggia mozzo **80T** (rapporto **4:1**, Ø primitivo `50.93 mm`; oppure **60T**, rapporto **3:1**, Ø primitivo `38.20 mm` se si usa `6805-2RS`), e tensionare senza forzare.
5. **Finecorsa Hall e Battute:** montare i 2 sensori **Hall A3144** a `0°` e `90°`, inserire il magnete al neodimio `Ø 6×2 mm` nella flangia della puleggia e verificare che i perni di battuta meccanica (con cappuccio TPU) fermino la corsa a `-2°` e `+92°`.
6. **Cablaggio e Display:** far passare il cavo flessibile video nel foro centrale libero (`Ø 22 mm`), collegare il display 7" DSI, fissarlo nella culla con 4× viti M3 e chiudere frontalmente con il bezel circolare + disco in acrilico fumé 2 mm.

---

## 4. Distinta Pezzi: Laser 40W vs Stampa 3D

### 4.1 Regole di Tolleranza e Kerf

| Tecnologia / Macchina | Parametro di Tolleranza | Valore Standard | Note Operative |
| :--- | :--- | :---: | :--- |
| **Laser 40W (Bambu H2D)** | **Kerf (compenso taglio)** | **`0.15 mm`** *(0.075 mm/lato)* | Per incastri finger-joint solidi su betulla 6 mm (verificare con provino a pettine su lotto reale). |
| **Laser 40W (Acrilico)** | **Fori pulsanti / viti** | **`+0.20 mm`** | Evita cricche sull'acrilico colato durante il serraggio delle ghiere. |
| **Stampa 3D (P1S / H2D)** | **Gioco accoppiamenti smontabili** | **`0.25 mm`** | Per scorrimenti, incastri culla/bezel e sedi PCB. |
| **Stampa 3D (Cuscinetti)** | **Press-fit controllato** | **`+0.15 mm` OD / `-0.10 mm` ID** | Da validare con provino rapido da 10 minuti prima della stampa definitiva. |
| **Inserti a caldo M3** | **Foro sede inserto (OD 4.6 mm)** | **`Ø 4.0 mm`** (prof. ≥ 7 mm) | Parete perimetrale minima ≥ 2.4 mm (4 perimetri). |

### 4.2 Distinta Parti Taglio Laser 40W (Bambu Lab H2D)

| ID | Componente | Qtà | Materiale Consigliato | Spessore | Note / Lavorazioni |
| :-: | :--- | :-: | :--- | :-: | :--- |
| **L01** | Fianco Sinistro | 1 | Compensato Betulla / MDF | `6.0 mm` | Finger-joint perimetrali, profilo inclinato 12° (schermo) e 7° (plancia). |
| **L02** | Fianco Destro | 1 | Compensato Betulla / MDF | `6.0 mm` | Come L01 + **taglio incassato porta DB15 Player 2**. |
| **L03** | Pannello Base Inferiore | 1 | Compensato Betulla / MDF | `6.0 mm` | Fori fissaggio slitta Pi 5, vano zavorra, feritoie presa aria inferiore, piedini. |
| **L04** | Paratia Centrale Display | 1 | Compensato Betulla / MDF | `6.0 mm` | Foro circolare **`Ø 210 mm`**, fori montaggio sede cuscinetti e staffa NEMA 17. |
| **L05** | Plancia Controlli (Struttura) | 1 | Compensato Betulla / MDF | `6.0 mm` | Fori joystick OmiRetro, 6× pulsanti 28 mm, spinner LPD3806, 3× servizio. |
| **L06** | Top Plancia Estetico *(opz.)* | 1 | Acrilico Colato Nero Lucido | `3.0 mm` | Sovrapposto a L05 (o sostitutivo se acrilico 5 mm) per finitura *Piano Black*. |
| **L07** | Schienale Posteriore I/O | 1 | Compensato Betulla / Acrilico | `6.0 mm` / `4.0 mm` | Presa DC/IEC, interruttore, griglia ventola 40/60 mm, porta servizio USB/SD. |
| **L08** | Pannello Frontale Basso + Fascia Speaker | 2 | Compensato Betulla / MDF | `6.0 mm` | Chiusura frontale sotto-plancia + supporto 2× speaker stereo sotto marquee. |
| **L09** | Marquee Diffusore | 1 | Acrilico Opalino Bianco | `3.0 mm` | Retroilluminato da striscia LED 5V COB + grafica vinile xTool M1 Ultra. |
| **L10** | Vetro Protettivo Rotante | 1 | Acrilico Fumé (40–50%) | `2.0 mm` | Disco circolare incassato a filo nel bezel 3D frontale. |

### 4.3 Distinta Parti Stampa 3D (Bambu Lab P1S / H2D)

| ID | Componente | Qtà | Materiale | Orientamento di Stampa & Settaggi |
| :-: | :--- | :-: | :--- | :--- |
| **P01** | **Culla Rotante Display 7"** (`display_cradle`) | 1 | **PETG / PETG-CF** | **Piatta sul dorso**, 0.20 mm, 4 perimetri, 25% gyroid. Zero supporti necessari. |
| **P02** | **Mozzo Albero Cavo + Puleggia GT2** (`hollow_shaft_hub`) | 1 | **ASA / PETG-CF** | **Verticale su flangia puleggia**, 0.16 mm (per denti GT2 precisi!), 5 perimetri, 40–50% infill. |
| **P03** | **Alloggiamento Doppio Cuscinetto** (integrabile in P02/assieme) | 1 | **ASA / PETG-CF** | **Verticale su flangia di montaggio**, 0.20 mm, 4 perimetri, 30% infill. |
| **P04** | **Staffa Motore NEMA 17 Asolata** (`nema17_bracket`) | 1 | **ASA / PETG-CF** | **Sul lato piatto della flangia L**, 0.20 mm, 4 perimetri, 35% infill (resistenza termica motore!). |
| **P05** | **Slitta Raspberry Pi 5 + Pimoroni NVMe** (`pi5_nvme_tray`) | 1 | **PETG / ABS** | **Piatta sulla base**, 0.20 mm, 3 perimetri, 20% infill, distanziali `7 mm` integrati per M2.5. |
| **P06** | **Cornice Frontale Circolare (Bezel)** | 1 | **PETG-CF / PLA-CF** | **Face-down su piatto PEI testurizzato**, 0.16 mm, finitura opaca uniforme. |
| **P07** | **Supporti Finecorsa Hall + Tamponi Battuta** | 2+2 | **PETG + TPU 95A** | Supporti Hall in PETG; cappucci battuta finecorsa (`-2°`/`+92°`) in TPU 95A ammortizzante. |

---

## 5. Tabella "Misure col Calibro da Confermare" (Pre-Export Definitivo)

> [!IMPORTANT]
> Prima di esportare i file `.stl` e `.svg`/`.dxf` definitivi per il taglio laser e la stampa, rilevare queste **8 misure chiave** con calibro digitale (`±0.1 mm`). Aggiornando i relativi parametri in testa a [`spincade_cabinet_parametric.scad`](spincade_cabinet_parametric.scad), l'intero cabinato si rigenera automaticamente al decimo di millimetro.

| # | Componente / Quota da Misurare | Valore Attuale CAD | Valore Rilevato (Calibro) | Parametro OpenSCAD da Aggiornare |
| :-: | :--- | :---: | :---: | :--- |
| **1** | **Display 7" DSI — Dimensioni Esterne (L × H × P)** | `165.0 × 102.0 × 12.3 mm` | `[ ____ × ____ × ____ mm ]` | `display_w`, `display_h`, `display_d` |
| **2** | **Display 7" DSI — Interasse Fori M3 Posteriori (X × Y) e Area Attiva** | `154 × 86 mm` *(attiva)* / `156 × 92 mm` *(fori)* | `[ ____ × ____ mm ]` | `display_active_w/h`, `display_mount_x/y` |
| **3** | **Pulsanti Americani OmiRetro — Diametro Filetto & Ghiera** | Foro `Ø 28.8 mm` *(ghiera Ø 33 mm)* | `[ Ø ____ mm \| Ø ____ mm ]` | `button_hole_d`, `button_pitch` |
| **4** | **Joystick Bat-Top OmiRetro — Piastra (L × P), Interasse Fori e Foro Asta** | `97 × 65 mm` / fori `80 × 48 mm` / asta `Ø 24 mm` | `[ ____×____ \| ____×____ \| Ø___ ]` | `joy_plate_w/h`, `joy_hole_x/y`, `joy_shaft_d` |
| **5** | **Spinner Ottico `LPD3806` — Diametro Corpo, Flangia/Fori e Albero** | Corpo `Ø 38 mm` / fori `3×M3 @ Ø 30 mm` | `[ Ø ____ mm \| Ø ____ mm ]` | `spinner_body_d`, `spinner_mount_bcd` |
| **6** | **Cuscinetto Scelto (Codice Reale: `6806-2RS` vs `6805-2RS`)** | `6806-2RS` (`30 × 42 × 7 mm`) | `[ ____ × ____ × ____ mm ]` | `bearing_id`, `bearing_od`, `bearing_w` |
| **7** | **Spessore Reale Pannelli Legno/MDF e Acrilico Top** | Legno `6.0 mm` / Acrilico `3.0 mm` | `[ ____ mm \| ____ mm ]` | `panel_thick`, `acrylic_top_thick` |
| **8** | **Cinghia GT2 e Puleggia Motrice Disponibili (+ Lunghezza NEMA 17)** | `20T → 80T` / Cinghia `240 mm` / NEMA `23 mm` | `[ __T \| L=___ mm \| NEMA ___ mm ]` | `gt2_teeth_small`, `gt2_teeth_big`, `nema17_len` |

---

*Prossimo passo operativo: una volta inserite le 8 misure reali in `spincade_cabinet_parametric.scad`, lanciare i 3 provini fit-test rapidi (fori pulsanti/kerf laser, press-fit cuscinetto, ingranamento denti GT2) e procedere all'export di tutti gli STL e SVG/DXF.*
