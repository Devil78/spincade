# RetroLab OS + SpinCade — Specifiche Tecniche Hardware & Elettronica

> **Versione:** 1.0  
> **Ruolo:** Lead Electronics & Hardware Engineering  
> **Target:** Cabina desktop rotante motorizzata (*SpinCade*) basata su Raspberry Pi 5 + NVMe SSD + Display 8" DSI rotante (0°/90°)

---

## 1. Architettura Elettronica Generale

Il cuore del sistema **SpinCade** è progettato secondo il principio della **massa rotante minima**: tutta l'elettronica di elaborazione, alimentazione, controllo motore e gestione I/O risiede stabilmente nella **base fissa** del cabinet. L'unico elemento in movimento è il gruppo schermo **8" MIPI DSI**, ruotato di 90° (Orizzontale ↔ Verticale) tramite un motore passo-passo **NEMA 17 pancake** con riduttore/cinghia e guidato da due finecorsa hardware.

Per attraversare l'albero cavo di rotazione senza stressare i fragili cavi flat FFC del bus DSI, il segnale MIPI DSI viene traslato fisicamente su un cavo **HDMI ultra-flessibile da 20–30 cm** mediante una coppia di **adattatori passivi DSI-to-HDMI** (uno fisso sulla base, uno solidale al retro dello schermo).

### Schema a Blocchi dell'Architettura

```mermaid
flowchart TB
    subgraph PSU["Sezione Alimentazione Dual-Rail (Base Fissa)"]
        AC["Ingresso 230V AC / Alimentatore 12V 8.5A (Mean Well LRS-100-12)"]
        FUSE12["Fusibile 3A + Filtro LC"]
        BUCK["Convertitore Buck Sincrono 5.1V 5.5A (Pololu D36V50F5)"]
        STAR_GND["Nodo Star-GND (Massa Comune Unica)"]
    end

    subgraph COMPUTE["Modulo Elaborazione (Base Fissa)"]
        RPI5["Raspberry Pi 5 (4GB / 8GB)"]
        NVME["NVMe M.2 2242/2280 SSD HAT (PCIe Gen2/3)"]
        RPI5 <-->|"PCIe FFC"| NVME
    end

    subgraph ROTATION["Gruppo Rotazione & Video"]
        DSI_AD1["Adattatore Passivo DSI-to-HDMI #1 (Base)"]
        SHAFT["Perno Cavo Rotante (Cavo HDMI Ultra-Thin 20-30cm)"]
        DSI_AD2["Adattatore Passivo DSI-to-HDMI #2 (Schermo)"]
        LCD["Display 8 pollici MIPI DSI (Rotazione 0° / 90°)"]
        TMC["Driver Stepper TMC2209 (StealthChop2)"]
        NEMA["Motore NEMA 17 Pancake (23mm)"]
        ENDS["2x Finecorsa (HORIZ / VERT)"]
    end

    subgraph CONTROLS["Controlli Arcade & Espansione I/O"]
        MCP1["MCP23017 #1 (I2C 0x20) - Player 1 + Service"]
        P1["Plancia P1: Joystick + 6 Tasti + Start/Select/HK + Service"]
        MCP2["MCP23017 #2 (I2C 0x21) - Player 2"]
        ESD["Array Protezione ESD (TVS) + Resistenze Serie"]
        DB15["Porta DB15 Pannello (Stile Neo Geo + Pin DETECT)"]
        SPINNER["Spinner Ottico 360-600 PPR (Quadratura A/B)"]
    end

    subgraph AUX["Audio, UI & Sicurezza"]
        AMP["2x Amplificatore I2S MAX98357A (Stereo L/R)"]
        SPK["2x Speaker 4 Ohm 3W"]
        PWR_BTN["Tasto Fisico Safe-Shutdown"]
        MARQUEE["MOSFET PWM + Striscia LED Marquee / Status"]
    end

    AC -->|"12V Main"| BUCK
    AC -->|"12V Motor"| FUSE12
    BUCK -->|"5.1V 5A Puliti"| RPI5
    BUCK -->|"5.1V"| AMP
    BUCK -->|"5.1V"| MARQUEE
    FUSE12 -->|"12V 2A"| TMC
    BUCK --- STAR_GND
    FUSE12 --- STAR_GND

    RPI5 -->|"MIPI DSI0 (22->15 pin)"| DSI_AD1
    DSI_AD1 <-->|"MIPI su HDMI"| SHAFT
    SHAFT <--> DSI_AD2
    DSI_AD2 -->|"FFC 15-pin"| LCD

    RPI5 -->|"STEP / DIR / EN"| TMC
    TMC -->|"4 Fasi Motore"| NEMA
    ENDS -->|"2x GPIO"| RPI5

    RPI5 <-->|"I2C1 + INT1/INT2"| MCP1
    RPI5 <-->|"I2C1 + INT1/INT2"| MCP2
    P1 --> MCP1
    DB15 <--> ESD
    ESD <--> MCP2
    SPINNER -->|"A/B Veloci (2x GPIO)"| RPI5

    RPI5 -->|"I2S (BCLK/LRCLK/DOUT)"| AMP
    AMP --> SPK
    PWR_BTN -->|"GPIO 26 / J2"| RPI5
    RPI5 -->|"PWM0 / GPIO"| MARQUEE
```

