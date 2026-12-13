"""
RetroLab OS v0.2.0 - Backend Unificato (`rgr-hardware` + `rgr-web`)

Server FastAPI su porta 8080 (`0.0.0.0:8080`):
- WebSocket Hub `/ws` condiviso tra SpinCade Frontend (`localhost:5173`) e Web Companion Dashboard
- API REST `/api/v1/*` per motore, catalogo ROM ES-DE, scraper, diagnostica BIOS/ROMset,
  RetroArch core/shader/settings, Updater GitHub Releases, Theme Store, hardware live tester e sistema
- Static SPA RetroLab Web Companion servita da `static/index.html`
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Set

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from diagnostics import DiagnosticsManager
from gamelist import GamelistManager, VALID_ORIENTATIONS
from hardware_driver import create_hardware_driver
from retroarch_manager import RetroArchManager, VALID_LANGUAGES, VALID_SHADERS
from scraper import RealScraperEngine
from updater import APP_VERSION, BUILTIN_THEME_IDS, UpdaterAndThemeStore

BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
if os.environ.get("SPINCADE_DATA_DIR"):
    DATA_DIR = Path(os.environ["SPINCADE_DATA_DIR"])
elif getattr(sys, "frozen", False):
    DATA_DIR = Path(sys.executable).resolve().parent / "data"
else:
    DATA_DIR = Path(__file__).resolve().parent / "data"
MEDIA_DIR = DATA_DIR / "media"
STATIC_DIR = BASE_DIR / "static"
SPINCADE_DIST_DIR = Path(os.environ.get("SPINCADE_DIST_DIR", str(BASE_DIR / "spincade_dist")))

VALID_THEMES = set(BUILTIN_THEME_IDS)


# ---------------------------------------------------------------------------
# Modelli Pydantic (REST API)
# ---------------------------------------------------------------------------


class RotateRequest(BaseModel):
    target_angle: int = Field(..., description="Angolo target del monitor: 0 (Orizzontale) o 90 (Verticale)")


class ThemeRequest(BaseModel):
    theme: str = Field(..., description="ID Tema SpinCade (8 integrati o community installati)")


class SmartStayRequest(BaseModel):
    enabled: bool


class GamePatchRequest(BaseModel):
    orientation: Optional[str] = None
    c64_jump_button: Optional[bool] = None
    favorite: Optional[bool] = None
    core_override: Optional[str] = None
    shader_override: Optional[str] = None
    title: Optional[str] = None


class GameLaunchRequest(BaseModel):
    core: Optional[str] = None
    shader: Optional[str] = None


class RetroArchSettingsRequest(BaseModel):
    shader_preset: Optional[str] = Field(
        None, description="none | scanlines | zfast-crt | crt-geom | lcd-grid"
    )
    integer_scaling: Optional[bool] = None
    language: Optional[str] = Field(None, description="it | en | es | de | fr")
    bgm_enabled: Optional[bool] = None
    bgm_volume: Optional[float] = Field(None, ge=0.0, le=1.0)
    retroarch_binary_path: Optional[str] = None
    github_owner: Optional[str] = None
    github_repo: Optional[str] = None
    screenscraper_user: Optional[str] = None
    screenscraper_pass: Optional[str] = None
    thegamesdb_api_key: Optional[str] = None


class UpdateDownloadRequest(BaseModel):
    version: Optional[str] = None


class InputSimRequest(BaseModel):
    player: int = Field(1, ge=1, le=2)
    control: str
    pressed: bool


class SpinnerSimRequest(BaseModel):
    delta_deg: float = Field(..., ge=-720.0, le=720.0)


class WifiConnectRequest(BaseModel):
    ssid: str
    password: str = ""


class BluetoothActionRequest(BaseModel):
    mac: str
    action: str = Field("connect", description="connect | disconnect | pair")


class AudioUpdateRequest(BaseModel):
    volume: Optional[int] = Field(None, ge=0, le=100)
    muted: Optional[bool] = None
    output_sink: Optional[str] = None


VALID_POWER_ACTIONS = {"shutdown", "reboot", "standby", "wake", "exit_app", "restart_ui"}


class PowerActionRequest(BaseModel):
    action: str = Field(
        ...,
        description="Azione di alimentazione: shutdown | reboot | standby | wake | exit_app | restart_ui",
    )
    confirm: bool = Field(
        False,
        description="Conferma esplicita richiesta su Windows per shutdown/reboot",
    )


# ---------------------------------------------------------------------------
# WebSocket Connection Manager
# ---------------------------------------------------------------------------


class ConnectionManager:
    """Gestisce tutte le connessioni WebSocket attive (SpinCade + Web Companion)."""

    def __init__(self) -> None:
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self.active_connections.discard(websocket)

    async def send_personal(self, websocket: WebSocket, payload: Dict[str, Any]) -> None:
        try:
            await websocket.send_text(json.dumps(payload))
        except Exception:
            self.disconnect(websocket)

    async def broadcast(self, payload: Dict[str, Any]) -> None:
        if not self.active_connections:
            return
        message = json.dumps(payload)
        dead: List[WebSocket] = []
        for ws in list(self.active_connections):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


# ---------------------------------------------------------------------------
# Stato Applicazione Unificato
# ---------------------------------------------------------------------------


class RetroLabState:
    def __init__(self) -> None:
        self.driver = create_hardware_driver()
        self.retroarch = RetroArchManager(DATA_DIR)
        self.gamelist = GamelistManager(DATA_DIR)
        self.gamelist.scan_disk_roms(language=self.retroarch.get_settings().get("language", "it"))
        self.scraper = RealScraperEngine(DATA_DIR, self.gamelist, self.retroarch)
        self.diagnostics = DiagnosticsManager(DATA_DIR, self.gamelist)
        self.updater = UpdaterAndThemeStore(DATA_DIR, self.retroarch)
        self.ws_hub = ConnectionManager()

        saved = self.retroarch.get_settings()
        saved_theme = str(saved.get("theme", "cyber-neon"))
        self.theme: str = (
            saved_theme if saved_theme in self.updater.get_valid_theme_ids() else "cyber-neon"
        )
        self.smart_stay: bool = bool(saved.get("smart_stay", True))

        # Stato simulato Sistema (pronto per nmcli / bluetoothctl / PipeWire su Pi 5)
        self.wifi_connected_ssid: str = "RetroLab-5GHz"
        self.wifi_networks: List[Dict[str, Any]] = [
            {"ssid": "RetroLab-5GHz", "signal": 94, "security": "WPA3", "band": "5 GHz", "connected": True},
            {"ssid": "ArcadeRoom-Mesh", "signal": 78, "security": "WPA2", "band": "5 GHz", "connected": False},
            {"ssid": "Home-IoT-2.4", "signal": 62, "security": "WPA2", "band": "2.4 GHz", "connected": False},
            {"ssid": "Guest-WiFi", "signal": 41, "security": "OPEN", "band": "2.4 GHz", "connected": False},
        ]
        self.bt_devices: List[Dict[str, Any]] = [
            {"mac": "E4:17:D8:12:4A:90", "name": "8BitDo M30 Arcade Pad", "type": "gamepad", "paired": True, "connected": True, "battery": 86},
            {"mac": "7C:66:EF:91:0B:22", "name": "Sony WH-1000XM5", "type": "audio", "paired": True, "connected": False, "battery": 74},
            {"mac": "A0:5A:5C:33:8D:11", "name": "DualSense Wireless Controller", "type": "gamepad", "paired": False, "connected": False, "battery": None},
        ]
        self.audio: Dict[str, Any] = {
            "backend": "PipeWire (Mock su Windows / reale su Pi 5)",
            "volume": 72,
            "muted": False,
            "output_sink": "cabinet_amp",
            "sinks": [
                {"id": "cabinet_amp", "label": "Amplificatore Stereo Cabinato (I2S DAC)"},
                {"id": "hdmi_0", "label": "HDMI-A-1 Monitor Audio"},
                {"id": "bt_a2dp", "label": "Cuffie Bluetooth (A2DP)"},
            ],
        }

        self._active_tasks: Set[asyncio.Task[Any]] = set()
        self.desktop_exit_hook: Optional[Callable[[], None]] = None

    def track_task(self, coro: Any) -> asyncio.Task[Any]:
        task = asyncio.create_task(coro)
        self._active_tasks.add(task)
        task.add_done_callback(self._active_tasks.discard)
        return task

    @staticmethod
    def detect_host_platform() -> Dict[str, Any]:
        """Rileva la piattaforma reale (windows, macos, linux, retrolab_pi5) e l'architettura CPU."""
        import platform as _plat
        sys_name = _plat.system().lower()
        arch = _plat.machine().lower() or "unknown"
        is_pi = False
        if sys_name == "linux":
            try:
                model = Path("/proc/device-tree/model").read_text(encoding="utf-8", errors="ignore")
                if "raspberry pi" in model.lower():
                    is_pi = True
            except OSError:
                pass
        if is_pi:
            host_platform = "retrolab_pi5"
        elif sys_name == "windows":
            host_platform = "windows"
        elif sys_name == "darwin":
            host_platform = "macos"
        else:
            host_platform = "linux"
        return {
            "host_platform": host_platform,
            "host_arch": arch,
            "is_pi5_cabinet": is_pi,
        }

    def build_ws_state_payload(self) -> Dict[str, Any]:
        """Contratto WebSocket condiviso `state` con SpinCade e Web Companion."""
        ra = self.retroarch.get_settings()
        host_info = self.detect_host_platform()
        return {
            "type": "state",
            "version": APP_VERSION,
            **host_info,
            "angle": round(self.driver.angle, 1),
            "orientation": self.driver.orientation,
            "rotating": self.driver.rotating,
            "target_angle": self.driver.target_angle,
            "p2_connected": self.driver.p2_connected,
            "smart_stay": self.smart_stay,
            "theme": self.theme,
            "endstop_horiz": self.driver.endstop_horiz,
            "endstop_vert": self.driver.endstop_vert,
            "shader_preset": ra.get("shader_preset", "zfast-crt"),
            "integer_scaling": ra.get("integer_scaling", True),
            "language": ra.get("language", "it"),
            "bgm_enabled": ra.get("bgm_enabled", True),
            "bgm_volume": ra.get("bgm_volume", 0.35),
        }

    async def trigger_rotation(self, target_angle: int) -> None:
        target = 90 if int(target_angle) >= 45 else 0

        async def _run() -> None:
            await self.driver.rotate_to(
                target,
                on_progress=self.ws_hub.broadcast,
                on_complete=self.ws_hub.broadcast,
            )

        self.track_task(_run())

    async def set_theme(self, theme: str) -> str:
        valid = self.updater.get_valid_theme_ids()
        if theme not in valid:
            raise ValueError(f"Tema non valido: {theme}. Validi: {sorted(valid)}")
        self.theme = theme
        updated = self.retroarch.update_settings({"theme": self.theme})
        await self.ws_hub.broadcast({"type": "theme_changed", "theme": self.theme})
        await self.ws_hub.broadcast({"type": "settings_changed", "settings": updated})
        await self.ws_hub.broadcast(self.build_ws_state_payload())
        return self.theme

    async def set_smart_stay(self, enabled: bool) -> bool:
        self.smart_stay = bool(enabled)
        updated = self.retroarch.update_settings({"smart_stay": self.smart_stay})
        await self.ws_hub.broadcast({"type": "settings_changed", "settings": updated})
        await self.ws_hub.broadcast(self.build_ws_state_payload())
        return self.smart_stay

    async def update_retroarch_settings(self, patch: Dict[str, Any]) -> Dict[str, Any]:
        updated = self.retroarch.update_settings(patch)
        await self.ws_hub.broadcast({"type": "settings_changed", "settings": updated})
        await self.ws_hub.broadcast(self.build_ws_state_payload())
        return updated

    async def toggle_p2(self) -> bool:
        connected = self.driver.toggle_p2_connected()
        await self.ws_hub.broadcast({"type": "p2_status", "p2_connected": connected})
        await self.ws_hub.broadcast(self.build_ws_state_payload())
        return connected

    async def start_scrape(self) -> None:
        async def _run() -> None:
            await self.scraper.run(on_progress=self.ws_hub.broadcast)

        self.track_task(_run())

    async def start_update_download(self, version: Optional[str] = None) -> None:
        async def _run() -> None:
            await self.updater.run_download_update(
                version=version,
                on_progress=self.ws_hub.broadcast,
            )

        self.track_task(_run())


