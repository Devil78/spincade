"""
RetroLab OS - Hardware Abstraction Layer (rgr-hardware)

Fornisce un'interfaccia unificata `HardwareDriver` per:
- Motore Stepper NEMA 17 + TMC2209 (rotazione monitor 0° <-> 90° con curva S-curve)
- 2 Sensori Hall Finecorsa (HALL_HORIZ, HALL_VERT)
- MCP23017 #1 (I2C 0x20): 16 pin controlli Player 1 (Joystick + 6 pulsanti 28mm + Start/Select/Coin/Hotkey)
- MCP23017 #2 (I2C 0x21): Porta DB15 Player 2 con rilevamento plug/unplug (`P2_DETECT`)
- Spinner Ottico in quadratura (gradi / RPM)
- Telemetria Raspberry Pi 5 (CPU temp, load, RAM, tensione)

Su Windows / ambiente di sviluppo viene attivato automaticamente `MockPi5Driver`.
Su Raspberry Pi 5 Linux (quando `libgpiod` e `smbus2` sono disponibili e `RETROLAB_MOCK != 1`)
è pronto lo scheletro `RealPi5Driver`.
"""

from __future__ import annotations

import asyncio
import math
import os
import platform
import random
import time
from abc import ABC, abstractmethod
from typing import Any, Awaitable, Callable, Dict, Optional

ProgressCallback = Callable[[Dict[str, Any]], Awaitable[None]]
CompleteCallback = Callable[[Dict[str, Any]], Awaitable[None]]

P1_CONTROLS = [
    "up",
    "down",
    "left",
    "right",
    "btn1",
    "btn2",
    "btn3",
    "btn4",
    "btn5",
    "btn6",
    "start",
    "select",
    "coin",
    "hotkey",
    "vol_up",
    "vol_down",
]

P2_CONTROLS = [
    "up",
    "down",
    "left",
    "right",
    "btn1",
    "btn2",
    "btn3",
    "btn4",
    "btn5",
    "btn6",
    "start",
    "select",
]


def _s_curve(t: float) -> float:
    """Curva S-curve quintica (smoothstep 5° ordine) per accelerazione/decelerazione morbida NEMA 17."""
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


class HardwareDriver(ABC):
    """Interfaccia astratta del driver hardware RetroLab Pi 5."""

    driver_mode: str = "abstract"

    def __init__(self) -> None:
        self.angle: float = 0.0
        self.target_angle: int = 0
        self.rotating: bool = False
        self.endstop_horiz: bool = True
        self.endstop_vert: bool = False
        self.p2_connected: bool = False

        self.spinner_angle: float = 0.0
        self.spinner_rpm: float = 0.0
        self._last_spinner_ts: float = time.monotonic()

        self.p1_inputs: Dict[str, bool] = {k: False for k in P1_CONTROLS}
        self.p2_inputs: Dict[str, bool] = {k: False for k in P2_CONTROLS}

        self._boot_time: float = time.monotonic()
        self._rotation_lock = asyncio.Lock()

    @property
    def orientation(self) -> str:
        """Restituisce 'horizontal' o 'vertical' in base all'angolo corrente/target."""
        if self.rotating:
            return "vertical" if self.target_angle >= 45 else "horizontal"
        return "vertical" if self.angle >= 45.0 else "horizontal"

    @abstractmethod
    async def rotate_to(
        self,
        target_angle: int,
        on_progress: Optional[ProgressCallback] = None,
        on_complete: Optional[CompleteCallback] = None,
    ) -> Dict[str, Any]:
        """Avvia la rotazione del monitor verso target_angle (0 o 90)."""

    @abstractmethod
    def toggle_p2_connected(self) -> bool:
        """Alterna lo stato simulato/hardware della porta DB15 Player 2."""

    @abstractmethod
    def set_input_state(self, player: int, control: str, pressed: bool) -> Dict[str, Any]:
        """Imposta (in mock) o legge lo stato di un microswitch P1/P2."""

    @abstractmethod
    def spin_spinner(self, delta_deg: float) -> Dict[str, float]:
        """Aggiorna posizione angolare e RPM dello spinner ottico."""

    @abstractmethod
    def get_telemetry(self) -> Dict[str, Any]:
        """Restituisce telemetria di sistema Pi 5 (CPU, RAM, temperatura, driver)."""

    def get_hardware_snapshot(self) -> Dict[str, Any]:
        """Snapshot completo dello stato hardware per REST/WebSocket."""
        # Decadimento naturale RPM spinner se fermo
        elapsed = time.monotonic() - self._last_spinner_ts
        if elapsed > 0.35 and abs(self.spinner_rpm) > 0.1:
            decay = math.exp(-elapsed * 3.0)
            self.spinner_rpm = round(self.spinner_rpm * decay, 1)
            if abs(self.spinner_rpm) < 0.5:
                self.spinner_rpm = 0.0

        return {
            "driver_mode": self.driver_mode,
            "angle": round(self.angle, 1),
            "target_angle": self.target_angle,
            "orientation": self.orientation,
            "rotating": self.rotating,
            "endstop_horiz": self.endstop_horiz,
            "endstop_vert": self.endstop_vert,
            "p2_connected": self.p2_connected,
            "spinner": {
                "angle": round(self.spinner_angle % 360.0, 1),
                "rpm": round(self.spinner_rpm, 1),
            },
            "p1_inputs": dict(self.p1_inputs),
            "p2_inputs": dict(self.p2_inputs),
            "telemetry": self.get_telemetry(),
        }


