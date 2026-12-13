"""
SpinCade Desktop Standalone Launcher (Windows x64 — PyInstaller + Edge WebView2)
Apre immediatamente una splash screen animata di preparazione ambiente, avvia il
backend FastAPI/Uvicorn in-process su una porta locale libera e transita in modo
fluido verso SpinCade Desktop UI senza browser né console.
"""

from __future__ import annotations

import base64
import ctypes
import json
import os
import socket
import sys
import threading
import time
import traceback
import urllib.request
from pathlib import Path


SPLASH_HTML = r"""<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SpinCade</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: radial-gradient(circle at 50% 42%, #0e1a36 0%, #050812 72%);
    color: #e8f1ff;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    display: flex; align-items: center; justify-content: center;
    user-select: none;
  }
  .grid {
    position: fixed; inset: 0; opacity: 0.14; pointer-events: none;
    background-image:
      linear-gradient(rgba(0, 229, 255, 0.25) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0, 229, 255, 0.25) 1px, transparent 1px);
    background-size: 44px 44px;
    mask-image: radial-gradient(circle at 50% 50%, black 25%, transparent 80%);
  }
  .card {
    position: relative; z-index: 2;
    width: min(520px, 88vw);
    padding: 38px 36px 32px;
    border-radius: 20px;
    background: rgba(8, 14, 28, 0.84);
    border: 1px solid rgba(0, 229, 255, 0.28);
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65), 0 0 40px rgba(0, 229, 255, 0.12);
    text-align: center;
  }
  .spinner-wrap {
    position: relative; width: 88px; height: 88px; margin: 0 auto 22px;
    display: flex; align-items: center; justify-content: center;
  }
  .ring-outer {
    position: absolute; inset: 0; border-radius: 50%;
    border: 3px solid rgba(0, 229, 255, 0.16);
    border-top-color: #00e5ff;
    border-right-color: #ff2e93;
    animation: spin 1.35s linear infinite;
  }
  .ring-inner {
    position: absolute; inset: 12px; border-radius: 50%;
    border: 2px solid rgba(255, 46, 147, 0.18);
    border-bottom-color: #38bdf8;
    animation: spin-rev 2.1s linear infinite;
  }
  .core-dot {
    width: 18px; height: 18px; border-radius: 50%;
    background: linear-gradient(135deg, #00e5ff, #ff2e93);
    box-shadow: 0 0 18px rgba(0, 229, 255, 0.8);
    animation: pulse 1.6s ease-in-out infinite;
  }
  .brand {
    font-size: 32px; font-weight: 900; letter-spacing: 0.18em;
    background: linear-gradient(90deg, #00e5ff, #ffffff, #ff2e93);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    margin-bottom: 6px;
  }
  .subtitle {
    font-size: 12px; letter-spacing: 0.24em; text-transform: uppercase;
    color: rgba(186, 214, 255, 0.65); margin-bottom: 26px;
  }
  .bar-track {
    width: 100%; height: 6px; border-radius: 999px; overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
    margin-bottom: 16px;
  }
  .bar-fill {
    width: 35%; height: 100%; border-radius: 999px;
    background: linear-gradient(90deg, #00e5ff, #38bdf8, #ff2e93);
    transition: width 0.45s ease;
    box-shadow: 0 0 14px rgba(0, 229, 255, 0.7);
  }
  .status {
    font-size: 14px; font-weight: 600; color: #dbeafe;
    min-height: 22px; margin-bottom: 6px;
  }
  .detail {
    font-size: 12px; color: rgba(148, 163, 184, 0.85);
    min-height: 18px;
  }
  .error-box {
    display: none; margin-top: 16px; padding: 12px 14px; border-radius: 10px;
    background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(248, 113, 113, 0.45);
    color: #fecaca; font-size: 12px; text-align: left; white-space: pre-wrap;
    max-height: 140px; overflow: auto;
  }
  .footer {
    margin-top: 22px; font-size: 11px; color: rgba(148, 163, 184, 0.55);
    letter-spacing: 0.06em;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes spin-rev { to { transform: rotate(-360deg); } }
  @keyframes pulse { 0%, 100% { transform: scale(0.92); opacity: 0.85; } 50% { transform: scale(1.12); opacity: 1; } }
</style>
</head>
<body>
  <div class="grid"></div>
  <div class="card">
    <div class="spinner-wrap">
      <div class="ring-outer"></div>
      <div class="ring-inner"></div>
      __SPLASH_LOGO_HTML__
    </div>
    <div class="brand">SPINCADE</div>
    <div class="subtitle">RetroLab Desktop Edition</div>
    <div class="bar-track"><div id="bar" class="bar-fill"></div></div>
    <div id="status" class="status">Preparazione ambiente SpinCade...</div>
    <div id="detail" class="detail">Inizializzazione cartella dati e servizi locali</div>
    <div id="err" class="error-box"></div>
    <div class="footer">by Davide A. Cusano — RetroLab © 2026</div>
  </div>
  <script>
    window.__setSplash = function(pct, statusText, detailText) {
      var bar = document.getElementById('bar');
      var st = document.getElementById('status');
      var dt = document.getElementById('detail');
      if (bar) bar.style.width = Math.max(8, Math.min(100, pct)) + '%';
      if (st && statusText) st.textContent = statusText;
      if (dt && detailText !== undefined) dt.textContent = detailText;
    };
    window.__setSplashError = function(msg) {
      var err = document.getElementById('err');
      var st = document.getElementById('status');
      if (st) st.textContent = 'Errore durante l\'avvio di SpinCade';
      if (err) { err.style.display = 'block'; err.textContent = msg; }
    };
  </script>
</body>
</html>
"""