state = RetroLabState()

# ---------------------------------------------------------------------------
# FastAPI App & Middleware
# ---------------------------------------------------------------------------

app = FastAPI(
    title="RetroLab OS Backend (rgr-hardware + rgr-web)",
    version=APP_VERSION,
    description=(
        "Backend unificato RetroLab OS v0.2.0 per controllo motore NEMA 17, ROM ES-DE, "
        "Scraper live, Diagnostica BIOS/ROMset, RetroArch Core/Shader, Updater & Theme Store."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# WebSocket Hub (`/ws`)
# ---------------------------------------------------------------------------


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await state.ws_hub.connect(websocket)
    # Invia subito lo stato completo al client appena connesso
    await state.ws_hub.send_personal(websocket, state.build_ws_state_payload())

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue

            cmd_type = msg.get("type")

            if cmd_type == "rotate":
                target = int(msg.get("target_angle", 0))
                await state.trigger_rotation(target)

            elif cmd_type == "set_theme":
                theme = str(msg.get("theme", ""))
                if theme in state.updater.get_valid_theme_ids():
                    await state.set_theme(theme)

            elif cmd_type == "set_smart_stay":
                await state.set_smart_stay(bool(msg.get("enabled", True)))

            elif cmd_type == "update_settings":
                patch = msg.get("settings") if isinstance(msg.get("settings"), dict) else {}
                try:
                    await state.update_retroarch_settings(patch)
                except ValueError:
                    pass

            elif cmd_type == "toggle_p2_mock":
                await state.toggle_p2()

            elif cmd_type == "start_scrape":
                await state.start_scrape()

            elif cmd_type == "start_update_download":
                await state.start_update_download(msg.get("version"))

            elif cmd_type == "simulate_input":
                res = state.driver.set_input_state(
                    int(msg.get("player", 1)),
                    str(msg.get("control", "")),
                    bool(msg.get("pressed", False)),
                )
                await state.ws_hub.broadcast({"type": "hardware_inputs", **res})

            elif cmd_type == "simulate_spinner":
                delta = float(msg.get("delta_deg", msg.get("delta", 0.0)))
                sp = state.driver.spin_spinner(delta)
                await state.ws_hub.broadcast({"type": "spinner_update", **sp})

            elif cmd_type == "get_state":
                await state.ws_hub.send_personal(websocket, state.build_ws_state_payload())

    except WebSocketDisconnect:
        state.ws_hub.disconnect(websocket)
    except Exception:
        state.ws_hub.disconnect(websocket)


# ---------------------------------------------------------------------------
# API REST `/api/v1/*`
# ---------------------------------------------------------------------------


@app.get("/api/v1/health")
async def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "retrolab-backend",
        "version": APP_VERSION,
        "driver_mode": state.driver.driver_mode,
        "ws_clients": len(state.ws_hub.active_connections),
    }


@app.get("/api/v1/state")
async def get_full_state() -> Dict[str, Any]:
    return {
        **state.build_ws_state_payload(),
        "hardware": state.driver.get_hardware_snapshot(),
        "scrape": state.scraper.scrape_state,
        "retroarch_settings": state.retroarch.get_settings(),
        "update_state": state.updater.update_state,
        "ws_clients": len(state.ws_hub.active_connections),
    }


@app.post("/api/v1/motor/rotate")
async def api_rotate(req: RotateRequest) -> Dict[str, Any]:
    target = 90 if req.target_angle >= 45 else 0
    await state.trigger_rotation(target)
    return {"accepted": True, "target_angle": target}


@app.post("/api/v1/settings/theme")
async def api_set_theme(req: ThemeRequest) -> Dict[str, Any]:
    valid = state.updater.get_valid_theme_ids()
    if req.theme not in valid:
        raise HTTPException(status_code=400, detail=f"Tema non valido. Validi: {sorted(valid)}")
    theme = await state.set_theme(req.theme)
    return {"theme": theme}


@app.post("/api/v1/settings/smart-stay")
async def api_set_smart_stay(req: SmartStayRequest) -> Dict[str, Any]:
    enabled = await state.set_smart_stay(req.enabled)
    return {"smart_stay": enabled}


# --- Diagnostica BIOS & ROMset ---


@app.get("/api/v1/diagnostics/bios")
async def api_diagnostics_bios() -> Dict[str, Any]:
    return state.diagnostics.check_bios()


@app.get("/api/v1/diagnostics/romset")
async def api_diagnostics_romset() -> Dict[str, Any]:
    return state.diagnostics.check_romset()


# --- RetroArch Core, Shader & Settings ---


@app.get("/api/v1/retroarch/status")
async def api_retroarch_status() -> Dict[str, Any]:
    proc = state.retroarch.get_active_process()
    running = bool(proc is not None and proc.poll() is None)
    return {"running": running, "pid": proc.pid if running and proc is not None else None}


@app.get("/api/v1/retroarch/cores")
async def api_retroarch_cores(system: Optional[str] = Query(None)) -> Dict[str, Any]:
    return state.retroarch.get_cores(system=system)


@app.get("/api/v1/retroarch/installed-cores")
async def api_retroarch_installed_cores() -> Dict[str, Any]:
    return state.retroarch.get_installed_cores_info()


@app.get("/api/v1/retroarch/settings")
async def api_get_retroarch_settings() -> Dict[str, Any]:
    return state.retroarch.get_settings()


@app.post("/api/v1/retroarch/settings")
async def api_update_retroarch_settings(req: RetroArchSettingsRequest) -> Dict[str, Any]:
    if req.shader_preset is not None and req.shader_preset not in VALID_SHADERS:
        raise HTTPException(
            status_code=400,
            detail=f"Shader preset non valido. Validi: {sorted(VALID_SHADERS)}",
        )
    if req.language is not None and req.language.lower() not in VALID_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Lingua non valida. Valide: {sorted(VALID_LANGUAGES)}",
        )
    try:
        updated = await state.update_retroarch_settings(req.model_dump(exclude_none=True))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return updated


