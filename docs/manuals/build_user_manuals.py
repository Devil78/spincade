"""
SpinCade v0.5.0 — Multilingual Illustrated User Manual PDF Generator
Generates 5 clean, publication-grade 5-page A4 PDFs (IT, EN, ES, DE, FR)
with real live SpinCade screenshots via Microsoft Edge Headless.
"""

from __future__ import annotations

import base64
import subprocess
from pathlib import Path
from typing import Dict, List

ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
EDGE_EXE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def img_data_uri(name: str) -> str:
    data = (SHOTS / name).read_bytes()
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii")


TRANSLATIONS: Dict[str, Dict[str, object]] = {
    "IT": {
        "lang_name": "Italiano",
        "title": "Manuale Utente Ufficiale",
        "subtitle": "Frontend Arcade Multi-Piattaforma & Motore TATE Dual-Orientation",
        "version_line": "Versione 0.5.0 • Windows Desktop & RetroLab OS (Raspberry Pi 5)",
        "p1_story_title": "L'Idea del Progetto — Perché si chiama «SpinCade»",
        "p1_story_p1": (
            "SpinCade nasce da un'esigenza reale di progettazione: costruire un cabinato arcade da tavolo moderno "
            "capace di ruotare automaticamente il proprio schermo tra 0° (orizzontale Landscape) e 90° (verticale TATE) "
            "per giocare agli sparatutto e ai classici verticali nel loro formato originale, senza bande nere né compromessi."
        ),
        "p1_story_p2": (
            "I frontend tradizionali non erano pensati per ruotare in modo fluido insieme allo schermo e riadattare ogni "
            "elemento dell'interfaccia in tempo reale. Da qui è nata l'idea di creare un frontend dedicato, progettato fin "
            "dal primo pixel per ruotare («Spin») e adattarsi dinamicamente sia allo schermo 7\" del cabinato sia a qualsiasi "
            "monitor desktop fino al 4K — unendo «Spin» e «Arcade» nel nome SpinCade."
        ),
        "p1_highlights_title": "Caratteristiche Principali",
        "p1_highlights": [
            "100% controllabile con Joystick, Pulsanti Arcade, Gamepad o Tastiera (zero mouse richiesto).",
            "8 temi integrati con scene animate HTML5 Canvas a 60 FPS (inclusi DooM, SONIC e World Warrior '91).",
            "Motore audio SpessaSynth AudioWorklet (MIDI + SoundFont TimGM6mb.sf2) e MP3/OGG con ducking al 5% sui video.",
            "Catalogo intelligente con scansione incrementale istantanea (~0,3 s su oltre 5.600 ROM) e 5 lingue.",
        ],
        "p2_title": "Carosello Sistemi, Collezioni & Gestione ROM",
        "p2_shot_cap": "Schermata reale — Carosello Sistemi e Collezioni Automatiche di SpinCade.",
        "p2_col_title": "Collezioni Automatiche Integrate",
        "p2_cols": [
            ("★ Preferiti", "I tuoi giochi preferiti aggiunti con il tasto Y."),
            ("🏆 I Migliori (5★)", "Solo i capolavori assoluti valutati 5 stelle dalla community."),
            ("Giochi Pronti", "Tutte le ROM pronte da lanciare su tutte le piattaforme."),
            ("Verticali (TATE)", "Raccolta automatica dei classici arcade verticali 90°."),
            ("Ultimi Giocati", "Cronologia rapida degli ultimi 20 titoli avviati."),
        ],
        "p2_roms_title": "Dove inserire le ROM & Scansione Intelligente",
        "p2_roms_p1": (
            "Copia le tue ROM nelle rispettive sottocartelle di C:\\Emulation\\roms\\<sistema> (su Windows) oppure "
            "/data/roms/<sistema> (su Raspberry Pi 5), ad esempio arcade, nes, mastersystem, megadrive, sega32x, "
            "pcengine, gamegear, neogeo, psp. I sistemi vuoti restano nascosti finché non aggiungi almeno una ROM."
        ),
        "p2_roms_p2": (
            "All'avvio SpinCade esegue una scansione incrementale istantanea: controlla solo le cartelle modificate "
            "senza rileggere l'intero archivio. In Impostazioni → ROM, BIOS & Scraper puoi anche selezionare e "
            "scansionare una singola piattaforma oppure tutti i sistemi."
        ),
        "p2_scraper_note": (
            "Nota sullo Scraping Media: SpinCade importa automaticamente i file gamelist.xml e le cartelle media/ "
            "(boxart, screenshot, wheel, video MP4) già presenti nelle cartelle ROM. L'integrazione diretta dello "
            "scraping automatico da ScreenScraper.fr sarà implementata in un prossimo aggiornamento."
        ),
        "p3_title": "Lista Giochi, Anteprime Video, Logo Wheel & Box Art",
        "p3_shot_cap": "Schermata reale — Lista Giochi con Logo Wheel in alto, Box Art a cavallo e anteprima video/screenshot.",
        "p3_layout_title": "Layout Anteprima Configurabile (Stile EmulationStation)",
        "p3_layout_items": [
            "Logo Gioco (Wheel): mostrato centrato sopra il riquadro dell'anteprima (attivabile/disattivabile in Impostazioni).",
            "Box Art a Cavallo: posizionata sul bordo inferiore sinistro accanto a Titolo, Sviluppatore e Anno, mostrando automaticamente lo Screenshot nel riquadro principale per evitare duplicati.",
            "Video Preview MP4: parte automaticamente dopo 0,7 s abbassando la musica di sottofondo al 5%.",
            "Card NO MEDIA: se un titolo non ha media, SpinCade genera automaticamente una card dedicata con il logo della piattaforma.",
        ],
        "p3_nav_title": "Navigazione Rapida su Grandi Cataloghi",
        "p3_nav_items": [
            "Salto Lettera A–Z: premi ◄ / ► nella lista giochi per saltare subito alla lettera successiva o precedente.",
            "Ricerca Rapida: premi SELECT (o / da tastiera) per aprire la tastiera su schermo e filtrare per nome.",
            "Cambio Core per Gioco: premi X su qualsiasi gioco per scegliere l'emulatore RetroArch preferito.",
        ],
        "p4_title": "Guida Completa ai Controlli & Menu Power",
        "p4_fe_title": "Navigazione nel Frontend SpinCade",
        "p4_fe_rows": [
            ("Joystick / Frecce ↑ ↓ ← →", "Muoviti nel carosello, nella lista giochi e salta A–Z (◄ ►)"),
            ("A / Invio", "Apri piattaforma o avvia il gioco selezionato"),
            ("B / ESC", "Torna indietro o azzera il filtro di ricerca"),
            ("SELECT / Barra (/)", "Tocco breve: apri Ricerca Rapida con tastiera su schermo"),
            ("X / C", "Cambia Core (emulatore) per il gioco selezionato"),
            ("Y / V", "Aggiungi o rimuovi il gioco dai Preferiti"),
            ("L1 / T", "Cambia tema grafico e colonna sonora al volo"),
            ("START (breve)", "Apri Impostazioni SpinCade"),
            ("START (tenuto 3 sec) / P", "Apri Menu Rapido Power (Standby, Riavvia, Esci / Spegni)"),
        ],
        "p4_ra_title": "Controlli in Gioco (Arcade & Console — RetroArch)",
        "p4_ra_rows": [
            ("Frecce / Joystick", "Direzioni di gioco (Player 1)"),
            ("Shift Destro / SELECT", "Inserisci Gettone (COIN)"),
            ("Invio / START", "Avvia Partita (1P START)"),
            ("Z · X · A · S · Q · W", "6 Pulsanti Azione Arcade (B · A · Y · X · L1 · R1)"),
            ("ESC / SELECT + START", "Esci dal gioco e torna immediatamente a SpinCade"),
            ("F1 / SELECT + X", "Menu Rapido RetroArch (salvataggi, shader, opzioni core)"),
            ("F2 / F4 / P", "Salva Stato · Carica Stato · Pausa"),
        ],
        "p4_ss_note": (
            "Screensaver Attract Mode: attivando lo Standby dal Menu Power (o dopo inattività), SpinCade avvia uno "
            "screensaver a tutto schermo che riproduce a rotazione i video di anteprima dei tuoi giochi."
        ),
        "p5_title": "Impostazioni, Temi Animati, Audio MIDI & Licenza",
        "p5_shot_cap": "Schermata reale — Pannello Impostazioni SpinCade (Lingua, Temi, Video, Controlli, ROM & Aggiornamenti).",
        "p5_themes_title": "Gli 8 Temi Animati a 60 FPS & Motore MIDI",
        "p5_themes_p": (
            "SpinCade include 8 temi con sfondi procedurali Canvas a 60 FPS: Cyber Neon (griglia synthwave 3D), "
            "Classic Wood & CRT (oscilloscopio ambra), Taito Clean White (Candy Cab Egret II), 8-Bit Kingdom, "
            "SONIC (anelli 3D + 7 MIDI), World Warrior '91 (tramonto Dojo + raggi VS), Maze Neon 1980 e DooM "
            "(Phobos E1M1 + fuoco pixelato + 23 MIDI). Le playlist MIDI sono riprodotte dal motore open-source "
            "SpessaSynth AudioWorklet con SoundFont TimGM6mb.sf2."
        ),
        "p5_lic_title": "Licenza Freeware & Tributo",
        "p5_lic_p": (
            "SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026. Distribuito gratuitamente per uso personale e "
            "non commerciale (All Rights Reserved). Nessuna ROM o BIOS protetto da copyright è incluso. Un sentito "
            "ringraziamento a Nintendo, SEGA, Capcom, SNK, id Software, Delphine Software, Electronic Arts, Namco, "
            "Taito, Konami, Atari, NEC, Sony e Commodore per i capolavori che hanno ispirato questo tributo."
        ),
        "hdr_action": "Azione",
        "hdr_keys": "Tastiera / Controller",
    },
    "EN": {
        "lang_name": "English",
        "title": "Official User Manual",
        "subtitle": "Cross-Platform Arcade Frontend & Dual-Orientation TATE Engine",
        "version_line": "Version 0.5.0 • Windows Desktop & RetroLab OS (Raspberry Pi 5)",
        "p1_story_title": "The Project Story — Why It Is Called «SpinCade»",
        "p1_story_p1": (
            "SpinCade was born from a concrete engineering goal: building a modern tabletop arcade cabinet capable of "
            "automatically rotating its display between 0° (Landscape) and 90° (Vertical TATE), so vertical shoot-'em-ups "
            "and arcade classics can be played in their true native aspect ratio with zero compromises."
        ),
        "p1_story_p2": (
            "Traditional frontends were never designed to spin fluidly along with a motorized display and dynamically "
            "re-layout every UI element in real time. That inspired a brand-new frontend built from the ground up to "
            "«Spin» and adapt seamlessly from a 7\" arcade display to any 4K desktop monitor — combining «Spin» and "
            "«Arcade» into the name SpinCade."
        ),
        "p1_highlights_title": "Key Highlights",
        "p1_highlights": [
            "100% navigable via Arcade Joystick, Buttons, Gamepad, or Keyboard (no mouse required).",
            "8 built-in themes with 60 FPS animated HTML5 Canvas scenes (including DooM, SONIC & World Warrior '91).",
            "SpessaSynth AudioWorklet MIDI engine (TimGM6mb.sf2 SoundFont) + MP3/OGG with 5% video-preview BGM ducking.",
            "Smart Incremental ROM Scanner (~0.3s startup across 5,600+ ROMs) and 5 built-in languages.",
        ],
        "p2_title": "System Carousel, Collections & ROM Management",
        "p2_shot_cap": "Live screenshot — SpinCade System Carousel & Automatic Collections.",
        "p2_col_title": "Built-in Automatic Collections",
        "p2_cols": [
            ("★ Favorites", "Your hand-picked favorite games tagged with the Y button."),
            ("🏆 Top Rated (5★)", "Only absolute 5-star masterpieces rated by the community."),
            ("Ready to Play", "All playable ROMs across every active platform."),
            ("Vertical (TATE)", "Automatic collection of classic 90° vertical arcade titles."),
            ("Recently Played", "Quick history of your last 20 launched games."),
        ],
        "p2_roms_title": "Adding ROMs & Smart Incremental Scanning",
        "p2_roms_p1": (
            "Place your ROMs inside C:\\Emulation\\roms\\<system> (Windows) or /data/roms/<system> (Raspberry Pi 5), "
            "such as arcade, nes, mastersystem, megadrive, sega32x, pcengine, gamegear, neogeo, or psp. Empty systems "
            "stay hidden automatically until at least one ROM is added."
        ),
        "p2_roms_p2": (
            "On launch, SpinCade performs a smart incremental scan: it only rescans folders whose contents changed, "
            "keeping startup instant. In Settings → ROM, BIOS & Scraper you can also choose a single platform or scan all."
        ),
        "p2_scraper_note": (
            "Media Scraping Note: SpinCade automatically imports existing gamelist.xml files and local media/ folders "
            "(boxart, screenshots, wheel logos, MP4 videos). Direct built-in scraping from ScreenScraper.fr will be "
            "implemented in a future update."
        ),
        "p3_title": "Game List, Video Previews, Wheel Logo & Box Art",
        "p3_shot_cap": "Live screenshot — Game List with top-center Wheel Logo, straddling Box Art & preview stage.",
        "p3_layout_title": "Configurable EmulationStation-Style Preview Layout",
        "p3_layout_items": [
            "Game Wheel Logo: displayed centered above the preview frame (toggleable in Settings).",
            "Straddling Box Art: sits cleanly on the bottom-left border next to Title, Developer & Year, while automatically displaying the Screenshot in the main frame to avoid duplicates.",
            "MP4 Video Previews: start automatically after 0.7s while smoothly ducking background music to 5%.",
            "NO MEDIA Card: when a title has no artwork, SpinCade renders a crisp platform-branded vector fallback card.",
        ],
        "p3_nav_title": "Fast Navigation for Large Libraries",
        "p3_nav_items": [
            "A–Z Letter Jump: press ◄ / ► in the game list to jump instantly to the next or previous letter.",
            "Quick Search: tap SELECT (or / on keyboard) to open the on-screen keyboard and filter by title.",
            "Per-Game Core Override: press X on any game to cycle its RetroArch emulator core.",
        ],
        "p4_title": "Complete Controls Guide & Power Menu",
        "p4_fe_title": "SpinCade Frontend Navigation",
        "p4_fe_rows": [
            ("Joystick / Arrows ↑ ↓ ← →", "Browse systems, scroll games & A–Z letter jump (◄ ►)"),
            ("A / Enter", "Open system or launch selected game"),
            ("B / ESC", "Go back or clear active search filter"),
            ("SELECT / Slash (/)", "Short tap: open Quick Search with on-screen keyboard"),
            ("X / C", "Cycle RetroArch Core for the selected game"),
            ("Y / V", "Toggle Favorite star on the selected game"),
            ("L1 / T", "Switch visual theme & soundtrack on the fly"),
            ("START (short tap)", "Open SpinCade Settings"),
            ("START (hold 3s) / P", "Open Quick Power Menu (Standby, Restart, Exit / Shutdown)"),
        ],
        "p4_ra_title": "In-Game Controls (Arcade & Consoles — RetroArch)",
        "p4_ra_rows": [
            ("Arrows / Joystick", "Player 1 directional controls"),
            ("Right Shift / SELECT", "Insert Coin (COIN)"),
            ("Enter / START", "Start Game (1P START)"),
            ("Z · X · A · S · Q · W", "6 Arcade Action Buttons (B · A · Y · X · L1 · R1)"),
            ("ESC / SELECT + START", "Exit game and return immediately to SpinCade"),
            ("F1 / SELECT + X", "RetroArch Quick Menu (save states, shaders, core options)"),
            ("F2 / F4 / P", "Save State · Load State · Pause"),
        ],
        "p4_ss_note": (
            "Attract-Mode Screensaver: entering Standby from the Power Menu launches a fullscreen arcade attract-mode "
            "screensaver cycling through your games' MP4 preview videos."
        ),
        "p5_title": "Settings, Animated Themes, MIDI Audio & License",
        "p5_shot_cap": "Live screenshot — SpinCade Settings Panel (Language, Themes, Video, Controls, ROMs & Updates).",
        "p5_themes_title": "8 Animated 60 FPS Themes & MIDI Engine",
        "p5_themes_p": (
            "SpinCade includes 8 themes with live 60 FPS Canvas scenes: Cyber Neon (3D synthwave grid), Classic Wood & CRT "
            "(amber oscilloscope), Taito Clean White (Egret II Candy Cab), 8-Bit Kingdom, SONIC (3D rings + 7 MIDI tracks), "
            "World Warrior '91 (Sunset Dojo + VS beams), Maze Neon 1980, and DooM (Phobos E1M1 + pixel Hellfire + 23 MIDI "
            "tracks). MIDI playlists are powered by the open-source SpessaSynth AudioWorklet with TimGM6mb.sf2."
        ),
        "p5_lic_title": "Freeware License & Tribute",
        "p5_lic_p": (
            "SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026. Distributed free of charge for personal, "
            "non-commercial use (All Rights Reserved). No copyrighted ROMs or BIOS files are included. Heartfelt thanks "
            "to Nintendo, SEGA, Capcom, SNK, id Software, Delphine Software, Electronic Arts, Namco, Taito, Konami, "
            "Atari, NEC, Sony, and Commodore for the timeless masterpieces that inspired this tribute."
        ),
        "hdr_action": "Action",
        "hdr_keys": "Keyboard / Controller",
    },
    "ES": {
        "lang_name": "Español",
        "title": "Manual de Usuario Oficial",
        "subtitle": "Frontend Arcade Multiplataforma y Motor TATE Dual-Orientation",
        "version_line": "Versión 0.5.0 • Windows Desktop y RetroLab OS (Raspberry Pi 5)",
        "p1_story_title": "La Historia del Proyecto — Por qué se llama «SpinCade»",
        "p1_story_p1": (
            "SpinCade nació de un objetivo real de diseño: construir una recreativa de sobremesa moderna capaz de "
            "rotar automáticamente su pantalla entre 0° (horizontal Landscape) y 90° (vertical TATE) para disfrutar "
            "de los matamarcianos y clásicos verticales en su formato original."
        ),
        "p1_story_p2": (
            "Los frontends tradicionales no estaban pensados para girar de forma fluida junto con la pantalla y "
            "adaptar cada elemento en tiempo real. Así nació un frontend diseñado desde cero para girar («Spin») "
            "y adaptarse desde una pantalla arcade de 7\" hasta cualquier monitor 4K — uniendo «Spin» y «Arcade» "
            "en el nombre SpinCade."
        ),
        "p1_highlights_title": "Características Principales",
        "p1_highlights": [
            "100% controlable con Joystick, Botones Arcade, Gamepad o Teclado (sin necesidad de ratón).",
            "8 temas integrados con escenas animadas HTML5 Canvas a 60 FPS (incluyendo DooM, SONIC y World Warrior '91).",
            "Motor MIDI SpessaSynth AudioWorklet (TimGM6mb.sf2) + MP3/OGG con atenuación automática al 5% en vídeos.",
            "Escáner incremental inteligente (~0,3 s con más de 5.600 ROMs) y 5 idiomas integrados.",
        ],
        "p2_title": "Carrusel de Sistemas, Colecciones y Gestión de ROMs",
        "p2_shot_cap": "Captura real — Carrusel de Sistemas y Colecciones Automáticas de SpinCade.",
        "p2_col_title": "Colecciones Automáticas Integradas",
        "p2_cols": [
            ("★ Favoritos", "Tus juegos favoritos marcados con el botón Y."),
            ("🏆 Mejores (5★)", "Solo las obras maestras valoradas con 5 estrellas por la comunidad."),
            ("Listos para Jugar", "Todas las ROMs disponibles en todas las plataformas."),
            ("Verticales (TATE)", "Colección automática de clásicos arcade verticales 90°."),
            ("Jugados Recientemente", "Historial rápido de los últimos 20 juegos iniciados."),
        ],
        "p2_roms_title": "Dónde colocar las ROMs y Escaneo Inteligente",
        "p2_roms_p1": (
            "Copia tus ROMs en C:\\Emulation\\roms\\<sistema> (Windows) o /data/roms/<sistema> (Raspberry Pi 5), "
            "como arcade, nes, mastersystem, megadrive, sega32x, pcengine, gamegear, neogeo o psp. Los sistemas vacíos "
            "permanecen ocultos hasta que añadas al menos una ROM."
        ),
        "p2_roms_p2": (
            "Al iniciar, SpinCade realiza un escaneo incremental instantáneo: solo analiza las carpetas modificadas. "
            "En Ajustes → ROM, BIOS y Scraper también puedes elegir y escanear una sola plataforma o todas."
        ),
        "p2_scraper_note": (
            "Nota sobre el Scraping: SpinCade importa automáticamente los archivos gamelist.xml y las carpetas media/ "
            "locales (carátulas, capturas, logos wheel y vídeos MP4). La integración directa del scraping desde "
            "ScreenScraper.fr se implementará en una próxima actualización."
        ),
        "p3_title": "Lista de Juegos, Vídeos, Logo Wheel y Carátula",
        "p3_shot_cap": "Captura real — Lista de Juegos con Logo Wheel superior, Box Art flotante y vista previa.",
        "p3_layout_title": "Diseño de Vista Previa Configurable (Estilo EmulationStation)",
        "p3_layout_items": [
            "Logo del Juego (Wheel): centrado encima del marco de vista previa (activable en Ajustes).",
            "Box Art superpuesta: situada en el borde inferior izquierdo junto a Título, Desarrollador y Año, mostrando automáticamente la captura de pantalla en el marco principal sin duplicados.",
            "Vídeos MP4 automáticos: se reproducen tras 0,7 s reduciendo la música de fondo al 5%.",
            "Tarjeta NO MEDIA: si un juego no tiene imágenes, SpinCade muestra una tarjeta vectorial con el logo de la consola.",
        ],
        "p3_nav_title": "Navegación Rápida en Grandes Catálogos",
        "p3_nav_items": [
            "Salto alfabético A–Z: pulsa ◄ / ► en la lista para saltar directamente a la letra siguiente o anterior.",
            "Búsqueda Rápida: pulsa SELECT (o / en teclado) para abrir el teclado en pantalla y filtrar juegos.",
            "Cambio de Core por Juego: pulsa X sobre cualquier título para elegir su emulador RetroArch.",
        ],
        "p4_title": "Guía Completa de Controles y Menú Power",
        "p4_fe_title": "Navegación en SpinCade",
        "p4_fe_rows": [
            ("Joystick / Flechas ↑ ↓ ← →", "Explorar sistemas, lista de juegos y salto A–Z (◄ ►)"),
            ("A / Enter", "Abrir sistema o iniciar el juego seleccionado"),
            ("B / ESC", "Volver atrás o limpiar el filtro de búsqueda"),
            ("SELECT / Barra (/)", "Toque corto: abrir Búsqueda Rápida con teclado en pantalla"),
            ("X / C", "Cambiar Core (emulador) del juego seleccionado"),
            ("Y / V", "Añadir o quitar juego de Favoritos"),
            ("L1 / T", "Cambiar tema visual y música al instante"),
            ("START (toque corto)", "Abrir Ajustes de SpinCade"),
            ("START (mantener 3 s) / P", "Abrir Menú Power (Reposo, Reiniciar, Salir / Apagar)"),
        ],
        "p4_ra_title": "Controles en Juego (Arcade y Consolas — RetroArch)",
        "p4_ra_rows": [
            ("Flechas / Joystick", "Direcciones del Jugador 1"),
            ("Shift Derecho / SELECT", "Insertar Moneda (COIN)"),
            ("Enter / START", "Iniciar Partida (1P START)"),
            ("Z · X · A · S · Q · W", "6 Botones de Acción Arcade (B · A · Y · X · L1 · R1)"),
            ("ESC / SELECT + START", "Salir del juego y volver inmediatamente a SpinCade"),
            ("F1 / SELECT + X", "Menú Rápido de RetroArch (guardados, shaders, opciones)"),
            ("F2 / F4 / P", "Guardar Estado · Cargar Estado · Pausa"),
        ],
        "p4_ss_note": (
            "Salvapantallas Attract Mode: al activar el modo Reposo desde el Menú Power, SpinCade reproduce en pantalla "
            "completa un carrusel aleatorio con los vídeos de vista previa de tus juegos."
        ),
        "p5_title": "Ajustes, Temas Animados, Audio MIDI y Licencia",
        "p5_shot_cap": "Captura real — Panel de Ajustes de SpinCade (Idioma, Temas, Vídeo, Controles, ROMs y Actualizaciones).",
        "p5_themes_title": "8 Temas Animados a 60 FPS y Motor MIDI",
        "p5_themes_p": (
            "SpinCade incluye 8 temas con fondos animados Canvas a 60 FPS: Cyber Neon, Classic Wood & CRT, Taito Clean "
            "White, 8-Bit Kingdom, SONIC (anillos 3D + 7 pistas MIDI), World Warrior '91, Maze Neon 1980 y DooM "
            "(Phobos E1M1 + fuego pixelado + 23 pistas MIDI), reproducidos mediante SpessaSynth AudioWorklet y TimGM6mb.sf2."
        ),
        "p5_lic_title": "Licencia Freeware y Tributo",
        "p5_lic_p": (
            "SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026. Distribuido gratuitamente para uso personal y "
            "no comercial (All Rights Reserved). No se incluyen ROMs ni BIOS con derechos de autor. Agradecimiento "
            "especial a Nintendo, SEGA, Capcom, SNK, id Software, Delphine Software, Electronic Arts, Namco, Taito, "
            "Konami, Atari, NEC, Sony y Commodore por las obras maestras que inspiraron este tributo."
        ),
        "hdr_action": "Acción",
        "hdr_keys": "Teclado / Mando",
    },
    "DE": {
        "lang_name": "Deutsch",
        "title": "Offizielles Benutzerhandbuch",
        "subtitle": "Plattformübergreifendes Arcade-Frontend & Dual-Orientation TATE-Engine",
        "version_line": "Version 0.5.0 • Windows Desktop & RetroLab OS (Raspberry Pi 5)",
        "p1_story_title": "Die Projektidee — Warum es «SpinCade» heißt",
        "p1_story_p1": (
            "SpinCade entstand aus einem konkreten Ziel: einen modernen Tabletop-Arcade-Automaten zu bauen, dessen "
            "Display automatisch zwischen 0° (Querformat) und 90° (Hochformat TATE) rotiert, damit vertikale "
            "Shoot-'em-ups und Arcade-Klassiker ohne Kompromisse im Originalformat gespielt werden können."
        ),
        "p1_story_p2": (
            "Herkömmliche Frontends waren nicht dafür ausgelegt, flüssig mit dem Bildschirm zu rotieren und jedes "
            "UI-Element in Echtzeit anzupassen. Daraus entstand ein eigenes Frontend, das von Grund auf für "
            "Rotation («Spin») und flexible Darstellung von 7\" bis 4K entwickelt wurde — daher der Name SpinCade."
        ),
        "p1_highlights_title": "Hauptfunktionen",
        "p1_highlights": [
            "100% steuerbar per Arcade-Joystick, Buttons, Gamepad oder Tastatur (keine Maus nötig).",
            "8 integrierte Themes mit 60 FPS HTML5-Canvas-Animationen (inkl. DooM, SONIC & World Warrior '91).",
            "SpessaSynth AudioWorklet MIDI-Engine (TimGM6mb.sf2) + MP3/OGG mit automatischem 5%-Ducking bei Videos.",
            "Intelligenter inkrementeller ROM-Scanner (~0,3 s bei 5.600+ ROMs) und 5 Sprachen.",
        ],
        "p2_title": "System-Karussell, Sammlungen & ROM-Verwaltung",
        "p2_shot_cap": "Echter Screenshot — SpinCade System-Karussell & Automatische Sammlungen.",
        "p2_col_title": "Automatische Sammlungen",
        "p2_cols": [
            ("★ Favoriten", "Deine persönlichen Favoriten (markiert mit Taste Y)."),
            ("🏆 Bestbewertet (5★)", "Nur echte 5-Sterne-Meisterwerke der Community."),
            ("Spielbereit", "Alle spielbaren ROMs über sämtliche Systeme hinweg."),
            ("Vertikal (TATE)", "Automatische Sammlung klassischer 90°-Vertikal-Arcades."),
            ("Zuletzt Gespielt", "Schnellverlauf deiner letzten 20 gestarteten Titel."),
        ],
        "p2_roms_title": "ROMs hinzufügen & Inkrementeller Scan",
        "p2_roms_p1": (
            "Lege deine ROMs in C:\\Emulation\\roms\\<system> (Windows) oder /data/roms/<system> (Raspberry Pi 5) ab, "
            "z. B. arcade, nes, mastersystem, megadrive, sega32x, pcengine, gamegear, neogeo oder psp. Leere Systeme "
            "bleiben automatisch ausgeblendet."
        ),
        "p2_roms_p2": (
            "Beim Start prüft SpinCade nur geänderte Ordner in wenigen Millisekunden. Unter Einstellungen → ROM, BIOS "
            "& Scraper kannst du zudem gezielt eine einzelne Plattform oder alle Systeme scannen."
        ),
        "p2_scraper_note": (
            "Hinweis zum Scraping: SpinCade importiert vorhandene gamelist.xml-Dateien und lokale media/-Ordner "
            "(Boxart, Screenshots, Wheel-Logos, MP4-Videos) automatisch. Das integrierte Scraping über "
            "ScreenScraper.fr wird in einem zukünftigen Update implementiert."
        ),
        "p3_title": "Spieleliste, Videovorschau, Wheel-Logo & Boxart",
        "p3_shot_cap": "Echter Screenshot — Spieleliste mit Wheel-Logo oben, schwebender Boxart & Vorschau.",
        "p3_layout_title": "Konfigurierbares Vorschau-Layout (EmulationStation-Stil)",
        "p3_layout_items": [
            "Spiel-Logo (Wheel): zentriert über dem Vorschaufenster (in den Einstellungen umschaltbar).",
            "Überlappende Boxart: am unteren linken Rand neben Titel, Entwickler & Jahr; im Hauptfenster wird automatisch der Screenshot angezeigt, um Duplikate zu vermeiden.",
            "MP4-Videovorschau: startet automatisch nach 0,7 s und senkt die Hintergrundmusik sanft auf 5%.",
            "NO MEDIA-Karte: fehlt ein Cover, zeigt SpinCade eine saubere Vektorkarte mit dem Plattform-Logo.",
        ],
        "p3_nav_title": "Schnelle Navigation in großen Bibliotheken",
        "p3_nav_items": [
            "A–Z Buchstabensprung: ◄ / ► in der Spieleliste springt sofort zum nächsten/vorherigen Buchstaben.",
            "Schnellsuche: SELECT (oder / auf der Tastatur) öffnet die Bildschirmtastatur zum Filtern.",
            "Core-Auswahl pro Spiel: X wechselt den RetroArch-Emulator-Core für das gewählte Spiel.",
        ],
        "p4_title": "Steuerungsübersicht & Power-Menü",
        "p4_fe_title": "Navigation in SpinCade",
        "p4_fe_rows": [
            ("Joystick / Pfeile ↑ ↓ ← →", "Systeme wählen, Spiele scrollen & A–Z Sprung (◄ ►)"),
            ("A / Enter", "System öffnen oder gewähltes Spiel starten"),
            ("B / ESC", "Zurück oder Suchfilter löschen"),
            ("SELECT / Schrägstrich (/)", "Kurzer Druck: Schnellsuche mit Bildschirmtastatur öffnen"),
            ("X / C", "RetroArch-Core für das gewählte Spiel wechseln"),
            ("Y / V", "Spiel zu Favoriten hinzufügen / entfernen"),
            ("L1 / T", "Theme und Soundtrack sofort wechseln"),
            ("START (kurz)", "SpinCade-Einstellungen öffnen"),
            ("START (3 s halten) / P", "Power-Menü öffnen (Standby, Neustart, Beenden / Herunterfahren)"),
        ],
        "p4_ra_title": "Steuerung im Spiel (Arcade & Konsolen — RetroArch)",
        "p4_ra_rows": [
            ("Pfeile / Joystick", "Richtungssteuerung Spieler 1"),
            ("Rechte Shift / SELECT", "Münze einwerfen (COIN)"),
            ("Enter / START", "Spiel starten (1P START)"),
            ("Z · X · A · S · Q · W", "6 Arcade-Aktionstasten (B · A · Y · X · L1 · R1)"),
            ("ESC / SELECT + START", "Spiel beenden und sofort zu SpinCade zurückkehren"),
            ("F1 / SELECT + X", "RetroArch-Schnellmenü (Spielstände, Shader, Core-Optionen)"),
            ("F2 / F4 / P", "Spielstand speichern · laden · Pause"),
        ],
        "p4_ss_note": (
            "Attract-Mode Bildschirmschoner: Im Standby-Modus zeigt SpinCade im Vollbild eine zufällige "
            "Wiedergabe deiner Spiel-Vorschauvideos."
        ),
        "p5_title": "Einstellungen, Animierte Themes, MIDI-Audio & Lizenz",
        "p5_shot_cap": "Echter Screenshot — SpinCade Einstellungen (Sprache, Themes, Video, Steuerung, ROMs & Updates).",
        "p5_themes_title": "8 Animierte 60 FPS Themes & MIDI-Engine",
        "p5_themes_p": (
            "SpinCade bietet 8 Themes mit flüssigen 60-FPS-Canvas-Szenen: Cyber Neon, Classic Wood & CRT, Taito Clean "
            "White, 8-Bit Kingdom, SONIC (3D-Ringe + 7 MIDI-Tracks), World Warrior '91, Maze Neon 1980 und DooM "
            "(Phobos E1M1 + Pixel-Feuer + 23 MIDI-Tracks) über SpessaSynth AudioWorklet & TimGM6mb.sf2."
        ),
        "p5_lic_title": "Freeware-Lizenz & Tribut",
        "p5_lic_p": (
            "SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026. Kostenlos für den privaten, nicht-kommerziellen "
            "Gebrauch (All Rights Reserved). Keine urheberrechtlich geschützten ROMs oder BIOS-Dateien enthalten. "
            "Herzlichen Dank an Nintendo, SEGA, Capcom, SNK, id Software, Delphine Software, Electronic Arts, Namco, "
            "Taito, Konami, Atari, NEC, Sony und Commodore für die unvergesslichen Klassiker hinter diesem Tribut."
        ),
        "hdr_action": "Aktion",
        "hdr_keys": "Tastatur / Controller",
    },
    "FR": {
        "lang_name": "Français",
        "title": "Manuel Utilisateur Officiel",
        "subtitle": "Frontend Arcade Multiplateforme & Moteur TATE Double Orientation",
        "version_line": "Version 0.5.0 • Windows Desktop & RetroLab OS (Raspberry Pi 5)",
        "p1_story_title": "L'Histoire du Projet — Pourquoi «SpinCade»",
        "p1_story_p1": (
            "SpinCade est né d'un objectif concret : concevoir une borne d'arcade de table moderne capable de faire "
            "pivoter automatiquement son écran entre 0° (Paysage) et 90° (Vertical TATE), afin de profiter des "
            "shoot-'em-up et classiques verticaux dans leur format d'origine sans compromis."
        ),
        "p1_story_p2": (
            "Les frontends classiques n'étaient pas conçus pour pivoter de manière fluide avec l'écran et réadapter "
            "chaque élément en temps réel. C'est ainsi qu'est né un frontend pensé dès le départ pour pivoter («Spin») "
            "et s'adapter d'un écran 7\" jusqu'aux moniteurs 4K — unissant «Spin» et «Arcade» dans le nom SpinCade."
        ),
        "p1_highlights_title": "Points Forts",
        "p1_highlights": [
            "100% pilotable au Joystick, Boutons Arcade, Manette ou Clavier (aucune souris requise).",
            "8 thèmes intégrés avec scènes animées HTML5 Canvas à 60 FPS (dont DooM, SONIC et World Warrior '91).",
            "Moteur MIDI SpessaSynth AudioWorklet (TimGM6mb.sf2) + MP3/OGG avec atténuation à 5% pendant les vidéos.",
            "Scan incrémental intelligent (~0,3 s sur plus de 5 600 ROMs) et interface en 5 langues.",
        ],
        "p2_title": "Carrousel des Systèmes, Collections & Gestion des ROMs",
        "p2_shot_cap": "Capture réelle — Carrousel des Systèmes et Collections Automatiques de SpinCade.",
        "p2_col_title": "Collections Automatiques Intégrées",
        "p2_cols": [
            ("★ Favoris", "Vos jeux préférés marqués avec le bouton Y."),
            ("🏆 Les Mieux Notés (5★)", "Uniquement les chefs-d'œuvre notés 5 étoiles par la communauté."),
            ("Prêts à Jouer", "Toutes les ROMs prêtes à être lancées sur chaque plateforme."),
            ("Verticaux (TATE)", "Collection automatique des classiques d'arcade verticaux 90°."),
            ("Joués Récemment", "Historique rapide des 20 derniers titres lancés."),
        ],
        "p2_roms_title": "Où placer vos ROMs & Scan Intelligent",
        "p2_roms_p1": (
            "Copiez vos ROMs dans C:\\Emulation\\roms\\<système> (Windows) ou /data/roms/<système> (Raspberry Pi 5), "
            "par exemple arcade, nes, mastersystem, megadrive, sega32x, pcengine, gamegear, neogeo ou psp. Les systèmes "
            "vides restent masqués automatiquement."
        ),
        "p2_roms_p2": (
            "Au démarrage, SpinCade effectue un scan incrémental instantané qui ne relit que les dossiers modifiés. "
            "Dans Paramètres → ROM, BIOS & Scraper, vous pouvez aussi scanner une seule plateforme ou toutes."
        ),
        "p2_scraper_note": (
            "Note sur le Scraping : SpinCade importe automatiquement les fichiers gamelist.xml et dossiers media/ "
            "locaux (jaquettes, captures, logos wheel, vidéos MP4). L'intégration directe du scraping automatique "
            "depuis ScreenScraper.fr sera implémentée dans une prochaine mise à jour."
        ),
        "p3_title": "Liste des Jeux, Aperçus Vidéo, Logo Wheel & Jaquette",
        "p3_shot_cap": "Capture réelle — Liste des Jeux avec Logo Wheel en haut, Jaquette chevauchante et aperçu.",
        "p3_layout_title": "Mise en Page Configurable (Style EmulationStation)",
        "p3_layout_items": [
            "Logo du Jeu (Wheel) : centré au-dessus du cadre d'aperçu (activable dans les Paramètres).",
            "Jaquette (Box Art) chevauchante : placée sur le bord inférieur gauche à côté du Titre, Développeur et Année, avec affichage automatique de la capture d'écran dans le cadre principal sans doublon.",
            "Aperçus Vidéo MP4 : démarrent automatiquement après 0,7 s en réduisant la musique à 5%.",
            "Carte NO MEDIA : sans média local, SpinCade affiche une carte vectorielle dédiée au logo de la console.",
        ],
        "p3_nav_title": "Navigation Rapide sur Grands Catalogues",
        "p3_nav_items": [
            "Saut alphabétique A–Z : appuyez sur ◄ / ► dans la liste pour sauter à la lettre suivante ou précédente.",
            "Recherche Rapide : appuyez sur SELECT (ou / au clavier) pour ouvrir le clavier virtuel et filtrer.",
            "Changement de Core par Jeu : appuyez sur X pour choisir l'émulateur RetroArch préféré.",
        ],
        "p4_title": "Guide Complet des Contrôles & Menu Power",
        "p4_fe_title": "Navigation dans SpinCade",
        "p4_fe_rows": [
            ("Joystick / Flèches ↑ ↓ ← →", "Parcourir les systèmes, jeux et saut A–Z (◄ ►)"),
            ("A / Entrée", "Ouvrir le système ou lancer le jeu sélectionné"),
            ("B / Échap (ESC)", "Retour ou effacer le filtre de recherche"),
            ("SELECT / Slash (/)", "Appui court : ouvrir la Recherche Rapide (clavier virtuel)"),
            ("X / C", "Changer le Core RetroArch du jeu sélectionné"),
            ("Y / V", "Ajouter ou retirer le jeu des Favoris"),
            ("L1 / T", "Changer de thème visuel et de musique à la volée"),
            ("START (appui court)", "Ouvrir les Paramètres SpinCade"),
            ("START (maintenir 3 s) / P", "Ouvrir le Menu Power (Veille, Redémarrer, Quitter / Éteindre)"),
        ],
        "p4_ra_title": "Contrôles en Jeu (Arcade & Consoles — RetroArch)",
        "p4_ra_rows": [
            ("Flèches / Joystick", "Directions Joueur 1"),
            ("Maj Droite / SELECT", "Insérer une Pièce (COIN)"),
            ("Entrée / START", "Démarrer la Partie (1P START)"),
            ("Z · X · A · S · Q · W", "6 Boutons d'Action Arcade (B · A · Y · X · L1 · R1)"),
            ("ESC / SELECT + START", "Quitter le jeu et revenir immédiatement à SpinCade"),
            ("F1 / SELECT + X", "Menu Rapide RetroArch (sauvegardes, shaders, options)"),
            ("F2 / F4 / P", "Sauvegarder · Charger · Pause"),
        ],
        "p4_ss_note": (
            "Écran de Veille Attract Mode : le mode Veille du Menu Power lance un économiseur plein écran diffusant "
            "aléatoirement les vidéos d'aperçu de vos jeux."
        ),
        "p5_title": "Paramètres, Thèmes Animés, Audio MIDI & Licence",
        "p5_shot_cap": "Capture réelle — Panneau Paramètres SpinCade (Langue, Thèmes, Vidéo, Contrôles, ROMs & Mises à jour).",
        "p5_themes_title": "8 Thèmes Animés 60 FPS & Moteur MIDI",
        "p5_themes_p": (
            "SpinCade inclut 8 thèmes avec scènes Canvas à 60 FPS : Cyber Neon, Classic Wood & CRT, Taito Clean White, "
            "8-Bit Kingdom, SONIC (anneaux 3D + 7 pistes MIDI), World Warrior '91, Maze Neon 1980 et DooM (Phobos E1M1 "
            "+ feu pixelisé + 23 pistes MIDI), joués via SpessaSynth AudioWorklet et TimGM6mb.sf2."
        ),
        "p5_lic_title": "Licence Freeware & Hommage",
        "p5_lic_p": (
            "SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026. Distribué gratuitement pour un usage personnel "
            "et non commercial (All Rights Reserved). Aucune ROM ni aucun BIOS protégé n'est inclus. Merci à Nintendo, "
            "SEGA, Capcom, SNK, id Software, Delphine Software, Electronic Arts, Namco, Taito, Konami, Atari, NEC, "
            "Sony et Commodore pour les chefs-d'œuvre qui ont inspiré cet hommage."
        ),
        "hdr_action": "Action",
        "hdr_keys": "Clavier / Manette",
    },
}



