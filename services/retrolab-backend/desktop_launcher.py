"""
SpinCade Desktop Standalone Launcher (Windows x64 — PyInstaller + Edge WebView2)
Avvia il backend FastAPI/Uvicorn in-process su porta locale libera e apre
SpinCade Desktop UI nella finestra nativa Windows senza browser né console.
"""

from __future__ import annotations

import os
import socket
import sys
import threading
import time
import urllib.request
from pathlib import Path


def _pick_free_port(preferred: int = 8080) -> int:
    for port in (preferred, 8081, 8082, 8085, 0):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return int(s.getsockname()[1])
            except OSError:
                continue
    return 8089


def _wait_for_backend(port: int, timeout: float = 15.0) -> bool:
    url = f"http://127.0.0.1:{port}/api/v1/health"
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.15)
    return False


def main() -> None:
    # In PyInstaller --windowed mode, sys.stdout/sys.stderr are None:
    # redirect to devnull so uvicorn/logging never crash on .isatty()
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")

    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        os.environ.setdefault("SPINCADE_DATA_DIR", str(exe_dir / "data"))

    port = _pick_free_port(8080)

    import uvicorn
    import main as backend_main

    config = uvicorn.Config(
        backend_main.app,
        host="127.0.0.1",
        port=port,
        log_level="warning",
        log_config=None,
        access_log=False,
    )
    server = uvicorn.Server(config)

    server_thread = threading.Thread(target=server.run, name="spincade-backend", daemon=True)
    server_thread.start()

    _wait_for_backend(port, timeout=15.0)

    import webview

    window = webview.create_window(
        title=f"SpinCade v{backend_main.APP_VERSION}",
        url=f"http://127.0.0.1:{port}/",
        width=1280,
        height=760,
        min_size=(800, 480),
        background_color="#050812",
        resizable=True,
    )

    def _on_closed() -> None:
        server.should_exit = True
        os._exit(0)

    def _request_clean_exit() -> None:
        server.should_exit = True
        try:
            window.destroy()
        except Exception:
            pass

    backend_main.state.desktop_exit_hook = _request_clean_exit
    window.events.closed += _on_closed
    webview.start(gui="edgechromium", debug=False)
    server.should_exit = True
    os._exit(0)


if __name__ == "__main__":
    main()
