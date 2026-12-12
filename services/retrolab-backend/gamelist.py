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


import sys

_BUNDLE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
_HOMEBREW_METADATA_PATH = _BUNDLE_DIR / "homebrew_metadata.json"
_HOMEBREW_METADATA_CACHE: Optional[Dict[str, Any]] = None
_VERTICAL_ARCADE_PATH = _BUNDLE_DIR / "vertical_arcade_roms.json"
try:
    VERTICAL_ARCADE_ROMS: set[str] = (
        set(json.loads(_VERTICAL_ARCADE_PATH.read_text(encoding="utf-8")))
        if _VERTICAL_ARCADE_PATH.is_file()
        else set()
    )
except Exception:
    VERTICAL_ARCADE_ROMS = set()


def load_homebrew_metadata() -> Dict[str, Any]:
    """Carica e mette in cache le schede curate offline in `homebrew_metadata.json`."""
    global _HOMEBREW_METADATA_CACHE
    if _HOMEBREW_METADATA_CACHE is not None:
        return _HOMEBREW_METADATA_CACHE
    try:
        if _HOMEBREW_METADATA_PATH.is_file():
            raw = json.loads(_HOMEBREW_METADATA_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                _HOMEBREW_METADATA_CACHE = raw
                return _HOMEBREW_METADATA_CACHE
    except Exception:
        pass
    _HOMEBREW_METADATA_CACHE = {}
    return _HOMEBREW_METADATA_CACHE


def _homebrew_slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(value or "").lower()).strip("-")


def lookup_homebrew_metadata(
    title: str = "",
    filename: str = "",
    system_id: str = "",
    lang: str = "it",
) -> Optional[Dict[str, Any]]:
    """
    Cerca una corrispondenza offline in `homebrew_metadata.json` per giochi open-source/homebrew.
    Restituisce i metadati pronti nella lingua richiesta (`it`, `en`, `es`, `de`, `fr`, fallback `it`/`en`).
    """
    db = load_homebrew_metadata()
    if not db:
        return None

    norm_sys = normalize_system_id(system_id) if system_id else ""
    norm_lang = str(lang or "it").strip().lower()

    raw_sources: List[str] = []
    if filename:
        stem = Path(str(filename)).stem
        raw_sources.append(stem)
        stripped = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", stem).strip()
        if stripped:
            raw_sources.append(stripped)
    if title:
        raw_sources.append(str(title))
        stripped_t = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", str(title)).strip()
        if stripped_t:
            raw_sources.append(stripped_t)

    candidates: List[str] = []
    for src in raw_sources:
        slug = _homebrew_slug(src)
        if slug and slug not in candidates:
            candidates.append(slug)
        compact = re.sub(r"-(?:ntsc|pal|demo|preview|rev-?\d+|v\d+(?:-\d+)*)$", "", slug).strip("-")
        if compact and compact not in candidates:
            candidates.append(compact)

    matched_key: Optional[str] = None
    matched_entry: Optional[Dict[str, Any]] = None

    def _sys_ok(entry: Dict[str, Any]) -> bool:
        systems = entry.get("systems")
        if not norm_sys or not isinstance(systems, list) or not systems:
            return True
        return norm_sys in [normalize_system_id(s) for s in systems]

    # 1. Match esatto
    for cand in candidates:
        entry = db.get(cand)
        if isinstance(entry, dict) and _sys_ok(entry):
            matched_key = cand
            matched_entry = entry
            break

    # 2. Match per prefisso (es. sheepitup-ntsc -> sheepitup, celeste-classic-v1-0 -> celeste-classic)
    if matched_entry is None:
        for cand in candidates:
            for key, entry in db.items():
                if not isinstance(entry, dict) or not _sys_ok(entry):
                    continue
                if cand == key or cand.startswith(f"{key}-"):
                    matched_key = key
                    matched_entry = entry
                    break
            if matched_entry is not None:
                break

    if matched_entry is None:
        return None

    descriptions = matched_entry.get("descriptions")
    desc = ""
    if isinstance(descriptions, dict):
        desc = (
            str(descriptions.get(norm_lang, "")).strip()
            or str(descriptions.get("it", "")).strip()
            or str(descriptions.get("en", "")).strip()
        )

    return {
        "key": matched_key,
        "title": str(matched_entry.get("title", "")).strip(),
        "year": int(matched_entry.get("year", 2024)),
        "developer": str(matched_entry.get("developer", "Homebrew / Open Source")).strip(),
        "genre": str(matched_entry.get("genre", "Homebrew")).strip(),
        "players": str(matched_entry.get("players", "1")).strip(),
        "rating": float(matched_entry.get("rating", 0.90)),
        "description": desc,
    }


