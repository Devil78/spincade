# RetroLab Arcade Tabletop — Lista della Spesa & BOM Completa (`BOM-ACQUISTI.md`)

> **Progetto:** RetroLab Arcade Tabletop (Raspberry Pi 5 + NVMe + Display 7" DSI Rotante 0°/90°)  
> **Committente:** Davide A. Cusano  
> **Autore:** Lead Electronics & Hardware Engineering  
> **Revisione:** 2.0 (allineata all'hardware già posseduto)

---

## A) Hardware Già Posseduto (Da NON Acquistare)

Componenti già in laboratorio da integrare nel cabinet e negli schemi di cablaggio:

| Sottosistema | Componente | Specifiche Confermate / Note Meccaniche & Elettriche | Qtà |
| :--- | :--- | :--- | :---: |
| **Compute** | **Raspberry Pi 5 (8GB)** | CPU BCM2712, doppia uscita MIPI DSI/CSI 22-pin passo 0.5mm, header 40-pin, pad `J2` power button | 1 |
| **Storage HAT** | **Pimoroni NVMe Base** | PCB `85×56 mm`, fori M2.5 `58×49 mm`, distanziali `7 mm`, cavo FFC PCIe incluso *(verificare se già in possesso di SSD NVMe M.2 2230/2242/2280; altrimenti aggiungere ~25–35 €)* | 1 |
| **Cooling CPU** | **Raspberry Pi 5 Active Cooler** | Collegato al connettore PWM dedicato sulla scheda Pi 5 (non occupa GPIO sull'header 40-pin) | 1 |
| **Display** | **Display 7" IPS DSI `800×480`** | Driver-free (compatibile Raspberry Pi OS), ingombro `~165×102×12.3 mm`, ingresso MIPI DSI 15-pin passo 1.0mm | 1 |
| **Controlli P1** | **Joystick Eurojoystick + Pulsanti Concavi 28mm — Industrias Lorenzo (IL, serie PSL-L)** | Prodotti in Spagna da **Industrias Lorenzo** (acquistati da OmiRetro), qualità arcade professionale. **Nota cablaggio:** i microswitch montano linguette **Faston 4.8 mm** (non 2.8 mm). | 1 set |
| **Fabbricazione** | **Bambu Lab H2D + Bambu Lab P1S Combo AMS** | Stampa 3D 100% modulare del case curvo Astro City (H2D) + meccanica rotante e logo SpinCade multicolore AMS (P1S Combo) | — |

---

## B) Componenti Da Acquistare (Suddivisi per Sottosistema)

### 1. Alimentazione & Sicurezza Elettrica (Zero Undervoltage su Pi 5)

> [!IMPORTANT]
> Il Raspberry Pi 5 + NVMe Base + display 7" DSI richiede una rail **5.1V 5A stabili e a bassissima ondulazione**. Non alimentare MAI il motore passo-passo dalla stessa rail 5V del Pi 5: usare un ingresso unico **12V 5A (o 6A)** che alimenta direttamente il TMC2209 e un convertitore Buck sincrono dedicato per il Pi 5.

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1.1 | **Alimentatore 12V 5A (60W) o 12V 6A (72W)** | Scegliere **12V** (preferibile a 24V perché alimenta direttamente anche ventola case 12V e LED 12V senza un secondo buck). Certificato CE/UL, ripple `< 120 mVp-p`. Consigliato: **Mean Well GST60A12-P1J** (desktop brick 12V 5A) o **Mean Well LRS-75-12** (interno 12V 6A). | 1 | 18 – 26 € | `Mean Well GST60A12` / `Mean Well LRS-75-12` / `alimentatore 12V 6A certificato` |
| 1.2 | **Convertitore Buck Sincrono 5.1V 5A+** | **Critico:** deve essere **sincrono**, corrente continua reale `≥ 5A` (meglio 6A–8A), bassa ondulazione, regolabile a `5.10V` (o fisso `5.1V`). **Evitare LM2596/XL4015 scadenti** (troppo ripple e calano sotto carico). Scelte top: **Pololu D36V50F5** (5V 5.5A, rock-solid) oppure modulo **TPS54560 / MP2307 / XL4016 sincrono 8A** o **Waveshare DC-DC 5V 5A Pi 5**. | 1 | 10 – 24 € | `Pololu D36V50F5` / `buck converter 12V to 5V 5A Raspberry Pi 5` / `DC-DC step down 5.1V 5A synchronous` |
| 1.3 | **Presa pannello DC 5.5×2.5mm (o IEC C14) + Interruttore bipolare** | Se usi brick esterno: jack pannello metallico **5.5×2.1mm o 5.5×2.5mm rated ≥ 8A** (verificare spina alimentatore!) + interruttore a bilanciere **10A 250V**. Se usi LRS-75-12 interno: presa **IEC C14 con interruttore e portafusibile integrato**. | 1 | 5 – 8 € | `jack DC pannello 5.5x2.1 10A metallo` / `presa IEC C14 interruttore fusibile` |
| 1.4 | **Portafusibile in linea + Fusibili rapidi 5×20mm (3A e 6A)** | `6A` rapido sul ramo ingresso 12V principale; `3A` rapido sul ramo 12V verso TMC2209. | 1 kit | 4 – 6 € | `portafusibile pannello 5x20` + `fusibili vetro 5x20 3A 6A` |
| 1.5 | **Condensatori Elettrolitici Low-ESR (kit)** | **Obbligatori:** `100µF 35V` (minimo assoluto) o meglio **`470µF–1000µF 35V Low-ESR`** sui pin `VMOT/GND` del TMC2209; **`2200µF 16V Low-ESR`** in uscita al Buck 5.1V; **`470µF 10V`** sui moduli audio MAX98357A. | 1 kit | 5 – 7 € | `kit condensatori elettrolitici low ESR 100uF 470uF 1000uF 35V` |

---

### 2. Video MIPI DSI & Passaggio nell'Albero Cavo

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 2.1 | **Coppia Adattatori Passivi DSI-to-HDMI (connettore 15-pin 1.0mm)** | **Attenzione:** devono essere **adattatori passivi CSI/DSI-to-HDMI** (es. Waveshare / Arducam / Geekworm), NON convertitori attivi HDMI-to-DSI. Verificare che abbiano connettore FFC **15-pin passo 1.0mm** (compatibile con il display 7" DSI). | 1 coppia (2 PCB) | 12 – 16 € | `CSI DSI to HDMI adapter extension Raspberry Pi` / `Waveshare CSI HDMI adapter` |
| 2.2 | **Cavo FFC MIPI DSI 22-pin → 15-pin per Raspberry Pi 5** | Il Raspberry Pi 5 ha connettori DSI/CSI **22-pin passo 0.5mm**, mentre l'adattatore e il display usano **15-pin passo 1.0mm**. Scegliere lunghezza `15–20 cm` (specifico **Display / DSI**, NON CSI camera: la piedinatura su Pi 5 è diversa!). | 1 (+1 scorta) | 5 – 8 € | `Raspberry Pi 5 DSI display cable 22pin to 15pin` / `cavo FPC DSI Raspberry Pi 5` |
| 2.3 | **Cavo HDMI Piatto Ultra-Sottile FPC (20–30 cm)** | **Critico:** lunghezza **strettamente 20–30 cm** (oltre i 30 cm il segnale MIPI DSI degrada!). Scegliere versione **FPC flat ribbon HDMI maschio-maschio** (o micro-coassiale ultra-thin Ø ≤ 3.2 mm) con connettori dritti (o 90° se serve poco ingombro dietro lo schermo). | 1 | 8 – 13 € | `FPC flat HDMI cable 20cm` / `cavo HDMI piatto FPC flessibile 30cm drone` |

---

### 3. Rotazione Motorizzata (0° ↔ 90°) & Finecorsa Hall

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 3.1 | **Motore Stepper NEMA 17 Pancake (`≤ 23 mm` corpo)** | Corpo compatto **20–23 mm** di lunghezza, 1.8°/step (200 step/giro), corrente fase **0.8A–1.0A**, coppia `≥ 13–18 Ncm`, con cavo 4-pin JST-PH incluso. Modello di riferimento: **StepperOnline 17HS08-1004S** (20mm, 1.0A, 16 Ncm) o **17HS4023** (23mm, 1.0A). | 1 | 12 – 16 € | `NEMA 17 pancake 23mm 17HS4023` / `StepperOnline 17HS08-1004S` |
| 3.2 | **Driver Silenzioso TMC2209 `v1.2` o `v1.3` + Dissipatore** | **Verificare:** chip originale Trinamic **TMC2209** (modalità StealthChop2 ultra-silenziosa), versione **BIGTREETECH TMC2209 v1.2 / v1.3** o MKS, completo di **dissipatore in alluminio** con biadesivo termico. | 1 | 6 – 9 € | `BIGTREETECH TMC2209 v1.3` / `TMC2209 v1.2 stepper driver heatsink` |
| 3.3 | **Basetta Breakout per Driver Stepper (StepStick Expansion Board)** | Facilita enormemente il cablaggio: ha già morsetti a vite per `VMOT/GND`, connettore 4-pin per motore, pin header per `STEP/DIR/EN`, DIP-switch per `MS1/MS2` e spazio/condensatore integrato (aggiungere comunque 100µF–470µF 35V se manca!). | 1 | 3 – 5 € | `A4988 DRV8825 TMC2209 expansion board breakout` / `basetta driver stepper 42` |
| 3.4 | **Kit Pulegge GT2 + Cinghia Chiusa GT2 (riduzione 3:1)** | **Puleggia motrice:** GT2 **20 denti**, foro **5 mm** (albero NEMA 17), larghezza cinghia 6mm. **Puleggia condotta:** GT2 **60 denti** (o stampata in 3D sull'albero cavo) per riduzione **3:1** (triplica la coppia del pancake e rende la rotazione burrosa). **Cinghia chiusa GT2 6mm** (lunghezza es. `200mm` o `280mm` in base all'interasse finale del progetto meccanico). | 1 kit | 9 – 14 € | `puleggia GT2 20 denti foro 5mm` + `puleggia GT2 60 denti` + `cinghia chiusa GT2 6mm` |
| 3.5 | **Cuscinetto a Sfere a Foro Passante (Albero Cavo)** | Foro interno ampio per far passare comodamente il cavo HDMI piatto FPC con connettore (o guaina protettiva). Consigliato **6806-2RS** (`Øint 30mm × Øest 42mm × spessore 7mm`) oppure **6805-2RS** (`Øint 25mm × Øest 37mm × 7mm`). Versione **2RS** (schermato in gomma). | 1–2 | 5 – 9 € | `cuscinetto 6806-2RS 30x42x7` / `cuscinetto 6805-2RS 25x37x7` |
| 3.6 | **2× Sensori Finecorsa Hall Digitali (`A3144` / modulo `KY-003`) + Magnetini Neodimio** | **Critico:** acquistare sensori Hall **digitali a effetto switch (`A3144` o modulo `KY-003` compatibile 3.3V–5V)**, NON `SS49E` (che è analogico e richiederebbe un ADC). Abbinare 2 magnetini al neodimio `Ø5×2mm` o `Ø6×3mm` da incastrare sul disco rotante (0° e 90°). | 2 sensori + magneti | 4 – 7 € | `A3144 hall effect sensor module KY-003` + `magneti neodimio 6x3mm` |

---

### 4. Controlli Arcade, Porta DB15 Player 2 (ESD) & Spinner Ottico

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 4.1 | **2× Expander I2C 16-bit `MCP23017`** | Scegliere **schedine breakout I2C `MCP23017`** (es. Waveshare / GY-MCP23017 / CJMCU-2317 con pin `A0/A1/A2`, `INTA/INTB` esposti e supporto 3.3V) oppure chip **DIP-28 `MCP23017-E/SP`** + 2 zoccoli DIP-28 se monti su millefori. | 2 | 7 – 12 € | `MCP23017 I2C breakout module` / `MCP23017-E/SP DIP28` |
| 4.2 | **Connettore DB15 Maschio da Pannello + Connettore DB15 Femmina (per cavo P2)** | **Standard Neo Geo:** **DB15 Maschio** (2 file, standard D-Sub, NON HD15 VGA a 3 file!) sul pannello del cabinet; **DB15 Femmina** con guscio in plastica/metallo sul cavo del joystick esterno Player 2. | 1 M + 1 F | 5 – 8 € | `DB15 male panel mount solder` / `connettore D-SUB DB15 maschio femmina 2 file` |
| 4.3 | **Protezione ESD + PTC 500mA per Porta DB15** | **4× array diodi TVS ESD** a 4 linee: **`USBLC6-4SC6`** o **`PRTR5V0U4D`** (oppure 1× modulo breakout ESD multicanale / diodi TVS singoli `PESD5V0S1BA` se non saldi SMD SOT23-6). Più **1× fusibile autoripristinante PTC 500mA** (`MF-R050` radiale o `MF-MSMF050`) per il Pin 8 `+5V` + kit resistenze (`330Ω`, `10kΩ`, `2.2kΩ`, `1kΩ`) e condensatori ceramici (`10nF`, `100nF`). | 1 kit | 8 – 13 € | `USBLC6-4SC6` (Mouser) / `kit resistenze 1/4W 330 10k 2.2k` / `PTC resettable fuse 500mA radial` |
| 4.4 | **Spinner Ottico `LPD3806-400BM-G5-24C` o `600BM-G5-24C`** | **Verificare il codice finale `-G5-24C`:** indica alimentazione **5–24V** e uscita **NPN Open-Collector (`C`)**. Scegliere **400 PPR** (`400BM`) o **600 PPR** (`600BM`), albero `Ø 6mm`. | 1 | 14 – 20 € | `LPD3806-400BM-G5-24C` / `LPD3806-600BM-G5-24C optical rotary encoder` |
| 4.5 | **Pomello Spinner Alluminio Pesante (foro 6 mm)** | Diametro `35–45 mm` in alluminio pieno tornito con grano M3 per albero `6 mm` (dà inerzia autentica stile Arkanoid/Tempest). | 1 | 6 – 10 € | `manopola alluminio 40mm foro 6mm` / `arcade spinner knob aluminum 6mm` |
| 4.6 | **Level Shifter Bidirezionale 5V↔3.3V (4 canali BSS138)** | **Sicurezza Pi 5:** obbligatorio se l'encoder ricevuto avesse pull-up interni a 5V o se si vuole isolamento attivo sui canali `A/B` dello spinner verso i GPIO 3.3V del Pi 5. Costa pochissimo e funge da rete di sicurezza. | 1 (o pack 5) | 3 – 5 € | `logic level converter 3.3V 5V BSS138 4 channel` |
| 4.7 | **3× Mini Pulsanti Servizio (12mm o 16mm)** | Per `SVC_ROTATE` (Rotazione manuale 0°/90°), `SVC_VOL_UP` e `SVC_VOL_DOWN` (da montare sul retro/fianco del cabinet). | 3 | 3 – 5 € | `pulsante momentaneo 12mm pannello PBS-33B` |

---

### 5. Audio Stereo I2S

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 5.1 | **2× Modulo Amplificatore I2S `MAX98357A`** | Moduli breakout standard (Adafruit o compatibili viola) da **3.2W @ 4Ω** con pin `VIN, GND, SD, GAIN, DIN, BCLK, LRC` e morsetto speaker. Acquistarne **2 identici** per Stereo L + R reale. | 2 | 7 – 12 € | `MAX98357A I2S 3W Class D amplifier module` |
| 5.2 | **2× Altoparlanti 4Ω 3W (o 5W) Full-Range** | Impedenza **4Ω**, potenza **3W–5W**, diametro `40 mm` o `50 mm` (es. **Visaton K 50**, oppure mini speaker rettangolari/tondi con cassa armonica chiusa). | 2 | 8 – 14 € | `speaker 4 ohm 3W 50mm` / `Visaton K 50 4 ohm` / `altoparlante 4 ohm 5W 40mm` |

---

### 6. Raffreddamento Case & Pulsante Accensione Sicura

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 6.1 | **Ventola Estrazione Case 12V Silenziosa (60×60mm o 80×80mm)** | **12V DC**, silenziosa (`< 22 dBA`), spessore 15–25mm. Consigliata **Noctua NF-A6x25 PWM** (4-pin PWM diretto) oppure **Arctic F8 PWM / Sunon MagLev 60mm 12V** (+ 1× MOSFET logic-level `IRLZ44N` se ventola 2-pin). | 1 | 6 – 16 € | `Noctua NF-A6x25 PWM` / `Arctic P8 PWM 80mm 12V` / `ventola 60x60x15 12V silenziosa` |
| 6.2 | **Pulsante Momentaneo Metallico 16mm (Safe-Shutdown / Power)** | **Momentaneo (NO)**, NON autobloccante (latching)! Ideale con anello LED integrato 3.3V/5V (o 12V) per stato accensione. | 1 | 4 – 7 € | `pulsante momentaneo metallo 16mm LED 5V` |
| 6.3 | **MOSFET Logic-Level `IRLZ44N` (opzionale per ventola 2-pin / LED)** | Serve per pilotare ventola 12V 2-pin o striscia LED marquee da GPIO 3.3V PWM del Pi 5. | 2 | 2 – 4 € | `IRLZ44N TO-220 logic level MOSFET` |

---

### 7. Cablaggio, Connettori & Minuteria

| # | Componente (Nome Esatto) | Specifiche Critiche da Verificare PRIMA dell'Acquisto | Qtà | Prezzo Stimato (€) | Keyword Esatte di Ricerca (Amazon / AliExpress / Mouser) |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 7.1 | **Cavo Silicone 18 AWG (Rosso/Nero) + 24 AWG (Multicolore)** | **18 AWG** obbligatorio per linee potenza (`12V`, `5.1V` verso Pi 5, `Star-GND`); **24 AWG** flessibile per segnali MCP23017, I2C, I2S, Hall e microswitch. | 1 kit | 10 – 15 € | `cavo silicone 18 AWG rosso nero` + `kit cavo silicone 24 AWG 6 colori` |
| 7.2 | **Connettori Faston Femmina `4.8 mm` + Guaine Isolanti** | **Specifica OmiRetro:** i microswitch dei pulsanti americani concavi 28mm usano **Faston 4.8 mm** (0.187"). Acquistare pack da 50 pezzi (o daisy-chain GND precablata 4.8mm). | 50 pz | 5 – 8 € | `faston femmina 4.8mm isolati arcade` / `arcade daisy chain 4.8mm` |
| 7.3 | **Kit Connettori `JST-XH 2.54mm` (2/3/4/5 pin) + Cavi Dupont femmina** | Per cablaggio modulare e smontabile di Hall, Spinner, MAX98357A, ventola e pulsanti servizio. | 1 kit | 8 – 12 € | `kit connettori JST-XH 2.54mm precablati` |
| 7.4 | **Morsetti a Leva `WAGO 221-415` (5 vie)** | Perfetti per realizzare il nodo **Star-GND** (massa a stella) e la distribuzione pulita `12V` e `5.1V` senza giunzioni volanti. | 6 – 10 pz | 6 – 9 € | `WAGO 221-415 morsetti 5 vie` |
| 7.5 | **Basetta Millefori Doppia Faccia (5×7 cm / 7×9 cm) + Connettore Header 40-pin Femmina** | Per montare in modo ordinato i 2× MCP23017, la rete ESD della DB15, i pull-up e i condensatori di filtro. | 1 kit | 5 – 8 € | `PCB millefori doppia faccia 5x7 7x9` + `pin header 2.54mm` |
| 7.6 | **Cavo USB-C Maschio con Fili Sciolti 18 AWG (per alimentare il Pi 5 dal Buck)** | **Consigliato** per alimentare il Pi 5 dalla porta USB-C (mantenendo la protezione interna dell'ingresso USB-C) con cavi corti e spessi 18 AWG dal Buck 5.1V. | 1 | 4 – 6 € | `cavo pigtail USB-C maschio 5A 18AWG 2 pin` |
| 7.7 | **Kit Inserti Filettati Ottone a Caldo (M2.5 / M3 / M4) + Bulloneria Inox** | **Per case 100% 3D senza colla:** servono `4× M2.5`, `26× M3` (sede `Ø 4.2 mm`) e `12× M4` (sede `Ø 5.6 mm`) + viti testa cilindrica/svasata M2.5, M3 (8–12 mm), M4 (12–16 mm). | 1 kit | 10 – 15 € | `ruthex heat set threaded inserts M2.5 M3 M4` / `kit inserti ottone a caldo stampa 3D` |

---

## Riepilogo Spesa Stimata (Solo Componenti Da Acquistare)

| Sottosistema | Fascia Economica (AliExpress / Mix) | Fascia Rapida / Premium (Amazon / Mouser) |
| :--- | :---: | :---: |
| 1. Alimentazione & Sicurezza | 42 € | 71 € |
| 2. Video DSI & Passaggio Albero Cavo | 25 € | 37 € |
| 3. Rotazione Motorizzata & Hall | 39 € | 60 € |
| 4. Controlli, DB15 ESD & Spinner | 46 € | 73 € |
| 5. Audio Stereo I2S | 15 € | 26 € |
| 6. Ventola Case & Power Button | 12 € | 27 € |
| 7. Cablaggio, Faston 4.8mm, WAGO & PCB | 38 € | 58 € |
| **TOTALE STIMATO DA ACQUISTARE** | **~217 €** | **~352 €** |

> [!TIP]
> **Dove risparmiare senza rischi:** cablaggio, JST, faston 4.8mm, pulegge GT2, cuscinetto 6806-2RS, MCP23017 e MAX98357A vanno benissimo da AliExpress/Amazon generico.  
> **Dove NON risparmiare MAI:** Alimentatore 12V (**Mean Well**), Convertitore Buck 5.1V 5A (**Pololu D36V50F5** o sincrono certificato), Driver (**BIGTREETECH TMC2209 v1.2/v1.3**) e cavo FFC **DSI specifico per Pi 5**.
