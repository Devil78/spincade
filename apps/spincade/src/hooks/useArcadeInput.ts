import { useEffect, useRef } from 'react';
import { GamepadBinding, InputActionId, InputMappingProfile } from '../types';

export const INPUT_MAPPING_STORAGE_KEY = 'spincade_input_mapping_v1';
const SETTINGS_STORAGE_KEY = 'spincade_settings_v2';
const INPUT_MAPPING_EVENT = 'spincade:input-mapping-changed';
const SETTINGS_CHANGED_EVENT = 'spincade:settings-changed';

export const DEFAULT_INPUT_MAPPING: InputMappingProfile = {
  up: {
    key: 'ArrowUp',
    gamepad: { type: 'button', index: 12, label: 'BTN 12 (D-UP)' },
  },
  down: {
    key: 'ArrowDown',
    gamepad: { type: 'button', index: 13, label: 'BTN 13 (D-DOWN)' },
  },
  left: {
    key: 'ArrowLeft',
    gamepad: { type: 'button', index: 14, label: 'BTN 14 (D-LEFT)' },
  },
  right: {
    key: 'ArrowRight',
    gamepad: { type: 'button', index: 15, label: 'BTN 15 (D-RIGHT)' },
  },
  confirm: {
    key: 'Enter',
    gamepad: { type: 'button', index: 0, label: 'BTN 0 (A)' },
  },
  back: {
    key: 'Escape',
    gamepad: { type: 'button', index: 1, label: 'BTN 1 (B)' },
  },
  core: {
    key: 'c',
    gamepad: { type: 'button', index: 2, label: 'BTN 2 (X)' },
  },
  rotate: {
    key: 'r',
    gamepad: { type: 'button', index: 5, label: 'BTN 5 (RB)' },
  },
  start: {
    key: 'Tab',
    gamepad: { type: 'button', index: 9, label: 'BTN 9 (START)' },
  },
  select: {
    key: 't',
    gamepad: { type: 'button', index: 8, label: 'BTN 8 (SELECT / HOTKEY)' },
  },
};

export function formatKeyLabel(key?: string): string {
  if (!key) return '—';
  switch (key) {
    case ' ':
      return 'SPACE';
    case 'ArrowUp':
      return '↑ UP';
    case 'ArrowDown':
      return '↓ DOWN';
    case 'ArrowLeft':
      return '← LEFT';
    case 'ArrowRight':
      return '→ RIGHT';
    case 'Escape':
      return 'ESC';
    case 'Enter':
      return 'ENTER';
    case 'Tab':
      return 'TAB';
    case 'Backspace':
      return 'BKSP';
    default:
      return key.length === 1 ? key.toUpperCase() : key;
  }
}

export function formatGamepadButtonLabel(index: number): string {
  const names: Record<number, string> = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'SELECT / HOTKEY',
    9: 'START',
    10: 'L3',
    11: 'R3',
    12: 'D-UP',
    13: 'D-DOWN',
    14: 'D-LEFT',
    15: 'D-RIGHT',
    16: 'HOME',
  };
  return names[index] ? `BTN ${index} (${names[index]})` : `BTN ${index}`;
}

export function formatGamepadAxisLabel(index: number, direction: -1 | 1): string {
  return `AXIS ${index} (${direction > 0 ? '+' : '-'})`;
}

