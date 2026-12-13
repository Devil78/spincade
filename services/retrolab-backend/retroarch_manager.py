"""
RetroLab OS v0.2.0 - Gestore Core Libretro, Shader Video & Settings (retroarch_manager.py)

Gestisce:
- Mappa completa dei core libretro disponibili per ogni sistema
- Preset Shader video RetroArch (`none`, `scanlines`, `zfast-crt`, `crt-geom`, `lcd-grid`)
- Persistenza impostazioni globali in `data/settings.json` (shader, integer scaling,
  lingua UI, BGM, percorso binario RetroArch per Pi 5 o Windows, repository GitHub).
"""

from __future__ import annotations

import json
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

VALID_SHADERS = {"none", "scanlines", "zfast-crt", "crt-geom", "lcd-grid"}
VALID_LANGUAGES = {"it", "en", "es", "de", "fr"}

SHADER_PRESETS: List[Dict[str, str]] = [
    {
        "id": "none",
        "label": "Nessuno (Pixel Sharp)",
        "description": "Rendering pulito senza filtri post-processing.",
        "glslp": "",
    },
    {
        "id": "scanlines",
        "label": "Scanlines Classiche",
        "description": "Linee di scansione leggere a bassissimo impatto su GPU.",
        "glslp": "shaders_glsl/scanlines/scanline.glslp",
    },
    {
        "id": "zfast-crt",
        "label": "zFast CRT (Consigliato Pi 5)",
        "description": "Shader CRT ottimizzato 60fps con maschera fosfori e bloom morbido.",
        "glslp": "shaders_glsl/crt/zfast_crt.glslp",
    },
    {
        "id": "crt-geom",
        "label": "CRT-Geom (Curvatura Tubo)",
        "description": "Emulazione tubo catodico con leggera curvatura e halation.",
        "glslp": "shaders_glsl/crt/crt-geom.glslp",
    },
    {
        "id": "lcd-grid",
        "label": "LCD Grid (Portatili)",
        "description": "Griglia sub-pixel ideale per GBA, WonderSwan e console portatili.",
        "glslp": "shaders_glsl/handheld/lcd-grid-v2.glslp",
    },
]

# Alias retrocompatibili per sistemi rinominati
SYSTEM_CORE_ALIASES: Dict[str, str] = {
    "psx": "ps1",
    "pce": "pcengine",
}

