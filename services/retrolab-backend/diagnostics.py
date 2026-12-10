"""
RetroLab OS v0.2.0 - Diagnostica BIOS & ROMset (diagnostics.py)

Fornisce:
- Verifica reale MD5 dei file BIOS essenziali in `data/bios/` per tutti i 29 sistemi
  (`neogeo.zip`, `scph5501.bin`, `dc_boot.bin`, `dc_flash.bin`, `gba_bios.bin`,
   `syscard3.pce`, `kernal` C64, `bios_CD_U.bin`, `bios_CD_E.bin`, `saturn_bios.bin`,
   `lynxboot.img`, `bios7.bin`, `bios9.bin`, `kick34005.A500`, `MSX2.ROM`).
- Scansione diagnostica del catalogo + `data/roms/` (estensioni valide per i 29 sistemi,
  file vuoti/corrotti, dipendenze parent/clone Arcade, giochi senza artwork).
"""

from __future__ import annotations

import hashlib
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

from gamelist import GamelistManager, SYSTEM_DEFINITIONS, normalize_system_id

# Definizione BIOS essenziali con MD5 standard RetroArch (15 file su tutti i 29 sistemi)
BIOS_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "filename": "neogeo.zip",
        "system": "neogeo",
        "system_name": "Neo Geo AES / MVS",
        "required": True,
        "accept_any_valid_zip": True,
        "expected_md5": "dffb72f116d36d025068b23970a4f6df",
        "accepted_md5s": {
            "dffb72f116d36d025068b23970a4f6df",
            "00e09b79c6d635d3a36d2d7b89c1d3e9",
        },
        "subpaths": ["neogeo.zip"],
    },
    {
        "filename": "scph5501.bin",
        "system": "ps1",
        "system_name": "PlayStation 1 (NTSC-U)",
        "required": True,
        "expected_md5": "490f666e1afb15b7362b406ed1cea246",
        "accepted_md5s": {"490f666e1afb15b7362b406ed1cea246"},
        "subpaths": ["scph5501.bin", "SCPH5501.BIN"],
    },
    {
        "filename": "bios_CD_U.bin",
        "system": "segacd",
        "system_name": "SEGA Mega-CD / Sega CD (USA)",
        "required": True,
        "expected_md5": "2efd74e3232ff260e371b99f84024f7f",
        "accepted_md5s": {
            "2efd74e3232ff260e371b99f84024f7f",
            "854b9150240a198070150e4566ae1290",
        },
        "subpaths": ["bios_CD_U.bin", "BIOS_CD_U.BIN"],
    },
    {
        "filename": "bios_CD_E.bin",
        "system": "segacd",
        "system_name": "SEGA Mega-CD (EUR)",
        "required": False,
        "expected_md5": "e66fa1dc5820d254611fdcdba0662372",
        "accepted_md5s": {"e66fa1dc5820d254611fdcdba0662372"},
        "subpaths": ["bios_CD_E.bin", "BIOS_CD_E.BIN"],
    },
    {
        "filename": "saturn_bios.bin",
        "system": "saturn",
        "system_name": "SEGA Saturn",
        "required": True,
        "expected_md5": "af5828fdff51384f99b3c4926be27762",
        "accepted_md5s": {
            "af5828fdff51384f99b3c4926be27762",
            "85ec9ca47d8f6807718151cbcca8b964",
            "3240872c70984b6cbfda1586cab68dbe",
        },
        "subpaths": ["saturn_bios.bin", "sega_101.bin", "mpr-17933.bin"],
    },
    {
        "filename": "dc_boot.bin",
        "system": "dreamcast",
        "system_name": "SEGA Dreamcast (BIOS)",
        "required": True,
        "expected_md5": "e10c53c2f8b90bab96ead2d368858623",
        "accepted_md5s": {"e10c53c2f8b90bab96ead2d368858623"},
        "subpaths": ["dc_boot.bin", "dc/dc_boot.bin"],
    },
    {
        "filename": "dc_flash.bin",
        "system": "dreamcast",
        "system_name": "SEGA Dreamcast (Flash — auto-creato da Flycast)",
        "required": False,
        "expected_md5": "0a93f7940c455905bea6e392dfde92a4",
        "accepted_md5s": {
            "0a93f7940c455905bea6e392dfde92a4",
            "b05a0c32f8a1e72c64301f7438b473a1",
        },
        "subpaths": ["dc_flash.bin", "dc/dc_flash.bin"],
    },
    {
        "filename": "gba_bios.bin",
        "system": "gba",
        "system_name": "Game Boy Advance",
        "required": False,
        "expected_md5": "a860e8c0b6d573d191e4ec7db1b1e4f6",
        "accepted_md5s": {"a860e8c0b6d573d191e4ec7db1b1e4f6"},
        "subpaths": ["gba_bios.bin"],
    },
    {
        "filename": "bios7.bin",
        "system": "nds",
        "system_name": "Nintendo DS (ARM7 BIOS)",
        "required": True,
        "expected_md5": "df692a80a5b1bc90728bc3dfc76cd948",
        "accepted_md5s": {"df692a80a5b1bc90728bc3dfc76cd948"},
        "subpaths": ["bios7.bin", "nds/bios7.bin"],
    },
    {
        "filename": "bios9.bin",
        "system": "nds",
        "system_name": "Nintendo DS (ARM9 BIOS)",
        "required": True,
        "expected_md5": "a392174eb3e572fed6447e956bde4b25",
        "accepted_md5s": {"a392174eb3e572fed6447e956bde4b25"},
        "subpaths": ["bios9.bin", "nds/bios9.bin"],
    },
    {
        "filename": "lynxboot.img",
        "system": "lynx",
        "system_name": "Atari Lynx",
        "required": True,
        "expected_md5": "fcd403db69f54290b51035d82f835e7b",
        "accepted_md5s": {"fcd403db69f54290b51035d82f835e7b"},
        "subpaths": ["lynxboot.img", "LYNXBOOT.IMG"],
    },
    {
        "filename": "syscard3.pce",
        "system": "pcengine",
        "system_name": "PC Engine CD / TurboGrafx-CD",
        "required": False,
        "expected_md5": "38179df8f4ac870017db21ebcbf53114",
        "accepted_md5s": {"38179df8f4ac870017db21ebcbf53114"},
        "subpaths": ["syscard3.pce"],
    },
    {
        "filename": "kernal",
        "system": "c64",
        "system_name": "Commodore 64 (integrato in VICE x64)",
        "required": False,
        "expected_md5": "39065497630802346bce17963f13c092",
        "accepted_md5s": {"39065497630802346bce17963f13c092"},
        "subpaths": ["kernal", "vice/kernal", "c64/kernal"],
    },
    {
        "filename": "kick34005.A500",
        "system": "amiga",
        "system_name": "Commodore Amiga (Kickstart 1.3 A500)",
        "required": True,
        "expected_md5": "82a21c1890cae844b3df741f2762d48d",
        "accepted_md5s": {
            "82a21c1890cae844b3df741f2762d48d",
            "89da1838a24460e4b93f4f0c5d92d48d",
        },
        "subpaths": ["kick34005.A500", "kick34005.a500", "amiga/kick34005.A500"],
    },
    {
        "filename": "MSX2.ROM",
        "system": "msx",
        "system_name": "MSX2 System ROM (blueMSX / C-BIOS)",
        "required": False,
        "expected_md5": "ec3a01c91f24fbddcbcab0ad301bc9ef",
        "accepted_md5s": {"ec3a01c91f24fbddcbcab0ad301bc9ef"},
        "subpaths": ["MSX2.ROM", "msx2.rom", "Databases/MSX2.ROM", "Machines/MSX2/MSX2.ROM"],
    },
]