def _is_port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.25)
        return s.connect_ex(("127.0.0.1", port)) == 0


def _pick_free_port(preferred: int = 8080) -> int:
    for port in (preferred, 8081, 8082, 8085, 8088, 0):
        if port != 0 and _is_port_in_use(port):
            continue
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return int(s.getsockname()[1])
            except OSError:
                continue
    return 8089


def _wait_for_backend(port: int, timeout: float = 45.0) -> bool:
    url = f"http://127.0.0.1:{port}/api/v1/health"
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.18)
    return False


def _set_windows_keep_awake(enable: bool) -> None:
    """Impedisce a Windows di spegnere lo schermo o attivare il proprio screensaver mentre SpinCade è aperto."""
    if sys.platform != "win32":
        return
    try:
        ES_CONTINUOUS = 0x80000000
        ES_SYSTEM_REQUIRED = 0x00000001
        ES_DISPLAY_REQUIRED = 0x00000002
        flags = (ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED) if enable else ES_CONTINUOUS
        ctypes.windll.kernel32.SetThreadExecutionState(flags)
    except Exception:
        pass


def main() -> None:
    _set_windows_keep_awake(True)
    # In PyInstaller --windowed mode, sys.stdout/sys.stderr are None:
    # redirect to devnull so uvicorn/logging never crash on .isatty()
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")

    data_dir: Path | None = None
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        data_dir = exe_dir / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        os.environ.setdefault("SPINCADE_DATA_DIR", str(data_dir))

    import webview
    from updater import APP_VERSION

    # Load official SpinCade icon for splash screen
    base_dir = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    logo_html = '<div class="core-dot"></div>'
    for candidate in (
        base_dir / "spincade_dist" / "branding" / "spincade-icon.png",
        Path(__file__).resolve().parent.parent.parent / "apps" / "spincade" / "public" / "branding" / "spincade-icon.png",
    ):
        if candidate.is_file():
            try:
                b64 = base64.b64encode(candidate.read_bytes()).decode("ascii")
                logo_html = (
                    f'<img src="data:image/png;base64,{b64}" alt="SpinCade" '
                    'style="width:58px;height:58px;border-radius:50%;object-fit:cover;'
                    'box-shadow:0 0 18px rgba(0,229,255,0.6);" />'
                )
                break
            except Exception:
                pass
    splash_rendered = SPLASH_HTML.replace("__SPLASH_LOGO_HTML__", logo_html)

    # Restore saved desktop window preference (windowed vs borderless fullscreen)
    win_prefs_path = (data_dir or Path(__file__).resolve().parent / "data") / "desktop_window.json"
    initial_fullscreen = False
    try:
        if win_prefs_path.is_file():
            initial_fullscreen = bool(json.loads(win_prefs_path.read_text(encoding="utf-8")).get("fullscreen", False))
    except Exception:
        initial_fullscreen = False

    win_state: dict[str, object] = {"fullscreen": initial_fullscreen, "window": None}

    def _save_fullscreen(val: bool) -> None:
        win_state["fullscreen"] = bool(val)
        try:
            win_prefs_path.parent.mkdir(parents=True, exist_ok=True)
            win_prefs_path.write_text(json.dumps({"fullscreen": bool(val)}), encoding="utf-8")
        except Exception:
            pass

    class DesktopWindowApi:
        def get_fullscreen(self) -> bool:
            return bool(win_state["fullscreen"])

        def set_fullscreen(self, enabled: bool) -> bool:
            target = bool(enabled)
            w = win_state.get("window")
            if w is not None and target != bool(win_state["fullscreen"]):
                try:
                    w.toggle_fullscreen()
                except Exception:
                    pass
            _save_fullscreen(target)
            return target

        def toggle_fullscreen(self) -> bool:
            return self.set_fullscreen(not bool(win_state["fullscreen"]))

    server_ref: dict[str, object] = {"server": None}

    window = webview.create_window(
        title=f"SpinCade v{APP_VERSION}",
        html=splash_rendered,
        width=1280,
        height=760,
        min_size=(800, 480),
        background_color="#050812",
        resizable=True,
        fullscreen=initial_fullscreen,
        js_api=DesktopWindowApi(),
    )
    win_state["window"] = window

    def _update_splash(pct: int, status_text: str, detail_text: str = "") -> None:
        try:
            js = f"window.__setSplash && window.__setSplash({pct}, {json.dumps(status_text)}, {json.dumps(detail_text)});"
            window.evaluate_js(js)
        except Exception:
            pass

    def _show_error(msg: str) -> None:
        try:
            if data_dir is not None:
                (data_dir / "desktop_launcher.log").write_text(msg, encoding="utf-8")
        except Exception:
            pass
        try:
            js = f"window.__setSplashError && window.__setSplashError({json.dumps(msg[:1200])});"
            window.evaluate_js(js)
        except Exception:
            pass

    def _on_closed() -> None:
        _set_windows_keep_awake(False)
        srv = server_ref.get("server")
        if srv is not None:
            setattr(srv, "should_exit", True)
        os._exit(0)

    def _request_clean_exit() -> None:
        srv = server_ref.get("server")
        if srv is not None:
            setattr(srv, "should_exit", True)
        try:
            window.destroy()
        except Exception:
            pass

    def _bootstrap_backend() -> None:
        try:
            _update_splash(22, "Preparazione ambiente SpinCade...", "Caricamento motore locale e configurazione...")
            port = _pick_free_port(8080)

            import uvicorn
            import main as backend_main

            backend_main.state.desktop_exit_hook = _request_clean_exit

            _update_splash(55, "Avvio servizi locali...", f"Inizializzazione server su 127.0.0.1:{port}")
            config = uvicorn.Config(
                backend_main.app,
                host="127.0.0.1",
                port=port,
                log_level="warning",
                log_config=None,
                access_log=False,
            )
            server = uvicorn.Server(config)
            server_ref["server"] = server

            server_thread = threading.Thread(target=server.run, name="spincade-backend", daemon=True)
            server_thread.start()

            _update_splash(80, "Caricamento catalogo e media...", "Sincronizzazione lista giochi in corso...")
            if _wait_for_backend(port, timeout=45.0):
                _update_splash(100, "Pronto!", "Avvio interfaccia SpinCade...")
                time.sleep(0.2)
                window.load_url(f"http://127.0.0.1:{port}/")
            else:
                _show_error(f"Timeout durante l'avvio del backend locale sulla porta {port}.")
        except Exception:
            _show_error(traceback.format_exc())

    window.events.closed += _on_closed
    webview.start(_bootstrap_backend, gui="edgechromium", debug=False)
    srv = server_ref.get("server")
    if srv is not None:
        setattr(srv, "should_exit", True)
    os._exit(0)


if __name__ == "__main__":
    main()
