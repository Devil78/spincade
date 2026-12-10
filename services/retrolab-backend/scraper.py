"""
RetroLab OS - Motore di Scraping Reale Asincrono ad Alte Prestazioni (`scraper.py`)

Ottimizzazioni v0.3:
- `ARCADE_SHORTNAME_MAP` (115+ nomi corti MAME/FBNeo/Neo Geo -> titoli ufficiali Libretro/No-Intro)
- Strategia Index-First: carica 1 sola volta per sistema l'indice `Named_Boxarts` / `Named_Snaps`
  da GitHub Tree API con cache persistente su disco (`data/media/.libretro_index/{repo}.json`)
  e lookup in RAM (< 1 ms) senza raffiche di 404.
- Fallback diretto limitato a max 2 tentativi veloci (`timeout=4.0`) se GitHub API è rate-limited.
- Raggruppamento per sistema + concorrenza asincrona (`asyncio.Semaphore(6)`).
- Skip istantaneo dei giochi con boxart valido già su disco (salvo `force=True`).
- Salvataggio progressivo (`catalog.json` + `gamelist.xml`) ed evento WebSocket `system_completed`
  al termine di ogni sistema.
- Lock rigoroso su `start()` e `run()` per impedire scraping concorrenti.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import re
import zlib
from collections import defaultdict
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict, List, Optional, Tuple
from urllib.parse import quote

import httpx

from gamelist import GamelistManager, lookup_homebrew_metadata, normalize_system_id
from retroarch_manager import RetroArchManager

ScrapeCallback = Callable[[Dict[str, Any]], Awaitable[None]]

LIBRETRO_GITHUB_RAW_URL = "https://raw.githubusercontent.com/libretro-thumbnails"
LIBRETRO_GITHUB_API_URL = "https://api.github.com/repos/libretro-thumbnails"
LIBRETRO_BASE_URL = "https://thumbnails.libretro.com"
SCREENSCRAPER_API_URL = "https://api.screenscraper.fr/api2/jeuInfos.php"
THEGAMESDB_API_URL = "https://api.thegamesdb.net/v1/Games/ByGameName"
ARCADE_DATABASE_API_URL = "http://adb.arcadeitalia.net/service_scraper.php"

WIKIPEDIA_VG_KEYWORDS: Dict[str, str] = {
    "it": "videogioco",
    "en": "video game",
    "es": "videojuego",
    "de": "Computerspiel",
    "fr": "jeu vidéo",
}

WIKIPEDIA_VG_HINTS: Tuple[str, ...] = (
    "videogioco",
    "videogiochi",
    "video game",
    "arcade",
    "console",
    "nintendo",
    "sega",
    "playstation",
    "super nintendo",
    "snes",
    "mega drive",
    "genesis",
    "game boy",
    "atari",
    "commodore",
    "amiga",
    "neo geo",
    "snk",
    "capcom",
    "konami",
    "namco",
    "taito",
    "videojuego",
    "computerspiel",
    "videospiel",
    "jeu vidéo",
    "jeux vidéo",
    "platform",
    "sparatutto",
    "picchiaduro",
    "shooter",
    "rpg",
    "metroidvania",
    "run and gun",
    "beat 'em up",
    "avventura",
    "rom",
)

# Mappa system_id -> platform ID ufficiale TheGamesDB API v1
THEGAMESDB_PLATFORM_IDS: Dict[str, int] = {
    "arcade": 23,
    "neogeo": 24,
    "daphne": 23,
    "nes": 7,
    "snes": 6,
    "n64": 3,
    "mastersystem": 35,
    "megadrive": 18,
    "sega32x": 33,
    "segacd": 21,
    "saturn": 17,
    "dreamcast": 16,
    "pcengine": 34,
    "ps1": 10,
    "psp": 13,
    "gb": 4,
    "gbc": 41,
    "gba": 5,
    "nds": 8,
    "gamegear": 20,
    "ngp": 4922,
    "ngpc": 4923,
    "lynx": 4924,
    "wonderswan": 4925,
    "atari2600": 22,
    "c64": 40,
    "amiga": 4911,
    "msx": 4929,
    "scummvm": 1,
}

# Caratteri non ammessi nei nomi file Libretro Thumbnails -> sostituiti con '_'
LIBRETRO_SANITIZE_RE = re.compile(r'[&*/:`?"<>\\|]')
NORM_RE = re.compile(r"[^a-z0-9]+")
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
JPEG_MAGIC = b"\xff\xd8\xff"

MAX_CONCURRENT_GAMES = 6
FALLBACK_DIRECT_MAX_ATTEMPTS = 2
FALLBACK_DIRECT_TIMEOUT = 4.0

# ---------------------------------------------------------------------------
# Tabella risoluzione immediata nomi corti MAME / FBNeo / Neo Geo -> Libretro
# ---------------------------------------------------------------------------
ARCADE_SHORTNAME_MAP: Dict[str, str] = {
    # Neo Geo - Metal Slug & SNK Classics
    "mslug": "Metal Slug - Super Vehicle-001",
    "mslug2": "Metal Slug 2 - Super Vehicle-001/II",
    "mslug3": "Metal Slug 3",
    "mslug4": "Metal Slug 4",
    "mslug5": "Metal Slug 5",
    "mslugx": "Metal Slug X - Super Vehicle-001",
    "garou": "Garou - Mark of the Wolves",
    "kof94": "The King of Fighters '94",
    "kof95": "The King of Fighters '95",
    "kof96": "The King of Fighters '96",
    "kof97": "The King of Fighters '97",
    "kof98": "The King of Fighters '98 - The Slugfest",
    "kof99": "The King of Fighters '99 - Millennium Battle",
    "kof2000": "The King of Fighters 2000",
    "kof2001": "The King of Fighters 2001",
    "kof2002": "The King of Fighters 2002",
    "kof2003": "The King of Fighters 2003",
    "samsho": "Samurai Shodown",
    "samsho2": "Samurai Shodown II",
    "samsho3": "Samurai Shodown III",
    "samsho4": "Samurai Shodown IV - Amakusa's Revenge",
    "samsho5": "Samurai Shodown V",
    "wjammers": "Windjammers",
    "blazstar": "Blazing Star",
    "pulstar": "Pulstar",
    "lastblad": "The Last Blade",
    "lastbld2": "The Last Blade 2",
    "shocktro": "Shock Troopers",
    "shocktr2": "Shock Troopers - 2nd Squad",
    "turfmast": "Neo Turf Masters",
    "pbobblen": "Puzzle Bobble",
    "pbobbl2n": "Puzzle Bobble 2",
    "aof": "Art of Fighting",
    "aof2": "Art of Fighting 2",
    "aof3": "Art of Fighting 3 - The Path of the Warrior",
    "fatfury1": "Fatal Fury - King of Fighters",
    "fatfury2": "Fatal Fury 2",
    "fatfury3": "Fatal Fury 3 - Road to the Final Victory",
    "rbff1": "Real Bout Fatal Fury",
    "rbff2": "Real Bout Fatal Fury 2 - The Newcomers",
    "rbffspec": "Real Bout Fatal Fury Special",
    "sengoku": "Sengoku",
    "sengoku2": "Sengoku 2",
    "sengoku3": "Sengoku 3",
    "maglord": "Magician Lord",
    "nam1975": "NAM-1975",
    "spinmast": "Spin Master",
    "viewpoin": "Viewpoint",
    "lresort": "Last Resort",
    "twinspri": "Twinkle Star Sprites",
    "neobombe": "Neo Bomberman",
    "wakuwak7": "Waku Waku 7",
    "nitd": "Nightmare in the Dark",
    "tophuntr": "Top Hunter - Roddy & Cathy",
    "bjourney": "Blue's Journey",
    "ssideki": "Super Sidekicks",
    "ssideki2": "Super Sidekicks 2 - The World Championship",
    "ssideki3": "Super Sidekicks 3 - The Next Glory",
    "bstars": "Baseball Stars Professional",
    "bstars2": "Baseball Stars 2",
    "kizuna": "Kizuna Encounter - Super Tag Battle",
    "svc": "SNK vs. Capcom - SVC Chaos",
    "preisle2": "Prehistoric Isle 2",
    # Capcom / Fighting / Beat'em Up
    "sf2": "Street Fighter II - The World Warrior",
    "sf2ce": "Street Fighter II' - Champion Edition",
    "sf2hf": "Street Fighter II' - Hyper Fighting",
    "ssf2t": "Super Street Fighter II Turbo",
    "sfiii3": "Street Fighter III 3rd Strike - Fight for the Future",
    "sfa": "Street Fighter Alpha - Warriors' Dreams",
    "sfa2": "Street Fighter Alpha 2",
    "sfa3": "Street Fighter Alpha 3",
    "mvsc": "Marvel vs. Capcom - Clash of Super Heroes",
    "xmvsf": "X-Men vs. Street Fighter",
    "mshvsf": "Marvel Super Heroes vs. Street Fighter",
    "vsav": "Vampire Savior - The Lord of Vampire",
    "ffight": "Final Fight",
    "dino": "Cadillacs and Dinosaurs",
    "punisher": "The Punisher",
    "captcomm": "Captain Commando",
    "avsp": "Alien vs. Predator",
    "ddtod": "Dungeons & Dragons - Tower of Doom",
    "ddsom": "Dungeons & Dragons - Shadow over Mystara",
    "knights": "Knights of the Round",
    "kod": "The King of Dragons",
    "wof": "Warriors of Fate",
    "ghouls": "Ghouls'n Ghosts",
    "gng": "Ghosts'n Goblins",
    "strider": "Strider",
    "1942": "1942",
    "1943": "1943 - The Battle of Midway",
    "1944": "1944 - The Loop Master",
    # Shmups (Cave / Toaplan / Irem / Konami / Treasure / Seibu)
    "ddonpach": "DoDonPachi",
    "donpachi": "DonPachi",
    "esprade": "ESP Ra.De.",
    "ketsui": "Ketsui - Kizuna Jigoku Tachi",
    "progear": "Progear",
    "guwange": "Guwange",
    "bgaregga": "Battle Garegga",
    "ikaruga": "Ikaruga",
    "raiden": "Raiden",
    "rshark": "R-Shark",
    "rtype": "R-Type",
    "rtype2": "R-Type II",
    "rtypeleo": "R-Type Leo",
    "gradius": "Gradius",
    "s1945": "Strikers 1945",
    "s1945ii": "Strikers 1945 II",
    "gunbird": "Gunbird",
    "gunbird2": "Gunbird 2",
    "tengai": "Tengai",
    "truxton": "Truxton",
    "batsugun": "Batsugun",
    # Golden Age / Classic Arcade / Platform / Action / Sega / Konami / Namco
    "galaga": "Galaga",
    "galaxian": "Galaxian",
    "pacman": "Pac-Man",
    "mspacman": "Ms. Pac-Man",
    "digdug": "Dig Dug",
    "arkanoid": "Arkanoid",
    "tempest": "Tempest",
    "bublbobl": "Bubble Bobble",
    "pang": "Pang",
    "spang": "Super Pang",
    "outrun": "Out Run",
    "hangon": "Hang-On",
    "shangon": "Super Hang-On",
    "cadash": "Cadash",
    "dkong": "Donkey Kong",
    "dkongjr": "Donkey Kong Junior",
    "frogger": "Frogger",
    "joust": "Joust",
    "defender": "Defender",
    "robotron": "Robotron 2084",
    "contra": "Contra",
    "shinobi": "Shinobi",
    "altbeast": "Altered Beast",
    "goldnaxe": "Golden Axe",
    "sor": "Streets of Rage",
    "snowbros": "Snow Bros. - Nick & Tom",
    "toki": "Toki",
    "tumblep": "Tumble Pop",
    "wbml": "Wonder Boy in Monster Land",
    "tmnt": "Teenage Mutant Ninja Turtles",
    "tmnt2": "Teenage Mutant Ninja Turtles - Turtles in Time",
    "simpsons": "The Simpsons",
    "ssriders": "Sunset Riders",
    "mk": "Mortal Kombat",
    "mk2": "Mortal Kombat II",
    "mk3": "Mortal Kombat 3",
    "umk3": "Ultimate Mortal Kombat 3",
    "nbajam": "NBA Jam",
    "gauntlet": "Gauntlet",
    "centiped": "Centipede",
    "qbert": "Q*bert",
    "btime": "Burger Time",
    "ddragon": "Double Dragon",
    "ddragon2": "Double Dragon II - The Revenge",
}

# Mappa completa dei 29 sistemi RetroLab OS -> cartelle ufficiali su thumbnails.libretro.com
# Ogni voce è una lista ordinata per priorità (con fallback dove utile).
LIBRETRO_SYSTEM_MAP: Dict[str, List[str]] = {
    "arcade": ["FBNeo - Arcade Games", "MAME"],
    "neogeo": ["SNK - Neo Geo", "FBNeo - Arcade Games", "MAME"],
    "daphne": ["Daphne", "MAME"],
    "nes": ["Nintendo - Nintendo Entertainment System"],
    "snes": ["Nintendo - Super Nintendo Entertainment System"],
    "n64": ["Nintendo - Nintendo 64"],
    "mastersystem": ["Sega - Master System - Mark III"],
    "megadrive": ["Sega - Mega Drive - Genesis"],
    "sega32x": ["Sega - 32X"],
    "segacd": ["Sega - Mega-CD - Sega CD"],
    "saturn": ["Sega - Saturn"],
    "dreamcast": ["Sega - Dreamcast"],
    "pcengine": ["NEC - PC Engine - TurboGrafx 16"],
    "ps1": ["Sony - PlayStation"],
    "psp": ["Sony - PlayStation Portable"],
    "gb": ["Nintendo - Game Boy"],
    "gbc": ["Nintendo - Game Boy Color"],
    "gba": ["Nintendo - Game Boy Advance"],
    "nds": ["Nintendo - Nintendo DS"],
    "gamegear": ["Sega - Game Gear"],
    "ngp": ["SNK - Neo Geo Pocket"],
    "ngpc": ["SNK - Neo Geo Pocket Color"],
    "lynx": ["Atari - Lynx"],
    "wonderswan": ["Bandai - WonderSwan Color", "Bandai - WonderSwan"],
    "atari2600": ["Atari - 2600"],
    "c64": ["Commodore - 64"],
    "amiga": ["Commodore - Amiga"],
    "msx": ["Microsoft - MSX2", "Microsoft - MSX"],
    "scummvm": ["ScummVM"],
}

# Mappa system_id -> systemeid ufficiale ScreenScraper.fr
SCREENSCRAPER_SYSTEM_IDS: Dict[str, int] = {
    "arcade": 75,
    "neogeo": 142,
    "daphne": 49,
    "nes": 3,
    "snes": 4,
    "n64": 14,
    "mastersystem": 2,
    "megadrive": 1,
    "sega32x": 19,
    "segacd": 20,
    "saturn": 22,
    "dreamcast": 23,
    "pcengine": 31,
    "ps1": 57,
    "psp": 61,
    "gb": 9,
    "gbc": 10,
    "gba": 12,
    "nds": 15,
    "gamegear": 21,
    "ngp": 25,
    "ngpc": 82,
    "lynx": 28,
    "wonderswan": 46,
    "atari2600": 26,
    "c64": 66,
    "amiga": 64,
    "msx": 113,
    "scummvm": 123,
}

REGION_SUFFIXES: Tuple[str, ...] = (
    "",
    " (USA)",
    " (World)",
    " (Europe)",
    " (Japan, USA)",
    " (Japan, USA) (En,Ja)",
    " (USA, Europe)",
    " (Europe) (En,Fr,De)",
    " (Japan)",
)

MAX_HASH_FILE_BYTES = 100 * 1024 * 1024  # 100 MB cap for on-the-fly CRC32/MD5


def sanitize_libretro_name(name: str) -> str:
    """Applica la sanitizzazione ufficiale Libretro Thumbnails (`&*/:`?\"<>\\|` -> `_`)."""
    cleaned = LIBRETRO_SANITIZE_RE.sub("_", str(name or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _normalize_for_match(text: str) -> str:
    """Normalizza una stringa per lookup istantaneo in RAM (lowercase alfanumerico)."""
    return NORM_RE.sub(" ", str(text or "").lower()).strip()


def resolve_arcade_shortname(title: str, filename: str = "") -> Optional[str]:
    """
    Risolve immediatamente un nome corto MAME/FBNeo/Neo Geo (es. `mslug2.zip` o `Mslug2`)
    nel titolo ufficiale Libretro/No-Intro tramite `ARCADE_SHORTNAME_MAP`.
    """
    stem = Path(str(filename or "")).stem.strip().lower()
    if stem:
        if stem in ARCADE_SHORTNAME_MAP:
            return ARCADE_SHORTNAME_MAP[stem]
        compact_stem = re.sub(r"[^a-z0-9]+", "", stem)
        if compact_stem in ARCADE_SHORTNAME_MAP:
            return ARCADE_SHORTNAME_MAP[compact_stem]

    raw_title = str(title or "").strip().lower()
    if raw_title:
        no_space = raw_title.replace(" ", "")
        if no_space in ARCADE_SHORTNAME_MAP:
            return ARCADE_SHORTNAME_MAP[no_space]
        compact_title = re.sub(r"[^a-z0-9]+", "", raw_title)
        if compact_title in ARCADE_SHORTNAME_MAP:
            return ARCADE_SHORTNAME_MAP[compact_title]

    return None


def _capitalize_minor_words(title: str) -> str:
    """Genera variante con articoli/preposizioni capitalizzati (es. 'Sonic The Hedgehog 2')."""
    return " ".join(w[0].upper() + w[1:] if w else w for w in title.split(" "))


def build_libretro_candidates(title: str, filename: str = "") -> List[str]:
    """
    Genera una lista ordinata e deduplicata di nomi candidati per Libretro Thumbnails
    a partire dal titolo e dal nome file ROM, risolvendo prima `ARCADE_SHORTNAME_MAP`.
    """
    raw_title = str(title or "").strip()
    stem = Path(str(filename or "")).stem.strip()
    resolved_arcade = resolve_arcade_shortname(raw_title, filename)

    base_titles: List[str] = []

    def _add_base(val: str) -> None:
        s = sanitize_libretro_name(val)
        if s and s not in base_titles:
            base_titles.append(s)

    # Priorità 0: titolo ufficiale risolto da ARCADE_SHORTNAME_MAP (es. mslug2 -> Metal Slug 2 - Super Vehicle-001_II)
    if resolved_arcade:
        _add_base(resolved_arcade)
        if " - " in resolved_arcade:
            _add_base(resolved_arcade.split(" - ", 1)[0].strip())

    if raw_title:
        _add_base(raw_title)
        if ":" in raw_title:
            _add_base(raw_title.replace(": ", " - ").replace(":", " - "))
        # Rimuovi eventuale suffisso tra parentesi inserito manualmente (es. "Bubble Bobble (C64)")
        stripped = re.sub(r"\s*\([^)]*\)\s*$", "", raw_title).strip()
        if stripped and stripped != raw_title:
            _add_base(stripped)
            if ":" in stripped:
                _add_base(stripped.replace(": ", " - ").replace(":", " - "))
        # Variante con parole brevi capitalizzate (No-Intro spesso usa "The", "Of", ecc.)
        cap = _capitalize_minor_words(raw_title)
        if cap != raw_title:
            _add_base(cap)
            if ":" in cap:
                _add_base(cap.replace(": ", " - ").replace(":", " - "))

    candidates: List[str] = []
    seen = set()

    def _add_cand(val: str) -> None:
        if val and val not in seen:
            seen.add(val)
            candidates.append(val)

    # Priorità 1: varianti del titolo con suffissi regionali No-Intro / Redump / Libretro
    for base in base_titles:
        for suffix in REGION_SUFFIXES:
            _add_cand(f"{base}{suffix}")

    # Priorità 2: nome stem del file ROM così com'è e pulito
    if stem:
        _add_cand(sanitize_libretro_name(stem))
        cleaned_stem = re.sub(r"[_\-]+", " ", stem).strip()
        if cleaned_stem and cleaned_stem != stem:
            _add_cand(sanitize_libretro_name(cleaned_stem))

    return candidates


def _is_valid_image_bytes(data: bytes, content_type: str = "") -> bool:
    """Verifica che il payload scaricato sia realmente un'immagine PNG/JPEG valida."""
    if not data or len(data) < 128:
        return False
    if data.startswith(PNG_MAGIC) or data.startswith(JPEG_MAGIC):
        return True
    ct = (content_type or "").lower()
    return ct.startswith("image/") and len(data) >= 512


def _is_valid_image_file(path: Path) -> bool:
    """Verifica rapidamente su disco che un file immagine esista e abbia header PNG/JPEG valido."""
    try:
        if not path.is_file():
            return False
        if path.stat().st_size < 128:
            return False
        with path.open("rb") as fh:
            head = fh.read(12)
        return head.startswith(PNG_MAGIC) or head.startswith(JPEG_MAGIC)
    except OSError:
        return False


def _compute_rom_hashes(rom_path: Path) -> Optional[Tuple[str, str, int]]:
    """Calcola (CRC32_HEX, MD5_HEX, size_bytes) di un file ROM locale su disco."""
    try:
        size = rom_path.stat().st_size
        if size <= 0 or size > MAX_HASH_FILE_BYTES:
            return None
        crc = 0
        md5 = hashlib.md5()
        with rom_path.open("rb") as fh:
            while True:
                chunk = fh.read(65536)
                if not chunk:
                    break
                crc = zlib.crc32(chunk, crc)
                md5.update(chunk)
        return (f"{crc & 0xFFFFFFFF:08X}", md5.hexdigest().upper(), size)
    except OSError:
        return None


def _is_placeholder_description(desc: str) -> bool:
    """Restituisce True se la descrizione è assente o ancora un testo segnaposto."""
    s = str(desc or "").strip()
    if not s or len(s) < 12:
        return True
    low = s.lower()
    return (
        low.startswith("rom rilevata in ")
        or low.startswith("rom caricata (")
        or low in ("n/a", "none", "da identificare")
    )


def _is_placeholder_developer(dev: str) -> bool:
    """Restituisce True se lo sviluppatore è assente o segnaposto generico."""
    s = str(dev or "").strip().lower()
    return s in (
        "",
        "local collection",
        "homebrew / open source",
        "da identificare (scraper)",
        "unknown",
        "n/a",
    )


def _clean_search_title(title: str, filename: str = "") -> str:
    """Pulisce il titolo da tag regionali/versione `(USA)`, `[!]`, `(Rev 1)` per ricerche API/Wikipedia."""
    resolved = resolve_arcade_shortname(title, filename)
    raw = resolved or str(title or "").strip()
    if not raw and filename:
        raw = re.sub(r"[_\-]+", " ", Path(filename).stem).strip()
    cleaned = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or raw


def _clean_adb_title(raw_title: str) -> str:
    """Pulisce il titolo MAME di Arcade Database Italia rimuovendo codici set finali es. `(NGM-2410)`."""
    t = str(raw_title or "").strip()
    if not t:
        return ""
    cleaned = re.sub(r"(?:\s*\([^)]*\))+\s*$", "", t).strip()
    return cleaned or t


def _format_synopsis(text: str, max_chars: int = 320, max_sentences: int = 2) -> str:
    """Formatta una sinossi pulita (max ~320 caratteri, fino a 2 frasi ben formate)."""
    raw = re.sub(r"\s+", " ", str(text or "")).strip()
    if not raw:
        return ""

    # Suddivide in frasi rispettando punteggiatura finale
    parts = re.split(r"(?<=[.!?])\s+", raw)
    selected: List[str] = []
    total_len = 0
    for sentence in parts:
        sent = sentence.strip()
        if not sent:
            continue
        projected = total_len + (1 if selected else 0) + len(sent)
        if selected and (len(selected) >= max_sentences or projected > max_chars):
            break
        selected.append(sent)
        total_len = projected
        if len(selected) >= max_sentences:
            break

    out = " ".join(selected).strip()
    if len(out) > max_chars:
        cut = out[: max_chars - 1].rsplit(" ", 1)[0].rstrip(" ,;:-")
        out = (cut or out[: max_chars - 1]).rstrip() + "…"
    return out


def _clean_adb_history(history: str) -> str:
    """Pulisce il campo `history` di Arcade Database Italia da intestazioni tecniche MAME."""
    raw = str(history or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if not raw:
        return ""

    # Taglia eventuali sezioni tecniche MAME ("- TECHNICAL -", "- TRIVIA -", "- TIPS AND TRICKS -", ecc.)
    raw = re.split(r"\n\s*-\s*[A-Z0-9\s]{3,}\s*-\s*\n", raw, maxsplit=1)[0]

    paragraphs: List[str] = []
    for block in re.split(r"\n\s*\n", raw):
        line = re.sub(r"\s+", " ", block).strip()
        if not line:
            continue
        # Salta la classica prima riga header tipo "Metal Slug 2 (c) 1998 SNK."
        if re.search(r"\(c\)\s*\d{4}", line, re.IGNORECASE) and len(line) < 95:
            continue
        paragraphs.append(line)

    candidate = " ".join(paragraphs) if paragraphs else re.sub(r"\s+", " ", raw).strip()
    return _format_synopsis(candidate, max_chars=340, max_sentences=2)


def _looks_like_video_game_summary(data: Dict[str, Any], clean_title: str) -> bool:
    """Verifica che il summary REST di Wikipedia riguardi effettivamente un videogioco."""
    if not isinstance(data, dict):
        return False
    if str(data.get("type", "")).lower() == "disambiguation":
        return False
    extract = str(data.get("extract", "")).strip()
    if len(extract) < 35:
        return False
    desc = str(data.get("description", "")).lower()
    combined = f"{desc} {extract[:280].lower()}"
    return any(hint in combined for hint in WIKIPEDIA_VG_HINTS)


class _FastRepoIndex:
    """Indice in RAM pre-normalizzato per lookup < 1 ms di Named_Boxarts / Named_Snaps."""

    __slots__ = ("raw", "exact", "entries")

    def __init__(self, raw_index: Dict[str, List[str]]) -> None:
        self.raw = raw_index
        self.exact: Dict[str, Dict[str, str]] = {}
        self.entries: Dict[str, List[Tuple[str, str]]] = {}

        for kind in ("Named_Boxarts", "Named_Snaps"):
            names = raw_index.get(kind, [])
            exact_map: Dict[str, str] = {}
            norm_list: List[Tuple[str, str]] = []
            for n in names:
                norm_n = _normalize_for_match(n)
                if not norm_n:
                    continue
                norm_list.append((norm_n, n))
                if norm_n not in exact_map or len(n) < len(exact_map[norm_n]):
                    exact_map[norm_n] = n
            self.exact[kind] = exact_map
            self.entries[kind] = norm_list

    def has_data(self, kind: str) -> bool:
        return bool(self.entries.get(kind))

    def find(self, queries: List[str], kind: str) -> Optional[str]:
        """Ricerca istantanea in RAM (< 1 ms): exact O(1) -> prefix -> substring."""
        exact_map = self.exact.get(kind)
        entries = self.entries.get(kind)
        if not exact_map or not entries:
            return None

        norm_queries: List[str] = []
        seen_q = set()
        for q in queries:
            nq = _normalize_for_match(q)
            if nq and nq not in seen_q:
                seen_q.add(nq)
                norm_queries.append(nq)

        # 1. Match esatto O(1)
        for nq in norm_queries:
            hit = exact_map.get(nq)
            if hit is not None:
                return hit

        # 2. Match per prefisso (es. "metal slug 2" -> "Metal Slug 2 - Super Vehicle-001_II (NGM-2410)")
        for nq in norm_queries:
            prefix = nq + " "
            best_prefix: Optional[str] = None
            for norm_n, orig_n in entries:
                if norm_n.startswith(prefix):
                    if best_prefix is None or len(orig_n) < len(best_prefix):
                        best_prefix = orig_n
            if best_prefix is not None:
                return best_prefix

        # 3. Match per sottostringa (solo per query sufficientemente specifiche)
        for nq in norm_queries:
            if len(nq) < 4:
                continue
            best_sub: Optional[str] = None
            for norm_n, orig_n in entries:
                if nq in norm_n:
                    if best_sub is None or len(orig_n) < len(best_sub):
                        best_sub = orig_n
            if best_sub is not None:
                return best_sub

        return None


class RealScraperEngine:
    """Motore di scraping reale asincrono con strategia Index-First + concorrenza per sistema."""

    def __init__(
        self,
        data_dir: Path,
        gamelist: GamelistManager,
        retroarch: RetroArchManager,
    ) -> None:
        self.data_dir = data_dir
        self.media_dir = self.data_dir / "media"
        self.media_dir.mkdir(parents=True, exist_ok=True)
        self._index_dir = self.media_dir / ".libretro_index"
        self._index_dir.mkdir(parents=True, exist_ok=True)

        self._index_cache: Dict[str, _FastRepoIndex] = {}
        self._index_locks: Dict[str, asyncio.Lock] = {}
        self.gamelist = gamelist
        self.retroarch = retroarch

        self._lock = asyncio.Lock()
        self._running = False
        self._active_task: Optional[asyncio.Task[Any]] = None
        self.scrape_state: Dict[str, Any] = {
            "type": "scrape_progress",
            "percent": 0,
            "current_game": "",
            "found_boxarts": 0,
            "found_snaps": 0,
            "source": "Libretro Thumbnails",
            "status": "idle",
        }

    @property
    def running(self) -> bool:
        return self._running or self._lock.locked()

    @property
    def is_running(self) -> bool:
        return self.running

    def start(
        self,
        on_progress: Optional[ScrapeCallback] = None,
        game_ids: Optional[List[str]] = None,
        force: bool = False,
    ) -> bool:
        """
        Avvia lo scraping in background con protezione rigorosa anti-concorrenza.
        Restituisce False se uno scraping è già in corso.
        """
        if self.running:
            return False
        self._running = True
        self._active_task = asyncio.create_task(
            self.run(on_progress=on_progress, game_ids=game_ids, force=force)
        )
        return True

    async def _download_image(
        self,
        client: httpx.AsyncClient,
        url: str,
        timeout: Optional[float] = None,
    ) -> Optional[bytes]:
        """Scarica un'immagine remota restituendo i byte solo se valida (HTTP 200 + PNG/JPG)."""
        try:
            kwargs: Dict[str, Any] = {}
            if timeout is not None:
                kwargs["timeout"] = timeout
            resp = await client.get(url, **kwargs)
            if resp.status_code != 200:
                return None
            ct = resp.headers.get("content-type", "")
            if _is_valid_image_bytes(resp.content, ct):
                return resp.content
        except Exception:
            return None
        return None

    @staticmethod
    def _libretro_repo_name(sys_folder: str) -> str:
        """Converte il nome cartella Libretro nel nome repository GitHub (` ` -> `_`)."""
        return sys_folder.replace(" ", "_")

    def _build_libretro_urls(self, sys_folder: str, kind: str, cand: str) -> List[str]:
        """Genera URL primario (GitHub official libretro-thumbnails) + fallback thumbnails.libretro.com."""
        repo = self._libretro_repo_name(sys_folder)
        enc_cand = quote(cand, safe="")
        enc_sys = quote(sys_folder, safe="")
        return [
            f"{LIBRETRO_GITHUB_RAW_URL}/{repo}/master/{kind}/{enc_cand}.png",
            f"{LIBRETRO_BASE_URL}/{enc_sys}/{kind}/{enc_cand}.png",
        ]

    async def _download_libretro_candidate(
        self,
        client: httpx.AsyncClient,
        sys_folder: str,
        kind: str,
        cand: str,
        timeout: Optional[float] = None,
    ) -> Optional[bytes]:
        """Tenta il download da GitHub libretro-thumbnails (primario) con fallback su thumbnails.libretro.com."""
        for url in self._build_libretro_urls(sys_folder, kind, cand):
            data = await self._download_image(client, url, timeout=timeout)
            if data is not None:
                return data
        return None

    async def _get_libretro_index(
        self,
        client: httpx.AsyncClient,
        sys_folder: str,
    ) -> _FastRepoIndex:
        """
        Carica UNA SOLA VOLTA per sistema (con cache persistente su disco
        `data/media/.libretro_index/{repo}.json` e cache RAM pre-normalizzata)
        l'elenco dei file `Named_Boxarts` e `Named_Snaps` dalla GitHub Tree API.
        """
        repo = self._libretro_repo_name(sys_folder)
        if repo in self._index_cache:
            return self._index_cache[repo]

        lock = self._index_locks.setdefault(repo, asyncio.Lock())
        async with lock:
            if repo in self._index_cache:
                return self._index_cache[repo]

            cache_file = self._index_dir / f"{repo}.json"
            if cache_file.is_file():
                try:
                    loaded = json.loads(cache_file.read_text(encoding="utf-8"))
                    if isinstance(loaded, dict) and (
                        loaded.get("Named_Boxarts") or loaded.get("Named_Snaps")
                    ):
                        fast_idx = _FastRepoIndex(loaded)
                        self._index_cache[repo] = fast_idx
                        return fast_idx
                except Exception:
                    pass

            raw_index: Dict[str, List[str]] = {"Named_Boxarts": [], "Named_Snaps": []}
            try:
                url = f"{LIBRETRO_GITHUB_API_URL}/{repo}/git/trees/master?recursive=1"
                resp = await client.get(url, timeout=10.0)
                if resp.status_code == 200:
                    tree = resp.json().get("tree", [])
                    for node in tree:
                        p = str(node.get("path", ""))
                        if p.startswith("Named_Boxarts/") and p.endswith(".png"):
                            raw_index["Named_Boxarts"].append(p[len("Named_Boxarts/") : -4])
                        elif p.startswith("Named_Snaps/") and p.endswith(".png"):
                            raw_index["Named_Snaps"].append(p[len("Named_Snaps/") : -4])
                    if raw_index["Named_Boxarts"] or raw_index["Named_Snaps"]:
                        cache_file.write_text(
                            json.dumps(raw_index, ensure_ascii=False),
                            encoding="utf-8",
                        )
            except Exception:
                pass

            fast_idx = _FastRepoIndex(raw_index)
            self._index_cache[repo] = fast_idx
            return fast_idx

    async def _preload_system_indexes(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
    ) -> None:
        """
        Pre-carica l'indice Libretro del repository primario del sistema (es. `SNK - Neo Geo`
        per `neogeo`, `FBNeo - Arcade Games` per `arcade`). I repo di fallback (es. `MAME`)
        vengono caricati on-demand solo se un gioco non viene trovato nel repo primario.
        """
        libretro_systems = LIBRETRO_SYSTEM_MAP.get(sys_id, [])
        if not libretro_systems:
            return
        await self._get_libretro_index(client, libretro_systems[0])

    @staticmethod
    def _build_index_queries(title: str, filename: str = "") -> List[str]:
        """Costruisce la lista prioritaria di query per il lookup in RAM nell'indice Libretro."""
        queries: List[str] = []
        raw_title = str(title or "").strip()
        stem = Path(str(filename or "")).stem.strip()
        resolved = resolve_arcade_shortname(raw_title, filename)

        def _add(val: str) -> None:
            v = str(val or "").strip()
            if v and v not in queries:
                queries.append(v)

        if resolved:
            _add(sanitize_libretro_name(resolved))
            _add(resolved)
            if " - " in resolved:
                _add(resolved.split(" - ", 1)[0].strip())

        if raw_title:
            _add(sanitize_libretro_name(raw_title))
            stripped = re.sub(r"\s*\([^)]*\)\s*$", "", raw_title).strip()
            if stripped and stripped != raw_title:
                _add(sanitize_libretro_name(stripped))
            if ":" in raw_title:
                _add(raw_title.replace(": ", " - ").replace(":", " - "))

        if stem:
            _add(stem)
            cleaned_stem = re.sub(r"[_\-]+", " ", stem).strip()
            if cleaned_stem and cleaned_stem != stem:
                _add(cleaned_stem)

        return queries

    async def _try_libretro_for_game(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
        game: Dict[str, Any],
        need_boxart: bool = True,
        need_snap: bool = True,
    ) -> Tuple[Optional[bytes], Optional[bytes], str]:
        """
        Strategia Index-First ad alte prestazioni:
        1. Cerca istantaneamente (< 1 ms) nell'indice Libretro pre-caricato in RAM.
           Se trova il match, scarica subito il PNG esatto (1 singola richiesta HTTP!).
        2. Solo se l'indice GitHub non è disponibile (es. rate-limit), esegue max 2 tentativi
           diretti veloci con `timeout=4.0`.
        """
        libretro_systems = LIBRETRO_SYSTEM_MAP.get(sys_id, [])
        if not libretro_systems:
            return None, None, ""

        title = str(game.get("title", ""))
        filename = str(game.get("filename", ""))
        queries = self._build_index_queries(title, filename)
        direct_candidates: Optional[List[str]] = None

        boxart_bytes: Optional[bytes] = None
        snap_bytes: Optional[bytes] = None
        winning_sys_folder: Optional[str] = None
        winning_cand: Optional[str] = None

        # Caricamento lazy degli indici (instant se già in cache RAM/disco)
        indexes: Dict[str, _FastRepoIndex] = {}

        async def _get_idx(folder: str) -> _FastRepoIndex:
            if folder not in indexes:
                indexes[folder] = await self._get_libretro_index(client, folder)
            return indexes[folder]

        # 1. Ricerca Boxart (Index-First -> Fallback diretto max 2 tentativi se indice assente)
        if need_boxart:
            for sys_folder in libretro_systems:
                idx = await _get_idx(sys_folder)
                if idx.has_data("Named_Boxarts"):
                    matched = idx.find(queries, "Named_Boxarts")
                    if matched:
                        data = await self._download_libretro_candidate(
                            client, sys_folder, "Named_Boxarts", matched
                        )
                        if data is not None:
                            boxart_bytes = data
                            winning_sys_folder = sys_folder
                            winning_cand = matched
                            break
                else:
                    # Indice GitHub non disponibile (es. rate-limit): max 2 tentativi veloci
                    if direct_candidates is None:
                        direct_candidates = build_libretro_candidates(title, filename)
                    for cand in direct_candidates[:FALLBACK_DIRECT_MAX_ATTEMPTS]:
                        data = await self._download_libretro_candidate(
                            client,
                            sys_folder,
                            "Named_Boxarts",
                            cand,
                            timeout=FALLBACK_DIRECT_TIMEOUT,
                        )
                        if data is not None:
                            boxart_bytes = data
                            winning_sys_folder = sys_folder
                            winning_cand = cand
                            break
                    if boxart_bytes is not None:
                        break

        # 2. Ricerca Snap (prova subito lo stesso candidato vincente, poi Index-First)
        if need_snap:
            if winning_sys_folder and winning_cand:
                win_idx = await _get_idx(winning_sys_folder)
                # Se l'indice snap è disponibile verifica in RAM prima di fare una GET inutile
                if not win_idx.has_data("Named_Snaps") or (
                    _normalize_for_match(winning_cand) in win_idx.exact.get("Named_Snaps", {})
                ):
                    snap_bytes = await self._download_libretro_candidate(
                        client, winning_sys_folder, "Named_Snaps", winning_cand
                    )

            if snap_bytes is None:
                for sys_folder in libretro_systems:
                    idx = await _get_idx(sys_folder)
                    if idx.has_data("Named_Snaps"):
                        matched = idx.find(queries, "Named_Snaps")
                        if matched and not (sys_folder == winning_sys_folder and matched == winning_cand):
                            data = await self._download_libretro_candidate(
                                client, sys_folder, "Named_Snaps", matched
                            )
                            if data is not None:
                                snap_bytes = data
                                break
                    else:
                        if direct_candidates is None:
                            direct_candidates = build_libretro_candidates(title, filename)
                        for cand in direct_candidates[:FALLBACK_DIRECT_MAX_ATTEMPTS]:
                            if sys_folder == winning_sys_folder and cand == winning_cand:
                                continue
                            data = await self._download_libretro_candidate(
                                client,
                                sys_folder,
                                "Named_Snaps",
                                cand,
                                timeout=FALLBACK_DIRECT_TIMEOUT,
                            )
                            if data is not None:
                                snap_bytes = data
                                break
                        if snap_bytes is not None:
                            break

        source = "Libretro Thumbnails" if (boxart_bytes or snap_bytes) else ""
        return boxart_bytes, snap_bytes, source

    async def _try_screenscraper_for_game(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
        game: Dict[str, Any],
        ss_user: str,
        ss_pass: str,
        lang: str = "it",
    ) -> Dict[str, Any]:
        """
        Fonte 2 (opzionale): interroga ScreenScraper.fr `jeuInfos.php` con credenziali utente
        e lingua configurata (`it`, `en`, `es`, `de`, `fr`).
        """
        result: Dict[str, Any] = {
            "ok": False,
            "boxart": None,
            "snap": None,
            "metadata": {},
        }
        if not ss_user or not ss_pass:
            return result

        norm_lang = str(lang or "it").strip().lower()
        lang_priority: List[str] = []
        for lcode in (norm_lang, "en", "it"):
            if lcode not in lang_priority:
                lang_priority.append(lcode)

        params: Dict[str, Any] = {
            "ssid": ss_user,
            "sspassword": ss_pass,
            "softname": "RetroLabOS",
            "output": "json",
            "romtype": "rom",
            "romnom": str(game.get("filename") or game.get("title") or ""),
            "langue": norm_lang,
        }
        ss_sys_id = SCREENSCRAPER_SYSTEM_IDS.get(sys_id)
        if ss_sys_id is not None:
            params["systemeid"] = str(ss_sys_id)

        rom_path_str = str(game.get("rom_path", "")).strip()
        if rom_path_str:
            rom_file = Path(rom_path_str)
            if rom_file.is_file():
                hashes = await asyncio.to_thread(_compute_rom_hashes, rom_file)
                if hashes is not None:
                    crc_hex, md5_hex, size_bytes = hashes
                    params["crc"] = crc_hex
                    params["md5"] = md5_hex
                    params["romtaille"] = str(size_bytes)

        try:
            resp = await client.get(SCREENSCRAPER_API_URL, params=params, timeout=6.0)
            if resp.status_code != 200:
                return result
            payload = resp.json()
        except Exception:
            return result

        jeu = payload.get("response", {}).get("jeu")
        if not isinstance(jeu, dict):
            return result

        meta: Dict[str, Any] = {}

        # Titolo (preferenza regione europea/world/usa)
        noms = jeu.get("noms") or []
        if isinstance(noms, list):
            for reg in ("eu", "wor", "us", "ss", "jp"):
                ntxt = next(
                    (
                        n.get("text")
                        for n in noms
                        if isinstance(n, dict) and n.get("region") == reg and n.get("text")
                    ),
                    None,
                )
                if ntxt:
                    meta["title"] = str(ntxt).strip()
                    break

        # Sinossi (preferenza lingua corrente -> EN -> IT)
        synopses = jeu.get("synopsis") or []
        if isinstance(synopses, list):
            for lcode in lang_priority:
                match = next(
                    (
                        s.get("text")
                        for s in synopses
                        if isinstance(s, dict) and s.get("langue") == lcode and s.get("text")
                    ),
                    None,
                )
                if match:
                    meta["description"] = _format_synopsis(str(match), max_chars=360, max_sentences=3)
                    break

        # Anno di uscita
        dates = jeu.get("dates") or []
        if isinstance(dates, list):
            for d in dates:
                if isinstance(d, dict) and d.get("text"):
                    m = re.match(r"^(\d{4})", str(d["text"]).strip())
                    if m:
                        meta["year"] = int(m.group(1))
                        break

        # Sviluppatore
        dev = jeu.get("developpeur")
        if isinstance(dev, dict) and dev.get("text"):
            meta["developer"] = str(dev["text"]).strip()

        # Giocatori
        joueurs = jeu.get("joueurs")
        if isinstance(joueurs, dict) and joueurs.get("text"):
            meta["players"] = str(joueurs["text"]).strip()

        # Genere (preferenza lingua corrente -> EN -> IT)
        genres = jeu.get("genres") or []
        if isinstance(genres, list) and genres:
            first_genre = genres[0]
            if isinstance(first_genre, dict):
                noms_g = first_genre.get("noms") or []
                if isinstance(noms_g, list):
                    for lcode in lang_priority:
                        gtxt = next(
                            (
                                n.get("text")
                                for n in noms_g
                                if isinstance(n, dict) and n.get("langue") == lcode and n.get("text")
                            ),
                            None,
                        )
                        if gtxt:
                            meta["genre"] = str(gtxt).strip()
                            break

        # Rating (ScreenScraper usa scala 0..20)
        note = jeu.get("note")
        if isinstance(note, dict) and note.get("text"):
            try:
                val = float(note["text"])
                meta["rating"] = round(max(0.0, min(1.0, val / 20.0)), 2)
            except ValueError:
                pass

        # Media (box-2D e ss)
        boxart_url: Optional[str] = None
        snap_url: Optional[str] = None
        medias = jeu.get("medias") or []
        if isinstance(medias, list):
            for m_item in medias:
                if not isinstance(m_item, dict):
                    continue
                mtype = str(m_item.get("type", "")).lower()
                murl = str(m_item.get("url", "")).strip()
                if not murl:
                    continue
                if mtype == "box-2d" and not boxart_url:
                    boxart_url = murl
                elif mtype in ("ss", "sstitle") and not snap_url:
                    snap_url = murl

        if boxart_url:
            result["boxart"] = await self._download_image(client, boxart_url)
        if snap_url:
            result["snap"] = await self._download_image(client, snap_url)

        result["metadata"] = meta
        result["ok"] = bool(meta or result["boxart"] or result["snap"])
        return result

    async def _try_thegamesdb_for_game(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
        game: Dict[str, Any],
        api_key: str,
    ) -> Dict[str, Any]:
        """
        Fonte 3 (opzionale): interroga TheGamesDB API v1 (`ByGameName`)
        per `overview`, `release_date`, `players`, `boxart`.
        """
        result: Dict[str, Any] = {
            "ok": False,
            "boxart": None,
            "metadata": {},
        }
        if not api_key:
            return result

        query_name = _clean_search_title(str(game.get("title", "")), str(game.get("filename", "")))
        if not query_name:
            return result

        params: Dict[str, Any] = {
            "apikey": api_key,
            "name": query_name,
            "fields": "players,publishers,genres,overview,rating",
            "include": "boxart",
        }
        plat_id = THEGAMESDB_PLATFORM_IDS.get(sys_id)
        if plat_id is not None:
            params["filter[platform]"] = str(plat_id)

        try:
            resp = await client.get(THEGAMESDB_API_URL, params=params, timeout=6.0)
            if resp.status_code != 200:
                return result
            payload = resp.json()
        except Exception:
            return result

        games_list = payload.get("data", {}).get("games") or []
        if not isinstance(games_list, list) or not games_list:
            return result

        norm_target = _normalize_for_match(query_name)
        chosen = next(
            (
                g
                for g in games_list
                if isinstance(g, dict) and _normalize_for_match(g.get("game_title", "")) == norm_target
            ),
            games_list[0],
        )
        if not isinstance(chosen, dict):
            return result

        meta: Dict[str, Any] = {}
        if chosen.get("game_title"):
            meta["title"] = str(chosen["game_title"]).strip()
        if chosen.get("overview"):
            meta["description"] = _format_synopsis(str(chosen["overview"]), max_chars=360, max_sentences=3)
        if chosen.get("release_date"):
            m = re.match(r"^(\d{4})", str(chosen["release_date"]).strip())
            if m:
                meta["year"] = int(m.group(1))
        if chosen.get("players"):
            try:
                pnum = int(chosen["players"])
                meta["players"] = "1" if pnum <= 1 else f"1-{pnum}"
            except (TypeError, ValueError):
                meta["players"] = str(chosen["players"]).strip()

        # Boxart frontale da include.boxart
        game_tgdb_id = str(chosen.get("id", ""))
        boxart_include = payload.get("include", {}).get("boxart", {})
        if isinstance(boxart_include, dict) and game_tgdb_id:
            base_urls = boxart_include.get("base_url") or {}
            base_url = str(base_urls.get("medium") or base_urls.get("original") or "").strip()
            entries = (boxart_include.get("data") or {}).get(game_tgdb_id) or []
            if base_url and isinstance(entries, list):
                front = next(
                    (
                        e
                        for e in entries
                        if isinstance(e, dict)
                        and str(e.get("type", "")).lower() == "boxart"
                        and str(e.get("side", "")).lower() == "front"
                        and e.get("filename")
                    ),
                    None,
                )
                if front:
                    img_url = f"{base_url.rstrip('/')}/{str(front['filename']).lstrip('/')}"
                    result["boxart"] = await self._download_image(client, img_url, timeout=6.0)

        result["metadata"] = meta
        result["ok"] = bool(meta or result["boxart"])
        return result

    async def _try_arcade_database_for_game(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
        game: Dict[str, Any],
        lang: str = "it",
    ) -> Dict[str, Any]:
        """
        Fonte 4 (Zero account, per `arcade` e `neogeo`):
        Interroga Arcade Database Italia (`http://adb.arcadeitalia.net/service_scraper.php`)
        per titolo ufficiale, descrizione/storia, anno, produttore, genere, giocatori,
        orientamento reale (TATE) e supporto spinner (`dial`).
        """
        result: Dict[str, Any] = {"ok": False, "metadata": {}}
        if sys_id not in ("arcade", "neogeo"):
            return result

        filename = str(game.get("filename", "")).strip()
        shortname = Path(filename).stem.strip().lower() if filename else ""
        if not shortname:
            shortname = re.sub(r"[^a-z0-9]+", "", str(game.get("title", "")).lower())
        if not shortname:
            return result

        adb_lang = "it" if str(lang or "it").strip().lower() == "it" else "en"
        params = {
            "ajax": "query_mame",
            "game_name": shortname,
            "lang": adb_lang,
        }

        try:
            resp = await client.get(ARCADE_DATABASE_API_URL, params=params, timeout=5.0)
            if resp.status_code != 200:
                return result
            payload = resp.json()
        except Exception:
            return result

        items = payload.get("result")
        if not isinstance(items, list) or not items or not isinstance(items[0], dict):
            return result

        item = items[0]
        meta: Dict[str, Any] = {}

        # Titolo ufficiale pulito (rimuove codici set finali es. "(NGM-2410)(NGH-2410)")
        raw_title = str(item.get("title", "")).strip()
        if raw_title:
            clean_t = _clean_adb_title(raw_title)
            if clean_t:
                meta["title"] = clean_t

        # Descrizione / storia MAME
        history = str(item.get("history", "")).strip()
        if history:
            cleaned_hist = _clean_adb_history(history)
            if cleaned_hist:
                meta["description"] = cleaned_hist

        # Anno
        year_raw = str(item.get("year", "")).strip()
        m_year = re.match(r"^(\d{4})", year_raw)
        if m_year:
            meta["year"] = int(m_year.group(1))

        # Produttore
        manufacturer = str(item.get("manufacturer", "")).strip()
        if manufacturer:
            meta["developer"] = manufacturer

        # Genere
        genre = str(item.get("genre", "")).strip()
        if genre:
            meta["genre"] = genre

        # Giocatori
        players_raw = str(item.get("players", "")).strip()
        if players_raw:
            m_p = re.search(r"(\d+)", players_raw)
            if m_p:
                pnum = int(m_p.group(1))
                meta["players"] = "1" if pnum <= 1 else f"1-{pnum}"
            else:
                meta["players"] = players_raw

        # Orientamento reale (TATE)
        screen_orient = str(item.get("screen_orientation", "")).strip().lower()
        screen_rot_raw = str(item.get("screen_rotation", "")).strip()
        if "vertical" in screen_orient:
            rot_deg = 270 if screen_rot_raw == "270" else 90
            meta["detected_orientation"] = "vertical_270" if rot_deg == 270 else "vertical_90"
            meta["mame_rotate"] = rot_deg
        elif "horizontal" in screen_orient:
            meta["detected_orientation"] = "horizontal"
            meta["mame_rotate"] = 0

        # Supporto Spinner (`dial` nei controlli MAME)
        controls_raw = item.get("input_controls") or item.get("controls") or ""
        if isinstance(controls_raw, list):
            controls_str = " ".join(str(c) for c in controls_raw).lower()
        else:
            controls_str = str(controls_raw).lower()
        if "dial" in controls_str:
            meta["spinner_supported"] = True

        # Rating (0..100 -> 0.0..1.0)
        rate_raw = item.get("rate")
        if rate_raw is not None:
            try:
                rval = float(rate_raw)
                if rval > 0:
                    meta["rating"] = round(max(0.0, min(1.0, rval / 100.0)), 2)
            except (TypeError, ValueError):
                pass

        result["metadata"] = meta
        result["ok"] = bool(meta)
        return result

    async def _try_wikipedia_for_game(
        self,
        client: httpx.AsyncClient,
        sys_id: str,
        game: Dict[str, Any],
        lang: str = "it",
    ) -> Dict[str, Any]:
        """
        Fonte 5 (Zero account, per Console & Computer e fallback):
        Interroga Wikipedia REST API (`https://{lang}.wikipedia.org/api/rest_v1/page/summary/{query}`)
        con OpenSearch fallback e fallback automatico su `en.wikipedia.org`.
        Estrae una sinossi pulita (max ~320 caratteri, 2 frasi).
        """
        result: Dict[str, Any] = {"ok": False, "description": "", "lang": ""}
        clean_title = _clean_search_title(str(game.get("title", "")), str(game.get("filename", "")))
        if not clean_title or len(clean_title) < 2:
            return result

        norm_lang = str(lang or "it").strip().lower()
        if norm_lang not in WIKIPEDIA_VG_KEYWORDS:
            norm_lang = "it"
        langs_to_try = [norm_lang] + (["en"] if norm_lang != "en" else [])

        # Se il titolo ha un sottotitolo lungo ("Metal Slug 2 - Super Vehicle-001/II"), prepara anche la base corta
        title_variants: List[str] = [clean_title]
        if " - " in clean_title:
            short_base = clean_title.split(" - ", 1)[0].strip()
            if short_base and short_base not in title_variants:
                title_variants.append(short_base)

        async def _fetch_summary(wlang: str, page_title: str) -> Optional[Dict[str, Any]]:
            slug = quote(page_title.replace(" ", "_"), safe="()")
            url = f"https://{wlang}.wikipedia.org/api/rest_v1/page/summary/{slug}"
            try:
                resp = await client.get(url, timeout=5.0)
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, dict):
                        return data
            except Exception:
                return None
            return None

        for wlang in langs_to_try:
            vg_kw = WIKIPEDIA_VG_KEYWORDS.get(wlang, "video game")

            # 1. Tentativo diretto REST summary (veloce, 1 chiamata)
            for variant in title_variants:
                data = await _fetch_summary(wlang, variant)
                if data and _looks_like_video_game_summary(data, variant):
                    synopsis = _format_synopsis(str(data.get("extract", "")), max_chars=320, max_sentences=2)
                    if synopsis:
                        return {"ok": True, "description": synopsis, "lang": wlang}

            # 2. Fallback OpenSearch API (`{title} videogioco` / `{title} video game`)
            search_queries = [f"{title_variants[-1]} {vg_kw}"]
            if title_variants[0] != title_variants[-1]:
                search_queries.insert(0, f"{title_variants[0]} {vg_kw}")

            for sq in search_queries:
                try:
                    resp = await client.get(
                        f"https://{wlang}.wikipedia.org/w/api.php",
                        params={
                            "action": "opensearch",
                            "search": sq,
                            "limit": "3",
                            "namespace": "0",
                            "format": "json",
                        },
                        timeout=5.0,
                    )
                    if resp.status_code != 200:
                        continue
                    arr = resp.json()
                    if not isinstance(arr, list) or len(arr) < 2 or not isinstance(arr[1], list):
                        continue
                    for page_title in arr[1][:2]:
                        if not isinstance(page_title, str) or not page_title.strip():
                            continue
                        data = await _fetch_summary(wlang, page_title.strip())
                        if data and _looks_like_video_game_summary(data, clean_title):
                            synopsis = _format_synopsis(
                                str(data.get("extract", "")), max_chars=320, max_sentences=2
                            )
                            if synopsis:
                                return {"ok": True, "description": synopsis, "lang": wlang}
                except Exception:
                    continue

        return result

    async def scrape_single_game(
        self,
        client: httpx.AsyncClient,
        game: Dict[str, Any],
        ss_user: str = "",
        ss_pass: str = "",
        tgdb_key: str = "",
        lang: str = "it",
        force: bool = False,
    ) -> Dict[str, Any]:
        """
        Esegue lo scraping reale per un singolo gioco applicando la cascata multilingua
        di metadati (`it`, `en`, `es`, `de`, `fr`):
        1. `homebrew_metadata.json` (offline istantaneo)
        2. ScreenScraper.fr (opzionale)
        3. TheGamesDB API v1 (opzionale)
        4. Arcade Database Italia (zero-account per `arcade` / `neogeo`)
        5. Wikipedia REST API (zero-account con fallback `en.wikipedia.org`)
        + Copertine e screenshot veloci da Libretro Thumbnails (`_FastRepoIndex`).
        """
        sys_id = normalize_system_id(str(game.get("system", "")))
        game_id = str(game.get("id", ""))
        if not sys_id or not game_id:
            return {"boxart_found": False, "snap_found": False, "source": "", "skipped": False}

        norm_lang = str(lang or "it").strip().lower()
        if norm_lang not in WIKIPEDIA_VG_KEYWORDS:
            norm_lang = "it"

        sys_media_dir = self.media_dir / sys_id
        sys_media_dir.mkdir(parents=True, exist_ok=True)
        boxart_file = sys_media_dir / f"{game_id}_boxart.png"
        snap_file = sys_media_dir / f"{game_id}_snap.png"

        # Rileva qualsiasi boxart/snap già presente su disco (.png, .jpg, .jpeg, .webp o URL già salvato)
        def _find_existing_media(kind: str, url_field: str) -> Optional[Path]:
            raw_url = str(game.get(url_field, "") or "").strip()
            if raw_url.startswith("/media/"):
                cand = self.media_dir / raw_url[len("/media/"):]
                if _is_valid_image_file(cand):
                    return cand
            for ext in (".png", ".jpg", ".jpeg", ".webp"):
                cand = sys_media_dir / f"{game_id}_{kind}{ext}"
                if _is_valid_image_file(cand):
                    return cand
            return None

        existing_boxart = _find_existing_media("boxart", "boxart_url")
        existing_snap = _find_existing_media("snap", "snap_url")
        has_valid_boxart = existing_boxart is not None
        has_valid_snap = existing_snap is not None
        needs_desc = _is_placeholder_description(str(game.get("description", "")))
        needs_dev = _is_placeholder_developer(str(game.get("developer", "")))

        # Skip istantaneo e zero richieste di rete se il gioco ha già media e metadati validi (salvo force=True)
        if not force and has_valid_boxart and (has_valid_snap or not needs_desc) and not needs_desc:
            game["boxart_url"] = f"/media/{sys_id}/{existing_boxart.name}"
            if existing_snap is not None:
                game["snap_url"] = f"/media/{sys_id}/{existing_snap.name}"
            game["scraped"] = True
            return {
                "boxart_found": True,
                "snap_found": has_valid_snap,
                "boxart_path": str(existing_boxart),
                "snap_path": str(existing_snap) if existing_snap else "",
                "source": str(game.get("scrape_source") or "Cache locale"),
                "skipped": True,
            }

        boxart_bytes: Optional[bytes] = None
        snap_bytes: Optional[bytes] = None
        sources: List[str] = []
        is_homebrew = False
        got_description = not needs_desc

        def _apply_meta(meta: Dict[str, Any], allow_overwrite_title: bool = False) -> None:
            nonlocal got_description
            if not meta:
                return
            if meta.get("title") and (allow_overwrite_title or force):
                game["title"] = str(meta["title"]).strip()
            # NON sovrascrive MAI una descrizione reale già presente (salvo force=True)
            if meta.get("description") and (
                force or _is_placeholder_description(str(game.get("description", "")))
            ):
                game["description"] = str(meta["description"]).strip()
                got_description = True
            if meta.get("year") and (force or not game.get("year") or int(game.get("year", 0)) in (0, 2024)):
                game["year"] = int(meta["year"])
            if meta.get("developer") and (
                force or _is_placeholder_developer(str(game.get("developer", "")))
            ):
                game["developer"] = str(meta["developer"]).strip()
            if meta.get("genre") and (
                force or str(game.get("genre", "")).strip() in ("", "Local ROM", "Homebrew / Open Source", "Arcade / Retro")
            ):
                game["genre"] = str(meta["genre"]).strip()
            if meta.get("players") and (force or not str(game.get("players", "")).strip()):
                game["players"] = str(meta["players"]).strip()
            if meta.get("rating") and (force or not float(game.get("rating", 0) or 0)):
                game["rating"] = float(meta["rating"])
            if meta.get("detected_orientation"):
                det = str(meta["detected_orientation"])
                game["detected_orientation"] = det
                if game.get("orientation") in ("auto", "horizontal") and "vertical" in det:
                    game["orientation"] = det if game.get("orientation") != "auto" else "auto"
            if "mame_rotate" in meta and meta["mame_rotate"] is not None:
                game["mame_rotate"] = int(meta["mame_rotate"])
            if meta.get("spinner_supported"):
                game["spinner_supported"] = True

        # --- FONTE 1: homebrew_metadata.json (offline istantaneo) ---
        hb_meta = lookup_homebrew_metadata(
            title=str(game.get("title", "")),
            filename=str(game.get("filename", "")),
            system_id=sys_id,
            lang=norm_lang,
        )
        if hb_meta:
            is_homebrew = True
            sources.append("Homebrew DB")
            _apply_meta(hb_meta, allow_overwrite_title=True)

        # --- FONTE 2: ScreenScraper.fr (opzionale, con lingua) ---
        if not is_homebrew and ss_user and ss_pass:
            ss_res = await self._try_screenscraper_for_game(
                client, sys_id, game, ss_user, ss_pass, lang=norm_lang
            )
            if ss_res["ok"]:
                sources.append("ScreenScraper.fr")
                _apply_meta(ss_res["metadata"], allow_overwrite_title=True)
                if ss_res["boxart"]:
                    boxart_bytes = ss_res["boxart"]
                if ss_res["snap"]:
                    snap_bytes = ss_res["snap"]

        # --- FONTE 3: TheGamesDB API v1 (opzionale) ---
        still_needs_meta = (
            not got_description
            and _is_placeholder_description(str(game.get("description", "")))
        ) or _is_placeholder_developer(str(game.get("developer", "")))
        if not is_homebrew and tgdb_key and (still_needs_meta or (boxart_bytes is None and not has_valid_boxart) or force):
            tgdb_res = await self._try_thegamesdb_for_game(client, sys_id, game, tgdb_key)
            if tgdb_res["ok"]:
                sources.append("TheGamesDB")
                _apply_meta(tgdb_res["metadata"], allow_overwrite_title=False)
                if boxart_bytes is None and tgdb_res["boxart"]:
                    boxart_bytes = tgdb_res["boxart"]

        # --- FONTE 4: Arcade Database Italia (Zero account, per arcade & neogeo) ---
        if not is_homebrew and sys_id in ("arcade", "neogeo"):
            is_shortname_title = (
                bool(resolve_arcade_shortname(str(game.get("title", "")), str(game.get("filename", ""))))
                or str(game.get("title", "")).strip().lower() == Path(str(game.get("filename", ""))).stem.strip().lower()
            )
            if (
                force
                or not got_description
                or _is_placeholder_description(str(game.get("description", "")))
                or _is_placeholder_developer(str(game.get("developer", "")))
                or is_shortname_title
            ):
                adb_res = await self._try_arcade_database_for_game(
                    client, sys_id, game, lang=norm_lang
                )
                if adb_res["ok"]:
                    sources.append("Arcade Database Italia")
                    _apply_meta(adb_res["metadata"], allow_overwrite_title=is_shortname_title or force)

        # --- FONTE 5: Wikipedia REST API (Zero account, Console & Computer + fallback) ---
        if not is_homebrew and (
            _is_placeholder_description(str(game.get("description", "")))
            or (force and not got_description)
        ):
            wiki_res = await self._try_wikipedia_for_game(client, sys_id, game, lang=norm_lang)
            if wiki_res["ok"] and wiki_res.get("description"):
                wlang_label = str(wiki_res.get("lang") or norm_lang).upper()
                sources.append(f"Wikipedia ({wlang_label})")
                game["description"] = wiki_res["description"]
                got_description = True

        # --- COPERTINE & SCREENSHOT: Libretro Thumbnails (Index-First) ---
        need_boxart = boxart_bytes is None and (force or not has_valid_boxart)
        need_snap = snap_bytes is None and (force or not has_valid_snap)
        if need_boxart or need_snap:
            lr_box, lr_snap, lr_src = await self._try_libretro_for_game(
                client,
                sys_id,
                game,
                need_boxart=need_boxart,
                need_snap=need_snap,
            )
            if lr_box is not None:
                boxart_bytes = lr_box
            if lr_snap is not None:
                snap_bytes = lr_snap
            if lr_src and lr_src not in sources:
                sources.append(lr_src)

        boxart_found = False
        snap_found = False

        if boxart_bytes is not None:
            boxart_file.write_bytes(boxart_bytes)
            game["boxart_url"] = f"/media/{sys_id}/{game_id}_boxart.png"
            boxart_found = True
        elif has_valid_boxart:
            game["boxart_url"] = f"/media/{sys_id}/{game_id}_boxart.png"
            boxart_found = True

        if snap_bytes is not None:
            snap_file.write_bytes(snap_bytes)
            game["snap_url"] = f"/media/{sys_id}/{game_id}_snap.png"
            snap_found = True
        elif has_valid_snap:
            game["snap_url"] = f"/media/{sys_id}/{game_id}_snap.png"
            snap_found = True

        source_label = " + ".join(sources) if sources else "Libretro Thumbnails"
        if boxart_found or snap_found or sources:
            game["scraped"] = True
            game["scrape_source"] = source_label
            if game.get("rating", 0.0) == 0.0:
                game["rating"] = 0.85

        return {
            "boxart_found": boxart_found,
            "snap_found": snap_found,
            "boxart_path": str(boxart_file) if boxart_found else "",
            "snap_path": str(snap_file) if snap_found else "",
            "source": source_label,
            "skipped": False,
        }

    def _write_system_gamelist_xml(self, sys_id: str) -> Path:
        """Aggiorna immediatamente `data/gamelists/{sys_id}/gamelist.xml` per un singolo sistema."""
        gamelists_root = self.data_dir / "gamelists" / sys_id
        gamelists_root.mkdir(parents=True, exist_ok=True)
        xml_path = gamelists_root / "gamelist.xml"
        xml_path.write_text(self.gamelist.export_esde_gamelist_xml(sys_id), encoding="utf-8")
        return xml_path

    async def run(
        self,
        on_progress: Optional[ScrapeCallback] = None,
        game_ids: Optional[List[str]] = None,
        force: bool = False,
    ) -> Dict[str, Any]:
        """
        Esegue lo scraping reale asincrono raggruppato per sistema (`by_system`),
        con pre-caricamento indice Libretro 1 volta per sistema, cascata metadati multilingua,
        fino a 6 download paralleli (`asyncio.Semaphore(6)`), salvataggio progressivo e
        notifica `system_completed` al completamento di ciascun sistema.
        """
        if self._lock.locked():
            return dict(self.scrape_state)

        self._running = True
        try:
            async with self._lock:
                settings = self.retroarch.get_settings()
                ss_user = str(settings.get("screenscraper_user", "")).strip()
                ss_pass = str(settings.get("screenscraper_pass", "")).strip()
                tgdb_key = str(settings.get("thegamesdb_api_key", "")).strip()
                lang = str(settings.get("language", "it")).strip().lower() or "it"

                active_sources: List[str] = ["Libretro Thumbnails", "ADB/Wikipedia"]
                if ss_user and ss_pass:
                    active_sources.insert(0, "ScreenScraper.fr")
                if tgdb_key:
                    active_sources.insert(0, "TheGamesDB")
                default_source = " + ".join(active_sources)

                all_games = self.gamelist.get_raw_games()
                if game_ids:
                    wanted = set(game_ids)
                    targets = [g for g in all_games if g.get("id") in wanted]
                else:
                    targets = list(all_games)

                total = max(1, len(targets))
                completed_count = 0
                found_boxarts = 0
                found_snaps = 0
                written_xmls: List[Path] = []

                # Raggruppa i giochi per sistema mantenendo l'ordine di apparizione
                by_system: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
                for g in targets:
                    sid = normalize_system_id(str(g.get("system", ""))) or "arcade"
                    by_system[sid].append(g)

                headers = {
                    "User-Agent": "RetroLabOS-Scraper/0.3.0 (+https://retrolab.local)",
                }
                limits = httpx.Limits(max_connections=16, max_keepalive_connections=12)

                async with httpx.AsyncClient(
                    timeout=8.0,
                    follow_redirects=True,
                    headers=headers,
                    limits=limits,
                ) as client:
                    sem = asyncio.Semaphore(MAX_CONCURRENT_GAMES)

                    for sys_id, sys_games in by_system.items():
                        # 1. Pre-carica 1 sola volta l'indice Libretro del sistema (RAM + cache disco)
                        self.scrape_state = {
                            "type": "scrape_progress",
                            "percent": int(round(completed_count / float(total) * 100)),
                            "current_game": f"[{sys_id.upper()}] Indicizzazione Libretro...",
                            "found_boxarts": found_boxarts,
                            "found_snaps": found_snaps,
                            "source": default_source,
                            "status": "running",
                        }
                        if on_progress:
                            await on_progress(dict(self.scrape_state))

                        await self._preload_system_indexes(client, sys_id)

                        # 2. Scarica fino a 6 giochi in parallelo dentro il sistema
                        async def _process_one(game: Dict[str, Any]) -> None:
                            nonlocal completed_count, found_boxarts, found_snaps
                            async with sem:
                                res = await self.scrape_single_game(
                                    client,
                                    game,
                                    ss_user=ss_user,
                                    ss_pass=ss_pass,
                                    tgdb_key=tgdb_key,
                                    lang=lang,
                                    force=force,
                                )
                                completed_count += 1
                                if res["boxart_found"]:
                                    found_boxarts += 1
                                if res["snap_found"]:
                                    found_snaps += 1

                                self.scrape_state = {
                                    "type": "scrape_progress",
                                    "percent": int(round(completed_count / float(total) * 100)),
                                    "current_game": str(game.get("title", game.get("id", ""))),
                                    "found_boxarts": found_boxarts,
                                    "found_snaps": found_snaps,
                                    "source": res["source"] or default_source,
                                    "status": "running",
                                }
                                if on_progress:
                                    await on_progress(dict(self.scrape_state))

                        await asyncio.gather(*(_process_one(g) for g in sys_games))

                        # 3. Aggiornamento progressivo immediato al completamento del sistema
                        self.gamelist.save()
                        xml_path = self._write_system_gamelist_xml(sys_id)
                        written_xmls.append(xml_path)

                        self.scrape_state = {
                            "type": "scrape_progress",
                            "percent": int(round(completed_count / float(total) * 100)),
                            "current_game": f"[{sys_id.upper()}] Sistema completato",
                            "found_boxarts": found_boxarts,
                            "found_snaps": found_snaps,
                            "source": default_source,
                            "status": "running",
                            "system_completed": sys_id,
                        }
                        if on_progress:
                            await on_progress(dict(self.scrape_state))

                # Persistenza finale completa
                self.gamelist.save()

                self.scrape_state = {
                    "type": "scrape_progress",
                    "percent": 100,
                    "current_game": (
                        f"Completato — {found_boxarts} boxart, {found_snaps} snap, "
                        f"{len(written_xmls)} gamelist.xml aggiornati"
                    ),
                    "found_boxarts": found_boxarts,
                    "found_snaps": found_snaps,
                    "source": default_source,
                    "status": "completed",
                }
                if on_progress:
                    await on_progress(dict(self.scrape_state))

                return dict(self.scrape_state)
        finally:
            self._running = False