export function loadInputMapping(): InputMappingProfile {
  try {
    const raw = window.localStorage.getItem(INPUT_MAPPING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<InputMappingProfile>;
      return {
        up: { ...DEFAULT_INPUT_MAPPING.up, ...parsed.up },
        down: { ...DEFAULT_INPUT_MAPPING.down, ...parsed.down },
        left: { ...DEFAULT_INPUT_MAPPING.left, ...parsed.left },
        right: { ...DEFAULT_INPUT_MAPPING.right, ...parsed.right },
        confirm: { ...DEFAULT_INPUT_MAPPING.confirm, ...parsed.confirm },
        back: { ...DEFAULT_INPUT_MAPPING.back, ...parsed.back },
        core: { ...DEFAULT_INPUT_MAPPING.core, ...parsed.core },
        rotate: { ...DEFAULT_INPUT_MAPPING.rotate, ...parsed.rotate },
        start: { ...DEFAULT_INPUT_MAPPING.start, ...parsed.start },
        select: { ...DEFAULT_INPUT_MAPPING.select, ...parsed.select },
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_INPUT_MAPPING };
}

export function saveInputMapping(profile: InputMappingProfile): void {
  try {
    window.localStorage.setItem(INPUT_MAPPING_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(INPUT_MAPPING_EVENT));
}

export function resetInputMapping(): InputMappingProfile {
  try {
    window.localStorage.removeItem(INPUT_MAPPING_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(INPUT_MAPPING_EVENT));
  return { ...DEFAULT_INPUT_MAPPING };
}

export function notifySettingsChanged(): void {
  window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
}

function loadSpinnerSensitivity(): number {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { spinnerSensitivity?: number };
      if (typeof parsed.spinnerSensitivity === 'number' && Number.isFinite(parsed.spinnerSensitivity)) {
        return Math.max(10, Math.min(100, parsed.spinnerSensitivity));
      }
    }
  } catch {
    // ignore
  }
  return 60;
}

function keyMatches(eventKey: string, boundKey?: string): boolean {
  if (!boundKey) return false;
  if (eventKey === boundKey) return true;
  if (eventKey.length === 1 && boundKey.length === 1) {
    return eventKey.toLowerCase() === boundKey.toLowerCase();
  }
  return false;
}

function isGamepadBindingActive(pad: Gamepad, binding?: GamepadBinding): boolean {
  if (!binding) return false;
  if (binding.type === 'button') {
    return Boolean(pad.buttons[binding.index]?.pressed);
  }
  const val = pad.axes[binding.index] ?? 0;
  return binding.direction === -1 ? val < -0.55 : val > 0.55;
}

export interface ArcadeInputHandlers {
  onUp?: () => void;
  onDown?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onConfirm?: () => void;
  onBack?: () => void;
  onRotate?: () => void;
  onCycleTheme?: () => void;
  onToggleSmartStay?: () => void;
  onToggleFullscreen?: () => void;
  onToggleMute?: () => void;
  onToggleBgm?: () => void;
  onOpenSettings?: () => void;
  onCycleCore?: () => void;
  onToggleFavorite?: () => void;
  onReplayBoot?: () => void;
  onSearch?: () => void;
  powerHoldEnabled?: boolean;
  onPowerHoldProgress?: (progress: number | null) => void;
  onPowerHoldTrigger?: () => void;
  onSpinnerStep?: (delta: 1 | -1, velocity: number) => void;
  disabled?: boolean;
}

/**
 * Unified 0-Mouse Arcade Input Manager:
 * - Keyboard (Custom mapped keys + Arrows / WASD / Enter / Esc / R / T / S / F / M / G / O / C / B)
 * - Gamepad API (60fps multi-gamepad polling with custom profile & repeat debounce)
 * - Optical Spinner LPD3806 via Mouse Wheel (with sensitivity-aware velocity accumulator)
 */
export function useArcadeInput(handlers: ArcadeInputHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  const mappingRef = useRef<InputMappingProfile>(loadInputMapping());
  const spinnerSensitivityRef = useRef<number>(loadSpinnerSensitivity());
  const keyPowerHoldStartRef = useRef<number | null>(null);
  const keyPowerHoldTriggeredRef = useRef<boolean>(false);

  // Sync mapping & spinner sensitivity live
  useEffect(() => {
    const syncMapping = () => {
      mappingRef.current = loadInputMapping();
    };
    const syncSettings = () => {
      spinnerSensitivityRef.current = loadSpinnerSensitivity();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === INPUT_MAPPING_STORAGE_KEY) syncMapping();
      if (e.key === SETTINGS_STORAGE_KEY) syncSettings();
    };

    window.addEventListener(INPUT_MAPPING_EVENT, syncMapping);
    window.addEventListener(SETTINGS_CHANGED_EVENT, syncSettings);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(INPUT_MAPPING_EVENT, syncMapping);
      window.removeEventListener(SETTINGS_CHANGED_EVENT, syncSettings);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const h = ref.current;
      if (h.disabled) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'p' || e.key === 'P') {
        if (h.powerHoldEnabled) {
          e.preventDefault();
          if (!e.repeat && keyPowerHoldStartRef.current === null) {
            keyPowerHoldStartRef.current = performance.now();
            keyPowerHoldTriggeredRef.current = false;
          }
        }
        return;
      }

      if (e.key === '/') {
        if (h.onSearch) {
          e.preventDefault();
          h.onSearch();
          return;
        }
      }

      const map = mappingRef.current;

      // 1. Check user-mapped actions first
      const actionMap: Array<[InputActionId, (() => void) | undefined]> = [
        ['up', h.onUp],
        ['down', h.onDown],
        ['left', h.onLeft],
        ['right', h.onRight],
        ['confirm', h.onConfirm],
        ['back', h.onBack],
        ['core', h.onCycleCore],
        ['rotate', h.onRotate],
        ['start', h.onOpenSettings],
        ['select', h.onCycleTheme],
      ];

      for (const [actionId, callback] of actionMap) {
        if (keyMatches(e.key, map[actionId]?.key)) {
          e.preventDefault();
          callback?.();
          return;
        }
      }

      // 2. Standard fallback shortcuts
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          h.onUp?.();
          break;
        case 'ArrowDown':
          e.preventDefault();
          h.onDown?.();
          break;
        case 's':
        case 'S':
          e.preventDefault();
          h.onToggleSmartStay?.();
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          h.onLeft?.();
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          h.onRight?.();
          break;
        case 'Enter':
        case ' ':
        case 'z':
        case 'Z':
          e.preventDefault();
          h.onConfirm?.();
          break;
        case 'Escape':
        case 'Backspace':
        case 'x':
        case 'X':
          e.preventDefault();
          h.onBack?.();
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          h.onRotate?.();
          break;
        case 't':
        case 'T':
          e.preventDefault();
          h.onCycleTheme?.();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          h.onToggleFullscreen?.();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          h.onToggleMute?.();
          break;
        case 'g':
        case 'G':
          e.preventDefault();
          h.onToggleBgm?.();
          break;
        case 'o':
        case 'O':
        case 'Tab':
          e.preventDefault();
          h.onOpenSettings?.();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          h.onCycleCore?.();
          break;
        case 'v':
        case 'V':
          e.preventDefault();
          h.onToggleFavorite?.();
          break;
        case 'b':
        case 'B':
          e.preventDefault();
          h.onReplayBoot?.();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P') {
        keyPowerHoldStartRef.current = null;
        keyPowerHoldTriggeredRef.current = false;
      }
    };

    const onBlur = () => {
      keyPowerHoldStartRef.current = null;
      keyPowerHoldTriggeredRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Mouse Wheel -> Optical Spinner (LPD3806) Simulation with inertial accumulator
  useEffect(() => {
    let accum = 0;
    let lastTime = performance.now();

    const onWheel = (e: WheelEvent) => {
      const h = ref.current;
      if (h.disabled || !h.onSpinnerStep) return;

      e.preventDefault();
      const now = performance.now();
      const dt = Math.max(now - lastTime, 8);
      lastTime = now;

      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      accum += raw;

      // Sensitivity 10% -> threshold 76, 60% -> ~38, 100% -> 14
      const sens = spinnerSensitivityRef.current;
      const threshold = Math.round(82 - (sens / 100) * 68);
      if (Math.abs(accum) >= threshold) {
        const direction: 1 | -1 = accum > 0 ? 1 : -1;
        const velocity = Math.min(Math.abs(raw) / dt, 4.5);
        accum = 0;
        h.onSpinnerStep(direction, velocity);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Gamepad API 60fps polling loop (multi-gamepad + custom profile + 3s Power Hold)
  useEffect(() => {
    let rafId = 0;
    let lastMoveTime = 0;
    const prevActionState: Record<string, boolean> = {};

    let padPowerHoldStart: number | null = null;
    let padPowerHoldHadSelect = false;
    let padPowerHoldTriggered = false;
    let selectTapStart: number | null = null;
    let selectTapUsedWithStart = false;
    let lastReportedProgress: number | null = null;

    const reportPowerProgress = (h: ArcadeInputHandlers, next: number | null) => {
      if (next !== lastReportedProgress) {
        lastReportedProgress = next;
        h.onPowerHoldProgress?.(next);
      }
    };

    const poll = () => {
      const h = ref.current;
      const now = performance.now();

      if (h.disabled) {
        padPowerHoldStart = null;
        padPowerHoldHadSelect = false;
        padPowerHoldTriggered = false;
        selectTapStart = null;
        selectTapUsedWithStart = false;
        keyPowerHoldStartRef.current = null;
        keyPowerHoldTriggeredRef.current = false;
        reportPowerProgress(h, null);
        rafId = window.requestAnimationFrame(poll);
        return;
      }

      if (navigator.getGamepads) {
        const pads = navigator.getGamepads();
        const map = mappingRef.current;

        let dUp = false;
        let dDown = false;
        let dLeft = false;
        let dRight = false;
        let confirm = false;
        let back = false;
        let core = false;
        let rotate = false;
        let start = false;
        let select = false;
        let btnY = false;
        let btnL1 = false;

        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (!pad || !pad.connected) continue;

          const axX = pad.axes[0] ?? 0;
          const axY = pad.axes[1] ?? 0;

          if (isGamepadBindingActive(pad, map.up.gamepad) || axY < -0.55) dUp = true;
          if (isGamepadBindingActive(pad, map.down.gamepad) || axY > 0.55) dDown = true;
          if (isGamepadBindingActive(pad, map.left.gamepad) || axX < -0.55) dLeft = true;
          if (isGamepadBindingActive(pad, map.right.gamepad) || axX > 0.55) dRight = true;

          if (isGamepadBindingActive(pad, map.confirm.gamepad)) confirm = true;
          if (isGamepadBindingActive(pad, map.back.gamepad)) back = true;
          if (isGamepadBindingActive(pad, map.core.gamepad)) core = true;
          if (isGamepadBindingActive(pad, map.rotate.gamepad)) rotate = true;
          if (isGamepadBindingActive(pad, map.start.gamepad)) start = true;
          if (isGamepadBindingActive(pad, map.select.gamepad)) select = true;
          if (Boolean(pad.buttons[3]?.pressed)) btnY = true;
          if (Boolean(pad.buttons[4]?.pressed)) btnL1 = true;
        }

        if (now - lastMoveTime > 160) {
          if (dUp) {
            h.onUp?.();
            lastMoveTime = now;
          } else if (dDown) {
            h.onDown?.();
            lastMoveTime = now;
          } else if (dLeft) {
            h.onLeft?.();
            lastMoveTime = now;
          } else if (dRight) {
            h.onRight?.();
            lastMoveTime = now;
          }
        }

        const fireEdge = (key: string, pressed: boolean, cb?: () => void) => {
          if (pressed && !prevActionState[key]) cb?.();
          prevActionState[key] = pressed;
        };

        // Standalone SELECT / HOTKEY short tap -> Search (fires on release if START wasn't pressed)
        if (select) {
          if (selectTapStart === null) {
            selectTapStart = now;
            selectTapUsedWithStart = start;
          } else if (start) {
            selectTapUsedWithStart = true;
          }
        } else if (selectTapStart !== null) {
          if (!selectTapUsedWithStart && now - selectTapStart < 600) {
            h.onSearch?.();
          }
          selectTapStart = null;
          selectTapUsedWithStart = false;
        }

        if (h.powerHoldEnabled) {
          // START or HOTKEY+START held for 3.0s -> Power Menu; short tap (< 0.5s) -> Settings / Back
          if (start) {
            if (padPowerHoldStart === null) {
              padPowerHoldStart = now;
              padPowerHoldHadSelect = select;
              padPowerHoldTriggered = false;
            } else if (select) {
              padPowerHoldHadSelect = true;
            }
          } else if (padPowerHoldStart !== null) {
            const elapsed = now - padPowerHoldStart;
            if (!padPowerHoldTriggered && elapsed < 500) {
              if (padPowerHoldHadSelect) h.onBack?.();
              else h.onOpenSettings?.();
            }
            padPowerHoldStart = null;
            padPowerHoldHadSelect = false;
            padPowerHoldTriggered = false;
          }
          prevActionState['hotkeyExit'] = select && start;
          prevActionState['start'] = start && !select;
        } else {
          padPowerHoldStart = null;
          padPowerHoldHadSelect = false;
          padPowerHoldTriggered = false;
          const hotkeyExit = select && start;
          fireEdge('hotkeyExit', hotkeyExit, h.onBack);
          fireEdge('start', start && !select, h.onOpenSettings);
        }

        fireEdge('confirm', confirm, h.onConfirm);
        fireEdge('back', back, h.onBack);
        fireEdge('core', core, h.onCycleCore);
        fireEdge('favorite', btnY, h.onToggleFavorite);
        fireEdge('rotate', rotate, h.onRotate);
        fireEdge('select', btnL1, h.onCycleTheme);
      }

      // Unified 3.0s Power Hold tracker (Gamepad START/HOTKEY+START or Keyboard P)
      if (h.powerHoldEnabled) {
        const keyStart = !keyPowerHoldTriggeredRef.current ? keyPowerHoldStartRef.current : null;
        const padStart = !padPowerHoldTriggered ? padPowerHoldStart : null;
        const activeStart = padStart ?? keyStart;

        if (activeStart !== null) {
          const elapsed = now - activeStart;
          if (elapsed >= 3000) {
            if (padStart !== null) padPowerHoldTriggered = true;
            if (keyStart !== null) keyPowerHoldTriggeredRef.current = true;
            reportPowerProgress(h, null);
            h.onPowerHoldTrigger?.();
          } else if (elapsed >= 500) {
            const pct = Math.round(Math.min(1, (elapsed - 500) / 2500) * 100) / 100;
            reportPowerProgress(h, pct);
          } else {
            reportPowerProgress(h, null);
          }
        } else {
          reportPowerProgress(h, null);
        }
      } else {
        keyPowerHoldStartRef.current = null;
        keyPowerHoldTriggeredRef.current = false;
        reportPowerProgress(h, null);
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  }, []);
}