# --- Updater GitHub Releases & Theme Store ---


@app.get("/api/v1/updates/check")
async def api_updates_check(online: bool = Query(False)) -> Dict[str, Any]:
    return await state.updater.check_updates(online=online)


@app.post("/api/v1/updates/download")
async def api_updates_download(req: Optional[UpdateDownloadRequest] = None) -> Dict[str, Any]:
    version = req.version if req else None
    await state.start_update_download(version=version)
    return {"started": True, "version": version or APP_VERSION, "status": "downloading"}


@app.get("/api/v1/themes/store")
async def api_themes_store() -> Dict[str, Any]:
    return state.updater.get_theme_store(active_theme=state.theme)


@app.post("/api/v1/themes/install/{theme_id}")
async def api_themes_install(theme_id: str) -> Dict[str, Any]:
    result = state.updater.install_theme(theme_id)
    if not result:
        raise HTTPException(status_code=404, detail=f"Tema '{theme_id}' non trovato nello store")
    await state.ws_hub.broadcast(
        {
            "type": "theme_installed",
            "theme_id": theme_id,
            "theme": result["theme"],
        }
    )
    return result


# --- ROM & Scraper ---


@app.get("/api/v1/systems")
async def api_list_systems() -> Dict[str, Any]:
    return {"systems": state.gamelist.list_systems()}