def apply_homebrew_metadata(game: Dict[str, Any], lang: str = "it", overwrite: bool = False) -> bool:
    """Applica i metadati curati da `homebrew_metadata.json` a un dizionario gioco. Restituisce True se matchato."""
    hb = lookup_homebrew_metadata(
        title=str(game.get("title", "")),
        filename=str(game.get("filename", "")),
        system_id=str(game.get("system", "")),
        lang=lang,
    )
    if not hb:
        return False

    desc_cur = str(game.get("description", "")).strip()
    is_placeholder = (
        not desc_cur
        or desc_cur.startswith("ROM rilevata in ")
        or desc_cur.startswith("ROM caricata (")
    )

    if overwrite or is_placeholder or str(game.get("developer", "")) in ("", "Homebrew / Open Source", "Local Collection", "Da identificare (Scraper)"):
        if hb["title"]:
            game["title"] = hb["title"]
        if hb["year"]:
            game["year"] = hb["year"]
        if hb["developer"]:
            game["developer"] = hb["developer"]
        if hb["genre"]:
            game["genre"] = hb["genre"]
        if hb["players"]:
            game["players"] = hb["players"]
        if hb["rating"]:
            game["rating"] = hb["rating"]
        if hb["description"]:
            game["description"] = hb["description"]
        if not game.get("scrape_source"):
            game["scrape_source"] = "Homebrew DB"
        return True
    return False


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
        "default_core": "mednafen_pce_libretro",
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
    """Catalogo iniziale vuoto: popolato esclusivamente dalle ROM reali rilevate su disco."""
    return []


