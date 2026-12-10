# RetroLab / SpinCade — Industrial Design, Meccanica di Precisione e Piano CAD 3D/Laser

> **Revisione:** 1.0 — Specifica Ingegneristica Preliminare  
> **Standard di Progetto:** Precisione millimetrica, zero flessioni strutturali (*zero-flex*), finitura da prodotto boutique/museale, produzione ottimizzata multi-macchina (Stampa 3D + Laser 40W + Vinile).

---

## 1. Concept di Industrial Design ed Ergonomia

**RetroLab / SpinCade** nasce per unire la presenza scenica di un autentico bartop arcade da sala giochi anni '80/'90 con la raffinatezza costruttiva dell'elettronica industriale contemporanea. Il fulcro estetico e funzionale è il **bezel circolare rotante nero/fumé a filo scocca**, capace di ruotare in modo fluido e silenzioso lo schermo 8" DSI tra modalità **0° Orizzontale** e **90° Verticale (TATE)**, sormontato da un **marquee retroilluminato** con logo *RetroLab / SpinCade*.

### 1.1 Proporzioni Armoniose e Ingombri Generali

Le proporzioni sono calcolate attorno a due vincoli fisici inderogabili:
1. Il **diametro di inviluppo rotazionale** dello schermo 8" DSI (diagonale pannello ~203 mm + cornice tecnica → diametro bezel rotante ~238–246 mm).
2. La **profondità dei pulsanti americani originali concavi da 28 mm** (~65 mm inclusi microswitch e faston) + l'ergonomia reale di una plancia 1P con joystick americano bat-top e spinner ottico.

| Dimensione | Valore Target | Note Ingegneristiche |
| :--- | :---: | :--- |
| **Larghezza totale (L)** | **280 mm** *(range 275–285 mm)* | Allinea visivamente la plancia 1P con la testata circolare (margini laterali simmetrici da ~17–20 mm rispetto al bezel rotante Ø 240 mm). |
| **Profondità totale (P)** | **315 mm** | Plancia anteriore ~180 mm + corpo testata/meccanica posteriore ~135 mm. |
| **Altezza totale (H)** | **410 mm** | Base plancia (90 mm frontale → 108 mm posteriore) + zona schermo circolare (250 mm) + testata marquee (65 mm). |
| **Altezza Base Plancia** | **90 mm** *(fronte)* | Garantisce ≥ 75 mm di luce interna utile sotto il top da 3 mm: ospita comodamente i 65 mm dei pulsanti americani + cablaggio + zavorra sul fondo. |
| **Inclinazione Plancia** | **6° – 8°** | Riduce l'affaticamento dei polsi durante le sessioni prolungate su scrivania. |
| **Inclinazione Schermo** | **12°** *(indietro)* | Angolo di visione ottimale da postazione seduta su scrivania (altezza occhi ~45–55 cm dal piano). |
| **Peso Target Finale** | **3.5 – 4.2 kg** | Di cui almeno **1.8 – 2.2 kg** concentrati nella piastra di base per stabilità assoluta con joystick americano a molla rigida. |

### 1.2 Architettura Visiva e Sezione Laterale (Schema Concettuale)

```text
               [ MARQUEE RETROILLUMINATO ]  <-- Acrilico opalino 3mm + LED 5V diffusi
              /---------------------------\
             |      _________________      |  <-- Testata inclinata 12°
             |    /                   \    |
             |   |   BEZEL CIRCOLARE   |   |  <-- Ø ~240 mm rotante a filo (acrilico fumé 2mm)
             |   |   [ Schermo 8" DSI ]|   |      Albero cavo su doppio cuscinetto posteriore
             |    \___________________/    |
              \___________________________/
               |   [Start][Sel][HotKey]  |    <-- Fascia servizio incassata (AMS multicolore)
      _________|_________________________|
     /  [BAT-TOP]   (O)(O)(O)   ((SPIN))  \   <-- Top acrilico nero lucido 3mm (Laser 40W)
    /               (O)(O)(O)              \      Profondità plancia: 180 mm | Largh: 280 mm
   |----------------------------------------| <-- Altezza base: 90 mm (luce per 65mm bottoni)
   | [Pi 5 + NVMe]  [TMC2209]  [ZAVORRA]    | <-- Elettronica 100% fissa in base + piedini gomma
   +========================================+
```

