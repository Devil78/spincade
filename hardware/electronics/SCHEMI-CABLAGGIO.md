# RetroLab Arcade Tabletop — Schemi Elettrici & Pinout Zero-Conflitti (`SCHEMI-CABLAGGIO.md`)

> **Progetto:** RetroLab Arcade Tabletop (Raspberry Pi 5 8GB + Pimoroni NVMe Base + Display 7" IPS DSI Rotante)  
> **Committente:** Davide A. Cusano  
> **Autore:** Lead Electronics & Hardware Engineering  
> **Standard di Progetto:** Zero Undervoltage · Zero Conflitti GPIO · Protezione 3.3V Assoluta sul Pi 5 · Massa a Stella (Star-GND)

---

## 1. Tabella Completa 40-Pin Raspberry Pi 5 (Verifica Zero-Conflitti)

Tutti i pin utilizzati sono allocati in modo esclusivo. I bus **I2C1** (`GPIO 2/3`), **I2S/PCM** (`GPIO 18/19/21`), **UART0** (`GPIO 14/15`), **PWM0/1** (`GPIO 12/13`), gli interrupt **MCP23017**, lo **Spinner**, il **TMC2209** e i **Finecorsa Hall** non si sovrappongono mai. I pin `27` e `28` (`ID_SD`/`ID_SC`) restano liberi per l'EEPROM HAT.

| Pin Fisico | Nome BCM | Segnale RetroLab | Direzione | Livello / Pull | Destinazione & Note Tecniche |
| :-: | :-: | :--- | :-: | :-: | :--- |
| **1** | `3V3` | `3V3_LOGIC` | Power | `3.3V` | `VDD` 2× MCP23017, `VIO` TMC2209, Pull-up Hall & Spinner, lato LV Level Shifter |
| **2** | `5V` | `5V_RAIL` | Power | `5.1V` | *(Preferire alimentazione da porta USB-C 18 AWG; se alimentato qui, usare 18 AWG corti)* |
| **3** | **GPIO 2** | `I2C1_SDA` | Bidir | `3.3V` (PU 1.8kΩ int.) | Bus I2C1 → `MCP23017 #1 (0x20)` e `MCP23017 #2 (0x21)` |
| **4** | `5V` | `5V_RAIL` | Power | `5.1V` | Parallelo Pin 2 |
| **5** | **GPIO 3** | `I2C1_SCL` | Output | `3.3V` (PU 1.8kΩ int.) | Clock I2C1 (400 kHz). **Non usare per tasto shutdown** |
| **6** | `GND` | `GND_LOGIC` | Ground | `0V` | Verso nodo Star-GND |
| **7** | **GPIO 4** | `MCP1_INT` | Input | `3.3V` Pull-up | Interrupt combinato (`MIRROR=1, ODR=1`) da `MCP23017 #1 (0x20)` |
| **8** | **GPIO 14** | `TMC_UART_TX` | Output | `3.3V` | *(Opzionale)* UART single-wire TMC2209 via resistenza serie **1kΩ** verso `PDN_UART` |
| **9** | `GND` | `GND_LOGIC` | Ground | `0V` | Verso nodo Star-GND |
| **10** | **GPIO 15** | `TMC_UART_RX` | Input | `3.3V` | *(Opzionale)* Collegato diretto a `PDN_UART` del TMC2209 (con `GPIO 14` via 1kΩ) |
| **11** | **GPIO 17** | `MCP2_INT` | Input | `3.3V` Pull-up | Interrupt combinato (`MIRROR=1, ODR=1`) da `MCP23017 #2 (0x21)` + `P2_DETECT` |
| **12** | **GPIO 18** | `I2S_BCLK` | Output | `3.3V` | Bit Clock (`BCLK`) verso entrambi i `MAX98357A` (L + R) |
| **13** | **GPIO 27** | `SPINNER_A` | Input | **`3.3V MAX`** | Canale A encoder `LPD3806` (protetto 3.3V: pull-up 2.2kΩ a 3.3V / level shifter) |
| **14** | `GND` | `GND_SPINNER` | Ground | `0V` | Ritorno GND spinner ottico / level shifter |
| **15** | **GPIO 22** | `SPINNER_B` | Input | **`3.3V MAX`** | Canale B encoder `LPD3806` (Quadratura 90°, protetto 3.3V) |
| **16** | **GPIO 23** | `STEPPER_EN` | Output | `3.3V` (**Ext PU 10kΩ**) | Enable `TMC2209` (Active-LOW). Pull-up esterno 10kΩ = motore spento al boot! |
| **17** | `3V3` | `3V3_AUX` | Power | `3.3V` | Ausiliario 3.3V |
| **18** | **GPIO 24** | `HALL_HORIZ_0` | Input | `3.3V` (Ext PU 10kΩ) | Finecorsa Hall **0° Orizzontale** (`A3144` / `KY-003` + filtro 100nF) |
| **19** | GPIO 10 | *(Libero / SPI0 MOSI)* | — | — | Espansione futura |
| **20** | `GND` | `GND_HALL` | Ground | `0V` | Ritorno GND sensori Hall |
| **21** | GPIO 9 | *(Libero / SPI0 MISO)* | — | — | Espansione futura |
| **22** | **GPIO 25** | `HALL_VERT_90` | Input | `3.3V` (Ext PU 10kΩ) | Finecorsa Hall **90° Verticale** (`A3144` / `KY-003` + filtro 100nF) |
| **23** | GPIO 11 | *(Libero / SPI0 SCLK)* | — | — | Espansione futura |
| **24** | GPIO 8 | *(Libero / SPI0 CE0)* | — | — | Espansione futura |
| **25** | `GND` | `GND_TMC_LOGIC` | Ground | `0V` | Massa logica verso pin `GND` (lato `VIO`) del TMC2209 |
| **26** | GPIO 7 | *(Libero / SPI0 CE1)* | — | — | Espansione futura |
| **27** | `ID_SD` | *(Riservato HAT)* | — | — | **NON UTILIZZARE** |
| **28** | `ID_SC` | *(Riservato HAT)* | — | — | **NON UTILIZZARE** |
| **29** | **GPIO 5** | `STEPPER_STEP` | Output | `3.3V` | Impulsi `STEP` verso TMC2209 |
| **30** | `GND` | `GND_LOGIC` | Ground | `0V` | Verso nodo Star-GND |
| **31** | **GPIO 6** | `STEPPER_DIR` | Output | `3.3V` | Direzione `DIR` verso TMC2209 (`0` = 0° Horiz, `1` = 90° Vert) |
| **32** | **GPIO 12** | `CASE_FAN_PWM` | Output | `3.3V` (HW PWM0) | Ventola estrazione 12V: diretto a pin PWM (ventola 4-pin) o Gate `IRLZ44N` (2-pin) |
| **33** | **GPIO 13** | `LED_STATUS_PWM` | Output | `3.3V` (HW PWM1) | *(Opzionale)* LED anello pulsante power o Marquee (via resistenza 330Ω o MOSFET) |
| **34** | `GND` | `GND_AUDIO` | Ground | `0V` | Ritorno GND moduli `MAX98357A` |
| **35** | **GPIO 19** | `I2S_LRCLK` | Output | `3.3V` | Word Select (`LRC`) verso entrambi i `MAX98357A` (L + R) |
| **36** | GPIO 16 | *(Libero)* | — | — | Espansione futura |
| **37** | **GPIO 26** | `BTN_SHUTDOWN` | Input | `3.3V` Pull-up | Pulsante spegnimento sicuro (`dtoverlay=gpio-shutdown,gpio_pin=26`) *(vedi nota `J2`)* |
| **38** | GPIO 20 | *(Libero / PCM DIN)* | — | — | Non utilizzato (audio solo output) |
| **39** | `GND` | `GND_PWR_BTN` | Ground | `0V` | Ritorno GND pulsante accensione/spegnimento |
| **40** | **GPIO 21** | `I2S_DOUT` | Output | `3.3V` | Serial Data (`DIN`) verso entrambi i `MAX98357A` (L + R) |

> [!TIP]
> **Best Practice Pulsante Power su Raspberry Pi 5 (`J2`):**  
> Il Pi 5 ha due piazzole dedicate **`J2`** (accanto al tasto power integrato sulla scheda). Collegando il pulsante momentaneo 16mm del cabinet a **`J2`** invece che a `GPIO 26`, si ottiene sia lo **spegnimento pulito software** sia la **riaccensione da spento (cold-boot)** senza staccare la spina!  
> **Sblocco 5A obbligatorio (alimentazione da Buck 5.1V):** aggiungere `usb_max_current_enable=1` in `/boot/firmware/config.txt` e `PSU_MAX_CURRENT=5000` in EEPROM (`sudo rpi-eeprom-config --edit`).

---

## 2. Schema Alimentazione Dual-Rail & Star-GND

### Diagramma a Blocchi (Mermaid)

```mermaid
flowchart LR
    PSU["Alimentatore Unico 12V 5A/6A"] --> SW["Interruttore Bipolare 10A"]
    SW --> FMAIN["Fusibile Principale 6A"]
    FMAIN --> DIST12["Morsetto WAGO +12V"]

    DIST12 --> FMOT["Fusibile Motore 3A"]
    FMOT --> CMOT["Condensatore 470uF-1000uF 35V (min 100uF) su VMOT"]
    CMOT --> TMC["TMC2209 VMOT (12V)"]

    DIST12 --> FAN["Ventola Case 12V (controllo PWM/MOSFET)"]

    DIST12 --> BUCK["Buck Sincrono 5.10V 5.5A+ (Pololu D36V50F5)"]
    BUCK --> C5V["Condensatore 2200uF 16V Low-ESR + 100nF"]
    C5V --> DIST5["Morsetto WAGO +5.1V"]

    DIST5 -->|"Cavo 18 AWG corto via USB-C"| RPI["Raspberry Pi 5 + NVMe Base + Display 7 DSI"]
    DIST5 -->|"470uF 10V locale"| AMP["2x MAX98357A (5V)"]
    DIST5 -->|"5V"| SPIN["Spinner LPD3806 + HV Level Shifter"]
    DIST5 -->|"PTC 500mA"| DB15P8["DB15 Pin 8 (+5V Esterno)"]

    STAR["NODO STAR-GND (WAGO 5-Vie Unico)"]
    PSU ---|"18 AWG"| STAR
    BUCK ---|"18 AWG"| STAR
    TMC ---|"18 AWG dedicato"| STAR
    RPI ---|"18 AWG"| STAR
    AMP ---|"20-24 AWG"| STAR
    FAN ---|"24 AWG"| STAR
```

### Schema ASCII Dettagliato (Distribuzione & Protezioni)

```text
 [Ingresso 12V 5A/6A]
        |
   +----+---------------------------------------------------------------+
   |    (+)                                                             | (-) 18 AWG
   |  [Interruttore 10A] -> [Fusibile 6A] -> [WAGO +12V]                |
   |                                           |                        |
   |     +---(Ramo Motore 18 AWG)--------------+                        |
   |     |   -> [Fusibile 3A] -> (+) [Cap 100uF..1000uF 35V] -> TMC2209 VMOT
   |     |                             (-) -----------------------------+
   |     |                                                              |
   |     +---(Ramo Ventola 24 AWG)---> Ventola 12V (+)                  |
   |     |                             Ventola (-) -> Drain IRLZ44N -> Source --+
   |     |                                                              |
   |     +---(Ramo Logica 18 AWG)----> [Buck Sincrono 5.10V 5A+]        |
   |                                     IN(-) -------------------------+
   |                                     OUT(-) ------------------------+
   |                                     OUT(+) -> [Cap 2200uF 16V] -> [WAGO +5.1V]
   |                                                                      |
   |        +--(18 AWG <15cm via USB-C)--> Pi 5 + NVMe Base + 7" DSI      |
   |        +--(22 AWG + 470uF locale)---> 2x MAX98357A (VIN)             |
   |        +--(24 AWG)------------------> LPD3806 (+5V) & HV LevelShift  |
   |        +--(PTC 500mA + TVS 5V)------> DB15 Pin 8 (+5V Esterno)       |
   |                                                                      |
   +----------------------------------------------------------------------+
                                                                          |
                                                          [WAGO STAR-GND (0V UNICO)]
```

> [!CAUTION]
> **Condensatore su `VMOT` OBBLIGATORIO:** Saldare/collegare il condensatore elettrolitico (**minimo `100µF 35V`**, consigliato **`470µF–1000µF 35V Low-ESR`**) **il più vicino possibile** ai pin `VMOT` e `GND` del TMC2209 (rispettando la polarità `+`/`-`). Senza questo condensatore, i picchi induttivi (Back-EMF) all'accensione o alla frenata del motore distruggono istantaneamente il TMC2209.  
> **Mai staccare o attaccare il motore NEMA 17 a driver alimentato!**

---

## 3. Schema Rotazione Motorizzata (`TMC2209` + NEMA 17 Pancake + Hall 0°/90°)

### 3.1 Cablaggio Pin-by-Pin `TMC2209 v1.2 / v1.3` (su Basetta Breakout)

| Pin TMC2209 | Collegamento | Note Critiche |
| :--- | :--- | :--- |
| **`VMOT`** | `+12V` (dopo fusibile 3A) | + Condensatore `100µF–1000µF 35V` verso `GND` potenza |
| **`GND` (lato VMOT)** | `Star-GND` (cavo 18 AWG dedicato) | Non condividere il filo di ritorno con I2C/Spinner |
| **`2B, 2A, 1A, 1B`** | 4 fili motore NEMA 17 Pancake | Identificare le 2 coppie di bobine con multimetro (~3–6 Ω per coppia): Bobina A su `1A/1B`, Bobina B su `2A/2B` |
| **`VIO`** | `3.3V` (Pi 5 Pin 1) | Alimentazione logica **3.3V** (compatibile diretta con GPIO Pi 5) |
| **`GND` (lato VIO)** | `GND` (Pi 5 Pin 25) | Riferimento massa logica |
| **`EN`** | `GPIO 23` (Pi 5 Pin 16) + **Pull-up 10kΩ verso `3.3V`** | Active-LOW (`0V` = motore attivo, `3.3V` = motore spento/libero). Il pull-up 10kΩ evita strappi al boot |
| **`STEP`** | `GPIO 5` (Pi 5 Pin 29) | Impulsi passo |
| **`DIR`** | `GPIO 6` (Pi 5 Pin 31) | Direzione rotazione (`0°` / `90°`) |
| **`MS1`** | **`HIGH` (`3.3V` / jumper ON)** | Con `MS1=1, MS2=1` → **Microstepping 1/16** (interpolato internamente a 1/256 StealthChop2!) |
| **`MS2`** | **`HIGH` (`3.3V` / jumper ON)** | *(Tabella TMC2209 standalone: `0,0`=1/8 · `1,0`=1/32 · `0,1`=1/64 · **`1,1`=1/16**)* |
| **`PDN_UART`** | *(Opzionale)* `GPIO 15` (RX) + `1kΩ` verso `GPIO 14` (TX) | Permette regolazione corrente/StallGuard via software se desiderato |

### 3.2 Calcolo Esatto `Vref` per NEMA 17 Pancake (`0.8A – 1.0A`)

Sui driver **BIGTREETECH TMC2209 v1.2 / v1.3** (con resistenze di shunt standard `R_sense = 0.11 Ω`), la formula Trinamic è:

$$I_{RMS} \approx \frac{V_{ref}}{1.414} \quad \Longrightarrow \quad V_{ref} \approx I_{RMS} \times 1.414$$

Per un motore NEMA 17 pancake da **1.0A nominali** (`I_RMS_max = 0.70A`), **non conviene mai spingere al 100%** (scalda inutilmente il supporto stampato in 3D):
- **Target consigliato (coppia fluida, motore tiepido):** $I_{RMS} = 0.55\text{ A} \div 0.65\text{ A}$
- **Tensione `Vref` da misurare sul potenziometro** (puntale rosso sulla vite metallica del trimmer, puntale nero su `GND`, con **12V e 3.3V accesi e motore SCOLLEGATO**):
  - Per `0.55A RMS` (pancake 0.8A): **`Vref = 0.78 V`**
  - Per `0.60A RMS` (pancake 1.0A — **consigliato**): **`Vref = 0.85 V`**
  - Per `0.65A RMS` (massimo consigliato): **`Vref = 0.92 V`**

> [!TIP]
> Con riduzione a cinghia **GT2 3:1** (`20T → 60T`) e microstepping **1/16**, un giro completo dell'albero schermo richiede `200 × 16 × 3 = 9600 microstep`, quindi una rotazione di **90°** corrisponde a **`2400 microstep`**: movimento silenziosissimo, coppia triplicata e precisione al decimo di grado!

### 3.3 Finecorsa Hall `0°` e `90°` (`A3144` / `KY-003`)

```text
  +3.3V (Pi 5 Pin 1)
    |
    +---[R 10kΩ Pull-up]---+----> GPIO 24 (HALL_HORIZ_0)  [oppure GPIO 25 per HALL_VERT_90]
    |                      |
    |                  [100nF] (filtro anti-disturbi)
    |                      |
 [Pin 1: VCC]         [Pin 3: OUT (Open-Collector)]
   Sensore Hall A3144 (lato smussato verso il magnete)
 [Pin 2: GND]--------------+----> GND (Pi 5 Pin 20)
```

- **Logica:** A riposo il pin legge `HIGH` (`3.3V`). Quando il magnete al neodimio (polo Sud) passa davanti al sensore `A3144`, l'uscita chiude a `GND` (`LOW` = `0V`).
- **Nota su `SS49E`:** Evitare il sensore `SS49E` perché è un sensore **lineare analogico** (tensione in uscita proporzionale al campo magnetico, intorno a `VCC/2` a riposo): non produce un fronte digitale netto sui GPIO del Pi 5. Usare esclusivamente **`A3144` / `US1881` / modulo digitale `KY-003`**.

---

## 4. Schema Controlli (`2× MCP23017`) + Porta DB15 Neo Geo + Spinner `LPD3806`

### 4.1 Collegamento Bus I2C dei 2× `MCP23017`

Entrambi i chip sono alimentati a **`3.3V`** (`VDD` = Pi 5 Pin 1, `VSS` = GND, condensatore `100nF` tra `VDD` e `VSS` su ciascun chip, pin `RESET` collegato a `3.3V` via `10kΩ`):
- **`MCP23017 #1` (Indirizzo `0x20`):** `A2=GND, A1=GND, A0=GND` · `INTA` → `GPIO 4` (Pin 7)
- **`MCP23017 #2` (Indirizzo `0x21`):** `A2=GND, A1=GND, A0=3.3V` · `INTA` → `GPIO 17` (Pin 11)
- **Bus condiviso:** `SDA` → `GPIO 2` (Pin 3), `SCL` → `GPIO 3` (Pin 5).

### 4.2 Mappatura `MCP23017 #1` (`0x20`) — Plancia Player 1 (OmiRetro) + Servizio

Tutti i microswitch chiudono verso **`GND`** (daisy-chain con **Faston 4.8 mm** sui pulsanti americani OmiRetro):

| Registro | Segnale | Funzione | Registro | Segnale | Funzione |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `GPA0` | `P1_UP` | Joystick Su | `GPB0` | `P1_BTN5` | Pulsante 5 (28mm) |
| `GPA1` | `P1_DOWN` | Joystick Giù | `GPB1` | `P1_BTN6` | Pulsante 6 (28mm) |
| `GPA2` | `P1_LEFT` | Joystick Sinistra | `GPB2` | `P1_START` | Start Player 1 |
| `GPA3` | `P1_RIGHT` | Joystick Destra | `GPB3` | `P1_SELECT` | Select / Coin P1 |
| `GPA4` | `P1_BTN1` | Pulsante 1 (28mm) | `GPB4` | `P1_HOTKEY` | Hotkey / Menu |
| `GPA5` | `P1_BTN2` | Pulsante 2 (28mm) | `GPB5` | `SVC_ROTATE` | Tasto Servizio Rotazione 0°/90° |
| `GPA6` | `P1_BTN3` | Pulsante 3 (28mm) | `GPB6` | `SVC_VOL_UP` | Tasto Servizio Volume + |
| `GPA7` | `P1_BTN4` | Pulsante 4 (28mm) | `GPB7` | `SVC_VOL_DOWN` | Tasto Servizio Volume - |

### 4.3 Porta Esterna `DB15` Neo Geo (Player 2 Hot-Plug + Protezione ESD) → `MCP23017 #2` (`0x21`)

**Connettore sul cabinet:** **DB15 Maschio** (2 file, standard Neo Geo AES/MVS + SuperGun 6 tasti).

| Pin DB15 | Segnale | Standard Neo Geo | Destinazione `MCP23017 #2 (0x21)` | Rete di Protezione Obbligatoria |
| :-: | :--- | :--- | :--- | :--- |
| **1** | `GND` | Common GND | `Star-GND` | Massa diretta microswitch P2 |
| **2** | **`P2_DETECT`** | *(NC su Neo Geo)* | **`GPB4`** | **Nel cavo stick P2 ponticellato a Pin 1 (`GND`)** → Plug & Play automatico! |
| **3** | `P2_SELECT` | Select / Coin | `GPB3` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **4** | `P2_BTN4` | Button D | `GPA7` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **5** | `P2_BTN2` | Button B | `GPA5` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **6** | `P2_RIGHT` | Right | `GPA3` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **7** | `P2_DOWN` | Down | `GPA1` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **8** | `+5V_EXT` | +5V (Opzionale) | Rail `5.1V` | **Fusibile PTC 500mA** in serie + diodo TVS 5V verso GND |
| **9** | `P2_BTN5` | Button E (SuperGun) | `GPB0` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **10** | `P2_BTN6` | Button F (SuperGun) | `GPB1` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **11** | `P2_START` | Start | `GPB2` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **12** | `P2_BTN3` | Button C | `GPA6` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **13** | `P2_BTN1` | Button A | `GPA4` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **14** | `P2_LEFT` | Left | `GPA2` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **15** | `P2_UP` | Up | `GPA0` | TVS ESD + `330Ω` serie + `10kΩ` PU 3.3V + `10nF` |
| **Shell** | `SHIELD` | Scocca Metallica | `Star-GND` | Scarica elettrostatica prima del contatto dei pin |

**Circuito di protezione su CIASCUNA delle 13 linee segnale DB15 (Pin 2..7, 9..15):**
```text
                                     +3.3V
                                       |
                                    [10kΩ] (Pull-up esterno)
                                       |
 [Pin DB15] ---+---[330Ω serie]--------+---------> Pin ingresso MCP23017 #2 (0x21)
               |                       |
         [TVS ESD]                  [10nF] (Filtro EMI / Debounce cavo lungo)
         (USBLC6-4SC6)                 |
               |                       |
              GND                     GND
```

### 4.4 Spinner Ottico `LPD3806` — Protezione Obbligatoria `5V → 3.3V`

> [!CAUTION]
> **PERICOLO BRUCIATURA GPIO PI 5:** I GPIO del Raspberry Pi 5 NON sono tolleranti ai 5V (`3.3V MAX` assoluto!). Lo spinner `LPD3806` va alimentato a **5V** (filo Rosso = `+5V`, filo Nero = `GND`, calza = `GND`), quindi le uscite `A` (Verde) e `B` (Bianco) **non devono MAI superare i 3.3V**.

**Soluzione A (Consigliata — Universale con Level Shifter `BSS138`, sicura con qualsiasi lotto LPD3806):**
```text
 LPD3806 (Alimentato a 5V)          Level Shifter 5V <-> 3.3V           Raspberry Pi 5
  Rosso  (+5V) ---> +5.1V           HV  <--- +5.1V                      LV  <--- +3.3V (Pin 1)
  Nero   (GND) ---> GND             GND <--- GND                        GND <--- GND (Pin 14)
  Verde  (A)   ---> HV1  ========>  [BSS138]  ========> LV1  ---------> GPIO 27 (Pin 13) [3.3V SAFE]
  Bianco (B)   ---> HV2  ========>  [BSS138]  ========> LV2  ---------> GPIO 22 (Pin 15) [3.3V SAFE]
```
*(Il level shifter BSS138 ha già pull-up da 10kΩ su lato HV e LV: funziona sia se l'LPD3806 è Open-Collector puro sia se ha pull-up interni a 5V, limitando sempre l'uscita verso il Pi 5 a `3.3V` esatti!)*

**Soluzione B (Solo se verificato Open-Collector puro `-G5-24C` senza pull-up interno a 5V):**
Collegare una resistenza di pull-up da **`2.2kΩ`** tra `Verde (A)` e **`3.3V`** (mai 5V!) e una da **`2.2kΩ`** tra `Bianco (B)` e **`3.3V`**, verificando con multimetro prima di collegare il Pi 5 che la tensione a riposo sia esattamente `3.30V`.

---

## 5. Schema Audio Stereo I2S (`2× MAX98357A`)

Entrambi i moduli amplificatori condividono lo stesso bus I2S digitale a 3 fili dal Raspberry Pi 5 e sono alimentati dalla rail `5.1V` (con un condensatore locale **`470µF 10V + 100nF`** vicino ai pin `VIN/GND` dei moduli).

```text
 Raspberry Pi 5                MAX98357A #1 (SINISTRO - L)        MAX98357A #2 (DESTRO - R)
  Pin 12 (GPIO 18) ----------> BCLK ---------------------------> BCLK
  Pin 35 (GPIO 19) ----------> LRC  ---------------------------> LRC
  Pin 40 (GPIO 21) ----------> DIN  ---------------------------> DIN
  Rail 5.1V (+470uF) --------> VIN  ---------------------------> VIN
  Pin 34 (GND) --------------> GND  ---------------------------> GND
                               GAIN -> GND (12 dB) o NC (9 dB)   GAIN -> GND (12 dB) o NC (9 dB)
                               SD   -> V_SD = 1.0V (Left)        SD   -> V_SD = 0.45V (Right)
                               OUT+/OUT- -> Speaker SX 4Ω        OUT+/OUT- -> Speaker DX 4Ω
```

### Configurazione Esatta Pin `SD` (Selezione Canale Sinistro / Destro)

Secondo il datasheet Maxim `MAX98357A`, il chip seleziona il canale leggendo la tensione sul pin `SD` (che ha un pull-down interno da `100kΩ`):
- **`0.77V < V_SD < 1.40V`** → **Canale SINISTRO (Left)** (target ideale: **`~1.05V`**)
- **`0.16V < V_SD < 0.77V`** → **Canale DESTRO (Right)** (target ideale: **`~0.45V`**)
- **`V_SD > 1.40V`** → **Mono `(L+R)/2`**
- **`V_SD < 0.16V`** → **Shutdown (Spento)**

| Canale | Resistenza Esterna da `VIN (5.1V)` a `SD` (chip nudo) | Verifica Obbligatoria con Multimetro su Pin `SD` |
| :--- | :--- | :--- |
| **Canale Sinistro (L)** | **`390 kΩ`** (o `330kΩ–470kΩ`) verso `5.1V` *(oppure `220kΩ` verso `3.3V`)* | Misurare su pin `SD`: deve leggere **`0.90V – 1.25V`** |
| **Canale Destro (R)** | **`1.0 MΩ`** (o `820kΩ–1.2MΩ`) verso `5.1V` *(oppure `560kΩ` verso `3.3V`)* | Misurare su pin `SD`: deve leggere **`0.35V – 0.65V`** |

> [!WARNING]
> **Attenzione ai moduli clone viola / Adafruit:** molti breakout `MAX98357A` montano già una resistenza SMD pull-up sulla schedina (spesso `1MΩ` verso `VIN`, che li mette già in canale Destro o Mono a seconda del lotto). **Misura sempre `V_SD` col multimetro a modulo alimentato (5.1V)**: se legge già `~0.45V`, quello è già il Canale Destro; per ottenere il Canale Sinistro (`~1.05V`) basta mettere in parallelo verso `5.1V` una resistenza da `560kΩ–680kΩ`!

### Configurazione Pin `GAIN`
- `GAIN` collegato a **`GND`** → **`12 dB`** (consigliato per speaker 4Ω 3W–5W in cabinet)
- `GAIN` lasciato **scollegato (NC)** → **`9 dB`** (ideale per uso desktop ravvicinato, zero distorsione)
- `GAIN` collegato a **`VIN`** → **`6 dB`** (volume più moderato)

---

## 6. Checklist di Collaudo a Banco (PRIMA di Montare nel Case)

Eseguire rigorosamente in ordine, **con Raspberry Pi 5 SCOLLEGATO** fino al Punto 5:

1. **Test Continuità & Cortocircuiti (a freddo, alimentazione spenta):**
   - Con multimetro in modalità continuità/ohm, verificare che NON ci sia cortocircuito tra `+12V ↔ GND`, `+5.1V ↔ GND` e `+3.3V ↔ GND`.
   - Verificare continuità tra tutti i punti `GND` verso il nodo centrale `Star-GND`.
2. **Taratura Buck `5.10V` (Pi 5 SCOLLEGATO):**
   - Accendere l'alimentatore 12V e misurare l'uscita del Buck sincrono: regolare il trimmer (se presente) esattamente a **`5.10V ± 0.05V`**.
   - Verificare assenza di surriscaldamento anomalo.
3. **Taratura `TMC2209` & Verifica Pull-up `EN` (Motore e Pi 5 SCOLLEGATI):**
   - Applicare `12V` a `VMOT` (con condensatore `100µF–1000µF 35V` già montato!) e `3.3V` a `VIO`.
   - Misurare `Vref` sul trimmer del TMC2209 e regolarlo a **`0.80V – 0.85V`** (~0.6A RMS).
   - Verificare che il pin `EN` (con pull-up 10kΩ) legga **`3.3V`** (driver disabilitato al boot).
4. **Test Sicurezza `3.3V` su Spinner `LPD3806` & Sensori Hall (Pi 5 SCOLLEGATO):**
   - Alimentare lo spinner a `5.1V` e il level shifter (lato HV=5.1V, lato LV=3.3V).
   - Ruotando lentamente l'albero dello spinner, misurare con multimetro i pin `LV1 (A)` e `LV2 (B)`: devono oscillare **esclusivamente tra `0.0V` e `3.30V`** (MAI oltre `3.4V`!).
   - Avvicinare il magnete ai sensori Hall `0°` e `90°`: l'uscita deve passare nettamente da `3.3V` a `0.0V`.
5. **Primo Avvio Raspberry Pi 5 + NVMe Base + Display 7" DSI (via Adattatori DSI-HDMI):**
   - Spegnere tutto, collegare il cavo FFC DSI 22→15 pin → Adattatore DSI-HDMI #1 → Cavo HDMI FPC 20–30 cm → Adattatore DSI-HDMI #2 → Display 7" DSI.
   - Collegare il Pi 5 alla rail `5.10V` (via USB-C 18 AWG) e accendere.
   - Verificare immagine nitida sul display 7", boot da NVMe e da terminale eseguire:
     ```bash
     vcgencmd get_throttled
     ```
     Deve restituire **`throttled=0x0`** (zero undervoltage!).
6. **Test Bus I2C (`2× MCP23017`) & Hot-Plug DB15:**
   - Eseguire `i2cdetect -y 1`: devono apparire stabilmente **`20`** e **`21`**.
   - Testare la lettura dei pulsanti P1 OmiRetro e simulare l'inserimento del connettore DB15 P2 (cortocircuitando Pin 2 a Pin 1 `GND`): verificare la commutazione pulita di `GPB4` (`P2_DETECT`).
7. **Test Audio Stereo I2S (`2× MAX98357A`):**
   - Misurare `V_SD` sui due moduli (`~1.05V` su Left, `~0.45V` su Right).
   - Eseguire `speaker-test -c2 -twav`: verificare che *"Front Left"* esca solo dallo speaker sinistro e *"Front Right"* solo dal destro, senza ronzii.
8. **Test Rotazione Stepper a Banco (prima di montare la cinghia sul display):**
   - A sistema **SPENTO**, collegare il motore NEMA 17 pancake al TMC2209.
   - Accendere e inviare una sequenza lenta di impulsi `STEP` con `EN=LOW`: verificare rotazione silenziosa (StealthChop2), temperatura tiepida del motore e stop immediato al passaggio del magnete davanti ai sensori Hall `0°` e `90°`.