# Mappa completa dei core libretro per tutti i 29 sistemi supportati
LIBRETRO_CORES_BY_SYSTEM: Dict[str, List[Dict[str, Any]]] = {
    "arcade": [
        {
            "id": "fbneo",
            "name": "FinalBurn Neo",
            "libretro": "fbneo_libretro",
            "default": True,
            "notes": "Consigliato per CPS1/2/3, Cave, Neo Geo e arcade 2D a bassa latenza.",
        },
        {
            "id": "mame2003_plus",
            "name": "MAME 2003-Plus",
            "libretro": "mame2003_plus_libretro",
            "default": False,
            "notes": "Altissime prestazioni su classici anni '80/'90 e supporto spinner nativo.",
        },
        {
            "id": "mame",
            "name": "MAME (Current)",
            "libretro": "mame_libretro",
            "default": False,
            "notes": "Massima fedeltà hardware e supporto ROMset moderni.",
        },
    ],
    "neogeo": [
        {
            "id": "fbneo",
            "name": "FinalBurn Neo",
            "libretro": "fbneo_libretro",
            "default": True,
            "notes": "Supporto completo UniBIOS, AES/MVS e zero lag.",
        },
        {
            "id": "mame2003_plus",
            "name": "MAME 2003-Plus",
            "libretro": "mame2003_plus_libretro",
            "default": False,
            "notes": "Alternativa leggera compatibile con romset 0.78.",
        },
        {
            "id": "mame",
            "name": "MAME (Current)",
            "libretro": "mame_libretro",
            "default": False,
            "notes": "Emulazione accurata Neo Geo MVS.",
        },
    ],
    "daphne": [
        {
            "id": "hypseus_singe",
            "name": "Hypseus Singe (Standalone)",
            "libretro": "hypseus-singe",
            "default": True,
            "notes": "Emulatore Laserdisc nativo ad alte prestazioni (Dragon's Lair, Space Ace, Singe 2).",
        },
    ],
    "nes": [
        {
            "id": "nestopia",
            "name": "Nestopia UE",
            "libretro": "nestopia_libretro",
            "default": True,
            "notes": "Alta fedeltà NES / Famicom e supporto palette personalizzate.",
        },
        {
            "id": "fceumm",
            "name": "FCEUmm",
            "libretro": "fceumm_libretro",
            "default": False,
            "notes": "Ottima compatibilità con mapper rari e rom hack NES.",
        },
    ],
    "snes": [
        {
            "id": "snes9x",
            "name": "Snes9x",
            "libretro": "snes9x_libretro",
            "default": True,
            "notes": "Ottimo equilibrio tra compatibilità, velocità e run-ahead.",
        },
        {
            "id": "bsnes",
            "name": "bsnes",
            "libretro": "bsnes_libretro",
            "default": False,
            "notes": "Emulazione SNES ultra-accurata per Pi 5.",
        },
    ],
    "n64": [
        {
            "id": "mupen64plus_next",
            "name": "Mupen64Plus-Next",
            "libretro": "mupen64plus_next_libretro",
            "default": True,
            "notes": "Core Nintendo 64 ottimizzato GLideN64 per Pi 5.",
        },
    ],
    "mastersystem": [
        {
            "id": "genesis_plus_gx",
            "name": "Genesis Plus GX",
            "libretro": "genesis_plus_gx_libretro",
            "default": True,
            "notes": "Emulazione accurata SEGA Master System con supporto chip audio FM YM2413.",
        },
        {
            "id": "picodrive",
            "name": "PicoDrive",
            "libretro": "picodrive_libretro",
            "default": False,
            "notes": "Alternativa ultra-veloce per Master System.",
        },
    ],
    "megadrive": [
        {
            "id": "genesis_plus_gx",
            "name": "Genesis Plus GX",
            "libretro": "genesis_plus_gx_libretro",
            "default": True,
            "notes": "Standard di riferimento per Mega Drive, Master System e Mega CD.",
        },
        {
            "id": "picodrive",
            "name": "PicoDrive",
            "libretro": "picodrive_libretro",
            "default": False,
            "notes": "Supporto Sega 32X e prestazioni estreme.",
        },
    ],
    "sega32x": [
        {
            "id": "picodrive",
            "name": "PicoDrive",
            "libretro": "picodrive_libretro",
            "default": True,
            "notes": "Core di riferimento per SEGA 32X a 60fps pieni su Pi 5.",
        },
    ],
    "segacd": [
        {
            "id": "genesis_plus_gx",
            "name": "Genesis Plus GX",
            "libretro": "genesis_plus_gx_libretro",
            "default": True,
            "notes": "Supporto completo CHD/CUE e audio CDDA per SEGA Mega-CD / Sega CD.",
        },
        {
            "id": "picodrive",
            "name": "PicoDrive",
            "libretro": "picodrive_libretro",
            "default": False,
            "notes": "Alternativa leggera compatibile Mega-CD.",
        },
    ],
    "saturn": [
        {
            "id": "yabasanshiro",
            "name": "YabaSanshiro",
            "libretro": "yabasanshiro_libretro",
            "default": True,
            "notes": "Core SEGA Saturn accelerato hardware con upscaling HD su Pi 5.",
        },
        {
            "id": "mednafen_saturn",
            "name": "Beetle Saturn",
            "libretro": "mednafen_saturn_libretro",
            "default": False,
            "notes": "Massima accuratezza software per titoli Saturn esigenti.",
        },
    ],
    "dreamcast": [
        {
            "id": "flycast",
            "name": "Flycast",
            "libretro": "flycast_libretro",
            "default": True,
            "notes": "Emulazione Dreamcast / NAOMI / Atomiswave con supporto TATE.",
        },
    ],
    "pcengine": [
        {
            "id": "mednafen_pce",
            "name": "Beetle PCE (Accurate + SuperGrafx)",
            "libretro": "mednafen_pce_libretro",
            "default": True,
            "notes": "Supporta HuCard (.pce), SuperGrafx (.sgx) e PC Engine CD con accuratezza ciclo-esatta.",
        },
        {
            "id": "mednafen_pce_fast",
            "name": "Beetle PCE Fast",
            "libretro": "mednafen_pce_fast_libretro",
            "default": False,
            "notes": "Alternativa ultra-veloce per PC Engine / TurboGrafx-16 & CD (solo .pce/.chd/.cue).",
        },
    ],
    "ps1": [
        {
            "id": "swanstation",
            "name": "SwanStation",
            "libretro": "swanstation_libretro",
            "default": True,
            "notes": "Upscaling interno HD, PGXP anti-wobble e prestazioni top su Pi 5.",
        },
        {
            "id": "pcsx_rearmed",
            "name": "PCSX ReARMed",
            "libretro": "pcsx_rearmed_libretro",
            "default": False,
            "notes": "Core ARM leggero con elevata compatibilità.",
        },
    ],
    "psp": [
        {
            "id": "ppsspp",
            "name": "PPSSPP",
            "libretro": "ppsspp_libretro",
            "default": True,
            "notes": "Emulatore PlayStation Portable con rendering Vulkan/GLES.",
        },
    ],
    "gb": [
        {
            "id": "gambatte",
            "name": "Gambatte",
            "libretro": "gambatte_libretro",
            "default": True,
            "notes": "Core Game Boy di riferimento con palette LCD originali e zero lag.",
        },
        {
            "id": "sameboy",
            "name": "SameBoy (Accurate)",
            "libretro": "sameboy_libretro",
            "default": False,
            "notes": "Massima fedeltà hardware GB/GBC/SGB e compatibilità homebrew moderni.",
        },
        {
            "id": "mgba",
            "name": "mGBA",
            "libretro": "mgba_libretro",
            "default": False,
            "notes": "Alternativa moderna con supporto Super Game Boy.",
        },
    ],
    "gbc": [
        {
            "id": "gambatte",
            "name": "Gambatte",
            "libretro": "gambatte_libretro",
            "default": True,
            "notes": "Correzione colore Game Boy Color accurata e bassissima latenza.",
        },
        {
            "id": "sameboy",
            "name": "SameBoy (Accurate)",
            "libretro": "sameboy_libretro",
            "default": False,
            "notes": "Massima fedeltà hardware GB/GBC/SGB e compatibilità homebrew moderni.",
        },
        {
            "id": "mgba",
            "name": "mGBA",
            "libretro": "mgba_libretro",
            "default": False,
            "notes": "Alternativa veloce compatibile GB/GBC.",
        },
    ],
    "gba": [
        {
            "id": "mgba",
            "name": "mGBA",
            "libretro": "mgba_libretro",
            "default": True,
            "notes": "Core Game Boy Advance di riferimento con bassa latenza.",
        },
    ],
    "nds": [
        {
            "id": "melonds",
            "name": "melonDS",
            "libretro": "melonds_libretro",
            "default": True,
            "notes": "Emulatore Nintendo DS accurato con layout doppio schermo e supporto TATE.",
        },
    ],
    "gamegear": [
        {
            "id": "genesis_plus_gx",
            "name": "Genesis Plus GX",
            "libretro": "genesis_plus_gx_libretro",
            "default": True,
            "notes": "Emulazione SEGA Game Gear fedele con filtro LCD integrato.",
        },
        {
            "id": "picodrive",
            "name": "PicoDrive",
            "libretro": "picodrive_libretro",
            "default": False,
            "notes": "Alternativa leggera per Game Gear.",
        },
    ],
    "ngp": [
        {
            "id": "mednafen_ngp",
            "name": "Beetle NeoPop",
            "libretro": "mednafen_ngp_libretro",
            "default": True,
            "notes": "Emulazione accurata SNK Neo Geo Pocket (monocromatico).",
        },
    ],
    "ngpc": [
        {
            "id": "mednafen_ngp",
            "name": "Beetle NeoPop",
            "libretro": "mednafen_ngp_libretro",
            "default": True,
            "notes": "Emulazione accurata SNK Neo Geo Pocket Color.",
        },
    ],
    "lynx": [
        {
            "id": "handy",
            "name": "Handy",
            "libretro": "handy_libretro",
            "default": True,
            "notes": "Core Atari Lynx con supporto rotazione schermo nativa (TATE).",
        },
    ],
    "wonderswan": [
        {
            "id": "mednafen_wswan",
            "name": "Beetle WonderSwan",
            "libretro": "mednafen_wswan_libretro",
            "default": True,
            "notes": "Supporto rotazione verticale nativa WonderSwan / Color.",
        },
    ],
    "atari2600": [
        {
            "id": "stella",
            "name": "Stella",
            "libretro": "stella_libretro",
            "default": True,
            "notes": "Emulatore Atari 2600 VCS di riferimento con supporto paddle/spinner.",
        },
    ],
    "c64": [
        {
            "id": "vice_x64",
            "name": "VICE x64 (Fast)",
            "libretro": "vice_x64_libretro",
            "default": True,
            "notes": "Veloce, ideale per C64 Jump-on-Button su plancia arcade.",
        },
        {
            "id": "vice_x64sc",
            "name": "VICE x64sc (Cycle Accurate)",
            "libretro": "vice_x64sc_libretro",
            "default": False,
            "notes": "Accuratezza al singolo ciclo per demo e titoli esigenti.",
        },
    ],
    "amiga": [
        {
            "id": "puae",
            "name": "PUAE (Commodore Amiga)",
            "libretro": "puae_libretro",
            "default": True,
            "notes": "Supporto WHDLoad (.lha), ADF e profilo Zero-Tastiera con Pulsante 2 = UP (Salto).",
        },
    ],
    "msx": [
        {
            "id": "bluemsx",
            "name": "blueMSX",
            "libretro": "bluemsx_libretro",
            "default": True,
            "notes": "Emulazione completa MSX / MSX2 / MSX2+ con audio SCC e FM-PAC.",
        },
    ],
    "scummvm": [
        {
            "id": "scummvm",
            "name": "ScummVM",
            "libretro": "scummvm_libretro",
            "default": True,
            "notes": "Avventure grafiche punta-e-clicca classiche (LucasArts, Sierra, Revolution).",
        },
    ],
}