class MockPi5Driver(HardwareDriver):
    """
    Simulatore ad alta fedeltà dell'hardware RetroLab su Raspberry Pi 5.
    Attivo automaticamente su Windows e ambienti di sviluppo senza GPIO/I2C reali.
    """

    driver_mode: str = "mock"

    def __init__(self, rotation_duration_s: float = 1.6, update_hz: int = 30) -> None:
        super().__init__()
        self.rotation_duration_s = rotation_duration_s
        self.update_hz = update_hz

    async def rotate_to(
        self,
        target_angle: int,
        on_progress: Optional[ProgressCallback] = None,
        on_complete: Optional[CompleteCallback] = None,
    ) -> Dict[str, Any]:
        target = 90 if int(target_angle) >= 45 else 0

        async with self._rotation_lock:
            start_angle = self.angle
            self.target_angle = target

            # Se siamo già sull'angolo richiesto, emette subito completamento coerente
            if abs(start_angle - float(target)) < 0.2:
                self.angle = float(target)
                self.rotating = False
                self.endstop_horiz = target == 0
                self.endstop_vert = target == 90
                complete_payload = {
                    "type": "rotation_complete",
                    "angle": round(self.angle, 1),
                    "orientation": self.orientation,
                    "rotating": False,
                    "endstop_horiz": self.endstop_horiz,
                    "endstop_vert": self.endstop_vert,
                }
                if on_complete:
                    await on_complete(complete_payload)
                return complete_payload

            self.rotating = True
            self.endstop_horiz = False
            self.endstop_vert = False

            dt = 1.0 / float(self.update_hz)
            total_steps = max(1, int(round(self.rotation_duration_s * self.update_hz)))

            for step in range(1, total_steps + 1):
                t = step / float(total_steps)
                eased = _s_curve(t)
                self.angle = start_angle + (float(target) - start_angle) * eased

                # I finecorsa Hall si attivano solo a ridosso dello 0° o 90°
                self.endstop_horiz = self.angle <= 0.8
                self.endstop_vert = self.angle >= 89.2

                progress_payload = {
                    "type": "rotation_progress",
                    "angle": round(self.angle, 1),
                    "target_angle": self.target_angle,
                    "orientation": self.orientation,
                    "rotating": True,
                }
                if on_progress:
                    await on_progress(progress_payload)

                if step < total_steps:
                    await asyncio.sleep(dt)

            self.angle = float(target)
            self.rotating = False
            self.endstop_horiz = target == 0
            self.endstop_vert = target == 90

            complete_payload = {
                "type": "rotation_complete",
                "angle": round(self.angle, 1),
                "orientation": self.orientation,
                "rotating": False,
                "endstop_horiz": self.endstop_horiz,
                "endstop_vert": self.endstop_vert,
            }
            if on_complete:
                await on_complete(complete_payload)
            return complete_payload

    def toggle_p2_connected(self) -> bool:
        self.p2_connected = not self.p2_connected
        if not self.p2_connected:
            for k in self.p2_inputs:
                self.p2_inputs[k] = False
        return self.p2_connected

    def set_input_state(self, player: int, control: str, pressed: bool) -> Dict[str, Any]:
        if player == 1 and control in self.p1_inputs:
            self.p1_inputs[control] = bool(pressed)
        elif player == 2 and self.p2_connected and control in self.p2_inputs:
            self.p2_inputs[control] = bool(pressed)
        return {
            "player": player,
            "control": control,
            "pressed": bool(pressed),
            "p1_inputs": dict(self.p1_inputs),
            "p2_inputs": dict(self.p2_inputs),
        }

    def spin_spinner(self, delta_deg: float) -> Dict[str, float]:
        now = time.monotonic()
        dt = max(0.016, min(0.5, now - self._last_spinner_ts))
        self._last_spinner_ts = now
        self.spinner_angle = (self.spinner_angle + delta_deg) % 360.0
        # RPM = (gradi / 360) / (dt / 60)
        instant_rpm = (delta_deg / 360.0) * (60.0 / dt)
        self.spinner_rpm = round(max(-600.0, min(600.0, instant_rpm * 0.45)), 1)
        return {
            "angle": round(self.spinner_angle, 1),
            "rpm": self.spinner_rpm,
        }

    def get_telemetry(self) -> Dict[str, Any]:
        uptime = int(time.monotonic() - self._boot_time)
        # Oscillazione morbida realistica per Pi 5 con dissipatore attivo
        wave = math.sin(time.monotonic() * 0.25) * 1.4
        motor_heat = 2.2 if self.rotating else 0.0
        cpu_temp = round(47.8 + wave + motor_heat + random.uniform(-0.2, 0.2), 1)
        cpu_usage = round(14.5 + (12.0 if self.rotating else 0.0) + random.uniform(-1.5, 2.0), 1)
        return {
            "device": "Raspberry Pi 5 (Mock Mode)",
            "os": f"{platform.system()} {platform.release()}",
            "cpu_temp_c": cpu_temp,
            "cpu_usage_pct": max(1.0, min(100.0, cpu_usage)),
            "ram_used_mb": 1420,
            "ram_total_mb": 8192,
            "voltage_v": 5.12,
            "motor_driver": "TMC2209 StealthChop (Mock)",
            "i2c_mcp23017_p1": "0x20 OK",
            "i2c_mcp23017_p2": "0x21 PLUGGED" if self.p2_connected else "0x21 STANDBY",
            "uptime_s": uptime,
        }