@app.get("/api/v1/games")
async def api_list_games(
    system: Optional[str] = Query(None),
    orientation: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
) -> Dict[str, Any]:
    if not system or system == "all":
        lang = state.retroarch.get_settings().get("language", "it")
        state.gamelist.scan_disk_roms(language=lang, force=False)
    games = state.gamelist.list_games(system=system, orientation_filter=orientation, search=q)
    return {"count": len(games), "games": games}


@app.patch("/api/v1/games/{game_id}")
async def api_patch_game(game_id: str, req: GamePatchRequest) -> Dict[str, Any]:
    if req.orientation is not None and req.orientation not in VALID_ORIENTATIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Orientamento non valido. Validi: {sorted(VALID_ORIENTATIONS)}",
        )
    if req.shader_override is not None and req.shader_override != "" and req.shader_override not in VALID_SHADERS:
        raise HTTPException(
            status_code=400,
            detail=f"Shader override non valido. Validi: {sorted(VALID_SHADERS)} oppure vuoto",
        )
    updated = state.gamelist.update_game(game_id, req.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Gioco non trovato")
    return {"game": updated}


@app.post("/api/v1/roms/scan")
async def api_scan_disk_roms(
    force: bool = False,
    system: Optional[str] = Query(None),
) -> Dict[str, Any]:
    lang = state.retroarch.get_settings().get("language", "it")
    result = state.gamelist.scan_disk_roms(language=lang, force=force, target_system=system)
    await state.ws_hub.broadcast(
        {
            "type": "roms_scanned",
            "added": result["added"],
            "removed": result["removed"],
            "playable_count": result["playable_count"],
            "total_games": result["total_games"],
        }
    )
    return result


@app.post("/api/v1/games/{game_id}/launch")
async def api_launch_game(
    game_id: str,
    req: Optional[GameLaunchRequest] = None,
) -> Any:
    game = state.gamelist.get_game(game_id)
    if not game:
        raise HTTPException(status_code=404, detail=f"Gioco '{game_id}' non trovato")

    ra_settings = state.retroarch.get_settings()
    core_override = (req.core if req and req.core else None) or (game.get("core_override") or None)
    shader_preset = (
        (req.shader if req and req.shader else None)
        or (game.get("shader_override") or None)
        or ra_settings.get("shader_preset")
    )
    orientation = game.get("effective_orientation") or game.get("orientation", "horizontal")
    rom_path = str(game.get("rom_path", "") or "")

    result = state.retroarch.launch_game(
        rom_path=rom_path,
        system_id=game["system"],
        core_override=core_override,
        orientation=orientation,
        shader_preset=shader_preset,
    )
    if not result.get("launched"):
        return JSONResponse(
            status_code=400,
            content={**result, "detail": result.get("error", "Errore lancio RetroArch")},
        )

    await state.ws_hub.broadcast(
        {
            "type": "game_launched",
            "game_id": game_id,
            "title": game["title"],
            "system": game["system"],
            "pid": result["pid"],
            "core": result["core"],
        }
    )

    proc = state.retroarch.get_active_process()
    if proc is not None:
        async def _watch_exit(p: Any, gid: str) -> None:
            exit_code = await asyncio.to_thread(p.wait)
            try:
                from datetime import datetime
                with (DATA_DIR / "spincade.log").open("a", encoding="utf-8") as lf:
                    lf.write(f"[{datetime.now().isoformat(timespec='seconds')}] EXIT game_id={gid} pid={p.pid} exit_code={exit_code}\n")
            except Exception:
                pass
            state.retroarch.restore_spincade_window()
            await state.ws_hub.broadcast(
                {
                    "type": "game_exited",
                    "game_id": gid,
                    "pid": p.pid,
                    "exit_code": exit_code,
                }
            )

        asyncio.create_task(_watch_exit(proc, game_id))

    return result


@app.post("/api/v1/games/upload")
async def api_upload_rom(
    system: str = Form("arcade"),
    file: UploadFile = File(...),
) -> Dict[str, Any]:
    content = await file.read()
    filename = file.filename or "uploaded_rom.zip"
    game = state.gamelist.add_uploaded_rom(system, filename, content)
    return {"uploaded": True, "game": game}


@app.get("/api/v1/games/{game_id}/video")
async def api_stream_game_video(game_id: str) -> FileResponse:
    game = state.gamelist.get_game(game_id)
    if not game:
        raise HTTPException(status_code=404, detail=f"Gioco '{game_id}' non trovato")
    raw_video_path = str(game.get("video_path", "") or "").strip()
    if not raw_video_path:
        raise HTTPException(status_code=404, detail="Video preview non disponibile per questo gioco")
    video_file = Path(raw_video_path)
    if not video_file.is_file():
        raise HTTPException(status_code=404, detail="File video preview non trovato su disco")
    return FileResponse(path=str(video_file), media_type="video/mp4")


@app.get("/api/v1/games/{system}/gamelist.xml", response_class=PlainTextResponse)
async def api_export_gamelist_xml(system: str) -> PlainTextResponse:
    xml_text = state.gamelist.export_esde_gamelist_xml(system)
    return PlainTextResponse(content=xml_text, media_type="application/xml")


@app.post("/api/v1/scraper/start")
async def api_start_scraper() -> Dict[str, Any]:
    await state.start_scrape()
    return {"started": True, "status": "running"}


# --- Hardware Live Tester ---


@app.get("/api/v1/hardware/status")
async def api_hardware_status() -> Dict[str, Any]:
    return state.driver.get_hardware_snapshot()


@app.post("/api/v1/hardware/p2/toggle")
async def api_toggle_p2() -> Dict[str, Any]:
    connected = await state.toggle_p2()
    return {"p2_connected": connected}


@app.post("/api/v1/hardware/input")
async def api_simulate_input(req: InputSimRequest) -> Dict[str, Any]:
    res = state.driver.set_input_state(req.player, req.control, req.pressed)
    await state.ws_hub.broadcast({"type": "hardware_inputs", **res})
    return res


@app.post("/api/v1/hardware/spinner")
async def api_simulate_spinner(req: SpinnerSimRequest) -> Dict[str, Any]:
    sp = state.driver.spin_spinner(req.delta_deg)
    await state.ws_hub.broadcast({"type": "spinner_update", **sp})
    return sp


# --- Sistema (Wi-Fi / Bluetooth / Audio — pronti per nmcli / bluetoothctl / PipeWire) ---


@app.get("/api/v1/system/network")
async def api_get_network() -> Dict[str, Any]:
    return {
        "backend": "nmcli (Mock su Windows / reale su Pi 5)",
        "hostname": "retrolab.local",
        "ip_address": "192.168.1.42",
        "connected_ssid": state.wifi_connected_ssid,
        "networks": state.wifi_networks,
    }


@app.post("/api/v1/system/network/connect")
async def api_connect_network(req: WifiConnectRequest) -> Dict[str, Any]:
    found = False
    for net in state.wifi_networks:
        if net["ssid"] == req.ssid:
            net["connected"] = True
            found = True
        else:
            net["connected"] = False
    if not found:
        state.wifi_networks.insert(
            0,
            {"ssid": req.ssid, "signal": 85, "security": "WPA2", "band": "5 GHz", "connected": True},
        )
    state.wifi_connected_ssid = req.ssid
    return {"connected": True, "ssid": req.ssid, "networks": state.wifi_networks}


@app.get("/api/v1/system/bluetooth")
async def api_get_bluetooth() -> Dict[str, Any]:
    return {
        "backend": "bluetoothctl (Mock su Windows / reale su Pi 5)",
        "powered": True,
        "devices": state.bt_devices,
    }


@app.post("/api/v1/system/bluetooth/action")
async def api_bluetooth_action(req: BluetoothActionRequest) -> Dict[str, Any]:
    for dev in state.bt_devices:
        if dev["mac"] == req.mac:
            if req.action == "pair":
                dev["paired"] = True
                dev["connected"] = True
            elif req.action == "connect":
                dev["paired"] = True
                dev["connected"] = True
            elif req.action == "disconnect":
                dev["connected"] = False
            return {"updated": True, "device": dev, "devices": state.bt_devices}
    raise HTTPException(status_code=404, detail="Dispositivo Bluetooth non trovato")


@app.get("/api/v1/system/audio")
async def api_get_audio() -> Dict[str, Any]:
    return state.audio


@app.post("/api/v1/system/audio")
async def api_update_audio(req: AudioUpdateRequest) -> Dict[str, Any]:
    if req.volume is not None:
        state.audio["volume"] = req.volume
    if req.muted is not None:
        state.audio["muted"] = req.muted
    if req.output_sink is not None:
        state.audio["output_sink"] = req.output_sink
    return state.audio


def _spawn_detached_cmd(cmd: List[str]) -> None:
    """Avvia un comando di sistema in modo non bloccante ignorando eventuali errori."""
    try:
        subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        pass


@app.post("/api/v1/system/power")
async def api_system_power(req: PowerActionRequest) -> Dict[str, Any]:
    action = req.action.strip().lower()
    if action not in VALID_POWER_ACTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Azione power non valida: '{req.action}'. Valide: {sorted(VALID_POWER_ACTIONS)}",
        )

    host_info = state.detect_host_platform()
    is_linux = sys.platform.startswith("linux")
    is_windows = sys.platform == "win32"
    is_pi5 = bool(host_info.get("is_pi5_cabinet"))

    if action == "standby":
        if is_pi5 and shutil.which("wlr-randr"):
            _spawn_detached_cmd(["wlr-randr", "--output", "DSI-1", "--off"])
        await state.ws_hub.broadcast({"type": "power_event", "action": "standby"})
        return {"ok": True, "action": "standby", "message": "Standby attivo"}

    if action == "wake":
        if is_pi5 and shutil.which("wlr-randr"):
            _spawn_detached_cmd(["wlr-randr", "--output", "DSI-1", "--on"])
        await state.ws_hub.broadcast({"type": "power_event", "action": "wake"})
        return {"ok": True, "action": "wake", "message": "Schermo riattivato"}

    if action == "restart_ui":
        await state.ws_hub.broadcast({"type": "power_event", "action": "restart_ui"})
        return {"ok": True, "action": "restart_ui"}

    if action == "exit_app":
        await state.ws_hub.broadcast({"type": "power_event", "action": "exit_app"})
        if getattr(sys, "frozen", False):
            async def _delayed_exit() -> None:
                await asyncio.sleep(0.35)
                if state.desktop_exit_hook is not None:
                    try:
                        state.desktop_exit_hook()
                    except Exception:
                        pass
                os._exit(0)

            state.track_task(_delayed_exit())
        return {"ok": True, "action": "exit_app"}

    # Azioni "shutdown" e "reboot"
    if is_linux:
        if state.driver.angle > 5:
            await state.driver.rotate_to(
                0,
                on_progress=state.ws_hub.broadcast,
                on_complete=state.ws_hub.broadcast,
            )
        cmd = ["sudo", "-n", "shutdown", "-h", "now"] if action == "shutdown" else ["sudo", "-n", "reboot"]

        async def _delayed_linux_power() -> None:
            await asyncio.sleep(0.5)
            _spawn_detached_cmd(cmd)

        state.track_task(_delayed_linux_power())
        await state.ws_hub.broadcast({"type": "power_event", "action": action})
        return {
            "ok": True,
            "action": action,
            "executed": True,
            "message": "Spegnimento del sistema avviato" if action == "shutdown" else "Riavvio del sistema avviato",
        }

    if is_windows:
        if not req.confirm:
            return {
                "ok": False,
                "action": action,
                "executed": False,
                "requires_confirm": True,
                "message": "Conferma esplicita richiesta (confirm=true) per eseguire l'azione su Windows",
            }
        cmd = ["shutdown", "/s", "/t", "3"] if action == "shutdown" else ["shutdown", "/r", "/t", "3"]

        async def _delayed_windows_power() -> None:
            await asyncio.sleep(0.5)
            _spawn_detached_cmd(cmd)

        state.track_task(_delayed_windows_power())
        await state.ws_hub.broadcast({"type": "power_event", "action": action})
        return {
            "ok": True,
            "action": action,
            "executed": True,
            "message": "Spegnimento Windows programmato (3s)" if action == "shutdown" else "Riavvio Windows programmato (3s)",
        }

    return {
        "ok": True,
        "action": action,
        "executed": False,
        "message": f"Azione '{action}' non eseguita su piattaforma '{host_info.get('host_platform')}'",
    }