# Mappa dipendenze parent/clone Arcade & Neo Geo (esempi comuni MAME / FBNeo)
ARCADE_CLONE_PARENTS: Dict[str, str] = {
    "sf2ce.zip": "sf2.zip",
    "sf2hf.zip": "sf2.zip",
    "ddonpachj.zip": "ddonpach.zip",
    "pacmanf.zip": "pacman.zip",
    "mspacman.zip": "pacman.zip",
    "galagamw.zip": "galaga.zip",
    "arkanoidu.zip": "arkanoid.zip",
    "mslug2t.zip": "mslug2.zip",
    "kof98h.zip": "kof98.zip",
}


def compute_md5(file_path: Path) -> str:
    """Calcola l'hash MD5 reale di un file su disco leggendo a blocchi."""
    hasher = hashlib.md5()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            hasher.update(chunk)
    return hasher.hexdigest().lower()


class DiagnosticsManager:
    """Motore diagnostico per BIOS (MD5 reale) e integrità ROMset."""

    def __init__(self, data_dir: Path, gamelist: GamelistManager) -> None:
        self.data_dir = data_dir
        self.bios_dir = self.data_dir / "bios"
        self.roms_dir = self.data_dir / "roms"
        self.gamelist = gamelist
        self.ensure_directories()

    def ensure_directories(self) -> None:
        """Crea `data/bios/` e `data/roms/` se non esistono."""
        self.bios_dir.mkdir(parents=True, exist_ok=True)
        self.roms_dir.mkdir(parents=True, exist_ok=True)

    def _valid_extensions_for(self, system: str) -> Set[str]:
        norm = normalize_system_id(system)
        if norm in SYSTEM_DEFINITIONS:
            return {ext.lower() for ext in SYSTEM_DEFINITIONS[norm].get("extensions", [])}
        all_exts: Set[str] = set()
        for meta in SYSTEM_DEFINITIONS.values():
            all_exts.update(e.lower() for e in meta.get("extensions", []))
        return all_exts

    def _bios_search_dirs(self) -> List[Path]:
        """Restituisce tutte le cartelle in cui cercare i BIOS (RetroArch system/ + data/bios/)."""
        dirs: List[Path] = []
        candidates: List[Path] = [
            Path(r"C:\RetroArch-Win64\system"),
            Path.home() / "AppData" / "Roaming" / "RetroArch" / "system",
            Path("/data/bios"),
            Path.home() / ".config" / "retroarch" / "system",
            self.bios_dir,
            self.roms_dir / "neogeo",
        ]
        for d in candidates:
            if d.is_dir() and d not in dirs:
                dirs.append(d)
        return dirs

    def check_bios(self) -> Dict[str, Any]:
        """
        Controlla i file BIOS reali sia in `C:\\RetroArch-Win64\\system\\` (e RetroArch system/)
        sia in `data/bios/`, calcolando l'MD5 effettivo.
        Restituisce per ognuno: filename, system, required, status, expected_md5, actual_md5, path.
        """
        self.ensure_directories()
        search_dirs = self._bios_search_dirs()
        primary_dir = search_dirs[0] if search_dirs else self.bios_dir
        items: List[Dict[str, Any]] = []
        counts = {"ok": 0, "missing": 0, "bad_hash": 0}

        for entry in BIOS_DEFINITIONS:
            expected_md5: str = entry["expected_md5"]
            accepted_md5s: Set[str] = entry["accepted_md5s"]
            found_path: Optional[Path] = None

            for base_dir in search_dirs:
                for rel in entry["subpaths"]:
                    candidate = base_dir / rel
                    if candidate.is_file():
                        found_path = candidate
                        break
                if found_path is not None:
                    break

            default_path = primary_dir / entry["filename"]
            actual_md5: Optional[str] = None

            if found_path is None:
                status = "missing"
                resolved_path = str(default_path)
            else:
                resolved_path = str(found_path)
                try:
                    actual_md5 = compute_md5(found_path)
                    if actual_md5 in accepted_md5s:
                        status = "ok"
                    elif entry.get("accept_any_valid_zip") and zipfile.is_zipfile(found_path) and found_path.stat().st_size > 1024:
                        status = "ok"
                    else:
                        status = "bad_hash"
                except OSError:
                    status = "bad_hash"
                    actual_md5 = None

            counts[status] += 1
            items.append(
                {
                    "filename": entry["filename"],
                    "system": entry["system"],
                    "system_name": entry["system_name"],
                    "required": bool(entry["required"]),
                    "status": status,
                    "expected_md5": expected_md5,
                    "actual_md5": actual_md5,
                    "path": resolved_path,
                }
            )

        required_missing = sum(
            1 for item in items if item["required"] and item["status"] != "ok"
        )

        return {
            "bios_dir": str(self.bios_dir),
            "summary": {
                "total": len(items),
                "ok": counts["ok"],
                "missing": counts["missing"],
                "bad_hash": counts["bad_hash"],
                "required_issues": required_missing,
                "healthy": required_missing == 0 and counts["bad_hash"] == 0,
            },
            "items": items,
        }

    def check_romset(self) -> Dict[str, Any]:
        """
        Scansiona il catalogo + `data/roms/` (e `data/uploads/`), verificando:
        - estensioni valide per sistema
        - file vuoti (0 byte) o archivi `.zip` corrotti
        - dipendenze parent/clone Arcade
        - giochi senza artwork / non scrapati
        """
        self.ensure_directories()
        games = self.gamelist.list_games()
        warnings: List[Dict[str, Any]] = []

        invalid_ext_count = 0
        empty_or_corrupt_count = 0
        missing_parent_count = 0
        missing_artwork_count = 0
        disk_files_count = 0
        valid_disk_files = 0

        # 1. Controllo file reali su disco in data/roms/ (organizzati in sottocartelle per sistema o root)
        disk_filenames: Set[str] = set()
        if self.roms_dir.exists():
            for path in sorted(self.roms_dir.rglob("*")):
                if not path.is_file():
                    continue
                disk_files_count += 1
                fname = path.name
                disk_filenames.add(fname.lower())

                rel_parts = path.relative_to(self.roms_dir).parts
                inferred_system = rel_parts[0].lower() if len(rel_parts) > 1 else "all"
                valid_exts = self._valid_extensions_for(inferred_system)
                ext = path.suffix.lower()

                file_ok = True
                if ext not in valid_exts:
                    invalid_ext_count += 1
                    file_ok = False
                    warnings.append(
                        {
                            "code": "invalid_extension",
                            "severity": "warning",
                            "system": inferred_system,
                            "filename": fname,
                            "path": str(path),
                            "message": f"Estensione '{ext or '(nessuna)'}' non valida per il sistema '{inferred_system}'.",
                        }
                    )

                try:
                    size = path.stat().st_size
                except OSError:
                    size = 0

                if size == 0:
                    empty_or_corrupt_count += 1
                    file_ok = False
                    warnings.append(
                        {
                            "code": "empty_file",
                            "severity": "error",
                            "system": inferred_system,
                            "filename": fname,
                            "path": str(path),
                            "message": f"File ROM vuoto (0 byte): {fname}.",
                        }
                    )
                elif ext == ".zip":
                    try:
                        with zipfile.ZipFile(path, "r") as zf:
                            bad = zf.testzip()
                            if bad is not None:
                                raise zipfile.BadZipFile(f"CRC corrotto su {bad}")
                    except (zipfile.BadZipFile, OSError) as exc:
                        empty_or_corrupt_count += 1
                        file_ok = False
                        warnings.append(
                            {
                                "code": "corrupt_archive",
                                "severity": "error",
                                "system": inferred_system,
                                "filename": fname,
                                "path": str(path),
                                "message": f"Archivio ZIP corrotto ({fname}): {exc}",
                            }
                        )

                if file_ok:
                    valid_disk_files += 1

        # 2. Controllo catalogo (estensioni, artwork/scraping, parent/clone Arcade)
        catalog_filenames: Set[str] = {str(g.get("filename", "")).lower() for g in games}
        all_known_roms = catalog_filenames | disk_filenames

        for game in games:
            sys_id = str(game.get("system", "arcade")).lower()
            fname = str(game.get("filename", ""))
            ext = Path(fname).suffix.lower()
            valid_exts = self._valid_extensions_for(sys_id)

            if ext not in valid_exts:
                invalid_ext_count += 1
                warnings.append(
                    {
                        "code": "catalog_invalid_extension",
                        "severity": "warning",
                        "system": sys_id,
                        "game_id": game.get("id"),
                        "filename": fname,
                        "message": f"'{game.get('title')}' ({fname}) ha estensione '{ext}' non prevista per {sys_id.upper()}.",
                    }
                )

            # Verifica artwork / metadati scrapati
            has_artwork = bool(game.get("scraped")) or bool(game.get("artwork")) or bool(game.get("image"))
            if not has_artwork:
                missing_artwork_count += 1
                warnings.append(
                    {
                        "code": "missing_artwork",
                        "severity": "info",
                        "system": sys_id,
                        "game_id": game.get("id"),
                        "filename": fname,
                        "message": f"'{game.get('title')}' non ha ancora artwork/metadati scrapati.",
                    }
                )

            # Verifica dipendenze parent/clone Arcade
            if sys_id in ("arcade", "neogeo"):
                parent_rom = ARCADE_CLONE_PARENTS.get(fname.lower())
                if parent_rom and parent_rom not in all_known_roms:
                    missing_parent_count += 1
                    warnings.append(
                        {
                            "code": "missing_parent_rom",
                            "severity": "warning",
                            "system": sys_id,
                            "game_id": game.get("id"),
                            "filename": fname,
                            "parent_required": parent_rom,
                            "message": f"Clone Arcade '{fname}' richiede il parent ROM '{parent_rom}' (in split-set).",
                        }
                    )

        status = "ok"
        if empty_or_corrupt_count > 0:
            status = "error"
        elif invalid_ext_count > 0 or missing_parent_count > 0 or missing_artwork_count > 0:
            status = "warning"

        return {
            "roms_dir": str(self.roms_dir),
            "status": status,
            "summary": {
                "catalog_games": len(games),
                "disk_files": disk_files_count,
                "valid_disk_files": valid_disk_files,
                "invalid_extension": invalid_ext_count,
                "empty_or_corrupt": empty_or_corrupt_count,
                "missing_parents": missing_parent_count,
                "missing_artwork": missing_artwork_count,
                "warnings_count": len(warnings),
            },
            "warnings": warnings,
        }