### Note Critiche sul Collegamento Display 8" DSI nel Perno Cavo
1. **Segnale elettrico:** Gli adattatori passivi DSI-to-HDMI non convertono il protocollo in HDMI standard; sfruttano le 4 coppie differenziali schermate del cavo HDMI per trasportare le linee differenziali MIPI DSI (`CLK±`, `D0±`, `D1±`), il bus I2C di controllo/touch e l'alimentazione `5V/GND`.
2. **Lunghezza massima:** Mantenere il cavo HDMI ultra-flessibile strettamente tra **20 cm e 30 cm** (es. cavo FPC flat HDMI o micro-coassiale ultra-thin Ø ≤ 3.2 mm). Lunghezze superiori degradano l'integrità del segnale MIPI ad alta frequenza.
3. **Passaggio meccanico:** Il perno cavo deve avere un diametro interno minimo di **10–12 mm** con boccola interna in PTFE o nylon per evitare abrasioni. Il cavo deve compiere una leggera torsione assiale distribuita su almeno 15 cm durante la rotazione di 90°, mai piegature secche, con fascette *strain-relief* fisse a entrambi gli estremi.
4. **Alimentazione schermo:** Verificare l'assorbimento del display 8" DSI (tipicamente 500–800 mA @ 5V). Se l'adattatore passivo trasporta i 5V su almeno 2 pin paralleli, è sufficiente; per display con retroilluminazione > 1A, affiancare una coppia dedicata in silicone 24 AWG lungo lo stesso perno.

---

## 2. Architettura di Alimentazione Dual-Rail

Il Raspberry Pi 5 abbinato a un SSD NVMe PCIe e a un display 8" DSI è estremamente sensibile ai cali di tensione (*undervoltage* < 4.63V) che causano throttling della CPU, corruzione del filesystem NVMe o riavvii improvvisi. L'attivazione di un motore passo-passo sulla stessa linea del Pi genererebbe spike induttivi e cadute di tensione inaccettabili.

### Schema Dual-Rail con Star-Ground

| Linea (Rail) | Tensione / Corrente | Sorgente / Regolazione | Carichi Alimentati | Protezioni & Filtraggio |
| :--- | :--- | :--- | :--- | :--- |
| **Main Input** | `12.0V DC` / `8.5A` (100W) | **Mean Well LRS-100-12** (interno) oppure alimentatore esterno 12V 6A–8A certificato | Alimenta Rail A e Rail B | Interruttore bipolare IEC con fusibile 2A T (lato AC) |
| **Rail A (Logica)** | **`5.1V DC` / `5.5A`** (regolazione < ±1%) | Convertitore Buck sincrono ad alta efficienza **Pololu D36V50F5** (o modulo buck sincrono ≥ 6A tarato a 5.10V) | Raspberry Pi 5 + NVMe SSD HAT + Display 8" DSI + 2x MCP23017 + Spinner + 2x MAX98357A | Condensatore bulk **2200µF 16V Low-ESR** + **100nF ceramico** in uscita; cavi **18 AWG** corti (< 15 cm) verso Pi 5 |
| **Rail B (Motore)** | **`12.0V DC` / `2.0A`** (dedicati) | Derivazione diretta da 12V Main con filtro dedicato | Driver **TMC2209 (`VM`)** + Motore **NEMA 17 Pancake** + eventuale striscia LED Marquee 12V | Fusibile rapido **3A** in serie + condensatore elettrolitico **1000µF 25V Low-ESR** saldato vicinissimo ai pin `VM`/`GND` del TMC2209 (obbligatorio contro Back-EMF) |
| **Logica 3.3V** | `3.3V DC` / `< 150mA` | Regolatore interno PMIC del Raspberry Pi 5 (pin 1 / 17) | Logica `VDD` dei 2x MCP23017, `VIO` del TMC2209, pull-up I2C/Spinner/Endstop | Condensatori di disaccoppiamento **100nF** su ogni IC |