### 1.3 Ergonomia del Pannello Comandi (Control Panel 1P)

* **Joystick Americano Bat-Top (sinistra):** Posizionato a **62 mm** dal bordo sinistro e **95 mm** dal bordo anteriore. Spazio libero minimo di 45 mm attorno all'asta per impugnatura piena senza interferenze con la spalla laterale.
* **6× Pulsanti Americani Concavi da 28 mm (centro):** Layout curvo ergonomico a 2 file da 3 (ispirazione Capcom/American Arcade ergonomico), interasse centro-centro **35 mm** (i pulsanti americani hanno ghiera superiore da ~32–33 mm: un interasse di 35 mm lascia 2–3 mm puliti e impedisce collisioni tra le ghiere di serraggio inferiori). Distanza tra asse joystick e primo pulsante: **78–82 mm**.
* **Spinner Ottico da 28 mm (destra / alto-destra):** Posizionato nell'angolo superiore destro della plancia (a ~45 mm dal bordo destro e ~55 mm dal bordo superiore del top), completamente fuori dalla traiettoria del palmo destro durante l'uso dei 6 pulsanti, ma immediatamente accessibile per *Arkanoid*, *Tempest*, *Tron* e *Pole Position*.
* **Pulsanti di Servizio (Start / Select-Coin / Hotkey):** 3 pulsanti compatti da 16 mm (o 24 mm a bassa profondità) collocati sulla **fascia inclinata di raccordo** tra plancia e schermo (o sulla fascia frontale alta), protetti da pressioni accidentali durante il gioco.
* **Connettività Esterna Integrata a Filo:**
  * **Fianco Destro (incassata):** Porta **DB15 femmina** standard Neo-Geo/SuperGun per collegare un arcade stick esterno Player 2 plug-and-play.
  * **Pannello Posteriore (incassato):** 2× prolunghe USB-A a pannello, slot di accesso rapido microSD/servizio, porta USB-C PD (o jack DC 5V/5A – 12V step-down), interruttore generale a bilanciere illuminato e griglia di estrazione aria calda.

### 1.4 Palette Materiali e Finiture

* **Scocca Strutturale:** Nero opaco leggermente testurizzato (**PETG-CF** o **ASA/ABS** opaco) per un aspetto satinato privo di linee di layer evidenti.
* **Top Plancia:** **Acrilico colato nero lucido (*Piano Black*) da 3 mm** tagliato al laser, fissato con viti svasate nere a filo (oppure sistema *blind-mount* con perni filettati incollati/incassati da sotto per una superficie totalmente priva di viti a vista).
* **Bezel Circolare Rotante:** Anello perimetrale stampato con finitura opaca + **lente circolare in acrilico fumé (trasmissione luminosa ~40–50%) da 2 mm** a filo, che a schermo spento crea l'effetto "monolite nero continuo" nascondendo la cornice tecnica del pannello DSI.
* **Marquee Superiore:** Acrilico opalino diffusore da 3 mm con grafica *RetroLab / SpinCade* retroilluminata da striscia LED 5V ad alta densità (COB LED) per diffusione perfettamente uniforme senza *hotspot*.
* **Dettagli Metallici:** Targhetta seriale posteriore in **alluminio anodizzato nero inciso al laser** (modello, numero seriale, voltaggio, logo RetroLab).

---

## 2. Strategia Multi-Macchina del Laboratorio

Il progetto è ingegnerizzato fin dall'origine per sfruttare il punto di forza specifico di ciascuna macchina presente in laboratorio, eliminando compromessi strutturali o estetici.