def _detect_retroarch_binary() -> str:
    """Rileva automaticamente il percorso del binario RetroArch su Windows o Linux."""
    if os.name == "nt" or platform.system() == "Windows":
        candidates: List[Path] = [Path(r"C:\RetroArch-Win64\retroarch.exe")]
        appdata = os.environ.get("APPDATA", "").strip()
        if appdata:
            candidates.append(Path(appdata) / "RetroArch" / "retroarch.exe")
        local_appdata = os.environ.get("LOCALAPPDATA", "").strip()
        if local_appdata:
            candidates.append(Path(local_appdata) / "RetroArch" / "retroarch.exe")
        for cand in candidates:
            if cand.is_file():
                return str(cand)
        which_ra = shutil.which("retroarch.exe") or shutil.which("retroarch")
        return str(which_ra) if which_ra else ""

    which_ra = shutil.which("retroarch")
    if which_ra:
        return str(which_ra)
    for linux_cand in (Path("/usr/bin/retroarch"), Path("/usr/local/bin/retroarch")):
        if linux_cand.is_file():
            return str(linux_cand)
    return ""


DEFAULT_SETTINGS: Dict[str, Any] = {
    "shader_preset": "zfast-crt",
    "integer_scaling": True,
    "language": "it",
    "bgm_enabled": True,
    "bgm_volume": 0.35,
    "retroarch_binary_path": _detect_retroarch_binary(),
    "github_owner": "retrolab-os",
    "github_repo": "retrolab-spincade",
    "theme": "cyber-neon",
    "smart_stay": True,
    "screenscraper_user": "",
    "screenscraper_pass": "",
    "thegamesdb_api_key": "",
}


