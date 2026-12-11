import { HardwareState, ScrapeProgressEvent, TargetAngle, ThemeId } from '../types';
import { soundEngine } from '../audio/soundEngine';

const WS_URL =
  typeof window !== 'undefined' &&
  window.location.protocol.startsWith('http') &&
  window.location.port !== '5173' &&
  window.location.port !== '4173'
    ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`
    : 'ws://127.0.0.1:8080/ws';
const ROTATION_DURATION_MS = 1800;

type Listener = (state: HardwareState) => void;
type RotationCompleteCb = (angle: TargetAngle) => void;
type ScrapeProgressCb = (event: ScrapeProgressEvent) => void;

/** Smooth S-curve (quintic ease-in-out) mimicking NEMA 17 + TMC2209 StealthChop */
function sCurve(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

class HardwareBridge {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private animFrame: number | null = null;
  private listeners = new Set<Listener>();
  private rotationCallbacks = new Set<RotationCompleteCb>();
  private gameExitListeners = new Set<() => void>();
  private scrapeProgressListeners = new Set<ScrapeProgressCb>();
  private started = false;

  private state: HardwareState = {
    wsConnected: false,
    motor: {
      currentAngle: 0,
      targetAngle: 0,
      isRotating: false,
      driverMode: 'VirtualMotor Sim',
      microstepping: '1/256 µStep',
      currentMa: 180,
      rpm: 0,
      hallSensor: 'LOCKED_0°',
    },
    smartStay: true,
    p1Connected: true,
    p2Db15Connected: false,
    theme: 'cyber-neon',
  };

  public start() {
    if (this.started) return;
    this.started = true;
    this.connectWs();
  }

  public stop() {
    this.started = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.animFrame !== null) {
      window.cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public onGameExit(cb: () => void): () => void {
    this.gameExitListeners.add(cb);
    return () => {
      this.gameExitListeners.delete(cb);
    };
  }

  public onScrapeProgress(cb: ScrapeProgressCb): () => void {
    this.scrapeProgressListeners.add(cb);
    return () => {
      this.scrapeProgressListeners.delete(cb);
    };
  }

  public getState(): HardwareState {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onRotationComplete(cb: RotationCompleteCb): () => void {
    this.rotationCallbacks.add(cb);
    return () => {
      this.rotationCallbacks.delete(cb);
    };
  }

  private emit() {
    const snapshot: HardwareState = {
      ...this.state,
      motor: { ...this.state.motor },
    };
    this.listeners.forEach((l) => l(snapshot));
  }

  private connectWs() {
    if (!this.started) return;
    try {
      const socket = new WebSocket(WS_URL);
      this.ws = socket;

      socket.onopen = () => {
        this.state.wsConnected = true;
        this.state.motor.driverMode = 'TMC2209 StealthChop';
        this.emit();
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleWsMessage(msg);
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onerror = () => {
        // Silent fallback to VirtualMotor
      };

      socket.onclose = () => {
        this.ws = null;
        if (this.state.wsConnected) {
          this.state.wsConnected = false;
          this.state.motor.driverMode = 'VirtualMotor Sim';
          this.emit();
        }
        if (this.started) {
          this.reconnectTimer = window.setTimeout(() => this.connectWs(), 4500);
        }
      };
    } catch {
      if (this.started) {
        this.reconnectTimer = window.setTimeout(() => this.connectWs(), 5000);
      }
    }
  }

  private handleWsMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'state': {
        const angle = typeof msg.angle === 'number' ? msg.angle : this.state.motor.currentAngle;
        const target: TargetAngle = angle >= 45 ? 90 : 0;
        this.state.motor.currentAngle = angle;
        this.state.motor.targetAngle = target;
        this.state.motor.isRotating = Boolean(msg.is_rotating);
        this.state.motor.hallSensor = target === 90 ? 'LOCKED_90°' : 'LOCKED_0°';
        if (typeof msg.smart_stay === 'boolean') this.state.smartStay = msg.smart_stay;
        if (typeof msg.p2_connected === 'boolean') this.state.p2Db15Connected = msg.p2_connected;
        if (typeof msg.host_platform === 'string' && msg.host_platform.trim()) {
          this.state.hostPlatform = msg.host_platform.trim();
        }
        if (typeof msg.theme === 'string' && this.isValidTheme(msg.theme)) {
          this.state.theme = msg.theme;
        }
        this.emit();
        break;
      }
      case 'rotation_progress': {
        const angle = typeof msg.angle === 'number' ? msg.angle : this.state.motor.currentAngle;
        this.state.motor.currentAngle = angle;
        this.state.motor.isRotating = true;
        this.state.motor.hallSensor = 'IN_TRANSIT';
        this.state.motor.currentMa = 680;
        this.state.motor.rpm = typeof msg.rpm === 'number' ? msg.rpm : 14.5;
        this.emit();
        break;
      }
      case 'rotation_complete': {
        const finalAngle: TargetAngle = msg.angle === 90 ? 90 : 0;
        this.state.motor.currentAngle = finalAngle;
        this.state.motor.targetAngle = finalAngle;
        this.state.motor.isRotating = false;
        this.state.motor.currentMa = 180;
        this.state.motor.rpm = 0;
        this.state.motor.hallSensor = finalAngle === 90 ? 'LOCKED_90°' : 'LOCKED_0°';
        soundEngine.playMotorLock();
        this.emit();
        this.rotationCallbacks.forEach((cb) => cb(finalAngle));
        break;
      }
      case 'theme_changed': {
        if (typeof msg.theme === 'string' && this.isValidTheme(msg.theme)) {
          this.state.theme = msg.theme;
          this.emit();
        }
        break;
      }
      case 'game_exited': {
        this.gameExitListeners.forEach((cb) => cb());
        break;
      }
      case 'scrape_progress': {
        const statusRaw = typeof msg.status === 'string' ? msg.status.toLowerCase() : 'running';
        const status: ScrapeProgressEvent['status'] =
          statusRaw === 'completed' || statusRaw === 'error' || statusRaw === 'idle'
            ? statusRaw
            : 'running';
        const rawPercent = typeof msg.percent === 'number' ? msg.percent : Number(msg.percent ?? 0);
        const rawFound =
          typeof msg.found_boxarts === 'number'
            ? msg.found_boxarts
            : typeof msg.foundBoxarts === 'number'
              ? msg.foundBoxarts
              : Number(msg.found_boxarts ?? msg.foundBoxarts ?? 0);
        const rawTotal =
          typeof msg.total_games === 'number'
            ? msg.total_games
            : typeof msg.totalGames === 'number'
              ? msg.totalGames
              : undefined;
        const event: ScrapeProgressEvent = {
          percent: Number.isFinite(rawPercent) ? Math.max(0, Math.min(100, rawPercent)) : 0,
          currentGame:
            (typeof msg.current_game === 'string' && msg.current_game) ||
            (typeof msg.currentGame === 'string' && msg.currentGame) ||
            '',
          status,
          foundBoxarts: Number.isFinite(rawFound) ? Math.max(0, rawFound) : 0,
          totalGames: rawTotal,
          systemCompleted:
            typeof msg.system_completed === 'string'
              ? msg.system_completed
              : typeof msg.systemCompleted === 'string'
                ? msg.systemCompleted
                : undefined,
        };
        this.scrapeProgressListeners.forEach((cb) => cb(event));
        break;
      }
      case 'p2_status': {
        this.state.p2Db15Connected = Boolean(msg.connected);
        this.emit();
        break;
      }
    }
  }

  private isValidTheme(val: string): val is ThemeId {
    return (
      val === 'cyber-neon' ||
      val === 'classic-crt' ||
      val === 'taito-white' ||
      val === 'kingdom-8bit' ||
      val === 'green-speed' ||
      val === 'heavy-slugger' ||
      val === 'maze-1980' ||
      val === 'bubble-arcade'
    );
  }

  private sendWs(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  public rotateTo(targetAngle: TargetAngle): Promise<TargetAngle> {
    return new Promise((resolve) => {
      if (!this.state.motor.isRotating && Math.abs(this.state.motor.currentAngle - targetAngle) < 0.5) {
        resolve(targetAngle);
        return;
      }

      soundEngine.playMotorRotate(ROTATION_DURATION_MS / 1000);

      // If real backend is connected, send command and wait for rotation_complete
      if (this.sendWs({ type: 'rotate', target_angle: targetAngle })) {
        this.state.motor.targetAngle = targetAngle;
        this.state.motor.isRotating = true;
        this.state.motor.hallSensor = 'IN_TRANSIT';
        this.emit();

        const off = this.onRotationComplete((ang) => {
          off();
          resolve(ang);
        });
        return;
      }

      // Offline VirtualMotor S-Curve simulation
      if (this.animFrame !== null) {
        window.cancelAnimationFrame(this.animFrame);
      }

      const startAngle = this.state.motor.currentAngle;
      const delta = targetAngle - startAngle;
      const startTime = performance.now();

      this.state.motor.targetAngle = targetAngle;
      this.state.motor.isRotating = true;
      this.state.motor.hallSensor = 'IN_TRANSIT';
      this.emit();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / ROTATION_DURATION_MS, 1);
        const eased = sCurve(progress);
        const velocityBell = Math.sin(progress * Math.PI);

        this.state.motor.currentAngle = startAngle + delta * eased;
        this.state.motor.rpm = Number((velocityBell * 18.4).toFixed(1));
        this.state.motor.currentMa = Math.round(210 + velocityBell * 520);

        if (progress < 1) {
          this.emit();
          this.animFrame = window.requestAnimationFrame(step);
        } else {
          this.animFrame = null;
          this.state.motor.currentAngle = targetAngle;
          this.state.motor.isRotating = false;
          this.state.motor.rpm = 0;
          this.state.motor.currentMa = 180;
          this.state.motor.hallSensor = targetAngle === 90 ? 'LOCKED_90°' : 'LOCKED_0°';
          soundEngine.playMotorLock();
          this.emit();
          this.rotationCallbacks.forEach((cb) => cb(targetAngle));
          resolve(targetAngle);
        }
      };

      this.animFrame = window.requestAnimationFrame(step);
    });
  }

  public setTheme(theme: ThemeId) {
    this.state.theme = theme;
    this.sendWs({ type: 'set_theme', theme });
    this.emit();
  }

  public setSmartStay(enabled: boolean) {
    this.state.smartStay = enabled;
    this.sendWs({ type: 'set_smart_stay', enabled });
    this.emit();
  }

  public toggleP2Simulator() {
    this.state.p2Db15Connected = !this.state.p2Db15Connected;
    this.emit();
  }
}

export const hardwareBridge = new HardwareBridge();