| Macchina | Area / Capacità | Parti Assegnate | Materiali & Settaggi Chiave |
| :--- | :--- | :--- | :--- |
| **Bambu Lab H2D Full Laser Combo** *(Stampa 3D)* | **325 × 320 mm** + Doppio Ugello | • Fianchi laterali **monoblocco senza giunture**<br>• Base chassis unibody<br>• Anello rotante completo (Ø ~240 mm in pezzo unico)<br>• Guscio testata superiore | **PLA-CF / PETG-CF** (estetica opaca + rigidità) con materiale di supporto dedicato sul secondo ugello per sedi interne impeccabili (0.20 mm layer, 4 perimetri, 25% gyroid). |
| **Bambu Lab H2D Full Laser Combo** *(Laser 40W)* | Taglio & Incisione Laser 40W | • **Top plancia** con fori calibrati al 0.1 mm<br>• **Vetro protettivo circolare** fumé/trasparente<br>• **Marquee** opalino + maschera nera<br>• **Piastra I/O posteriore** e targhetta seriale | • Acrilico colato nero lucido 3 mm<br>• Acrilico fumé 2 mm<br>• Acrilico opalino 3 mm<br>• Alluminio anodizzato nero (incisione) |
| **Bambu Lab P1S Combo** *(Camera chiusa + AMS)* | **256 × 256 mm**, Camera Chiusa, Multicolore | • **Meccanica strutturale e termica:** staffa NEMA 17, sede doppio cuscinetto, albero cavo, puleggia condotta GT2 80T, staffa Pi 5 + NVMe, supporti finecorsa.<br>• **Inserti AMS a filo:** fascia pulsanti servizio con icone, tacche 0°/90° sul bezel, badge frontale. | • **ASA / ABS / PETG-CF** (resistenza termica > 80°C vicino a motore NEMA 17 e Pi 5; **mai PLA** sulla cinematica).<br>• Stampa *face-down* su piatto PEI testurizzato per scritte a filo perfette. |
| **Anycubic Kobra 3 Combo & Kobra 2 Pro** | Produzione rapida in parallelo | • Tutti i **provini fit-test da 10 minuti**<br>• Vassoi porta-zavorra interni, canaline passacavi, distanziali, clip cavi, piedini/tamponi in **TPU 95A**. | PLA rapido per test geometrici; PETG per parti interne non critiche; TPU 95A per smorzatori finecorsa. |
| **xTool M1 Ultra 10W** | Taglio lama / stampa & taglio precisione | • **Side-art laterali** sagomate al decimo di mm<br>• Grafica *control panel underlay* (opzionale sotto plexiglass trasparente)<br>• Decalcomanie icone porte posteriori (DB15, USB, SD, Power). | Vinile adesivo polimerico con laminazione opaca antigraffio; vinile backlit per il marquee. |

---

## 3. Cinematica di Rotazione di Precisione Millimetrica

La meccanica di rotazione deve soddisfare quattro requisiti ferrei: **silenziosità da salotto**, **gioco meccanico nullo (*zero wobble*)**, **zero stress sul cavo video** e **ripetibilità esatta a 0° e 90°**.

### 3.1 Architettura a Elettronica Stazionaria e Albero Cavo (*Hollow Shaft*)

Tutta l'elettronica pesante e calda (**Raspberry Pi 5 + NVMe SSD HAT + Driver TMC2209 + distribuzione alimentazione**) è ancorata rigidamente al telaio della base. Sul gruppo rotante viaggiano **esclusivamente** lo schermo 8" DSI e il micro-adattatore passivo DSI-to-HDMI fissato sul retro del pannello.

L'unico collegamento che attraversa l'asse di rotazione è un **cavo HDMI ultra-sottile flessibile** (diametro esterno ~3.5 mm, preferibilmente tipo micro-coassiale *ultra-flex* o FPC con connettori dritti/90° compatti).