class RetroArchManager:
    """Gestore core libretro e persistenza impostazioni in `data/settings.json`."""

    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.settings_path = self.data_dir / "settings.json"
        self._settings: Dict[str, Any] = dict(DEFAULT_SETTINGS)
        self._load_or_init()

    def _load_or_init(self) -> None:
        if self.settings_path.exists():
            try:
                raw = json.loads(self.settings_path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    merged = dict(DEFAULT_SETTINGS)
                    merged.update(raw)
                    if not str(merged.get("retroarch_binary_path", "")).strip():
                        detected = _detect_retroarch_binary()
                        if detected:
                            merged["retroarch_binary_path"] = detected
                            self._settings = merged
                            self._save()
                            return
                    self._settings = merged
                    return
            except Exception:
                pass
        self._settings = dict(DEFAULT_SETTINGS)
        self._settings["retroarch_binary_path"] = _detect_retroarch_binary()
        self._save()

    def _save(self) -> None:
        self.settings_path.write_text(
            json.dumps(self._settings, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

    def get_cores(self, system: Optional[str] = None) -> Dict[str, Any]:
        """Restituisce la mappa dei core libretro disponibili per ogni sistema."""
        resolved_system = (
            SYSTEM_CORE_ALIASES.get(system.lower(), system.lower()) if system else None
        )
        if resolved_system and resolved_system in LIBRETRO_CORES_BY_SYSTEM:
            systems_map = {resolved_system: LIBRETRO_CORES_BY_SYSTEM[resolved_system]}
        else:
            systems_map = LIBRETRO_CORES_BY_SYSTEM

        all_core_ids = sorted(
            {core["id"] for cores in LIBRETRO_CORES_BY_SYSTEM.values() for core in cores}
        )
        return {
            "systems": systems_map,
            "all_cores": all_core_ids,
            "shaders": SHADER_PRESETS,
            "languages": sorted(VALID_LANGUAGES),
        }

    def get_settings(self) -> Dict[str, Any]:
        """Restituisce le impostazioni RetroArch & SpinCade salvate."""
        return dict(self._settings)

    def update_settings(self, patch: Dict[str, Any]) -> Dict[str, Any]:
        """Valida e salva le impostazioni aggiornate in `data/settings.json`."""
        if "shader_preset" in patch and patch["shader_preset"] is not None:
            shader = str(patch["shader_preset"]).strip()
            if shader not in VALID_SHADERS:
                raise ValueError(
                    f"Shader preset non valido: '{shader}'. Validi: {sorted(VALID_SHADERS)}"
                )
            self._settings["shader_preset"] = shader

        if "integer_scaling" in patch and patch["integer_scaling"] is not None:
            self._settings["integer_scaling"] = bool(patch["integer_scaling"])

        if "language" in patch and patch["language"] is not None:
            lang = str(patch["language"]).strip().lower()
            if lang not in VALID_LANGUAGES:
                raise ValueError(
                    f"Lingua non valida: '{lang}'. Valide: {sorted(VALID_LANGUAGES)}"
                )
            self._settings["language"] = lang

        if "bgm_enabled" in patch and patch["bgm_enabled"] is not None:
            self._settings["bgm_enabled"] = bool(patch["bgm_enabled"])

        if "bgm_volume" in patch and patch["bgm_volume"] is not None:
            vol = float(patch["bgm_volume"])
            self._settings["bgm_volume"] = round(max(0.0, min(1.0, vol)), 2)

        if "retroarch_binary_path" in patch and patch["retroarch_binary_path"] is not None:
            self._settings["retroarch_binary_path"] = str(patch["retroarch_binary_path"]).strip()

        if "github_owner" in patch and patch["github_owner"] is not None:
            self._settings["github_owner"] = str(patch["github_owner"]).strip()

        if "github_repo" in patch and patch["github_repo"] is not None:
            self._settings["github_repo"] = str(patch["github_repo"]).strip()

        if "theme" in patch and patch["theme"] is not None:
            self._settings["theme"] = str(patch["theme"]).strip()

        if "smart_stay" in patch and patch["smart_stay"] is not None:
            self._settings["smart_stay"] = bool(patch["smart_stay"])

        if "screenscraper_user" in patch and patch["screenscraper_user"] is not None:
            self._settings["screenscraper_user"] = str(patch["screenscraper_user"]).strip()

        if "screenscraper_pass" in patch and patch["screenscraper_pass"] is not None:
            self._settings["screenscraper_pass"] = str(patch["screenscraper_pass"]).strip()

        if "thegamesdb_api_key" in patch and patch["thegamesdb_api_key"] is not None:
            self._settings["thegamesdb_api_key"] = str(patch["thegamesdb_api_key"]).strip()

        self._save()
        return self.get_settings()

    @staticmethod
    def _core_ext() -> str:
        return ".dll" if (os.name == "nt" or platform.system() == "Windows") else ".so"

    def resolve_retroarch_binary(self) -> Optional[Path]:
        """Restituisce il Path del binario RetroArch configurato o auto-rilevato, se esistente."""
        configured = str(self._settings.get("retroarch_binary_path", "")).strip()
        if configured:
            p = Path(configured)
            if p.is_file():
                return p
        detected = _detect_retroarch_binary()
        if detected:
            p = Path(detected)
            if p.is_file():
                return p
        return None

    def _resolve_cores_dir(self, ra_bin: Optional[Path] = None) -> Optional[Path]:
        """Individua la cartella `cores/` accanto a retroarch.exe (o directory libretro Linux)."""
        binary = ra_bin or self.resolve_retroarch_binary()
        if binary is not None:
            sibling = binary.parent / "cores"
            if sibling.is_dir():
                return sibling

        if os.name != "nt" and platform.system() != "Windows":
            for cand in (
                Path.home() / ".config" / "retroarch" / "cores",
                Path("/usr/lib/aarch64-linux-gnu/libretro"),
                Path("/usr/lib/x86_64-linux-gnu/libretro"),
                Path("/usr/lib/libretro"),
            ):
                if cand.is_dir():
                    return cand
        return binary.parent / "cores" if binary is not None else None

    def list_installed_cores(self) -> List[str]:
        """Scansiona la cartella `cores/` accanto a retroarch.exe e restituisce i core installati."""
        cores_dir = self._resolve_cores_dir()
        if cores_dir is None or not cores_dir.is_dir():
            return []
        ext = self._core_ext()
        installed: List[str] = []
        for entry in sorted(cores_dir.iterdir(), key=lambda p: p.name.lower()):
            if entry.is_file() and entry.suffix.lower() == ext:
                installed.append(entry.stem)
        return installed

    def get_installed_cores_info(self) -> Dict[str, Any]:
        """Restituisce stato binario RetroArch e lista dei core realmente installati su disco."""
        ra_bin = self.resolve_retroarch_binary()
        cores_dir = self._resolve_cores_dir(ra_bin)
        installed = self.list_installed_cores()
        return {
            "retroarch_found": ra_bin is not None,
            "retroarch_path": str(ra_bin) if ra_bin else str(self._settings.get("retroarch_binary_path", "")),
            "cores_dir": str(cores_dir) if cores_dir else "",
            "installed_cores": installed,
            "count": len(installed),
        }

    def _resolve_core_name(self, system_id: str, core_override: Optional[str] = None) -> Optional[str]:
        """Risolve il nome del core libretro (es. `snes9x_libretro`) dal sistema o override."""
        if core_override and str(core_override).strip():
            raw = str(core_override).strip()
            for suffix in (".dll", ".so"):
                if raw.lower().endswith(suffix):
                    raw = raw[: -len(suffix)]
            return raw

        resolved_sys = SYSTEM_CORE_ALIASES.get(system_id.lower(), system_id.lower())
        cores = LIBRETRO_CORES_BY_SYSTEM.get(resolved_sys, [])
        for c in cores:
            if c.get("default"):
                return str(c["libretro"])
        if cores:
            return str(cores[0]["libretro"])
        return None

    def launch_game(
        self,
        rom_path: str,
        system_id: str,
        core_override: Optional[str] = None,
        orientation: str = "horizontal",
        shader_preset: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Verifica RetroArch, core libretro e ROM su disco, poi avvia RetroArch in modo non-bloccante."""
        ra_bin = self.resolve_retroarch_binary()
        if ra_bin is None:
            configured = str(self._settings.get("retroarch_binary_path", "")).strip()
            return {
                "launched": False,
                "error": (
                    f"Binario RetroArch non trovato su disco"
                    f"{f' ({configured})' if configured else ''}. "
                    r"Installa RetroArch in C:\RetroArch-Win64\retroarch.exe oppure configura il percorso in Impostazioni."
                ),
            }

        rom_str = str(rom_path or "").strip()
        rom_file = Path(rom_str) if rom_str else None
        if rom_file is None or not rom_file.is_file():
            return {
                "launched": False,
                "error": f"File ROM non trovato su disco: '{rom_str or '(vuoto)'}'.",
            }

        core_name = self._resolve_core_name(system_id, core_override)
        if not core_name:
            return {
                "launched": False,
                "error": f"Nessun core libretro configurato per il sistema '{system_id}'.",
            }

        ext = self._core_ext()
        cores_dir = self._resolve_cores_dir(ra_bin)
        if cores_dir is None:
            return {
                "launched": False,
                "error": f"Cartella cores/ non trovata accanto a '{ra_bin}'.",
            }

        candidate_names = [f"{core_name}{ext}"]
        if not core_name.endswith("_libretro"):
            candidate_names.insert(0, f"{core_name}_libretro{ext}")

        core_path: Optional[Path] = None
        for cname in candidate_names:
            cand = cores_dir / cname
            if cand.is_file():
                core_path = cand
                break

        if core_path is None:
            expected = candidate_names[0]
            return {
                "launched": False,
                "error": (
                    f"Core libretro '{expected}' non trovato in '{cores_dir}'. "
                    f"Scaricalo dal Core Downloader di RetroArch."
                ),
            }

        ra_log_file = self.data_dir / "retroarch_last.log"
        spincade_log_file = self.data_dir / "spincade.log"
        effective_shader = (shader_preset or self._settings.get("shader_preset") or "none").strip()
        integer_scaling = bool(self._settings.get("integer_scaling", False))

        # Costruisce un override config per applicare davvero Integer Scaling & Shader Preset in RetroArch
        override_cfg = self.data_dir / "retroarch_override.cfg"
        shader_file = self._resolve_shader_file(ra_bin.parent, effective_shader)
        shader_enabled = bool(effective_shader != "none" and shader_file is not None)
        try:
            lines = [
                f'video_scale_integer = "{"true" if integer_scaling else "false"}"',
                f'video_shader_enable = "{"true" if shader_enabled else "false"}"',
            ]
            if shader_enabled and shader_file is not None:
                lines.append(f'video_shader = "{shader_file}"')
            override_cfg.write_text("\n".join(lines) + "\n", encoding="utf-8")
        except Exception:
            pass

        cmd = [
            str(ra_bin),
            "-f",
            "--verbose",
            "--log-file",
            str(ra_log_file),
            "--appendconfig",
            str(override_cfg),
        ]
        if shader_enabled and shader_file is not None:
            cmd.extend(["--set-shader", str(shader_file)])
        cmd.extend(["-L", str(core_path), str(rom_file.resolve())])
        try:
            from datetime import datetime
            try:
                with spincade_log_file.open("a", encoding="utf-8") as lf:
                    lf.write(
                        f"[{datetime.now().isoformat(timespec='seconds')}] LAUNCH system={system} "
                        f"core={core_path.name} rom={rom_file.name} shader={effective_shader} "
                        f"shader_file={shader_file.name if shader_file else 'none'} int_scale={integer_scaling}\n"
                    )
            except Exception:
                pass
            popen_kwargs: Dict[str, Any] = {
                "cwd": str(ra_bin.parent),
                "stdin": subprocess.DEVNULL,
                "stdout": subprocess.DEVNULL,
                "stderr": subprocess.DEVNULL,
            }
            if os.name == "nt":
                si = subprocess.STARTUPINFO()
                si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                si.wShowWindow = 1  # SW_SHOWNORMAL — visible foreground window
                popen_kwargs["startupinfo"] = si
                popen_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
            proc = subprocess.Popen(cmd, **popen_kwargs)
            # Protezione anti-blocco: verifica che RetroArch non si chiuda subito (es. ROM/core incompatibile)
            # prima di ridurre a icona SpinCade.
            import time
            early_rc: Optional[int] = None
            for _ in range(6):
                time.sleep(0.1)
                early_rc = proc.poll()
                if early_rc is not None:
                    break
            if early_rc is not None:
                self._active_proc = None
                self.restore_spincade_window()
                return {
                    "launched": False,
                    "core": core_path.stem,
                    "error": (
                        f"RetroArch si è chiuso subito all'avvio (codice {early_rc}) con il core "
                        f"'{core_path.stem}'. Controlla il formato della ROM oppure cambia core con il tasto C."
                    ),
                }
            self._active_proc = proc
            self.minimize_spincade_window()
        except Exception as exc:
            return {
                "launched": False,
                "error": f"Errore durante l'avvio di RetroArch: {exc}",
            }

        resolved_sys = SYSTEM_CORE_ALIASES.get(system_id.lower(), system_id.lower())
        return {
            "launched": True,
            "pid": proc.pid,
            "core": core_path.stem,
            "core_path": str(core_path),
            "rom": str(rom_file.resolve()),
            "system": resolved_sys,
            "orientation": orientation,
            "shader_preset": shader_preset or self._settings.get("shader_preset", "none"),
            "command": cmd,
        }

    def _resolve_shader_file(self, ra_dir: Path, shader_id: str) -> Optional[Path]:
        """Risolve il preset .slangp/.glslp reale in base al video_driver di RetroArch."""
        aliases = {
            "crt-light": "scanlines",
            "crt-phosphor": "zfast-crt",
        }
        shader_id = aliases.get((shader_id or "").strip().lower(), (shader_id or "").strip().lower())
        if not shader_id or shader_id == "none":
            return None
        shaders_root = ra_dir / "shaders"
        if not shaders_root.is_dir():
            return None

        # Rileva video_driver da retroarch.cfg (gl -> glslp, glcore/vulkan/d3d11/d3d12 -> slangp)
        use_slang = True
        cfg_path = ra_dir / "retroarch.cfg"
        try:
            if cfg_path.is_file():
                for line in cfg_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                    if line.strip().startswith("video_driver"):
                        drv = line.split("=", 1)[1].strip().strip('"').lower()
                        if drv in ("gl", "gl1"):
                            use_slang = False
                        break
        except Exception:
            pass

        slang_candidates: Dict[str, List[str]] = {
            "scanlines": [
                "shaders_slang/scanlines/res-independent-scanlines.slangp",
                "shaders_slang/scanlines/scanline-fract.slangp",
                "shaders_slang/scanlines/integer-scaling-scanlines.slangp",
                "shaders_slang/crt/crt-easymode.slangp",
            ],
            "zfast-crt": [
                "shaders_slang/crt/zfast-crt-geo.slangp",
                "shaders_slang/crt/zfast-crt-curvature.slangp",
                "shaders_slang/crt/zfast-crt-composite.slangp",
                "shaders_slang/crt/crt-easymode.slangp",
            ],
            "crt-geom": [
                "shaders_slang/crt/crt-geom.slangp",
                "shaders_slang/crt/crt-geom-mini.slangp",
                "shaders_slang/crt/fake-crt-geom-potato.slangp",
            ],
            "lcd-grid": [
                "shaders_slang/handheld/lcd-grid-v2.slangp",
                "shaders_slang/handheld/lcd-grid.slangp",
                "shaders_slang/handheld/lcd-shader.slangp",
            ],
        }
        glsl_candidates: Dict[str, List[str]] = {
            "scanlines": [
                "shaders_glsl/scanlines/scanline.glslp",
                "shaders_glsl/crt/GritsScanlines.glslp",
                "shaders_glsl/crt/crt-easymode.glslp",
            ],
            "zfast-crt": [
                "shaders_glsl/crt/zfast_crt_geo.glslp",
                "shaders_glsl/crt/zfast_crt_nogeo.glslp",
                "shaders_glsl/crt/zfast_crt.glslp",
            ],
            "crt-geom": [
                "shaders_glsl/crt/crt-geom.glslp",
                "shaders_glsl/crt/crt-geom-mini.glslp",
                "shaders_glsl/crt/fake-CRT-Geom.glslp",
            ],
            "lcd-grid": [
                "shaders_glsl/handheld/lcd-grid-v2.glslp",
                "shaders_glsl/handheld/lcd3x.glslp",
                "shaders_glsl/handheld/lcd1x.glslp",
            ],
        }

        ordered = (
            (slang_candidates.get(shader_id, []) + glsl_candidates.get(shader_id, []))
            if use_slang
            else (glsl_candidates.get(shader_id, []) + slang_candidates.get(shader_id, []))
        )
        for rel in ordered:
            p = shaders_root / rel
            if p.is_file():
                return p
        return None

    def get_active_process(self) -> Optional[subprocess.Popen]:
        return getattr(self, "_active_proc", None)

    def _find_spincade_hwnd(self) -> Optional[int]:
        """Trova la finestra del browser che ospita SpinCade su Windows."""
        if os.name != "nt":
            return None
        try:
            import ctypes
            user32 = ctypes.windll.user32
            found: List[int] = []
            WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)

            def callback(hwnd: int, _lparam: int) -> bool:
                if not user32.IsWindowVisible(hwnd):
                    return True
                length = user32.GetWindowTextLengthW(hwnd)
                if length <= 0:
                    return True
                buf = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buf, length + 1)
                title = buf.value
                if "SpinCade" in title and "RetroLab Backend" not in title:
                    found.append(hwnd)
                    return False
                return True

            user32.EnumWindows(WNDENUMPROC(callback), 0)
            return found[0] if found else None
        except Exception:
            return None

    def minimize_spincade_window(self) -> None:
        """Evita ShowWindow(SW_MINIMIZE) cross-thread su pywebview/WebView2 (causa freeze/black screen al rientro)."""
        if os.name != "nt":
            return
        # Su SpinCade.exe (pywebview WinForms + Edge WebView2), minimizzare da un thread
        # di background manda in freeze il surface D3D di WebView2. RetroArch si apre già in primo piano.
        if getattr(sys, "frozen", False):
            return
        try:
            import ctypes
            hwnd = self._find_spincade_hwnd()
            if hwnd:
                self._spincade_hwnd = hwnd
                ctypes.windll.user32.ShowWindow(hwnd, 6)  # SW_MINIMIZE
        except Exception:
            pass

    def restore_spincade_window(self) -> None:
        """Riporta in primo piano la finestra SpinCade alla chiusura di RetroArch senza freeze WebView2."""
        if os.name != "nt":
            return
        try:
            import ctypes
            user32 = ctypes.windll.user32
            hwnd = getattr(self, "_spincade_hwnd", None) or self._find_spincade_hwnd()
            if hwnd:
                if not getattr(sys, "frozen", False):
                    user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                user32.SetForegroundWindow(hwnd)
        except Exception:
            pass