P6_REMOTE = {
    "IT": {
        "p6_title": "Controllo Remoto — Web Companion",
        "p6_shot_cap": "Schermata reale — Web Companion v0.5.0 accessibile da smartphone, tablet o PC in rete.",
        "p6_access_title": "Come accedere senza toccare SpinCade",
        "p6_access_p": (
            "Su Raspberry Pi 5 (RetroLab OS) apri il browser sulla stessa rete Wi-Fi e vai su "
            "http://retrolab.local:8080/ (oppure http://<IP-del-Pi5>:8080/). Su Windows Desktop con SpinCade.exe "
            "aperto, accedi in locale da http://127.0.0.1:8080/companion."
        ),
        "p6_feat_title": "Funzioni disponibili dal pannello remoto",
        "p6_feat_items": [
            "Gestione ROM & Upload: carica nuove ROM dal browser, seleziona la console e avvia la scansione selettiva.",
            "Rotazione Monitor 0° ↔ 90° & Smart Stay: ruota il display motorizzato e verifica i sensori Hall in tempo reale.",
            "Temi, Shader & Lingua Live: cambia tema SpinCade, filtro video RetroArch (CRT/Scanlines/LCD) e lingua all'istante.",
            "Diagnostica BIOS (MD5), ROMset & Aggiornamenti: verifica l'integrità dei BIOS e controlla nuove release.",
        ],
    },
    "EN": {
        "p6_title": "Remote Control — Web Companion",
        "p6_shot_cap": "Real screenshot — Web Companion v0.5.0 accessible from smartphone, tablet or PC on your network.",
        "p6_access_title": "How to access without touching SpinCade",
        "p6_access_p": (
            "On Raspberry Pi 5 (RetroLab OS), open a browser on the same Wi-Fi network and visit "
            "http://retrolab.local:8080/ (or http://<Pi5-IP>:8080/). On Windows Desktop while SpinCade.exe is "
            "running, open http://127.0.0.1:8080/companion locally."
        ),
        "p6_feat_title": "Features available from the remote dashboard",
        "p6_feat_items": [
            "ROM Manager & Upload: upload new ROMs from your browser, pick a platform and trigger selective scans.",
            "Monitor Rotation 0° ↔ 90° & Smart Stay: rotate the motorized display and monitor Hall sensors live.",
            "Live Themes, Shaders & Language: switch SpinCade themes, RetroArch shaders and UI language instantly.",
            "BIOS (MD5) Diagnostics, ROMset Check & Updates: verify BIOS integrity and check for new releases.",
        ],
    },
    "ES": {
        "p6_title": "Control Remoto — Web Companion",
        "p6_shot_cap": "Captura real — Web Companion v0.5.0 accesible desde móvil, tablet o PC en tu red.",
        "p6_access_title": "Cómo acceder sin tocar SpinCade",
        "p6_access_p": (
            "En Raspberry Pi 5 (RetroLab OS), abre el navegador en la misma red Wi-Fi y entra en "
            "http://retrolab.local:8080/ (o http://<IP-del-Pi5>:8080/). En Windows Desktop con SpinCade.exe "
            "abierto, accede localmente en http://127.0.0.1:8080/companion."
        ),
        "p6_feat_title": "Funciones disponibles desde el panel remoto",
        "p6_feat_items": [
            "Gestión de ROMs y Subida: sube nuevas ROMs desde el navegador, elige la consola y escanea de forma selectiva.",
            "Rotación de Monitor 0° ↔ 90° y Smart Stay: gira la pantalla motorizada y supervisa los sensores Hall en vivo.",
            "Temas, Shaders e Idioma en Vivo: cambia tema, filtro RetroArch (CRT/Scanlines/LCD) e idioma al instante.",
            "Diagnóstico BIOS (MD5), ROMset y Actualizaciones: verifica la integridad de las BIOS y busca nuevas versiones.",
        ],
    },
    "DE": {
        "p6_title": "Fernsteuerung — Web Companion",
        "p6_shot_cap": "Echter Screenshot — Web Companion v0.5.0 per Smartphone, Tablet oder PC im Netzwerk.",
        "p6_access_title": "Zugriff ohne SpinCade direkt zu bedienen",
        "p6_access_p": (
            "Öffne auf dem Raspberry Pi 5 (RetroLab OS) im selben WLAN den Browser unter "
            "http://retrolab.local:8080/ (oder http://<Pi5-IP>:8080/). Unter Windows Desktop öffne bei laufender "
            "SpinCade.exe lokal http://127.0.0.1:8080/companion."
        ),
        "p6_feat_title": "Funktionen im Remote-Dashboard",
        "p6_feat_items": [
            "ROM-Verwaltung & Upload: lade neue ROMs im Browser hoch, wähle eine Konsole und starte gezielte Scans.",
            "Monitor-Rotation 0° ↔ 90° & Smart Stay: drehe das Display und prüfe die Hall-Sensoren live.",
            "Live-Themes, Shader & Sprache: wechsle Themes, RetroArch-Shader und Sprache in Echtzeit.",
            "BIOS-Prüfung (MD5), ROMset & Updates: prüfe BIOS-Integrität und suche nach neuen Releases.",
        ],
    },
    "FR": {
        "p6_title": "Contrôle à Distance — Web Companion",
        "p6_shot_cap": "Capture réelle — Web Companion v0.5.0 accessible depuis smartphone, tablette ou PC sur le réseau.",
        "p6_access_title": "Comment y accéder sans toucher à SpinCade",
        "p6_access_p": (
            "Sur Raspberry Pi 5 (RetroLab OS), ouvrez un navigateur sur le même réseau Wi-Fi à l'adresse "
            "http://retrolab.local:8080/ (ou http://<IP-du-Pi5>:8080/). Sur Windows Desktop avec SpinCade.exe "
            "ouvert, accédez localement à http://127.0.0.1:8080/companion."
        ),
        "p6_feat_title": "Fonctions disponibles depuis le tableau de bord distant",
        "p6_feat_items": [
            "Gestionnaire de ROMs & Envoi : envoyez de nouvelles ROMs depuis le navigateur et lancez un scan sélectif.",
            "Rotation Écran 0° ↔ 90° & Smart Stay : pivotez l'écran motorisé et surveillez les capteurs Hall en direct.",
            "Thèmes, Shaders & Langue en Direct : changez de thème, de filtre RetroArch et de langue instantanément.",
            "Diagnostic BIOS (MD5), ROMset & Mises à jour : vérifiez l'intégrité des BIOS et les nouvelles versions.",
        ],
    },
}