```mermaid
flowchart LR
    subgraph BASE["Base Stazionaria (Fissa)"]
        PI["Raspberry Pi 5 + NVMe HAT"] -->|"Flat DSI corto"| ADP1["Adattatore DSI->HDMI (Fisso)"]
        TMC["Driver TMC2209 (StealthChop2)"] -->|"Step/Dir"| NEMA["NEMA 17 Pancake (20-23mm)"]
    end
    subgraph SHAFT["Asse di Rotazione (Albero Cavo)"]
        ADP1 -->|"Cavo HDMI Ultra-Thin (Ø 3.5mm)"| HOLLOW["Mozzo Cavo Ø interno 24mm\n(Doppio Cuscinetto 6808-2RS)"]
        NEMA -->|"Puleggia 20T + Cinghia GT2"| PULLEY["Puleggia 80T (Riduzione 4:1)"]
        PULLEY --> HOLLOW
    end
    subgraph HEAD["Gruppo Rotante (0° <-> 90°)"]
        HOLLOW -->|"Service Loop 90° morbido"| ADP2["Adattatore HDMI->DSI (Rotante)"]
        ADP2 -->|"Flat DSI"| SCREEN["Schermo 8 pollici DSI + Bezel Fumé"]
    end
```

### 3.2 Supporto Assiale: Doppio Cuscinetto a Sezione Sottile (Zero Beccheggio)

Un singolo cuscinetto sottile o un *Lazy Susan* economico introduce inevitabilmente gioco assiale (lo schermo "balla" avanti e indietro se sfiorato). La soluzione meccanica adottata è un **mozzo cavo su coppia di cuscinetti a sfere a sezione sottile 6808-2RS**:

* **Cuscinetti:** 2× **6808-2RS** (`Ø interno 40 mm × Ø esterno 52 mm × spessore 7 mm`), schermati in gomma, pre-lubrificati e silenziosissimi.
* **Spaziatura assiale:** Distanziati di **18 mm** tra loro tramite battute tornite/stampate nella sede fissa (interasse totale supporto ~32 mm). Questo braccio di leva elimina completamente il momento ribaltante generato dal peso a sbalzo dello schermo.
* **Albero cavo (*Hollow Shaft*):** Cilindro strutturale stampato in **PETG-CF / ASA** (parete 6 mm, 100% infill nella zona filettata/cinghia) con **Ø esterno 40.0 mm** (accoppiamento con cuscinetti) e **Ø interno passacavo 24.0 mm**.
* **Gestione del Cavo HDMI:** Con un foro libero da 24 mm, il cavo HDMI da 3.5 mm (e persino la testa del connettore mini/micro-HDMI o HDMI standard se il foro viene portato a 26 mm) passa con amplissimo margine. Un anello guida in TPU impedisce lo sfregamento sui bordi e mantiene un *service loop* morbido: ruotando di soli 90°, la torsione distribuita su 120 mm di cavo è inferiore a 0.75°/mm — meccanicamente impercettibile e garantita per oltre 50.000 cicli.
* *(Alternativa compatta se lo spazio posteriore fosse ridotto < 45 mm):* Cuscinetto singolo **6808-2RS** abbinato a **3 pattini di scorrimento periferici in PTFE/POM** (o mini-cuscinetti 608-2RS a 120°) che poggiano su una pista circolare sul retro del bezel.

### 3.3 Trasmissione Silenziosa: NEMA 17 Pancake + Cinghia GT2 (Rapporto 4:1)

