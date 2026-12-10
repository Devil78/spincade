"""
RetroLab OS - Gestore Catalogo ROM & Motore Scraper ES-DE (gamelist.py)

Gestisce:
- Catalogo persistente in `data/catalog.json` con sistemi Arcade, Neo Geo, C64, SNES,
  Mega Drive, PS1, Dreamcast e WonderSwan.
- Override per gioco: `orientation` (`auto` | `horizontal` | `vertical_90` | `vertical_270`),
  `c64_jump_button`, `favorite`, `core_override`.
- Esportazione `gamelist.xml` compatibile EmulationStation-DE (ES-DE).
- Simulazione scraping asincrono (rilevamento MAME `rotate="90"/"270"`, artwork/descrizioni)
  con callback WebSocket live `scrape_progress`.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict, List, Optional
from xml.dom import minidom

ScrapeCallback = Callable[[Dict[str, Any]], Awaitable[None]]

VALID_ORIENTATIONS = {"auto", "horizontal", "vertical_90", "vertical_270"}

# Alias retrocompatibili per sistemi rinominati
SYSTEM_ALIASES: Dict[str, str] = {
    "psx": "ps1",
    "pce": "pcengine",
}


def normalize_system_id(system: str) -> str:
    """Normalizza un ID sistema gestendo gli alias retrocompatibili (es. psx -> ps1)."""
    key = str(system or "").strip().lower()
    return SYSTEM_ALIASES.get(key, key)


SYSTEM_DEFINITIONS: Dict[str, Dict[str, Any]] = {
    # --- ARCADE & LASERDISC ---
    "arcade": {
        "id": "arcade",
        "name": "Arcade (MAME / FBNeo)",
        "short": "ARCADE",
        "default_core": "fbneo_libretro",
        "extensions": [".zip", ".7z"],
        "accent": "#00f0ff",
    },
    "neogeo": {
        "id": "neogeo",
        "name": "Neo Geo AES / MVS",
        "short": "NEOGEO",
        "default_core": "fbneo_libretro",
        "extensions": [".zip", ".7z"],
        "accent": "#ffb800",
    },
    "daphne": {
        "id": "daphne",
        "name": "Daphne (Laserdisc)",
        "short": "DAPHNE",
        "default_core": "hypseus-singe",
        "extensions": [".daphne", ".singe", ".zip"],
        "accent": "#ff2a85",
    },
    # --- NINTENDO CONSOLE ---
    "nes": {
        "id": "nes",
        "name": "Nintendo NES / Famicom",
        "short": "NES",
        "default_core": "nestopia_libretro",
        "extensions": [".nes", ".fds", ".unf", ".zip", ".7z"],
        "accent": "#ef4444",
    },
    "snes": {
        "id": "snes",
        "name": "Super Nintendo",
        "short": "SNES",
        "default_core": "snes9x_libretro",
        "extensions": [".sfc", ".smc", ".zip", ".7z"],
        "accent": "#ff4d94",
    },
    "n64": {
        "id": "n64",
        "name": "Nintendo 64",
        "short": "N64",
        "default_core": "mupen64plus_next_libretro",
        "extensions": [".z64", ".n64", ".v64", ".zip"],
        "accent": "#22c55e",
    },
    # --- SEGA CONSOLE ---
    "mastersystem": {
        "id": "mastersystem",
        "name": "SEGA Master System",
        "short": "SMS",
        "default_core": "genesis_plus_gx_libretro",
        "extensions": [".sms", ".zip", ".7z"],
        "accent": "#2563eb",
    },
    "megadrive": {
        "id": "megadrive",
        "name": "SEGA Mega Drive / Genesis",
        "short": "MD",
        "default_core": "genesis_plus_gx_libretro",
        "extensions": [".md", ".bin", ".gen", ".smd", ".zip", ".7z"],
        "accent": "#3b82f6",
    },
    "sega32x": {
        "id": "sega32x",
        "name": "SEGA 32X",
        "short": "32X",
        "default_core": "picodrive_libretro",
        "extensions": [".32x", ".bin", ".zip", ".7z"],
        "accent": "#eab308",
    },
    "segacd": {
        "id": "segacd",
        "name": "SEGA Mega-CD / Sega CD",
        "short": "SEGACD",
        "default_core": "genesis_plus_gx_libretro",
        "extensions": [".chd", ".cue", ".iso", ".m3u"],
        "accent": "#0ea5e9",
    },
    "saturn": {
        "id": "saturn",
        "name": "SEGA Saturn",
        "short": "SATURN",
        "default_core": "yabasanshiro_libretro",
        "extensions": [".chd", ".cue", ".iso", ".mds", ".m3u"],
        "accent": "#6366f1",
    },
    "dreamcast": {
        "id": "dreamcast",
        "name": "SEGA Dreamcast",
        "short": "DC",
        "default_core": "flycast_libretro",
        "extensions": [".chd", ".gdi", ".cdi", ".m3u"],
        "accent": "#f97316",
    },
    # --- NEC & SONY ---
    "pcengine": {
        "id": "pcengine",
        "name": "PC Engine / TurboGrafx-16",
        "short": "PCE",
        "default_core": "mednafen_pce_fast_libretro",
        "extensions": [".pce", ".chd", ".cue", ".sgx", ".zip", ".7z"],
        "accent": "#f43f5e",
    },
    "ps1": {
        "id": "ps1",
        "name": "PlayStation 1",
        "short": "PS1",
        "default_core": "swanstation_libretro",
        "extensions": [".chd", ".cue", ".pbp", ".m3u", ".iso"],
        "accent": "#a855f7",
    },
    "psp": {
        "id": "psp",
        "name": "PlayStation Portable",
        "short": "PSP",
        "default_core": "ppsspp_libretro",
        "extensions": [".iso", ".cso", ".pbp", ".chd"],
        "accent": "#8b5cf6",
    },
    # --- PORTATILI (HANDHELD) ---
    "gb": {
        "id": "gb",
        "name": "Nintendo Game Boy",
        "short": "GB",
        "default_core": "gambatte_libretro",
        "extensions": [".gb", ".zip", ".7z"],
        "accent": "#84cc16",
    },
    "gbc": {
        "id": "gbc",
        "name": "Game Boy Color",
        "short": "GBC",
        "default_core": "gambatte_libretro",
        "extensions": [".gbc", ".gb", ".zip", ".7z"],
        "accent": "#a3e635",
    },
    "gba": {
        "id": "gba",
        "name": "Game Boy Advance",
        "short": "GBA",
        "default_core": "mgba_libretro",
        "extensions": [".gba", ".zip", ".7z"],
        "accent": "#7c3aed",
    },
    "nds": {
        "id": "nds",
        "name": "Nintendo DS",
        "short": "NDS",
        "default_core": "melonds_libretro",
        "extensions": [".nds", ".dsi", ".zip", ".7z"],
        "accent": "#38bdf8",
    },
    "gamegear": {
        "id": "gamegear",
        "name": "SEGA Game Gear",
        "short": "GG",
        "default_core": "genesis_plus_gx_libretro",
        "extensions": [".gg", ".zip", ".7z"],
        "accent": "#14b8a6",
    },
    "ngp": {
        "id": "ngp",
        "name": "Neo Geo Pocket",
        "short": "NGP",
        "default_core": "mednafen_ngp_libretro",
        "extensions": [".ngp", ".zip", ".7z"],
        "accent": "#f59e0b",
    },
    "ngpc": {
        "id": "ngpc",
        "name": "Neo Geo Pocket Color",
        "short": "NGPC",
        "default_core": "mednafen_ngp_libretro",
        "extensions": [".ngc", ".ngp", ".zip", ".7z"],
        "accent": "#fb923c",
    },
    "lynx": {
        "id": "lynx",
        "name": "Atari Lynx",
        "short": "LYNX",
        "default_core": "handy_libretro",
        "extensions": [".lnx", ".o", ".zip", ".7z"],
        "accent": "#facc15",
    },
    "wonderswan": {
        "id": "wonderswan",
        "name": "Bandai WonderSwan / Color",
        "short": "WS",
        "default_core": "mednafen_wswan_libretro",
        "extensions": [".ws", ".wsc", ".zip", ".7z"],
        "accent": "#10b981",
    },
    # --- HOME COMPUTER & CLASSIC ---
    "atari2600": {
        "id": "atari2600",
        "name": "Atari 2600 VCS",
        "short": "A2600",
        "default_core": "stella_libretro",
        "extensions": [".a26", ".bin", ".rom", ".zip", ".7z"],
        "accent": "#d97706",
    },
    "c64": {
        "id": "c64",
        "name": "Commodore 64",
        "short": "C64",
        "default_core": "vice_x64_libretro",
        "extensions": [".d64", ".t64", ".prg", ".crt", ".tap", ".zip"],
        "accent": "#8a7dff",
    },
    "amiga": {
        "id": "amiga",
        "name": "Commodore Amiga",
        "short": "AMIGA",
        "default_core": "puae_libretro",
        "extensions": [".adf", ".lha", ".hdf", ".ipf", ".m3u", ".zip"],
        "accent": "#ec4899",
    },
    "msx": {
        "id": "msx",
        "name": "MSX / MSX2",
        "short": "MSX",
        "default_core": "bluemsx_libretro",
        "extensions": [".mx1", ".mx2", ".rom", ".dsk", ".cas", ".zip"],
        "accent": "#06b6d4",
    },
    "scummvm": {
        "id": "scummvm",
        "name": "ScummVM",
        "short": "SCUMM",
        "default_core": "scummvm_libretro",
        "extensions": [".scummvm"],
        "accent": "#4ade80",
    },
}


def _build_default_catalog() -> List[Dict[str, Any]]:
    """Crea il catalogo demo iniziale con mix di giochi verticali (TATE), orizzontali, C64 e spinner."""
    return [
        # ARCADE
        {
            "id": "arc-dodonpachi",
            "system": "arcade",
            "title": "DoDonPachi",
            "filename": "ddonpach.zip",
            "year": 1997,
            "developer": "Cave",
            "genre": "Shoot'em Up (Bullet Hell)",
            "players": "1-2",
            "detected_orientation": "vertical_90",
            "mame_rotate": 270,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.96,
            "description": "Capolavoro bullet-hell verticale di Cave. Rotazione automatica monitor a 90°.",
        },
        {
            "id": "arc-pacman",
            "system": "arcade",
            "title": "Pac-Man",
            "filename": "pacman.zip",
            "year": 1980,
            "developer": "Namco",
            "genre": "Maze",
            "players": "1-2",
            "detected_orientation": "vertical_90",
            "mame_rotate": 90,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.94,
            "description": "L'icona arcade verticale per eccellenza. Perfetto con joystick 4/8 vie.",
        },
        {
            "id": "arc-galaga",
            "system": "arcade",
            "title": "Galaga",
            "filename": "galaga.zip",
            "year": 1981,
            "developer": "Namco",
            "genre": "Shoot'em Up",
            "players": "1-2",
            "detected_orientation": "vertical_90",
            "mame_rotate": 90,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.91,
            "description": "Classico sparatutto fisso verticale in modalità TATE nativa.",
        },
        {
            "id": "arc-arkanoid",
            "system": "arcade",
            "title": "Arkanoid",
            "filename": "arkanoid.zip",
            "year": 1986,
            "developer": "Taito",
            "genre": "Breakout / Spinner",
            "players": "1-2",
            "detected_orientation": "vertical_90",
            "mame_rotate": 90,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": True,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.93,
            "description": "Supporto nativo per lo Spinner Ottico RetroLab in alta precisione.",
        },
        {
            "id": "arc-sf2ce",
            "system": "arcade",
            "title": "Street Fighter II: Champion Edition",
            "filename": "sf2ce.zip",
            "year": 1992,
            "developer": "Capcom",
            "genre": "Fighting",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.95,
            "description": "Picchiaduro 6 pulsanti perfetto per la plancia 28mm + porta DB15 Player 2.",
        },
        {
            "id": "arc-outrun",
            "system": "arcade",
            "title": "OutRun",
            "filename": "outrun.zip",
            "year": 1986,
            "developer": "Sega",
            "genre": "Racing",
            "players": "1",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": True,
            "favorite": False,
            "core_override": "",
            "shader_override": "",
            "scraped": False,
            "rating": 0.90,
            "description": "Corsa arcade leggendaria con colonna sonora Magical Sound Shower.",
        },
        # NEO GEO
        {
            "id": "neo-mslugx",
            "system": "neogeo",
            "title": "Metal Slug X",
            "filename": "mslugx.zip",
            "year": 1999,
            "developer": "SNK",
            "genre": "Run & Gun",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.97,
            "description": "Azione esplosiva in pixel art 2D per 1 o 2 giocatori co-op.",
        },
        {
            "id": "neo-garou",
            "system": "neogeo",
            "title": "Garou: Mark of the Wolves",
            "filename": "garou.zip",
            "year": 1999,
            "developer": "SNK",
            "genre": "Fighting",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.94,
            "description": "Apice tecnico del sistema Neo Geo MVS.",
        },
        {
            "id": "neo-wjammers",
            "system": "neogeo",
            "title": "Windjammers",
            "filename": "wjammers.zip",
            "year": 1994,
            "developer": "Data East",
            "genre": "Sports / Arcade",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.92,
            "description": "Sfide 1v1 adrenaliniche al frisbee arcade.",
        },
        # COMMODORE 64 (con flag c64_jump_button: true)
        {
            "id": "c64-turrican2",
            "system": "c64",
            "title": "Turrican II: The Final Fight",
            "filename": "turrican2.d64",
            "year": 1991,
            "developer": "Factor 5",
            "genre": "Action Platformer",
            "players": "1",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": True,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "vice_x64_libretro",
            "scraped": True,
            "rating": 0.96,
            "description": "Capolavoro C64 con rimappatura automatica Salto su Pulsante B (C64 Jump-on-Button).",
        },
        {
            "id": "c64-giana",
            "system": "c64",
            "title": "The Great Giana Sisters",
            "filename": "giana_sisters.d64",
            "year": 1987,
            "developer": "Time Warp Productions",
            "genre": "Platformer",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": True,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "vice_x64_libretro",
            "scraped": True,
            "rating": 0.91,
            "description": "Platform storico su C64 con salto mappato comodamente su pulsante arcade.",
        },
        {
            "id": "c64-bubble",
            "system": "c64",
            "title": "Bubble Bobble (C64)",
            "filename": "bubble_bobble.d64",
            "year": 1987,
            "developer": "Firebird / Taito",
            "genre": "Platformer",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": True,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "vice_x64_libretro",
            "scraped": False,
            "rating": 0.89,
            "description": "Conversione leggendaria per Commodore 64 con musica SID.",
        },
        # SNES
        {
            "id": "snes-supermetroid",
            "system": "snes",
            "title": "Super Metroid",
            "filename": "super_metroid.sfc",
            "year": 1994,
            "developer": "Nintendo R&D1",
            "genre": "Action Adventure",
            "players": "1",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.98,
            "description": "Pietra miliare 16-bit dell'esplorazione sci-fi.",
        },
        {
            "id": "snes-smw",
            "system": "snes",
            "title": "Super Mario World",
            "filename": "super_mario_world.sfc",
            "year": 1990,
            "developer": "Nintendo EAD",
            "genre": "Platformer",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.97,
            "description": "Platform 2D senza tempo su Super Nintendo.",
        },
        # MEGA DRIVE
        {
            "id": "md-sor2",
            "system": "megadrive",
            "title": "Streets of Rage 2",
            "filename": "streets_of_rage_2.md",
            "year": 1992,
            "developer": "Sega",
            "genre": "Beat'em Up",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.95,
            "description": "Il re dei picchiaduro a scorrimento su Mega Drive, colonna sonora di Yuzo Koshiro.",
        },
        {
            "id": "md-sonic2",
            "system": "megadrive",
            "title": "Sonic the Hedgehog 2",
            "filename": "sonic2.md",
            "year": 1992,
            "developer": "Sonic Team",
            "genre": "Platformer",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.93,
            "description": "Velocità pura 16-bit con Sonic e Tails.",
        },
        # PS1
        {
            "id": "psx-sotn",
            "system": "ps1",
            "title": "Castlevania: Symphony of the Night",
            "filename": "castlevania_sotn.chd",
            "year": 1997,
            "developer": "Konami",
            "genre": "Action RPG",
            "players": "1",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.98,
            "description": "Capolavoro gotico 2D su PlayStation 1.",
        },
        {
            "id": "psx-tekken3",
            "system": "ps1",
            "title": "Tekken 3",
            "filename": "tekken3.chd",
            "year": 1998,
            "developer": "Namco",
            "genre": "Fighting 3D",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.94,
            "description": "Picchiaduro 3D a 60fps perfetto su Raspberry Pi 5.",
        },
        # DREAMCAST
        {
            "id": "dc-ikaruga",
            "system": "dreamcast",
            "title": "Ikaruga",
            "filename": "ikaruga.chd",
            "year": 2002,
            "developer": "Treasure",
            "genre": "Shoot'em Up",
            "players": "1-2",
            "detected_orientation": "vertical_90",
            "mame_rotate": 90,
            "orientation": "vertical_90",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "flycast_libretro",
            "scraped": True,
            "rating": 0.98,
            "description": "Leggendario shoot'em up a polarità bianco/nero in TATE verticale su Dreamcast.",
        },
        {
            "id": "dc-crazytaxi",
            "system": "dreamcast",
            "title": "Crazy Taxi",
            "filename": "crazy_taxi.chd",
            "year": 2000,
            "developer": "Hitmaker / Sega",
            "genre": "Arcade Driving",
            "players": "1",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "scraped": True,
            "rating": 0.91,
            "description": "Puro spirito arcade NAOMI / Dreamcast.",
        },
        # WONDERSWAN
        {
            "id": "ws-judgementsilversword",
            "system": "wonderswan",
            "title": "Judgement Silversword: Rebirth Edition",
            "filename": "judgement_silversword.wsc",
            "year": 2004,
            "developer": "M-KAI",
            "genre": "Shoot'em Up",
            "players": "1",
            "detected_orientation": "vertical_90",
            "mame_rotate": 90,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": True,
            "core_override": "",
            "scraped": True,
            "rating": 0.93,
            "description": "Gioiello verticale per WonderSwan Color, sfrutta il monitor ruotato a 90°.",
        },
        {
            "id": "ws-gunpey",
            "system": "wonderswan",
            "title": "Gunpey",
            "filename": "gunpey.ws",
            "year": 1999,
            "developer": "Koto / Bandai",
            "genre": "Puzzle",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": False,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "shader_override": "",
            "scraped": False,
            "rating": 0.87,
            "description": "Puzzle game ideato da Gunpei Yokoi.",
        },
    ]


class GamelistManager:
    """Gestore catalogo ROM persistente con export ES-DE e scraper asincrono."""

    def __init__(self, data_dir: Optional[Path] = None) -> None:
        base_dir = data_dir or (Path(__file__).resolve().parent / "data")
        self.data_dir = base_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.catalog_path = self.data_dir / "catalog.json"
        self.uploads_dir = self.data_dir / "uploads"
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        self.roms_dir = self.data_dir / "roms"
        self.roms_dir.mkdir(parents=True, exist_ok=True)

        self._games: List[Dict[str, Any]] = []
        self._scrape_lock = asyncio.Lock()
        self.scrape_state: Dict[str, Any] = {
            "status": "idle",
            "percent": 0,
            "current_game": "",
        }
        self._load_or_init()

    def _load_or_init(self) -> None:
        if self.catalog_path.exists():
            try:
                raw = json.loads(self.catalog_path.read_text(encoding="utf-8"))
                if isinstance(raw, list) and len(raw) > 0:
                    migrated = False
                    for item in raw:
                        if isinstance(item, dict) and "system" in item:
                            norm = normalize_system_id(item["system"])
                            if norm != item["system"]:
                                item["system"] = norm
                                migrated = True
                    self._games = raw
                    if migrated:
                        self._save()
                    return
            except Exception:
                pass
        self._games = _build_default_catalog()
        self._save()

    def _save(self) -> None:
        self.catalog_path.write_text(
            json.dumps(self._games, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

    def save(self) -> None:
        """Salva su disco il catalogo corrente (`data/catalog.json`)."""
        self._save()

    def get_raw_games(self) -> List[Dict[str, Any]]:
        """Restituisce i riferimenti ai record del catalogo per aggiornamenti in-place (es. scraper)."""
        return self._games

    @staticmethod
    def resolve_effective_orientation(game: Dict[str, Any]) -> str:
        """Calcola l'orientamento effettivo ('horizontal' | 'vertical') risolvendo 'auto'."""
        override = game.get("orientation", "auto")
        if override == "horizontal":
            return "horizontal"
        if override in ("vertical_90", "vertical_270"):
            return "vertical"
        detected = game.get("detected_orientation", "horizontal")
        return "vertical" if "vertical" in str(detected) else "horizontal"

    def _enrich_game(self, game: Dict[str, Any]) -> Dict[str, Any]:
        item = dict(game)
        item.setdefault("core_override", "")
        item.setdefault("shader_override", "")
        item.setdefault("rom_path", "")
        item.setdefault("boxart_url", "")
        item.setdefault("snap_url", "")
        item.setdefault("scrape_source", "")
        sys_id = normalize_system_id(item.get("system", ""))
        gid = str(item.get("id", ""))
        if not item["boxart_url"] and sys_id and gid:
            box_file = self.data_dir / "media" / sys_id / f"{gid}_boxart.png"
            if box_file.is_file():
                item["boxart_url"] = f"/media/{sys_id}/{gid}_boxart.png"
        if not item["snap_url"] and sys_id and gid:
            snap_file = self.data_dir / "media" / sys_id / f"{gid}_snap.png"
            if snap_file.is_file():
                item["snap_url"] = f"/media/{sys_id}/{gid}_snap.png"
        if "playable" not in item:
            rp = str(item.get("rom_path", "")).strip()
            item["playable"] = bool(rp and Path(rp).is_file())
        item["effective_orientation"] = self.resolve_effective_orientation(game)
        item["system_name"] = SYSTEM_DEFINITIONS.get(game["system"], {}).get("name", game["system"])
        return item

    @staticmethod
    def _clean_rom_title(stem: str) -> str:
        cleaned = re.sub(r"[_\-]+", " ", stem)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        return cleaned.title() if cleaned else stem

    @staticmethod
    def _slugify(value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
        return slug or "rom"

    # Mappa completa cartelle ES-DE / EmuDeck / RetroPie -> system_id di SpinCade
    ESDE_FOLDER_MAP: Dict[str, str] = {
        "arcade": "arcade", "mame": "arcade", "mame-advmame": "arcade", "mame-mame4all": "arcade",
        "fbneo": "arcade", "fba": "arcade", "cps": "arcade", "cps1": "arcade", "cps2": "arcade", "cps3": "arcade",
        "neogeo": "neogeo", "neogeocd": "neogeo",
        "daphne": "daphne",
        "nes": "nes", "famicom": "nes", "fds": "nes",
        "snes": "snes", "sfc": "snes", "snesna": "snes", "sneshd": "snes",
        "n64": "n64",
        "mastersystem": "mastersystem",
        "megadrive": "megadrive", "genesis": "megadrive", "megadrivejp": "megadrive",
        "sega32x": "sega32x", "sega32xna": "sega32x", "sega32xjp": "sega32x",
        "segacd": "segacd", "megacd": "segacd", "megacdjp": "segacd",
        "saturn": "saturn", "saturnjp": "saturn",
        "dreamcast": "dreamcast",
        "pcengine": "pcengine", "pcenginecd": "pcengine", "tg16": "pcengine", "tg-cd": "pcengine", "supergrafx": "pcengine",
        "ps1": "ps1", "psx": "ps1",
        "psp": "psp",
        "gb": "gb", "sgb": "gb",
        "gbc": "gbc",
        "gba": "gba",
        "nds": "nds",
        "gamegear": "gamegear",
        "ngp": "ngp",
        "ngpc": "ngpc",
        "lynx": "lynx", "atarilynx": "lynx",
        "wonderswan": "wonderswan", "wonderswancolor": "wonderswan",
        "atari2600": "atari2600",
        "c64": "c64",
        "amiga": "amiga", "amiga600": "amiga", "amiga1200": "amiga", "amigacd32": "amiga",
        "msx": "msx", "msx1": "msx", "msx2": "msx", "msxturbor": "msx",
        "scummvm": "scummvm",
    }

    IGNORED_FILENAMES: set = {
        "systeminfo.txt", "gamelist.xml", "readme.txt", "readme.md",
        "neogeo.zip", "pgm.zip", "qsound.zip", "skns.zip", "ym2608.zip",
        "desktop.ini", ".ds_store", "thumbs.db",
    }

    CD_SYSTEMS: set = {"ps1", "saturn", "segacd", "pcengine", "dreamcast"}

    def _get_roms_roots(self) -> List[Path]:
        """Restituisce tutte le cartelle radice ROM (ES-DE C:\\Emulation\\roms + data/roms + Pi5 /data/roms)."""
        roots: List[Path] = []
        candidates: List[Path] = [
            Path(r"C:\Emulation\roms"),
            Path("/data/roms"),
            Path.home() / "ROMs",
            self.roms_dir,
        ]
        for c in candidates:
            if c.is_dir() and c not in roots:
                roots.append(c)
        return roots

    def scan_disk_roms(self) -> Dict[str, Any]:
        """
        Scansiona tutte le cartelle ROM configurate (`C:\\Emulation\\roms\\` stile ES-DE,
        `data/roms/`, `/data/roms`) mappando gli alias ES-DE e filtrando rigorosamente
        solo le estensioni valide di ciascuna piattaforma.
        """
        self.roms_dir.mkdir(parents=True, exist_ok=True)
        roms_roots = self._get_roms_roots()
        changed = False
        added_count = 0
        removed_count = 0

        # 1. Aggiorna playable su tutte le entry esistenti e rimuove vecchie entry disk-* sparite
        kept_games: List[Dict[str, Any]] = []
        for g in self._games:
            sys_id = normalize_system_id(g.get("system", ""))
            fname = str(g.get("filename", "")).strip()
            existing_path = str(g.get("rom_path", "")).strip()

            resolved_file: Optional[Path] = None
            if existing_path and Path(existing_path).is_file():
                resolved_file = Path(existing_path).resolve()
            elif fname and sys_id:
                for root in roms_roots:
                    cand = root / sys_id / fname
                    if cand.is_file():
                        resolved_file = cand.resolve()
                        break
                if resolved_file is None:
                    cand_uploads = self.uploads_dir / sys_id / fname
                    if cand_uploads.is_file():
                        resolved_file = cand_uploads.resolve()

            if resolved_file is not None:
                new_path = str(resolved_file)
                if g.get("rom_path") != new_path or g.get("playable") is not True:
                    g["rom_path"] = new_path
                    g["playable"] = True
                    changed = True
                kept_games.append(g)
            else:
                if str(g.get("id", "")).startswith("disk-"):
                    removed_count += 1
                    changed = True
                    continue
                if g.get("playable") is not False or g.get("rom_path"):
                    g["playable"] = False
                    g["rom_path"] = ""
                    changed = True
                kept_games.append(g)

        self._games = kept_games

        # Indici rapidi per evitare duplicati
        existing_ids = {str(g.get("id", "")) for g in self._games}
        existing_by_path = {
            os.path.normcase(str(Path(g["rom_path"]).resolve())): g
            for g in self._games
            if g.get("rom_path")
        }
        existing_by_sys_file = {
            (normalize_system_id(g.get("system", "")), str(g.get("filename", "")).lower()): g
            for g in self._games
        }

        # 2. Scansiona tutte le cartelle radice (ES-DE C:\Emulation\roms + data/roms)
        for root in roms_roots:
            for folder in sorted(root.iterdir(), key=lambda p: p.name.lower()):
                if not folder.is_dir():
                    continue
                sys_id = self.ESDE_FOLDER_MAP.get(folder.name.lower())
                if not sys_id or sys_id not in SYSTEM_DEFINITIONS:
                    continue
                meta = SYSTEM_DEFINITIONS[sys_id]
                valid_exts = {ext.lower() for ext in meta.get("extensions", [])}

                folder_files = [p for p in sorted(folder.iterdir(), key=lambda p: p.name.lower()) if p.is_file()]
                # Smart CD multi-track filter: if .cue/.chd/.gdi/.m3u exist, skip raw .bin tracks
                has_cd_descriptor = sys_id in self.CD_SYSTEMS and any(
                    p.suffix.lower() in {".cue", ".chd", ".gdi", ".m3u"} for p in folder_files
                )

                for entry in folder_files:
                    fname_lower = entry.name.lower()
                    if fname_lower.startswith(".") or fname_lower in self.IGNORED_FILENAMES:
                        continue
                    ext_lower = entry.suffix.lower()
                    if valid_exts and ext_lower not in valid_exts:
                        continue
                    if has_cd_descriptor and ext_lower == ".bin":
                        continue
                    try:
                        if entry.stat().st_size == 0:
                            continue
                    except OSError:
                        continue

                    abs_path = str(entry.resolve())
                    norm_path = os.path.normcase(abs_path)
                    sys_file_key = (sys_id, fname_lower)

                    existing_game = existing_by_path.get(norm_path) or existing_by_sys_file.get(sys_file_key)
                    if existing_game is not None:
                        if existing_game.get("rom_path") != abs_path or existing_game.get("playable") is not True:
                            existing_game["rom_path"] = abs_path
                            existing_game["playable"] = True
                            changed = True
                        continue

                    base_id = f"disk-{sys_id}-{self._slugify(entry.stem)}"
                    game_id = base_id
                    if game_id in existing_ids:
                        game_id = f"{base_id}-{self._slugify(ext_lower.lstrip('.'))}"
                    counter = 2
                    while game_id in existing_ids:
                        game_id = f"{base_id}-{counter}"
                        counter += 1

                    is_vertical = (
                        "tate" in fname_lower
                        or "vertical" in fname_lower
                        or sys_id == "nds"
                    )
                    orientation = "vertical_90" if is_vertical else "horizontal"

                    new_game: Dict[str, Any] = {
                        "id": game_id,
                        "system": sys_id,
                        "title": self._clean_rom_title(entry.stem),
                        "filename": entry.name,
                        "rom_path": abs_path,
                        "playable": True,
                        "year": 2024,
                        "developer": "Local Collection" if str(root).lower().startswith(r"c:\emulation") else "Homebrew / Open Source",
                        "genre": "Local ROM" if str(root).lower().startswith(r"c:\emulation") else "Homebrew / Open Source",
                        "players": "1-2",
                        "detected_orientation": orientation,
                        "mame_rotate": 90 if is_vertical else 0,
                        "orientation": orientation,
                        "c64_jump_button": sys_id in ("c64", "amiga"),
                        "spinner_supported": False,
                        "favorite": False,
                        "core_override": "",
                        "shader_override": "",
                        "scraped": False,
                        "rating": 0.0,
                        "description": f"ROM rilevata in {root.name}/{folder.name} ({entry.name}).",
                    }
                    self._games.insert(0, new_game)
                    existing_ids.add(game_id)
                    existing_by_path[norm_path] = new_game
                    existing_by_sys_file[sys_file_key] = new_game
                    added_count += 1
                    changed = True

        if changed:
            self._save()

        playable_games = [self._enrich_game(g) for g in self._games if g.get("playable")]
        return {
            "scanned_roots": [str(r) for r in roms_roots],
            "scanned_systems": len(SYSTEM_DEFINITIONS),
            "added": added_count,
            "removed": removed_count,
            "playable_count": len(playable_games),
            "total_games": len(self._games),
            "games": playable_games,
        }

    def list_systems(self) -> List[Dict[str, Any]]:
        result = []
        for sys_id, meta in SYSTEM_DEFINITIONS.items():
            games = [g for g in self._games if g["system"] == sys_id]
            vert_count = sum(1 for g in games if self.resolve_effective_orientation(g) == "vertical")
            playable_count = sum(1 for g in games if g.get("playable"))
            result.append(
                {
                    **meta,
                    "game_count": len(games),
                    "playable_count": playable_count,
                    "vertical_count": vert_count,
                    "horizontal_count": len(games) - vert_count,
                }
            )
        return result

    def list_games(
        self,
        system: Optional[str] = None,
        orientation_filter: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        games = self._games
        if system and system != "all":
            norm_sys = normalize_system_id(system)
            games = [g for g in games if normalize_system_id(g["system"]) == norm_sys]
        if orientation_filter in ("vertical", "horizontal"):
            games = [
                g for g in games if self.resolve_effective_orientation(g) == orientation_filter
            ]
        if search:
            q = search.strip().lower()
            games = [
                g
                for g in games
                if q in g["title"].lower()
                or q in g["filename"].lower()
                or q in g.get("developer", "").lower()
                or q in g.get("genre", "").lower()
            ]
        return [self._enrich_game(g) for g in games]

    def get_game(self, game_id: str) -> Optional[Dict[str, Any]]:
        for g in self._games:
            if g["id"] == game_id:
                return self._enrich_game(g)
        return None

    def update_game(self, game_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        for g in self._games:
            if g["id"] == game_id:
                if "orientation" in patch and patch["orientation"] in VALID_ORIENTATIONS:
                    g["orientation"] = patch["orientation"]
                if "c64_jump_button" in patch and patch["c64_jump_button"] is not None:
                    g["c64_jump_button"] = bool(patch["c64_jump_button"])
                if "favorite" in patch and patch["favorite"] is not None:
                    g["favorite"] = bool(patch["favorite"])
                if "core_override" in patch and patch["core_override"] is not None:
                    g["core_override"] = str(patch["core_override"]).strip()
                if "shader_override" in patch and patch["shader_override"] is not None:
                    g["shader_override"] = str(patch["shader_override"]).strip()
                if "title" in patch and patch["title"]:
                    g["title"] = str(patch["title"]).strip()
                self._save()
                return self._enrich_game(g)
        return None

    def add_uploaded_rom(self, system: str, filename: str, content: bytes) -> Dict[str, Any]:
        norm_sys = normalize_system_id(system)
        sys_id = norm_sys if norm_sys in SYSTEM_DEFINITIONS else "arcade"
        safe_name = Path(filename).name
        dest_dir = self.uploads_dir / sys_id
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_file = dest_dir / safe_name
        dest_file.write_bytes(content)

        stem = Path(safe_name).stem.replace("_", " ").replace("-", " ").title()
        is_jump_button_system = sys_id in ("c64", "amiga")
        new_game = {
            "id": f"{sys_id}-{uuid.uuid4().hex[:8]}",
            "system": sys_id,
            "title": stem,
            "filename": safe_name,
            "rom_path": str(dest_file.resolve()),
            "playable": True,
            "year": 1990,
            "developer": "Da identificare (Scraper)",
            "genre": "Arcade / Retro",
            "players": "1-2",
            "detected_orientation": "horizontal",
            "mame_rotate": 0,
            "orientation": "auto",
            "c64_jump_button": is_jump_button_system,
            "spinner_supported": False,
            "favorite": False,
            "core_override": "",
            "shader_override": "",
            "scraped": False,
            "rating": 0.0,
            "description": f"ROM caricata ({len(content)} byte). Avvia lo scraper per scaricare copertina e metadati.",
        }
        self._games.insert(0, new_game)
        self._save()
        return self._enrich_game(new_game)

    def export_esde_gamelist_xml(self, system: str) -> str:
        """Genera un `gamelist.xml` compatibile EmulationStation-DE (ES-DE)."""
        root = ET.Element("gameList")
        norm_sys = normalize_system_id(system) if system != "all" else "all"
        games = [
            g for g in self._games if norm_sys == "all" or normalize_system_id(g["system"]) == norm_sys
        ]
        for g in games:
            el = ET.SubElement(root, "game")
            ET.SubElement(el, "path").text = f"./{g['filename']}"
            ET.SubElement(el, "name").text = g["title"]
            ET.SubElement(el, "desc").text = g.get("description", "")
            ET.SubElement(el, "rating").text = f"{g.get('rating', 0.0):.2f}"
            ET.SubElement(el, "releasedate").text = f"{g.get('year', 1990)}0101T000000"
            ET.SubElement(el, "developer").text = g.get("developer", "")
            ET.SubElement(el, "genre").text = g.get("genre", "")
            ET.SubElement(el, "players").text = g.get("players", "1")
            if g.get("favorite"):
                ET.SubElement(el, "favorite").text = "true"
            if g.get("snap_url"):
                ET.SubElement(el, "image").text = str(g["snap_url"])
            elif g.get("boxart_url"):
                ET.SubElement(el, "image").text = str(g["boxart_url"])
            if g.get("boxart_url"):
                ET.SubElement(el, "thumbnail").text = str(g["boxart_url"])
            # Tag estesi RetroLab OS
            ET.SubElement(el, "retrolab_orientation").text = g.get("orientation", "auto")
            ET.SubElement(el, "retrolab_c64_jump").text = (
                "true" if g.get("c64_jump_button") else "false"
            )
            if g.get("core_override"):
                ET.SubElement(el, "retrolab_core").text = str(g["core_override"])
            if g.get("shader_override"):
                ET.SubElement(el, "retrolab_shader").text = str(g["shader_override"])

        raw_xml = ET.tostring(root, encoding="utf-8")
        pretty = minidom.parseString(raw_xml).toprettyxml(indent="  ", encoding="utf-8")
        return pretty.decode("utf-8")

    def write_all_gamelists_xml(self) -> List[Path]:
        """Scrive i file `data/gamelists/{sys_id}/gamelist.xml` per tutti i sistemi con giochi."""
        gamelists_root = self.data_dir / "gamelists"
        gamelists_root.mkdir(parents=True, exist_ok=True)
        systems_present = sorted({normalize_system_id(g.get("system", "")) for g in self._games if g.get("system")})
        written: List[Path] = []
        for sys_id in systems_present:
            sys_dir = gamelists_root / sys_id
            sys_dir.mkdir(parents=True, exist_ok=True)
            xml_path = sys_dir / "gamelist.xml"
            xml_path.write_text(self.export_esde_gamelist_xml(sys_id), encoding="utf-8")
            written.append(xml_path)
        return written

    async def run_mock_scraper(self, on_progress: Optional[ScrapeCallback] = None) -> Dict[str, Any]:
        """
        Simula lo scraping asincrono di MAME XML (`rotate="90"/"270"`) + ScreenScraper/TheGamesDB
        inviando eventi `scrape_progress` live via WebSocket.
        """
        if self._scrape_lock.locked():
            return dict(self.scrape_state)

        async with self._scrape_lock:
            targets = list(self._games)
            total = max(1, len(targets))

            for idx, game in enumerate(targets, start=1):
                percent = int(round((idx - 1) / float(total) * 100))
                self.scrape_state = {
                    "type": "scrape_progress",
                    "percent": percent,
                    "current_game": game["title"],
                    "status": "running",
                }
                if on_progress:
                    await on_progress(dict(self.scrape_state))

                await asyncio.sleep(0.18)

                # Segna il gioco come scrapato con rilevamento orientamento MAME
                game["scraped"] = True
                if game.get("rating", 0.0) == 0.0:
                    game["rating"] = 0.88

            self._save()

            self.scrape_state = {
                "type": "scrape_progress",
                "percent": 100,
                "current_game": "Completato — gamelist.xml aggiornato",
                "status": "completed",
            }
            if on_progress:
                await on_progress(dict(self.scrape_state))

            return dict(self.scrape_state)