### Regole Ingegneristiche Anti-Undervoltage & EMI
- **Star-Ground (Massa a Stella):** Le masse di Rail A, Rail B, amplificatore audio e schermo metallico DB15 convergono in un **unico morsetto di massa comune** vicino all'alimentatore. Le correnti impulsive PWM del motore passo-passo non devono mai condividere il tratto di filo GND del Raspberry Pi 5 o del bus I2C.
- **Sblocco Corrente 5A su Raspberry Pi 5:** Alimentando il Pi 5 tramite rail 5.1V dedicata (via USB-C cablato 18 AWG o connettore 5V dell'NVMe HAT) senza negoziazione USB-PD, è obbligatorio configurare:
  1. In `/boot/firmware/config.txt`: `usb_max_current_enable=1`
  2. In EEPROM (`sudo rpi-eeprom-config --edit`): `PSU_MAX_CURRENT=5000`
- **Sequenza di Accensione TMC2209:** La tensione logica `VIO` (3.3V) e il segnale `EN` (pull-up esterno a 3.3V) devono stabilizzarsi prima che il driver abiliti le fasi motore. L'uso di una resistenza di **pull-up esterna da 10kΩ su `STEPPER_EN`** garantisce che il motore rimanga spento e privo di strappi durante il boot del Raspberry Pi 5.
- **Disaccoppiamento Audio:** I due moduli `MAX98357A` assorbono picchi impulsivi; inserire un condensatore **470µF 10V + 100nF** direttamente sull'alimentazione 5V dei moduli audio per evitare ronzii o cali sulla linea logica.

---

## 3. Tabella Pinout Completa Raspberry Pi 5 (Header 40-Pin)

Tutti i 17 GPIO utilizzati sono allocati **senza alcun conflitto** hardware o di periferiche alternative. I pin 27 e 28 (`ID_SD` / `ID_SC`) restano rigorosamente liberi per l'EEPROM dell'NVMe HAT.

| Pin Fisico | Nome BCM | Funzione SpinCade | Direzione | Livello / Pull | Destinazione & Note Tecniche |
| :---: | :---: | :--- | :---: | :---: | :--- |
| **1** | `3V3` | Alimentazione Logica 3.3V | Power | 3.3V | `VDD` MCP23017 #1/#2, `VIO` TMC2209, Pull-up Spinner & Endstop |
| **2** | `5V` | Rail 5.1V (Ingresso / Distrib.) | Power | 5.1V | Collegare solo con cavi 18 AWG se non alimentato da USB-C |
| **3** | **GPIO 2** | `I2C1_SDA` | Bidir | 3.3V (Pull-up 1.8kΩ) | Bus I2C1 verso MCP23017 #1 (`0x20`) e #2 (`0x21`) |
| **4** | `5V` | Rail 5.1V (Ingresso / Distrib.) | Power | 5.1V | Parallelo Pin 2 |
| **5** | **GPIO 3** | `I2C1_SCL` | Output | 3.3V (Pull-up 1.8kΩ) | Clock I2C1 (400 kHz Fast Mode). *Non usare per pulsante shutdown.* |
| **6** | `GND` | Massa Logica | Ground | 0V | Verso Star-GND |
| **7** | **GPIO 4** | `MCP1_INT` | Input | 3.3V Pull-up | Interrupt combinato (`MIRROR=1`, Open-Drain Active-LOW) da MCP23017 #1 |
| **8** | GPIO 14 | *(Libero / UART0 TX)* | — | — | Riservato per eventuale configurazione UART single-wire TMC2209 |
| **9** | `GND` | Massa Logica | Ground | 0V | Verso Star-GND |
| **10** | GPIO 15 | *(Libero / UART0 RX)* | — | — | Riservato per eventuale debug / UART TMC2209 |
| **11** | **GPIO 17** | `MCP2_INT` | Input | 3.3V Pull-up | Interrupt combinato (`MIRROR=1`, Open-Drain Active-LOW) da MCP23017 #2 |
| **12** | **GPIO 18** | `I2S_BCLK` | Output | 3.3V | Bit Clock (`BCLK`) verso entrambi i MAX98357A (L + R) |
| **13** | **GPIO 27** | `SPINNER_A` | Input | 3.3V Pull-up 2.2kΩ | Canale A encoder ottico 360–600 PPR (Open-Collector NPN → 3.3V safe) |
| **14** | `GND` | Massa Spinner / Logica | Ground | 0V | Ritorno GND encoder ottico |
| **15** | **GPIO 22** | `SPINNER_B` | Input | 3.3V Pull-up 2.2kΩ | Canale B encoder ottico 360–600 PPR (Quadratura 90°) |
| **16** | **GPIO 23** | `STEPPER_EN` | Output | 3.3V (Ext PU 10kΩ) | Enable TMC2209 (Active-LOW). Pull-up esterno 10kΩ = disabilitato al boot |
| **17** | `3V3` | Alimentazione Logica 3.3V | Power | 3.3V | Ausiliario 3.3V |
| **18** | **GPIO 24** | `ENDSTOP_HORIZ` | Input | 3.3V Pull-up | Finecorsa posizione Orizzontale 0° (consigliato NC fail-safe + filtro 100nF) |
| **19** | GPIO 10 | *(Libero / SPI0 MOSI)* | — | — | Espansione futura |
| **20** | `GND` | Massa Endstop | Ground | 0V | Ritorno GND finecorsa |
| **21** | GPIO 9 | *(Libero / SPI0 MISO)* | — | — | Espansione futura |
| **22** | **GPIO 25** | `ENDSTOP_VERT` | Input | 3.3V Pull-up | Finecorsa posizione Verticale 90° (consigliato NC fail-safe + filtro 100nF) |
| **23** | GPIO 11 | *(Libero / SPI0 SCLK)* | — | — | Espansione futura |
| **24** | GPIO 8 | *(Libero / SPI0 CE0)* | — | — | Espansione futura |
| **25** | `GND` | Massa Stepper Logic | Ground | 0V | Verso pin `GND` lato logica TMC2209 |
| **26** | GPIO 7 | *(Libero / SPI0 CE1)* | — | — | Espansione futura |
| **27** | `ID_SD` | *(Riservato HAT EEPROM)* | — | — | **NON UTILIZZARE** (NVMe HAT) |
| **28** | `ID_SC` | *(Riservato HAT EEPROM)* | — | — | **NON UTILIZZARE** (NVMe HAT) |
| **29** | **GPIO 5** | `STEPPER_STEP` | Output | 3.3V | Impulsi STEP verso TMC2209 (Microstepping 1/16 via MS1/MS2) |
| **30** | `GND` | Massa | Ground | 0V | Verso Star-GND |
| **31** | **GPIO 6** | `STEPPER_DIR` | Output | 3.3V | Direzione rotazione DIR verso TMC2209 (0 = 0°, 1 = 90°) |
| **32** | **GPIO 12** | `LED_MARQUEE_PWM` | Output | 3.3V PWM0 | Gate MOSFET N-Channel (IRLZ44N / AO3400 + 220Ω serie + 10kΩ pulldown) |
| **33** | **GPIO 13** | `LED_STATUS` | Output | 3.3V PWM1 | LED di stato sistema / rotazione (con resistenza serie 330Ω) |
| **34** | `GND` | Massa Audio / LED | Ground | 0V | Ritorno GND moduli MAX98357A |
| **35** | **GPIO 19** | `I2S_LRCLK` | Output | 3.3V | Word Select (`LRC`) verso entrambi i MAX98357A (L + R) |
| **36** | GPIO 16 | *(Libero)* | — | — | Espansione futura |
| **37** | **GPIO 26** | `BTN_SAFE_SHUTDOWN` | Input | 3.3V Pull-up | Pulsante fisico spegnimento sicuro (`dtoverlay=gpio-shutdown,gpio_pin=26`) |
| **38** | GPIO 20 | *(Libero / PCM DIN)* | — | — | Non usato (audio solo output) |
| **39** | `GND` | Massa Pulsante Power | Ground | 0V | Ritorno GND tasto Safe-Shutdown |
| **40** | **GPIO 21** | `I2S_DOUT` | Output | 3.3V | Serial Data (`DIN`) verso entrambi i MAX98357A (L + R) |

### Note di Interfacciamento Critiche
- **Spinner Ottico (360–600 PPR):** Gli encoder ottici industriali (es. **LPD3806-600BM-G5-24C** o **Omron E6B2-CWZ6C**) richiedono alimentazione `5V` per il fotodiodo interno, ma dispongono di uscite **NPN Open-Collector**. Collegando le resistenze di pull-up esterne da **2.2kΩ** tra `SPINNER_A`/`SPINNER_B` e la linea **3.3V** (mai 5V!), il segnale verso i GPIO 27 e 22 rimane perfettamente entro le specifiche 3.3V del chip RP1 del Raspberry Pi 5, garantendo fronti puliti anche a rotazioni rapide (> 20 kHz).
- **Safe-Shutdown e Cold-Boot su Raspberry Pi 5:** Oltre a `GPIO 26` per lo shutdown pulito via overlay Linux, il Raspberry Pi 5 integra sulla scheda un **connettore dedicato a 2 pin (`J2`)** collegato al PMIC per il tasto di accensione/spegnimento hardware. **Best practice consigliata:** collegare il pulsante fisico esterno direttamente alle piazzole **`J2`** del Pi 5 per ottenere sia lo spegnimento pulito (pressione breve gestita da systemd) sia la **riaccensione da stato spento (cold boot)** senza staccare la spina; mantenere `GPIO 26` come alternativa software se si preferisce non saldare su `J2`.
- **Audio Stereo I2S (2x MAX98357A):** Per la configurazione stereo con due moduli MAX98357A in parallelo su `BCLK`, `LRC` e `DIN`:
  - **Canale Sinistro (L):** Pin `SD` collegato a `5V` tramite resistenza da **220kΩ** (o ponticello `L` su breakout standard).
  - **Canale Destro (R):** Pin `SD` collegato a `5V` tramite resistenza da **470kΩ** (o partitore/ponticello `R` come da datasheet Maxim).
  - **Guadagno:** Pin `GAIN` collegato a `GND` per 12 dB (ideale per speaker 4Ω 3W in cabinet compatto).
- **Interrupt MCP23017 (`MIRROR=1`):** Impostando il bit `MIRROR=1` e `ODR=1` (Open-Drain) nel registro `IOCON` di ciascun MCP23017, gli interrupt dei banchi A e B vengono fusi internamente su un unico pin (`INTA`), consentendo al demone di input di reagire in < 1 ms con carico CPU prossimo allo 0% usando soli 2 pin interrupt totali (`GPIO 4` e `GPIO 17`).

---

## 4. Mappatura Completa dei Due MCP23017 (I2C1)

Entrambi i chip operano a **3.3V (`VDD`)** sul bus I2C1 a **400 kHz** con pull-up interni (`GPPU = 0xFFFF`) abilitati su tutti i canali e logica **Active-LOW** (la pressione del microswitch chiude il pin verso `GND`). Il pin `RESET` di entrambi i chip deve essere collegato a `3.3V` tramite resistenza da 10kΩ.

### 4.1 `MCP23017 #1` — Indirizzo `0x20` (`A2=0, A1=0, A0=0`) — Player 1 + Servizio

| Pin Chip | Registro | Segnale Logico | Funzione Arcade / Sistema | Tipo Comando |
| :---: | :---: | :--- | :--- | :--- |
| 21 | `GPA0` | `P1_UP` | Joystick Player 1 — Su | Microswitch |
| 22 | `GPA1` | `P1_DOWN` | Joystick Player 1 — Giù | Microswitch |
| 23 | `GPA2` | `P1_LEFT` | Joystick Player 1 — Sinistra | Microswitch |
| 24 | `GPA3` | `P1_RIGHT` | Joystick Player 1 — Destra | Microswitch |
| 25 | `GPA4` | `P1_BTN1` | Pulsante 1 (28mm — A / Cross) | Microswitch |
| 26 | `GPA5` | `P1_BTN2` | Pulsante 2 (28mm — B / Circle) | Microswitch |
| 27 | `GPA6` | `P1_BTN3` | Pulsante 3 (28mm — X / Square) | Microswitch |
| 28 | `GPA7` | `P1_BTN4` | Pulsante 4 (28mm — Y / Triangle) | Microswitch |
| 1 | `GPB0` | `P1_BTN5` | Pulsante 5 (28mm — L1) | Microswitch |
| 2 | `GPB1` | `P1_BTN6` | Pulsante 6 (28mm — R1) | Microswitch |
| 3 | `GPB2` | `P1_START` | Start Player 1 (24mm) | Microswitch |
| 4 | `GPB3` | `P1_SELECT` | Select / Coin Player 1 (24mm) | Microswitch |
| 5 | `GPB4` | `P1_HOTKEY` | Hotkey / Menu RetroLab (24mm) | Microswitch |
| 6 | `GPB5` | `SVC_ROTATE` | Tasto Servizio — Rotazione Manuale 0°/90° | Tasto servizio |
| 7 | `GPB6` | `SVC_VOL_UP` | Tasto Servizio — Volume + | Tasto servizio |
| 8 | `GPB7` | `SVC_VOL_DOWN` | Tasto Servizio — Volume - | Tasto servizio |

> **Utilizzo:** 16/16 pin allocati (100% di efficienza senza sprechi).

### 4.2 `MCP23017 #2` — Indirizzo `0x21` (`A2=0, A1=0, A0=1`) — Player 2 (Porta DB15)

| Pin Chip | Registro | Segnale Logico | Pin DB15 | Funzione Arcade / Sistema |
| :---: | :---: | :--- | :---: | :--- |
| 21 | `GPA0` | `P2_UP` | Pin 15 | Joystick Player 2 — Su |
| 22 | `GPA1` | `P2_DOWN` | Pin 7 | Joystick Player 2 — Giù |
| 23 | `GPA2` | `P2_LEFT` | Pin 14 | Joystick Player 2 — Sinistra |
| 24 | `GPA3` | `P2_RIGHT` | Pin 6 | Joystick Player 2 — Destra |
| 25 | `GPA4` | `P2_BTN1` | Pin 13 | Pulsante 1 (Neo Geo A) |
| 26 | `GPA5` | `P2_BTN2` | Pin 5 | Pulsante 2 (Neo Geo B) |
| 27 | `GPA6` | `P2_BTN3` | Pin 12 | Pulsante 3 (Neo Geo C) |
| 28 | `GPA7` | `P2_BTN4` | Pin 4 | Pulsante 4 (Neo Geo D) |
| 1 | `GPB0` | `P2_BTN5` | Pin 9 | Pulsante 5 (SuperGun E / L1) |
| 2 | `GPB1` | `P2_BTN6` | Pin 10 | Pulsante 6 (SuperGun F / R1) |
| 3 | `GPB2` | `P2_START` | Pin 11 | Start Player 2 |
| 4 | `GPB3` | `P2_SELECT` | Pin 3 | Select / Coin Player 2 |
| 5 | `GPB4` | **`P2_DETECT`** | **Pin 2** | **Rilevamento Plug & Play Stick P2 (Active-LOW)** |
| 6 | `GPB5` | `P2_AUX1` | — | Libero / Riservato (es. Hotkey P2 interno) |
| 7 | `GPB6` | `P2_AUX2` | — | Libero / Riservato |
| 8 | `GPB7` | `P2_AUX3` | — | Libero / Riservato |

---

## 5. Porta Esterna DB15 Stile Neo Geo (Plug & Play + Protezione ESD)

Sul fianco o sul retro del case è installato un connettore **DB15 Maschio da pannello** (o Femmina a seconda dello standard del proprio cavo; lo standard Neo Geo AES/MVS prevede **DB15 Maschio sul cabinet/console** e **DB15 Femmina sul cavo del joystick**). La piedinatura segue integralmente lo **standard Neo Geo AES/MVS + estensione SuperGun 6 pulsanti** (Pin 9 e 10), utilizzando il Pin 2 (non connesso su Neo Geo originale) per il rilevamento automatico `P2_DETECT`.

### Tabella Pinout Porta DB15 (Lato Cabinet — Connettore Maschio)

| Pin DB15 | Segnale SpinCade | Standard Neo Geo / SuperGun | Collegamento Interno | Note Elettriche |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `GND` | Common Ground | Star-GND | Massa comune tutti i microswitch P2 |
| **2** | **`P2_DETECT`** | *(NC su Neo Geo)* | `MCP2_GPB4` (via 330Ω + TVS) | **Nel cavo stick P2 ponticellato a Pin 1 (`GND`)** → trigger automatico Plug & Play |
| **3** | `P2_SELECT` | Select / Coin | `MCP2_GPB3` (via 330Ω + TVS) | Active-LOW |
| **4** | `P2_BTN4` | Button D | `MCP2_GPA7` (via 330Ω + TVS) | Active-LOW |
| **5** | `P2_BTN2` | Button B | `MCP2_GPA5` (via 330Ω + TVS) | Active-LOW |
| **6** | `P2_RIGHT` | Right | `MCP2_GPA3` (via 330Ω + TVS) | Active-LOW |
| **7** | `P2_DOWN` | Down | `MCP2_GPA1` (via 330Ω + TVS) | Active-LOW |
| **8** | `+5V_EXT` | +5V (Opzionale) | Rail 5.1V via **PTC 500mA** | Protetto da fusibile autoripristinante; solo per LED/autofire stick esterni |
| **9** | `P2_BTN5` | Button E (SuperGun) | `MCP2_GPB0` (via 330Ω + TVS) | Active-LOW |
| **10** | `P2_BTN6` | Button F (SuperGun) | `MCP2_GPB1` (via 330Ω + TVS) | Active-LOW |
| **11** | `P2_START` | Start | `MCP2_GPB2` (via 330Ω + TVS) | Active-LOW |
| **12** | `P2_BTN3` | Button C | `MCP2_GPA6` (via 330Ω + TVS) | Active-LOW |
| **13** | `P2_BTN1` | Button A | `MCP2_GPA4` (via 330Ω + TVS) | Active-LOW |
| **14** | `P2_LEFT` | Left | `MCP2_GPA2` (via 330Ω + TVS) | Active-LOW |
| **15** | `P2_UP` | Up | `MCP2_GPA0` (via 330Ω + TVS) | Active-LOW |
| **Shell** | `SHIELD_GND` | Calza Metallico | Star-GND | Scarica elettrostatica prima dell'innesto dei pin segnale |

### Meccanismo Plug & Play (`P2_DETECT`)
1. Quando lo stick Player 2 è **scollegato**, il pin `MCP2_GPB4` è mantenuto alto (`3.3V`) dalla resistenza di pull-up esterna da 10kΩ. Il demone RetroLab mantiene il dispositivo virtuale `uinput` Player 2 disattivato (evitando falsi player nei menu o negli emulatori).
2. All'inserimento del connettore DB15 del Joystick P2 (in cui **Pin 2 è ponticellato a Pin 1 GND**), `P2_DETECT` scende a `0V` generando immediatamente un interrupt hardware su `GPIO 17` (`MCP2_INT`).
3. Dopo un debounce software di **150 ms** (per assorbire il rimbalzo meccanico dell'inserimento a caldo), RetroLab OS registra dinamicamente il gamepad virtuale **SpinCade Player 2** e notifica l'OSD.
4. *Compatibilità stick Neo Geo originali:* Poiché uno stick Neo Geo vintage lascia il Pin 2 scollegato, il demone supporta una voce nel menu di sistema (*"Forza Porta DB15 Attiva"*) per abilitare manualmente la porta anche senza ponte su Pin 2.

### Circuito di Protezione ESD & Hot-Plug (Per Ogni Linea Segnale DB15)

```mermaid
flowchart LR
    PIN["Pin DB15 Esterno"] --> TVS["Diodo TVS ESD (PRTR5V0U4D / USBLC6-4SC6 verso GND)"]
    PIN --> RSER["Resistenza Serie 330 Ohm"]
    RSER --> NODE["Nodo Protetto"]
    PU["Pull-up 10k Ohm a 3.3V"] --> NODE
    CAP["Condensatore 10nF verso GND (Filtro EMI/Debounce)"] --> NODE
    NODE --> MCP["Pin Ingresso MCP23017 #2"]
```

- **Protezione ESD IEC 61000-4-2:** Posizionare 4 array di diodi TVS a bassa capacità (es. **USBLC6-4SC6** o **PRTR5V0U4D**, 4 linee per chip, rated ±15 kV aria / ±8 kV contatto) **direttamente dietro i pin del connettore DB15** sulla schedina di interfaccia.
- **Limitazione di Corrente:** Le resistenze serie da **330Ω** proteggono i diodi di clamping interni dell'MCP23017 in caso di sovratensioni residue o inserimento a caldo con potenziali flottanti.
- **Immunità ai Disturbi su Cavo Lungo:** I pull-up esterni da **10kΩ** verso 3.3V (molto più robusti dei 100kΩ interni del chip) abbinati ai condensatori **10nF** verso GND eliminano i falsi trigger causati da interferenze elettromagnetiche su cavi joystick da 1.5–2 metri.
- **Sicurezza +5V Esterno (Pin 8):** Inserire un fusibile autoripristinante **PTC 500mA** (es. Bourns `MF-MSMF050`) + diodo TVS 5V unidirezionale (`SMAJ5.0A`). Un cortocircuito accidentale sul cavo P2 interverrà in pochi millisecondi senza mai far scendere la tensione del Raspberry Pi 5.

---

## 6. Bill of Materials (BOM) — Elettronica & Hardware

Stima realistica riferita a componenti di qualità industriale/arcade reperibili su distributori europei (Mouser, DigiKey, Farnell, Amazon, SmallCab, AliExpress selezionato).

| Cat. | Componente (Nome Esatto / Modello) | Qtà | Note Tecniche | Costo Stimato (€) |
| :--- | :--- | :---: | :--- | :---: |
| **Compute** | **Raspberry Pi 5 — 4GB** (o 8GB) | 1 | Con Active Cooler ufficiale Pi 5 | 70,00 |
| **Compute** | **Raspberry Pi M.2 HAT+** (o Pimoroni NVMe Base) | 1 | Interfaccia PCIe FFC per SSD | 15,00 |
| **Storage** | **SSD NVMe M.2 2230/2242 256GB** (es. Kioxia / Kingston / WD SN740) | 1 | OS + ROMs + Media | 25,00 |
| **Display** | **Waveshare 8" DSI LCD (800×1280 IPS)** o equivalente 8" MIPI DSI | 1 | Capacitivo o non-touch, interfaccia MIPI DSI | 68,00 |
| **Video** | **Coppia Adattatori Passivi DSI-to-HDMI** (es. Waveshare / Geekworm) + cavo 22→15 pin Pi 5 | 1 set | Trasporto segnale MIPI su cavo HDMI | 14,00 |
| **Video** | **Cavo HDMI Ultra-Thin Flessibile 25–30 cm** (Ø ≤ 3.2mm o FPC flat) | 1 | Passaggio nel perno cavo rotante | 10,00 |
| **Power** | **Alimentatore Mean Well LRS-100-12** (12V 8.5A 100W) | 1 | Rail principale 12V affidabile e certificato | 22,00 |
| **Power** | **Pololu D36V50F5** (Buck sincrono 5V 5.5A) o modulo sincrono 5.1V 6A | 1 | Rail A pulita per Pi 5 + NVMe + DSI | 24,00 |
| **Power** | **Presa IEC C14 con interruttore e fusibile** + condensatori bulk (2200µF 16V, 1000µF 25V) + portafusibile 3A | 1 kit | Distribuzione, filtraggio e sicurezza | 10,00 |
| **Motion** | **Motore Stepper NEMA 17 Pancake** (es. **StepperOnline 17HS08-1004S**, 20–23mm, 1.0A) | 1 | Compatto, coppia sufficiente con riduzione cinghia GT2 | 14,00 |
| **Motion** | **Driver Stepper BIGTREETECH TMC2209 v1.3** + basetta breakout | 1 | Modalità StealthChop2 ultra-silenziosa | 9,00 |
| **Motion** | **2x Finecorsa Microswitch a leva** (Omron D2F/SS-5GL) o ottici TCST2103 | 2 | Riferimento preciso 0° (HORIZ) e 90° (VERT) | 4,00 |
| **Controls** | **2x Microchip MCP23017-E/SP** (DIP-28 o breakout Waveshare/Adafruit) | 2 | Expander I2C 16-bit (0x20 e 0x21) | 8,00 |
| **Controls** | **Joystick Arcade Sanwa JLF-TP-8YT** (o Seimitsu LS-32) | 1 | Plancia Player 1 | 24,00 |
| **Controls** | **6x Pulsanti Arcade 28/30mm Sanwa OBSF-30** + **3x 24mm OBSF-24** + 3x tasti servizio | 1 set | Player 1 + Start/Select/Hotkey + Rotate/Vol | 28,00 |
| **Controls** | **Encoder Ottico Rotativo LPD3806-600BM-G5-24C** (600 PPR, Open-Collector NPN) + pomello alluminio | 1 | Spinner ad alta risoluzione (Arkanoid, Tempest, ecc.) | 22,00 |
| **DB15/ESD** | **Connettore DB15 Maschio da pannello** + 4x **USBLC6-4SC6** (o PRTR5V0U4D) + **PTC 500mA** + passivi (330Ω, 10kΩ, 10nF) | 1 kit | Porta Player 2 stile Neo Geo protetta ESD | 12,00 |
| **Audio** | **2x Modulo Amplificatore I2S MAX98357A** (Adafruit / generico) | 2 | Audio stereo digitale esente da rumore analogico | 9,00 |
| **Audio** | **2x Altoparlanti 4Ω 3W** (es. Visaton K 50 o 40mm/50mm schermati) | 2 | Stereo frontale nel cabinet | 10,00 |
| **UI / Aux** | **Pulsante Momentaneo Metallo 16mm** (Safe-Shutdown) + **MOSFET IRLZ44N** + striscia LED 5V/12V Marquee | 1 kit | Accensione/spegnimento sicuro e illuminazione | 9,00 |
| **Cablaggio** | **Cavi Silicone 18 AWG (potenza) & 24 AWG (segnali)**, connettori JST-XH, faston 2.8mm, PCB millefori/custom | 1 kit | Cablaggio ordinato e manutenibile | 15,00 |
| | | | **TOTALE STIMATO ELETTRONICA** | **~432,00 €** |

*(Nota: il totale esclude la struttura meccanica/legno/stampa 3D, le pulegge/cinghia GT2 e il joystick esterno opzionale Player 2).*

---

## 7. Checklist di Verifica Prima della Prima Accensione (Smoke Test)

1. **Test Continuità & Cortocircuiti:** Con alimentazione scollegata, verificare assenza di cortocircuiti tra `12V–GND`, `5.1V–GND` e `3.3V–GND`.
2. **Taratura Rail A a Vuoto:** Alimentare solo il convertitore Buck `Pololu D36V50F5` (scollegato dal Pi 5) e misurare con multimetro esattamente **`5.10V ± 0.05V`**.
3. **Verifica Pull-up Spinner & TMC2209:** Misurare con multimetro che i pin `SPINNER_A`, `SPINNER_B` e `STEPPER_EN` presentino **`3.3V`** (mai 5V!) prima di collegare il Raspberry Pi 5.
4. **Test I2C Bus:** Avviare il Pi 5 ed eseguire `i2cdetect -y 1`; verificare la presenza stabile degli indirizzi **`0x20`** e **`0x21`**.
5. **Taratura Corrente TMC2209 (`Vref`):** Prima di collegare il motore NEMA 17 pancake (es. 1.0A max), regolare il potenziometro `Vref` del TMC2209 intorno a **0.7V–0.85V** (~0.5A–0.6A RMS) per una rotazione fluida, fredda e silenziosa.