* **Motore:** **NEMA 17 Slim / Pancake** (lunghezza corpo **20–23 mm**, coppia di tenuta ~13–18 N·cm, corrente ~0.8–1.0 A).
* **Driver:** **TMC2209** configurato in **StealthChop2** a **1/16 o 1/32 microstep** (corrente operativa 0.5–0.6 A, corrente di mantenimento a riposo ridotta o disabilitata a finecorsa raggiunto). Rumorosità < 28 dB a 50 cm.
* **Riduzione a Cinghia Chiusa GT2 (4:1):**
  * **Puleggia motrice (sul NEMA 17):** Alluminio commerciale **20 denti (20T)**, foro 5 mm, passo GT2 (2 mm), fascia 6 mm.
  * **Puleggia condotta (solidale al mozzo cavo):** **80 denti (80T)** stampata in **ASA/PETG-CF** (diametro primitivo Ø 50.93 mm) con flangia di contenimento integrata. *(Alternativa 3:1: 20T → 60T, Ø 38.20 mm se serve maggiore compattezza).*
  * **Cinghia:** Anello chiuso **GT2 larghezza 6 mm** (lunghezza standard commerciale es. **280 mm** o **300 mm**, calcolata esattamente sull'interasse finale nel file CAD parametrico).
  * **Tensionamento:** Staffa motore con **4 asole calibrate (±4 mm)** + vite di registro M3 per tensionare la cinghia senza sforzi laterali eccessivi sull'albero motore.
* **Perché Cinghia GT2 invece di Ingranaggi Stampati?** La cinghia GT2 garantisce **gioco zero (*zero backlash*)**, assorbe le micro-vibrazioni del motore stepper ed è drasticamente più silenziosa rispetto a qualsiasi ingranaggio stampato 3D. Gli ingranaggi elicoidali (*herringbone*) in PETG/ASA rimangono un'opzione di fallback solo se lo spazio radiale non consentisse la puleggia 80T.
* **Velocità di Rotazione:** Una rotazione fluida di 90° con rampa di accelerazione/decelerazione morbida (*S-curve*) in **1.8 – 2.2 secondi** conferisce un'esperienza "meccanica di lusso" senza strattoni né inerzie brusche.

### 3.4 Finecorsa di Precisione e Battute Meccaniche (0° e 90°)

* **Sensori Primari (Consigliati — Effetto Hall):** 2× sensori magnetici **Hall A3144** (o moduli Hall compatti) montati sulla piastra fissa a 0° e 90°, attivati da un **magnete al neodimio Ø 6×2 mm** incassato a filo nella flangia della puleggia 80T. Vantaggi: zero usura meccanica, zero "click" udibile, precisione di ripetibilità < 0.1°.
* **Alternativa Classica:** 2× microswitch sub-miniaturizzati a levetta con rotella, montati su asole regolabili per calibrazione meccanica fine.
* **Battute Meccaniche di Sicurezza:** Due perni di arresto rigidi posizionati a **-2°** e **+92°** rivestiti con cappucci in **TPU 95A** (spessore 2 mm). Impediscono fisicamente al gruppo schermo di superare l'arco utile in caso di anomalia software, proteggendo il cavo HDMI da qualsiasi strappo.

### 3.5 Gestione Baricentro, Zavorra, Tolleranze e Ferramenta

* **Zavorra Antiscivolo:** Un joystick americano genera spinte laterali brusche fino a 15–20 N. La piastra inferiore della base integra **2 vani ribassati sigillati** per alloggiare piastre d'acciaio tagliate al laser (spessore 4–6 mm) o pesi da bilanciatura ruote adesivi in acciaio/zinco (target **+1.5 kg** di massa sul fondo).
* **Piedini:** 4× piedini in gomma siliconica/sorbothane (Ø 25 mm, spessore 5 mm) alloggiati in tasche incassate di 1.5 mm sotto la base.
* **Standard di Tolleranza CAD (per Bambu Lab H2D / P1S calibrate):**
  * Accoppiamenti smontabili / incastri scocca: **`+0.20 mm`** di luce per lato.
  * Sedi cuscinetti 6808-2RS (*press-fit* controllato): **`+0.12 mm`** sul diametro (da validare con fit-test).
  * Fori passanti viti: M3 → **`Ø 3.4 mm`** | M4 → **`Ø 4.5 mm`**.
  * **Inserti filettati a caldo in ottone (*Heat-Set Inserts*):**
    * **M3 × 5.7 mm (OD 4.6 mm):** foro CAD **`Ø 4.0 mm`**, profondità min. `7.0 mm`, spessore parete attorno al foro ≥ `2.4 mm`.
    * **M4 × 8.1 mm (OD 6.3 mm):** foro CAD **`Ø 5.6 mm`**, profondità min. `9.5 mm`, spessore parete ≥ `3.0 mm`.
* **Gestione Termica:** Prese d'aria inferiori (protette da rete antipolvere) in corrispondenza del Raspberry Pi 5 + NVMe, con flusso convettivo verso la griglia posteriore alta (predisposizione per ventola silenziosa **40×40×10 mm 5V** a bassa velocità).

---

## 4. Architettura CAD Parametrica e Piano Provini Fit-Test

### 4.1 Organizzazione Modulare dei File CAD

Tutto il cabinato sarà generato da un'unica sorgente parametrica (**OpenSCAD** o **CadQuery/Python**, con preferenza per **CadQuery** se si desiderano raccordi/fillet industriali fluidi e export diretto `.step` + `.stl` + `.svg`, oppure **OpenSCAD** per rapidità di iterazione). Tutte le quote fisiche dipendono da un singolo file centrale dei parametri: modificando una misura rilevata col calibro, l'intero assieme si rigenera in modo coerente senza errori di accoppiamento.

```text
cad/
├── params.py                  # (o params.scad) UNICA sorgente di verità: quote calibro, tolleranze, interassi
├── assemblies/
│   └── spincade_full.py       # Assieme completo per verifica collisioni (0° e 90°) e render esplosi
├── parts_3d/
│   ├── 01_base_chassis.py     # Base unibody, vani zavorra, supporti Pi 5 + NVMe + TMC2209 (H2D)
│   ├── 02_side_panels.py      # Fianchi monoblocco SX/DX con sede DB15 e incastri marquee (H2D)
│   ├── 03_hollow_shaft.py     # Mozzo cavo, sede doppio cuscinetto 6808, puleggia GT2 80T (P1S - ASA/PETG-CF)
│   ├── 04_motor_endstops.py   # Staffa NEMA 17 asolata + supporti Hall/microswitch + battute TPU (P1S)
│   ├── 05_rotating_bezel.py   # Anello portaschermo 8" DSI + cornice fumé a filo + retro-coperchio (H2D)
│   ├── 06_head_marquee.py     # Guscio testata superiore + sede LED COB marquee (H2D)
│   └── 07_ams_accents.py      # Fascia Start/Select/Hotkey multicolore + anello tacche 0°/90° (P1S AMS)
├── parts_laser_vinyl/
│   ├── L01_control_panel.svg  # Top plancia acrilico nero 3mm (fori joystick, 6×28mm, spinner) -> H2D 40W
│   ├── L02_bezel_lens.svg     # Disco acrilico fumé 2mm -> H2D 40W
│   ├── L03_marquee_opal.svg   # Acrilico opalino 3mm + maschera logo -> H2D 40W
│   ├── L04_rear_io_plate.svg  # Piastra posteriore porte + targhetta alluminio -> H2D 40W
│   └── V01_side_art_cut.svg   # Profili taglio vinile side-art -> xTool M1 Ultra
├── fit_tests/                 # Provini rapidi da 10-15 minuti
└── exports/                   # Output pronti per stampa/taglio (.stl, .step, .svg, .dxf)
```

### 4.2 Piano dei Provini Fit-Test (10–15 minuti ciascuno)

Prima di lanciare stampe multi-ora su H2D o tagliare lastre di acrilico definitive, eseguiremo **5 provini rapidi** (stampabili in parallelo su Kobra 3 / P1S) per certificare le tolleranze reali dei componenti:

1. **`fit_01_controls_matrix` (Stampa 10 min / Taglio laser scarto 3 mm):**
   * Piastrina con fori da **28.0 / 28.2 / 28.4 mm** + verifica serraggio ghiera pulsante americano, ingombro microswitch adiacenti a 35 mm di interasse e bloccaggio spinner ottico su spessore 3 mm.
2. **`fit_02_bearing_6808_shaft` (Stampa 15 min in PETG-CF/ASA su P1S):**
   * Test di inserimento cuscinetto **6808-2RS** (anello esterno Ø 52.0 mm con varianti `+0.10 / +0.15 / +0.20 mm` e perno interno Ø 40.0 mm con varianti `-0.10 / -0.15 / -0.20 mm`) + verifica scorrimento del cavo HDMI ultra-thin nel foro centrale.
3. **`fit_03_heatset_inserts` (Stampa 8 min):**
   * Blocchetto calibrazione fori per inserti a caldo **M3** (3.9 / 4.0 / 4.1 mm) e **M4** (5.5 / 5.6 / 5.7 mm) + svasature viti a filo.
4. **`fit_04_dsi_screen_corner` (Stampa 12 min):**
   * Sezione ad "L" della cornice rotante per verificare l'incastro del pannello 8" DSI, l'allineamento dell'area attiva visibile e la battuta a filo del vetro acrilico fumé da 2 mm.
5. **`fit_05_gt2_pulley_mesh` (Stampa 12 min in ASA/PETG-CF su P1S):**
   * Sezione della puleggia **80T GT2** stampata per verificare l'ingranamento perfetto dei denti con la cinghia GT2 reale (zero saltellamenti, zero gioco).

---

## 5. Checklist Esatta delle Misure Fisiche (Calibro) — Pre-Export Definitivo

> [!IMPORTANT]
> Prima di bloccare `params.py` / `params.scad` ed esportare i file `.stl` e `.svg` definitivi, rilevare con **calibro digitale (precisione 0.1 mm)** i valori reali dei componenti fisici in possesso e compilare la tabella sottostante.

### A. Schermo 8" DSI + Adattatore Video
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| A1 | Modello esatto display 8" DSI | `[ _________ ]` | Es. Waveshare 8" DSI LCD / altro |
| A2 | Larghezza × Altezza esterna pannello (vetro/frame) | `[ ___ × ___ mm ]` | Dimensione massima esterna di ingombro |
| A3 | Larghezza × Altezza **area attiva** (pixel visibili) | `[ ___ × ___ mm ]` | Necessaria per mascheratura perfetta del bezel |
| A4 | Margini/cornici asimmetriche (Sopra / Sotto / SX / DX) | `[ __ / __ / __ / __ mm ]` | Fondamentale per centrare l'area attiva sull'asse di rotazione! |
| A5 | Spessore totale pannello (vetro + PCB posteriore) | `[ ___ mm ]` | Incluso eventuale frame metallico posteriore |
| A6 | Posizione e interasse fori di fissaggio posteriori (M2.5/M3) | `[ ___ × ___ mm ]` | E distanza dai bordi del pannello |
| A7 | Ingombro e sporgenza adattatore DSI→HDMI sul retro | `[ ___ × ___ × ___ mm ]` | Spessore totale pannello + adattatore + connettore cavo inserito |
| A8 | Diametro cavo HDMI ultra-thin + dimensioni testa connettore | `[ Ø ___ mm \| ___ × ___ mm ]` | Per dimensionare il foro passacavo dell'albero cavo |

### B. Joystick Americano Bat-Top
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| B1 | Modello esatto joystick | `[ _________ ]` | Es. Suzo-Happ Competition / IL Eurojoystick / generico |
| B2 | Dimensioni piastra di montaggio (L × P) | `[ ___ × ___ mm ]` | Base rettangolare superiore |
| B3 | Interasse fori di fissaggio (X × Y) e diametro viti | `[ ___ × ___ mm \| M__ ]` | Centro-centro dei 4 fori |
| B4 | Profondità totale sotto-plancia | `[ ___ mm ]` | Dalla faccia inferiore del top fino ai terminali/faston più bassi |
| B5 | Diametro foro richiesto per l'asta + diametro dustwasher | `[ Ø ___ mm \| Ø ___ mm ]` | Per taglio laser acrilico top |
| B6 | Lunghezza asta sopra-plancia (con bat-top avvitato) | `[ ___ mm ]` | Per verificare spessore ideale del top (3 mm o 3+3 mm) |

### C. Pulsanti Americani Concavi 28 mm + Pulsanti Servizio
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| C1 | Diametro esterno filetto corpo pulsante | `[ Ø ___ mm ]` | Solitamente 27.8 – 28.5 mm |
| C2 | Diametro esterno corona superiore (bordo visibile) | `[ Ø ___ mm ]` | Per verificare l'interasse minimo tra pulsanti |
| C3 | Diametro esterno ghiera di serraggio (dado inferiore) | `[ Ø ___ mm ]` | Per garantire che le ghiere non si tocchino sotto plancia |
| C4 | Profondità totale sotto-plancia (con microswitch + faston) | `[ ___ mm ]` | Target previsto ~65 mm; verificare anche con faston piegati a 90° |
| C5 | Pulsanti Start / Select / Hotkey: diametro foro e profondità | `[ Ø ___ mm \| ___ mm ]` | Specificare se 16 mm, 24 mm o 28 mm |

### D. Spinner Ottico 28 mm
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| D1 | Modello esatto spinner | `[ _________ ]` | Es. GRS / ThunderStick / Ultimarc / Baolian |
| D2 | Diametro filetto foro montaggio | `[ Ø ___ mm ]` | Confermare se 28 mm standard |
| D3 | Diametro esterno manopola (knob) | `[ Ø ___ mm ]` | Per calcolare la distanza di sicurezza dai pulsanti |
| D4 | Profondità totale sotto-plancia (incluso PCB e cavo USB) | `[ ___ mm ]` | Distanza libera verticale richiesta |
| D5 | Spessore pannello min / max accettato dalla ghiera | `[ ___ – ___ mm ]` | Per verificare compatibilità con acrilico 3 mm |

### E. Raspberry Pi 5 + NVMe SSD HAT + Connettori Esterni
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| E1 | Modello esatto NVMe HAT + dissipatore/ventola Pi 5 | `[ _________ ]` | Es. Pimoroni NVMe Base / Geekworm X1001 / Active Cooler |
| E2 | Altezza totale dello stack montato (dal fondo distanziali alla cima) | `[ ___ mm ]` | Per garantire luce sotto i microswitch dei pulsanti |
| E3 | Ingombro in pianta dello stack (L × P, inclusi cavi collegati) | `[ ___ × ___ mm ]` | Considerare sporgenza connettore USB-C e micro-HDMI/DSI |
| E4 | Connettore **DB15 femmina** (Player 2): tipo e interasse viti | `[ ___ mm \| taglio ___ × ___ mm ]` | A pannello con flangia o su PCB |
| E5 | Interruttore alimentazione e presa USB-C / DC da pannello | `[ ___ × ___ mm \| Ø ___ mm ]` | Fori per piastra posteriore laser |

### F. Componenti Meccanici di Rotazione
| # | Misura da Rilevare | Valore Rilevato | Note / Come Misurare |
| :-: | :--- | :---: | :--- |
| F1 | Motore NEMA 17 Pancake: lunghezza corpo e lunghezza albero | `[ ___ mm \| albero ___ mm ]` | Es. corpo 20 o 23 mm, albero D-shaft Ø 5 mm |
| F2 | Cuscinetti scelti (codice esatto e quote verificate) | `[ es. 2× 6808-2RS ]` | Confermare Ø int / Ø est / spessore reali |
| F3 | Cinghia chiusa GT2 e puleggia motrice in alluminio disponibili | `[ 20T \| lunghezza ___ mm ]` | Per calcolare l'interasse esatto motore-mozzo |
| F4 | Finecorsa scelti (Hall magnetico o Microswitch) + dimensioni PCB | `[ ___ × ___ mm ]` | E interasse fori fissaggio del modulo |

---

*Documento pronto per la fase di rilievo misure con calibro e generazione del repository parametrico `cad/` + provini fit-test.*