def render_html(code: str, tr: Dict[str, object], shots: Dict[str, str]) -> str:
    p6 = P6_REMOTE[code]
    def li_list(items: List[str]) -> str:
        return "".join(f"<li>{x}</li>" for x in items)

    def rows_html(rows: List[tuple[str, str]]) -> str:
        return "".join(
            f"<tr><td><code>{k}</code></td><td>{v}</td></tr>" for k, v in rows
        )

    cols_html = "".join(
        f"<div class='col-chip'><strong>{name}</strong><span>{desc}</span></div>"
        for name, desc in tr["p2_cols"]  # type: ignore[index]
    )

    return f"""<!DOCTYPE html>
<html lang="{code.lower()}">
<head>
<meta charset="utf-8" />
<title>SpinCade v0.5.0 — {tr['title']} ({code})</title>
<style>
  @page {{ size: A4 portrait; margin: 14mm; }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 10.2pt;
    line-height: 1.48;
  }}
  .page {{
    page-break-after: always;
    min-height: 266mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }}
  .page:last-child {{ page-break-after: auto; }}
  .cover-banner {{
    background: linear-gradient(135deg, #070b15 0%, #101a34 55%, #190d2b 100%);
    color: #f8fafc;
    border-radius: 14px;
    padding: 26px 26px 24px;
    border: 2px solid #00f5ff;
    margin-bottom: 18px;
  }}
  .cover-top {{
    display: flex;
    align-items: center;
    gap: 16px;
  }}
  .brand-word {{
    font-size: 28pt;
    font-weight: 900;
    letter-spacing: 0.14em;
    color: #00f5ff;
    line-height: 1;
  }}
  .brand-sub {{
    font-size: 10pt;
    letter-spacing: 0.12em;
    color: #cbd5e1;
    margin-top: 4px;
    text-transform: uppercase;
  }}
  .cover-title {{
    margin: 16px 0 6px;
    font-size: 18pt;
    font-weight: 800;
    color: #ffffff;
  }}
  .cover-meta {{
    font-size: 9.5pt;
    color: #94a3b8;
  }}
  .lang-pill {{
    display: inline-block;
    margin-top: 10px;
    padding: 3px 11px;
    border-radius: 999px;
    background: rgba(0, 245, 255, 0.16);
    border: 1px solid #00f5ff;
    color: #00f5ff;
    font-weight: 800;
    font-size: 8.5pt;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }}
  h2 {{
    font-size: 13.5pt;
    font-weight: 800;
    color: #0f172a;
    border-left: 4px solid #0284c7;
    padding-left: 10px;
    margin: 0 0 10px;
  }}
  h3 {{
    font-size: 10.8pt;
    font-weight: 800;
    color: #0369a1;
    margin: 12px 0 6px;
  }}
  p {{ margin: 0 0 8px; color: #334155; }}
  ul {{ margin: 4px 0 10px; padding-left: 18px; color: #334155; }}
  li {{ margin-bottom: 5px; }}
  .story-box {{
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 14px;
  }}
  .note-box {{
    background: #eff6ff;
    border: 1px solid #93c5fd;
    border-left: 4px solid #2563eb;
    border-radius: 8px;
    padding: 10px 13px;
    font-size: 9.5pt;
    color: #1e3a8a;
    margin-top: 8px;
  }}
  .shot-wrap {{
    margin: 8px 0 12px;
    text-align: center;
  }}
  .shot-wrap img {{
    width: 100%;
    max-height: 106mm;
    object-fit: contain;
    border-radius: 10px;
    border: 1.5px solid #cbd5e1;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);
  }}
  .shot-cap {{
    font-size: 8.6pt;
    color: #64748b;
    margin-top: 4px;
    font-style: italic;
  }}
  .cols-grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
    margin-bottom: 10px;
  }}
  .col-chip {{
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 7px 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }}
  .col-chip strong {{ font-size: 9.5pt; color: #0f172a; }}
  .col-chip span {{ font-size: 8.7pt; color: #475569; }}
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0 12px;
    font-size: 9.2pt;
  }}
  th {{
    background: #0f172a;
    color: #f8fafc;
    text-align: left;
    padding: 6px 9px;
    font-weight: 700;
  }}
  td {{
    border-bottom: 1px solid #e2e8f0;
    padding: 5.5px 9px;
    color: #334155;
  }}
  tr:nth-child(even) td {{ background: #f8fafc; }}
  code {{
    font-family: Consolas, 'JetBrains Mono', monospace;
    background: #e2e8f0;
    color: #0f172a;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 8.6pt;
    font-weight: 700;
  }}
  .footer {{
    border-top: 1px solid #e2e8f0;
    padding-top: 6px;
    margin-top: 10px;
    display: flex;
    justify-content: space-between;
    font-size: 8.2pt;
    color: #64748b;
  }}
</style>
</head>
<body>

<!-- PAGE 1: COVER & PROJECT ORIGIN -->
<div class="page">
  <div>
    <div class="cover-banner">
      <div class="cover-top">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9.5" stroke="#00f5ff" stroke-width="2" stroke-dasharray="16 6" />
          <circle cx="12" cy="12" r="4.8" stroke="#ff00aa" stroke-width="2" />
          <circle cx="12" cy="12" r="2.1" fill="#00f5ff" />
        </svg>
        <div>
          <div class="brand-word">SPINCADE</div>
          <div class="brand-sub">{tr['subtitle']}</div>
        </div>
      </div>
      <div class="cover-title">{tr['title']}</div>
      <div class="cover-meta">{tr['version_line']} • by Davide A. Cusano — RetroLab © 2026</div>
      <div class="lang-pill">{tr['lang_name']} ({code})</div>
    </div>

    <div class="story-box">
      <h2>{tr['p1_story_title']}</h2>
      <p>{tr['p1_story_p1']}</p>
      <p style="margin-bottom:0;">{tr['p1_story_p2']}</p>
    </div>

    <h3>{tr['p1_highlights_title']}</h3>
    <ul>{li_list(tr['p1_highlights'])}</ul>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>1 / 6</span>
  </div>
</div>

<!-- PAGE 2: SYSTEM CAROUSEL, COLLECTIONS & ROMS -->
<div class="page">
  <div>
    <h2>{tr['p2_title']}</h2>
    <div class="shot-wrap">
      <img src="{shots['carousel']}" alt="Carousel" />
      <div class="shot-cap">{tr['p2_shot_cap']}</div>
    </div>

    <h3>{tr['p2_col_title']}</h3>
    <div class="cols-grid">{cols_html}</div>

    <h3>{tr['p2_roms_title']}</h3>
    <p>{tr['p2_roms_p1']}</p>
    <p>{tr['p2_roms_p2']}</p>
    <div class="note-box">{tr['p2_scraper_note']}</div>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>2 / 6</span>
  </div>
</div>

<!-- PAGE 3: GAME LIST, WHEEL, BOX ART & VIDEO -->
<div class="page">
  <div>
    <h2>{tr['p3_title']}</h2>
    <div class="shot-wrap">
      <img src="{shots['gamelist']}" alt="Game List" />
      <div class="shot-cap">{tr['p3_shot_cap']}</div>
    </div>

    <h3>{tr['p3_layout_title']}</h3>
    <ul>{li_list(tr['p3_layout_items'])}</ul>

    <h3>{tr['p3_nav_title']}</h3>
    <ul>{li_list(tr['p3_nav_items'])}</ul>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>3 / 6</span>
  </div>
</div>

<!-- PAGE 4: COMPLETE CONTROLS & POWER MENU -->
<div class="page">
  <div>
    <h2>{tr['p4_title']}</h2>

    <h3>{tr['p4_fe_title']}</h3>
    <table>
      <thead><tr><th style="width:36%;">{tr['hdr_keys']}</th><th>{tr['hdr_action']}</th></tr></thead>
      <tbody>{rows_html(tr['p4_fe_rows'])}</tbody>
    </table>

    <h3>{tr['p4_ra_title']}</h3>
    <table>
      <thead><tr><th style="width:36%;">{tr['hdr_keys']}</th><th>{tr['hdr_action']}</th></tr></thead>
      <tbody>{rows_html(tr['p4_ra_rows'])}</tbody>
    </table>

    <div class="note-box">{tr['p4_ss_note']}</div>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>4 / 6</span>
  </div>
</div>

<!-- PAGE 5: SETTINGS, THEMES, MIDI & LICENSE -->
<div class="page">
  <div>
    <h2>{tr['p5_title']}</h2>
    <div class="shot-wrap">
      <img src="{shots['settings']}" alt="Settings" />
      <div class="shot-cap">{tr['p5_shot_cap']}</div>
    </div>

    <h3>{tr['p5_themes_title']}</h3>
    <p>{tr['p5_themes_p']}</p>

    <div class="story-box" style="margin-top:10px;">
      <h3 style="margin-top:0;">{tr['p5_lic_title']}</h3>
      <p style="margin-bottom:0;font-size:9.3pt;">{tr['p5_lic_p']}</p>
    </div>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>5 / 6</span>
  </div>
</div>

<!-- PAGE 6: REMOTE CONTROL (WEB COMPANION) -->
<div class="page">
  <div>
    <h2>{p6['p6_title']}</h2>
    <div class="shot-wrap">
      <img src="{shots['companion']}" alt="Web Companion" style="max-height:112mm;object-fit:contain;background:#070c18;" />
      <div class="shot-cap">{p6['p6_shot_cap']}</div>
    </div>

    <h3>{p6['p6_access_title']}</h3>
    <p>{p6['p6_access_p']}</p>

    <h3>{p6['p6_feat_title']}</h3>
    <ul class="bullet-list">
      {"".join(f"<li>{item}</li>" for item in p6['p6_feat_items'])}
    </ul>
  </div>
  <div class="footer">
    <span>SpinCade v0.5.0 — by Davide A. Cusano — RetroLab © 2026</span>
    <span>6 / 6</span>
  </div>
</div>

</body>
</html>
"""


def main() -> None:
    shots = {
        "carousel": img_data_uri("01_carousel.png"),
        "gamelist": img_data_uri("02_gamelist.png"),
        "settings": img_data_uri("03_settings.png"),
        "companion": img_data_uri("04_web_companion.jpg"),
    }

    for code, tr in TRANSLATIONS.items():
        html_path = ROOT / f"SpinCade-Manual-{code}.html"
        pdf_path = ROOT / f"SpinCade-Manual-{code}.pdf"
        html_path.write_text(render_html(code, tr, shots), encoding="utf-8")
        subprocess.run(
            [
                str(EDGE_EXE),
                "--headless=new",
                "--disable-gpu",
                "--no-pdf-header-footer",
                f"--print-to-pdf={pdf_path}",
                html_path.as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        html_path.unlink(missing_ok=True)
        print(f"Generated {pdf_path.name} ({pdf_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