class GamelistManager:
    """Gestore catalogo ROM persistente con export ES-DE e scraper asincrono."""

    def __init__(self, data_dir: Optional[Path] = None) -> None:
        base_dir = data_dir or (Path(__file__).resolve().parent / "data")
        self.data_dir = base_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.catalog_path = self.data_dir / "catalog.json"
        self.scan_state_path = self.data_dir / "scan_state.json"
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

    def _build_media_index(self) -> Dict[str, set]:
        """Indicizza in memoria i file in data/media/<sys_id>/ con un solo scandir per cartella."""
        idx: Dict[str, set] = {}
        media_root = self.data_dir / "media"
        if not media_root.is_dir():
            return idx
        try:
            for sys_entry in os.scandir(media_root):
                if sys_entry.is_dir():
                    try:
                        idx[sys_entry.name] = {f.name for f in os.scandir(sys_entry.path) if f.is_file()}
                    except OSError:
                        pass
        except OSError:
            pass
        return idx

    def _enrich_game(self, game: Dict[str, Any], media_index: Optional[Dict[str, set]] = None) -> Dict[str, Any]:
        item = dict(game)
        item.setdefault("core_override", "")
        item.setdefault("shader_override", "")
        item.setdefault("rom_path", "")
        item.setdefault("boxart_url", "")
        item.setdefault("snap_url", "")
        item.setdefault("wheel_url", "")
        item.setdefault("video_path", "")
        item.setdefault("video_url", "")
        item.setdefault("scrape_source", "")
        sys_id = normalize_system_id(item.get("system", ""))
        gid = str(item.get("id", ""))
        if sys_id and gid:
            if media_index is not None:
                sys_files = media_index.get(sys_id)
                if sys_files:
                    if not item["boxart_url"] and f"{gid}_boxart.png" in sys_files:
                        item["boxart_url"] = f"/media/{sys_id}/{gid}_boxart.png"
                    if not item["snap_url"] and f"{gid}_snap.png" in sys_files:
                        item["snap_url"] = f"/media/{sys_id}/{gid}_snap.png"
                    if not item["wheel_url"] and f"{gid}_wheel.png" in sys_files:
                        item["wheel_url"] = f"/media/{sys_id}/{gid}_wheel.png"
            else:
                if not item["boxart_url"]:
                    box_file = self.data_dir / "media" / sys_id / f"{gid}_boxart.png"
                    if box_file.is_file():
                        item["boxart_url"] = f"/media/{sys_id}/{gid}_boxart.png"
                if not item["snap_url"]:
                    snap_file = self.data_dir / "media" / sys_id / f"{gid}_snap.png"
                    if snap_file.is_file():
                        item["snap_url"] = f"/media/{sys_id}/{gid}_snap.png"
                if not item["wheel_url"]:
                    wheel_file = self.data_dir / "media" / sys_id / f"{gid}_wheel.png"
                    if wheel_file.is_file():
                        item["wheel_url"] = f"/media/{sys_id}/{gid}_wheel.png"
        vpath = str(item.get("video_path", "")).strip()
        if vpath and gid:
            if media_index is not None:
                item["video_url"] = f"/api/v1/games/{gid}/video"
            elif Path(vpath).is_file():
                item["video_url"] = f"/api/v1/games/{gid}/video"
            else:
                item["video_url"] = ""
        else:
            item["video_url"] = ""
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

    IGNORED_SUBDIRS: set = {
        "media", "images", "downloaded_images", "videos", "marquees",
        "bezels", "manuals", "screenshots", "boxart", "covers", "wheels",
        "miximages", "titlescreens", "fanart", "saves", "states", "cheats",
    }

    CD_SYSTEMS: set = {"ps1", "saturn", "segacd", "pcengine", "dreamcast"}

    def _load_skraper_gamelist(self, folder: Path) -> Dict[str, Dict[str, Any]]:
        """
        Legge un eventuale `gamelist.xml` generato da Skraper / EmulationStation / ES-DE
        nella cartella del sistema (`folder/gamelist.xml` o `C:\\Emulation\\ES-DE\\gamelists\\<sys>\\gamelist.xml`).
        Restituisce una mappa `{filename_lower: metadata_dict}`.
        """
        candidates = [
            folder / "gamelist.xml",
            Path(r"C:\Emulation\ES-DE\gamelists") / folder.name / "gamelist.xml",
        ]
        xml_path = next((p for p in candidates if p.is_file()), None)
        if xml_path is None:
            return {}

        parsed: Dict[str, Dict[str, Any]] = {}
        try:
            tree = ET.parse(xml_path)
            root = tree.getroot()
        except Exception:
            return {}

        def resolve_media(raw: Optional[str]) -> Optional[Path]:
            if not raw or not raw.strip():
                return None
            clean = raw.strip().replace("\\", "/")
            if clean.startswith("./"):
                clean = clean[2:]
            p = Path(clean)
            if p.is_absolute() and p.is_file():
                return p
            for base in (folder, xml_path.parent):
                cand = (base / clean).resolve()
                if cand.is_file():
                    return cand
            return None

        for game_el in root.findall("game"):
            raw_path = (game_el.findtext("path") or "").strip()
            if not raw_path:
                continue
            fname = Path(raw_path.replace("\\", "/")).name.lower()
            if not fname:
                continue

            year: Optional[int] = None
            rdate = (game_el.findtext("releasedate") or "").strip()
            if len(rdate) >= 4 and rdate[:4].isdigit():
                year = int(rdate[:4])

            rating: Optional[float] = None
            raw_rating = (game_el.findtext("rating") or "").strip()
            try:
                if raw_rating:
                    rating = max(0.0, min(1.0, float(raw_rating)))
            except ValueError:
                pass

            # Ordine media Skraper: <box> (boxart reale), <image> (screenshot),
            # <thumbnail>/<marquee> (wheel logo trasparente), <video> (MP4 preview)
            boxart_file = (
                resolve_media(game_el.findtext("box"))
                or resolve_media(game_el.findtext("boxart"))
                or resolve_media(game_el.findtext("image"))
            )
            snap_file = resolve_media(game_el.findtext("image"))
            wheel_file = (
                resolve_media(game_el.findtext("thumbnail"))
                or resolve_media(game_el.findtext("marquee"))
            )
            video_file = resolve_media(game_el.findtext("video"))

            parsed[fname] = {
                "title": (game_el.findtext("name") or "").strip(),
                "description": (game_el.findtext("desc") or "").strip(),
                "year": year,
                "developer": (game_el.findtext("developer") or game_el.findtext("publisher") or "").strip(),
                "genre": (game_el.findtext("genre") or "").strip(),
                "players": (game_el.findtext("players") or "").strip(),
                "rating": rating,
                "boxart_file": boxart_file,
                "snap_file": snap_file,
                "wheel_file": wheel_file,
                "video_file": video_file,
            }
        return parsed

    @staticmethod
    def _load_skraper_media_dir(folder: Path) -> Dict[str, Dict[str, Path]]:
        """
        Indicizza direttamente la cartella `media/` generata da Skraper
        (boxes/images/wheels/videos) rimuovendo l'hash MD5 finale dal nome file,
        così i media vengono agganciati anche se `gamelist.xml` è incompleto o assente.
        """
        media_root = folder / "media"
        if not media_root.is_dir():
            return {}
        md5_suffix = re.compile(r"\s+[0-9a-fA-F]{32}$")
        subdir_roles = [
            (("boxes", "box2dfront", "covers"), "boxart_file"),
            (("images", "screenshots"), "snap_file"),
            (("wheels", "wheel", "marquees"), "wheel_file"),
            (("videos",), "video_file"),
        ]
        result: Dict[str, Dict[str, Path]] = {}
        for sub_names, role_key in subdir_roles:
            for sub in sub_names:
                sub_dir = media_root / sub
                if not sub_dir.is_dir():
                    continue
                try:
                    for item in os.scandir(sub_dir):
                        if not item.is_file():
                            continue
                        p = Path(item.path)
                        stem_clean = md5_suffix.sub("", p.stem).strip().lower()
                        if not stem_clean:
                            continue
                        slot = result.setdefault(stem_clean, {})
                        slot.setdefault(role_key, p)
                except OSError:
                    continue
        return result

    def _index_media_dir(self, sys_id: str) -> Dict[str, int]:
        """Indicizza in memoria i file già importati in data/media/<sys_id> per evitare migliaia di stat() su Windows."""
        media_dir = self.data_dir / "media" / sys_id
        idx: Dict[str, int] = {}
        if not media_dir.is_dir():
            return idx
        try:
            for item in os.scandir(media_dir):
                if item.is_file():
                    try:
                        idx[item.name] = item.stat().st_size
                    except OSError:
                        pass
        except OSError:
            pass
        return idx

    def _apply_skraper_entry(
        self,
        game: Dict[str, Any],
        sys_id: str,
        skr: Dict[str, Any],
        dst_index: Optional[Dict[str, int]] = None,
    ) -> bool:
        """Applica i metadati e importa i media locali trovati nel gamelist.xml di Skraper."""
        changed = False
        if skr.get("title") and game.get("title") != skr["title"]:
            game["title"] = skr["title"]
            changed = True
        if skr.get("description") and game.get("description") != skr["description"]:
            game["description"] = skr["description"]
            changed = True
        if skr.get("year") and game.get("year") != skr["year"]:
            game["year"] = skr["year"]
            changed = True
        if skr.get("developer") and game.get("developer") != skr["developer"]:
            game["developer"] = skr["developer"]
            changed = True
        if skr.get("genre") and game.get("genre") != skr["genre"]:
            game["genre"] = skr["genre"]
            changed = True
        if skr.get("players") and game.get("players") != skr["players"]:
            game["players"] = skr["players"]
            changed = True
        if skr.get("rating") is not None and game.get("rating") != skr["rating"]:
            game["rating"] = skr["rating"]
            changed = True

        media_dir = self.data_dir / "media" / sys_id
        game_id = str(game.get("id", "rom"))

        for src_key, suffix_tag, url_key in (
            ("boxart_file", "boxart", "boxart_url"),
            ("snap_file", "snap", "snap_url"),
            ("wheel_file", "wheel", "wheel_url"),
        ):
            src: Optional[Path] = skr.get(src_key)
            if not src:
                continue
            ext = src.suffix.lower() or ".png"
            dst_name = f"{game_id}_{suffix_tag}{ext}"
            url = f"/media/{sys_id}/{dst_name}"
            if dst_index is not None and dst_name in dst_index and dst_index[dst_name] > 0:
                if game.get(url_key) != url:
                    game[url_key] = url
                    changed = True
                continue
            if src.is_file():
                dst = media_dir / dst_name
                media_dir.mkdir(parents=True, exist_ok=True)
                src_size = src.stat().st_size
                if not dst.is_file() or dst.stat().st_size != src_size:
                    dst.write_bytes(src.read_bytes())
                    changed = True
                if dst_index is not None:
                    dst_index[dst_name] = src_size
                if game.get(url_key) != url:
                    game[url_key] = url
                    changed = True

        video_src: Optional[Path] = skr.get("video_file")
        if video_src:
            vpath_str = str(video_src)
            vurl = f"/api/v1/games/{game_id}/video"
            if game.get("video_path") == vpath_str and game.get("video_url") == vurl:
                pass
            elif video_src.is_file():
                if game.get("video_path") != vpath_str:
                    game["video_path"] = vpath_str
                    changed = True
                if game.get("video_url") != vurl:
                    game["video_url"] = vurl
                    changed = True

        if changed:
            game["scraped"] = True
            game["scrape_source"] = "Skraper / ES-DE gamelist.xml"
        return changed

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

    def _get_configured_language(self) -> str:
        """Legge la lingua corrente da `data/settings.json` (fallback `'it'`)."""
        settings_file = self.data_dir / "settings.json"
        if settings_file.is_file():
            try:
                raw = json.loads(settings_file.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    lang = str(raw.get("language", "it")).strip().lower()
                    if lang in ("it", "en", "es", "de", "fr"):
                        return lang
            except Exception:
                pass
        return "it"

    def _folder_fingerprint(self, folder: Path) -> Dict[str, float]:
        """Impronta leggerissima (pochi stat()) di una cartella sistema: ROM, gamelist.xml e sottocartelle media."""
        try:
            folder_mtime = round(folder.stat().st_mtime, 3)
        except OSError:
            folder_mtime = 0.0

        gl_path = folder / "gamelist.xml"
        try:
            gamelist_mtime = round(gl_path.stat().st_mtime, 3) if gl_path.is_file() else 0.0
        except OSError:
            gamelist_mtime = 0.0

        media_mtime = 0.0
        media_root = folder / "media"
        if media_root.is_dir():
            try:
                media_mtime = max(media_mtime, round(media_root.stat().st_mtime, 3))
            except OSError:
                pass
            for sub in ("boxes", "images", "wheels", "videos", "screenshots", "box2dfront"):
                sp = media_root / sub
                if sp.is_dir():
                    try:
                        media_mtime = max(media_mtime, round(sp.stat().st_mtime, 3))
                    except OSError:
                        pass

        return {
            "folder_mtime": folder_mtime,
            "gamelist_mtime": gamelist_mtime,
            "media_mtime": media_mtime,
        }

    def _load_scan_state(self) -> Dict[str, Dict[str, Any]]:
        if not self.scan_state_path.is_file():
            return {}
        try:
            raw = json.loads(self.scan_state_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict) and isinstance(raw.get("folders"), dict):
                return raw["folders"]
        except Exception:
            pass
        return {}

    def _save_scan_state(self, folders_state: Dict[str, Dict[str, Any]]) -> None:
        try:
            payload = {"version": 1, "folders": folders_state}
            self.scan_state_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except Exception:
            pass

    def scan_disk_roms(
        self,
        language: Optional[str] = None,
        force: bool = False,
        target_system: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Scansione incrementale intelligente delle cartelle ROM (`C:\\Emulation\\roms\\`,
        `data/roms/`, `/data/roms`):
        - Controlla solo le date di modifica (mtime) di cartelle, `gamelist.xml` e `media/` (~2-5 ms).
        - Se nulla è cambiato rispetto a `scan_state.json`, restituisce subito il catalogo salvato (`< 30 ms`).
        - Se `target_system` è specificato (es. `'psp'`, `'sega32x'`), scansiona SOLO quel sistema.
        - Con `force=True` forza la riscansione di ROM + `gamelist.xml` + `media/` per i sistemi interessati.
        """
        self.roms_dir.mkdir(parents=True, exist_ok=True)
        roms_roots = self._get_roms_roots()
        lang = str(language or self._get_configured_language() or "it").strip().lower()
        norm_target = (
            normalize_system_id(target_system)
            if target_system and str(target_system).strip().lower() not in ("", "all")
            else None
        )
        changed = False
        added_count = 0
        removed_count = 0

        # 0. Rilevamento ultra-rapido delle cartelle modificate (mtime check)
        prev_state = {} if (force and not norm_target) else self._load_scan_state()
        current_folders: List[tuple[str, Path, str, Dict[str, float]]] = []
        new_state: Dict[str, Dict[str, Any]] = dict(prev_state) if norm_target else {}
        dirty_systems: set[str] = set()
        media_dirty_folders: set[str] = set()

        for root in roms_roots:
            for folder in sorted(root.iterdir(), key=lambda p: p.name.lower()):
                if not folder.is_dir():
                    continue
                sys_id = self.ESDE_FOLDER_MAP.get(folder.name.lower())
                if not sys_id or sys_id not in SYSTEM_DEFINITIONS:
                    continue
                if norm_target and sys_id != norm_target:
                    continue
                key = os.path.normcase(str(folder.resolve()))
                fp = self._folder_fingerprint(folder)
                current_folders.append((key, folder, sys_id, fp))
                new_state[key] = {"sys_id": sys_id, **fp}

                old_fp = prev_state.get(key)
                if force or norm_target or not old_fp:
                    dirty_systems.add(sys_id)
                    media_dirty_folders.add(key)
                else:
                    if (
                        old_fp.get("folder_mtime") != fp["folder_mtime"]
                        or old_fp.get("gamelist_mtime") != fp["gamelist_mtime"]
                        or old_fp.get("media_mtime") != fp["media_mtime"]
                    ):
                        dirty_systems.add(sys_id)
                    if (
                        old_fp.get("gamelist_mtime") != fp["gamelist_mtime"]
                        or old_fp.get("media_mtime") != fp["media_mtime"]
                    ):
                        media_dirty_folders.add(key)

        # Se una cartella precedente è stata rimossa, marca il suo sistema come dirty
        if not norm_target:
            for old_key, old_val in prev_state.items():
                if old_key not in new_state:
                    old_sys = str(old_val.get("sys_id", ""))
                    if old_sys:
                        dirty_systems.add(old_sys)
        else:
            dirty_systems.add(norm_target)

        # Fast-path istantaneo: catalogo già caricato e nessuna cartella modificata!
        if not force and not norm_target and self._games and not dirty_systems:
            playable_games = [self._enrich_game(g) for g in self._games if g.get("playable")]
            return {
                "scanned_roots": [str(r) for r in roms_roots],
                "scanned_systems": 0,
                "incremental": True,
                "skipped_unchanged": True,
                "added": 0,
                "removed": 0,
                "playable_count": len(playable_games),
                "total_games": len(self._games),
                "games": playable_games,
            }

        # 1. Aggiorna/pulisce le entry esistenti SOLO per i sistemi modificati (gli altri restano intatti in RAM!)
        kept_games: List[Dict[str, Any]] = []
        for g in self._games:
            sys_id = normalize_system_id(g.get("system", ""))
            if not force and sys_id not in dirty_systems:
                kept_games.append(g)
                continue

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
                if apply_homebrew_metadata(g, lang=lang, overwrite=False):
                    changed = True
                kept_games.append(g)
            else:
                removed_count += 1
                changed = True
                continue

        self._games = kept_games

        # Indici rapidi per evitare duplicati
        existing_ids = {str(g.get("id", "")) for g in self._games}
        existing_by_path = {
            os.path.normcase(str(g["rom_path"])): g
            for g in self._games
            if g.get("rom_path")
        }
        existing_by_sys_file = {
            (normalize_system_id(g.get("system", "")), str(g.get("filename", "")).lower()): g
            for g in self._games
        }

        # 2. Scansiona SOLO le cartelle dei sistemi modificati
        for key, folder, sys_id, _fp in current_folders:
            if not force and sys_id not in dirty_systems:
                continue
            meta = SYSTEM_DEFINITIONS[sys_id]
            valid_exts = {ext.lower() for ext in meta.get("extensions", [])}

            folder_files: List[Path] = []
            for p in sorted(folder.iterdir(), key=lambda x: x.name.lower()):
                if p.is_file():
                    folder_files.append(p)
                elif p.is_dir() and p.name.lower() not in self.IGNORED_SUBDIRS and not p.name.startswith("."):
                    for sub in sorted(p.iterdir(), key=lambda x: x.name.lower()):
                        if sub.is_file():
                            folder_files.append(sub)
                        elif sub.is_dir() and sub.name.lower() not in self.IGNORED_SUBDIRS and not sub.name.startswith("."):
                            for sub2 in sorted(sub.iterdir(), key=lambda x: x.name.lower()):
                                if sub2.is_file():
                                    folder_files.append(sub2)

            should_scan_media = force or (key in media_dirty_folders)
            skraper_map = self._load_skraper_gamelist(folder) if should_scan_media else {}
            skraper_media_map = self._load_skraper_media_dir(folder) if should_scan_media else {}
            dst_media_index = self._index_media_dir(sys_id) if should_scan_media else None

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

                is_vertical = (
                    "tate" in fname_lower
                    or "vertical" in fname_lower
                    or sys_id == "nds"
                    or (sys_id == "arcade" and entry.stem.lower() in VERTICAL_ARCADE_ROMS)
                )

                def _merged_skraper(fname_key: str, stem_key: str) -> Optional[Dict[str, Any]]:
                    if not should_scan_media:
                        return None
                    xml_e = skraper_map.get(fname_key)
                    dir_e = skraper_media_map.get(stem_key)
                    if not xml_e and not dir_e:
                        return None
                    merged: Dict[str, Any] = dict(xml_e) if xml_e else {}
                    if dir_e:
                        for rk in ("boxart_file", "snap_file", "wheel_file", "video_file"):
                            if not merged.get(rk) and dir_e.get(rk):
                                merged[rk] = dir_e[rk]
                    return merged

                existing_game = existing_by_path.get(norm_path) or existing_by_sys_file.get(sys_file_key)
                if existing_game is not None:
                    if existing_game.get("rom_path") != abs_path or existing_game.get("playable") is not True:
                        existing_game["rom_path"] = abs_path
                        existing_game["playable"] = True
                        changed = True
                    if is_vertical and existing_game.get("detected_orientation") != "vertical_90":
                        existing_game["detected_orientation"] = "vertical_90"
                        existing_game["mame_rotate"] = 90
                        if existing_game.get("orientation") in (None, "", "auto", "horizontal"):
                            existing_game["orientation"] = "vertical_90"
                        changed = True
                    if should_scan_media:
                        skr_entry = _merged_skraper(fname_lower, entry.stem.lower())
                        if skr_entry and self._apply_skraper_entry(existing_game, sys_id, skr_entry, dst_media_index):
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

                orientation = "vertical_90" if is_vertical else "horizontal"
                root_parent_name = folder.parent.name

                new_game: Dict[str, Any] = {
                    "id": game_id,
                    "system": sys_id,
                    "title": self._clean_rom_title(entry.stem),
                    "filename": entry.name,
                    "rom_path": abs_path,
                    "playable": True,
                    "year": 2024,
                    "developer": "Local Collection" if str(folder).lower().startswith(r"c:\emulation") else "Homebrew / Open Source",
                    "genre": "Local ROM" if str(folder).lower().startswith(r"c:\emulation") else "Homebrew / Open Source",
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
                    "description": f"ROM rilevata in {root_parent_name}/{folder.name} ({entry.name}).",
                }
                apply_homebrew_metadata(new_game, lang=lang, overwrite=True)
                if should_scan_media:
                    skr_entry = _merged_skraper(fname_lower, entry.stem.lower())
                    if skr_entry:
                        self._apply_skraper_entry(new_game, sys_id, skr_entry, dst_media_index)
                self._games.insert(0, new_game)
                existing_ids.add(game_id)
                existing_by_path[norm_path] = new_game
                existing_by_sys_file[sys_file_key] = new_game
                added_count += 1
                changed = True

        self._save_scan_state(new_state)
        if changed:
            self._save()

        playable_games = [self._enrich_game(g) for g in self._games if g.get("playable")]
        return {
            "scanned_roots": [str(r) for r in roms_roots],
            "scanned_systems": len(dirty_systems),
            "incremental": not force,
            "skipped_unchanged": False,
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
        media_index = self._build_media_index()
        enriched = [self._enrich_game(g, media_index=media_index) for g in games]
        enriched.sort(key=lambda g: str(g.get("title", "")).lower())
        return enriched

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