# ---------------------------------------------------------------------------
# Static Web Companion SPA
# ---------------------------------------------------------------------------

STATIC_DIR.mkdir(parents=True, exist_ok=True)
MEDIA_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(MEDIA_DIR)), name="media")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Se è presente il bundle Desktop di SpinCade (es. dentro SpinCade.exe), serviamo
# direttamente la UI SpinCade su `/` e spostiamo la Web Companion su `/companion`.
_HAS_SPINCADE_SPA = (SPINCADE_DIST_DIR / "index.html").is_file()
if _HAS_SPINCADE_SPA:
    import mimetypes
    mimetypes.add_type("application/javascript", ".js")
    for _sub in ("assets", "audio", "music", "branding"):
        _sub_dir = SPINCADE_DIST_DIR / _sub
        if _sub_dir.is_dir():
            app.mount(f"/{_sub}", StaticFiles(directory=str(_sub_dir)), name=f"spincade_{_sub}")


@app.get("/companion", include_in_schema=False)
async def serve_companion_page() -> FileResponse:
    index_file = STATIC_DIR / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Companion UI non trovata")
    return FileResponse(str(index_file))


@app.get("/", include_in_schema=False)
async def serve_root_spa() -> FileResponse:
    if _HAS_SPINCADE_SPA:
        return FileResponse(str(SPINCADE_DIST_DIR / "index.html"))
    index_file = STATIC_DIR / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Companion UI non trovata")
    return FileResponse(str(index_file))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=False)