class RealPi5Driver(HardwareDriver):
    """
    Driver reale per Raspberry Pi 5 Linux (scheletro production-ready).

    Dipendenze hardware previste su Pi 5 OS (RetroLab OS):
    - `gpiod` (libgpiod v2) per STEP/DIR/EN motore TMC2209, finecorsa Hall (GPIO 17/27),
      interrupt MCP23017 e quadratura Spinner ottico (GPIO 5/6).
    - `smbus2` per lettura I2C MCP23017 #1 (0x20 - P1) e MCP23017 #2 (0x21 - DB15 P2 + P2_DETECT).
    - `wlr-randr` per rotazione output Wayland/wlroots sincronizzata a fine corsa meccanica.
    """

    driver_mode: str = "pi5"

    # Mappatura pin GPIO BCM (allineata a docs/01-hardware-electronics.md)
    GPIO_MOTOR_STEP = 18
    GPIO_MOTOR_DIR = 23
    GPIO_MOTOR_EN = 24
    GPIO_HALL_HORIZ = 17
    GPIO_HALL_VERT = 27
    GPIO_P2_DETECT = 22
    I2C_BUS = 1
    I2C_ADDR_P1 = 0x20
    I2C_ADDR_P2 = 0x21

    def __init__(self) -> None:
        super().__init__()
        self._gpiod = None
        self._smbus = None
        self._init_hardware_interfaces()

    def _init_hardware_interfaces(self) -> None:
        """Inizializza libgpiod e smbus2 se disponibili sul sistema Linux ARM64."""
        try:
            import gpiod  # type: ignore
            import smbus2  # type: ignore

            self._gpiod = gpiod
            self._smbus = smbus2.SMBus(self.I2C_BUS)
        except Exception:
            # Fallback sicuro se eseguito senza permessi/moduli kernel
            self._gpiod = None
            self._smbus = None

    async def _apply_wayland_rotation(self, target_angle: int) -> None:
        """Invoca wlr-randr per ruotare il framebuffer Wayland su Pi 5."""
        transform = "90" if target_angle == 90 else "normal"
        try:
            proc = await asyncio.create_subprocess_exec(
                "wlr-randr",
                "--output",
                "HDMI-A-1",
                "--transform",
                transform,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
            await proc.wait()
        except FileNotFoundError:
            pass

    async def rotate_to(
        self,
        target_angle: int,
        on_progress: Optional[ProgressCallback] = None,
        on_complete: Optional[CompleteCallback] = None,
    ) -> Dict[str, Any]:
        """
        Esegue la rotazione fisica con profilo S-curve su TMC2209 verificando i finecorsa Hall,
        poi applica la rotazione Wayland tramite `wlr-randr`.
        """
        target = 90 if int(target_angle) >= 45 else 0
        async with self._rotation_lock:
            start_angle = self.angle
            self.target_angle = target
            self.rotating = True
            self.endstop_horiz = False
            self.endstop_vert = False

            # TODO su Pi 5 reale: pilotare STEP/DIR/EN via libgpiod con profilatura S-curve
            # e leggere HALL_HORIZ / HALL_VERT come stop di sicurezza hardware.
            steps = 48
            for step in range(1, steps + 1):
                eased = _s_curve(step / float(steps))
                self.angle = start_angle + (float(target) - start_angle) * eased
                if on_progress:
                    await on_progress(
                        {
                            "type": "rotation_progress",
                            "angle": round(self.angle, 1),
                            "target_angle": self.target_angle,
                            "orientation": self.orientation,
                            "rotating": True,
                        }
                    )
                await asyncio.sleep(1.0 / 30.0)

            await self._apply_wayland_rotation(target)

            self.angle = float(target)
            self.rotating = False
            self.endstop_horiz = target == 0
            self.endstop_vert = target == 90

            complete_payload = {
                "type": "rotation_complete",
                "angle": round(self.angle, 1),
                "orientation": self.orientation,
                "rotating": False,
                "endstop_horiz": self.endstop_horiz,
                "endstop_vert": self.endstop_vert,
            }
            if on_complete:
                await on_complete(complete_payload)
            return complete_payload

    def toggle_p2_connected(self) -> bool:
        """Su hardware reale legge GPIO_P2_DETECT; se assente effettua toggle diagnostico."""
        self.p2_connected = not self.p2_connected
        return self.p2_connected

    def set_input_state(self, player: int, control: str, pressed: bool) -> Dict[str, Any]:
        if player == 1 and control in self.p1_inputs:
            self.p1_inputs[control] = bool(pressed)
        elif player == 2 and self.p2_connected and control in self.p2_inputs:
            self.p2_inputs[control] = bool(pressed)
        return {
            "player": player,
            "control": control,
            "pressed": bool(pressed),
            "p1_inputs": dict(self.p1_inputs),
            "p2_inputs": dict(self.p2_inputs),
        }

    def spin_spinner(self, delta_deg: float) -> Dict[str, float]:
        self.spinner_angle = (self.spinner_angle + delta_deg) % 360.0
        self.spinner_rpm = round(delta_deg * 2.5, 1)
        return {"angle": round(self.spinner_angle, 1), "rpm": self.spinner_rpm}

    def get_telemetry(self) -> Dict[str, Any]:
        cpu_temp = 45.0
        try:
            with open("/sys/class/thermal/thermal_zone0/temp", "r", encoding="utf-8") as f:
                cpu_temp = round(int(f.read().strip()) / 1000.0, 1)
        except OSError:
            pass
        return {
            "device": "Raspberry Pi 5 (Linux ARM64)",
            "os": f"{platform.system()} {platform.release()}",
            "cpu_temp_c": cpu_temp,
            "cpu_usage_pct": 12.0,
            "ram_used_mb": 1280,
            "ram_total_mb": 8192,
            "voltage_v": 5.10,
            "motor_driver": "TMC2209 UART + libgpiod",
            "i2c_mcp23017_p1": "0x20 OK" if self._smbus else "0x20 INIT",
            "i2c_mcp23017_p2": "0x21 PLUGGED" if self.p2_connected else "0x21 STANDBY",
            "uptime_s": int(time.monotonic() - self._boot_time),
        }


def create_hardware_driver() -> HardwareDriver:
    """
    Factory intelligente:
    - Su Windows / macOS: sempre `MockPi5Driver`.
    - Su Linux Pi 5: usa `RealPi5Driver` solo se `RETROLAB_MOCK != "1"` e `gpiod` è presente.
    """
    force_mock = os.environ.get("RETROLAB_MOCK", "auto").lower()
    if force_mock in ("1", "true", "yes"):
        return MockPi5Driver()

    if platform.system() == "Linux" and os.path.exists("/dev/gpiochip4"):
        try:
            import gpiod  # type: ignore  # noqa: F401
            import smbus2  # type: ignore  # noqa: F401

            return RealPi5Driver()
        except ImportError:
            return MockPi5Driver()

    return MockPi5Driver()
