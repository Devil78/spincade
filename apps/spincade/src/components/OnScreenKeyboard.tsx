import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Delete, Eye, EyeOff, Keyboard, Trash2, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useI18n } from '../i18n/useI18n';

export interface OnScreenKeyboardProps {
  open: boolean;
  title: string;
  initialValue: string;
  isPassword?: boolean;
  onConfirm: (val: string) => void;
  onCancel: () => void;
}

type KeyAction =
  | { type: 'char'; value: string; shifted?: string }
  | { type: 'shift'; label: string }
  | { type: 'space'; label: string }
  | { type: 'backspace'; label: string }
  | { type: 'clear'; label: string }
  | { type: 'cancel'; label: string }
  | { type: 'confirm'; label: string };

const ROW_0: KeyAction[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '_'].map((ch) => ({
  type: 'char',
  value: ch,
}));

const ROW_1: KeyAction[] = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'].map((ch) => ({
  type: 'char',
  value: ch,
  shifted: ch.toUpperCase(),
}));

const ROW_2: KeyAction[] = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '@'].map((ch) => ({
  type: 'char',
  value: ch,
  shifted: ch === '@' ? '@' : ch.toUpperCase(),
}));

const ROW_3: KeyAction[] = [
  { type: 'shift', label: 'SHIFT' },
  ...['z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '/'].map(
    (ch): KeyAction => ({
      type: 'char',
      value: ch,
      shifted: /[a-z]/.test(ch) ? ch.toUpperCase() : ch,
    })
  ),
];

const ROW_4: KeyAction[] = [
  { type: 'space', label: 'osk.space' },
  { type: 'backspace', label: 'osk.backspace' },
  { type: 'clear', label: 'osk.clear' },
  { type: 'cancel', label: 'osk.cancel' },
  { type: 'confirm', label: 'osk.confirm' },
];

const KEYBOARD_ROWS: KeyAction[][] = [ROW_0, ROW_1, ROW_2, ROW_3, ROW_4];

export const OnScreenKeyboard: React.FC<OnScreenKeyboardProps> = ({
  open,
  title,
  initialValue,
  isPassword = false,
  onConfirm,
  onCancel,
}) => {
  const { t } = useI18n();
  const [value, setValue] = useState(initialValue);
  const [shift, setShift] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [row, setRow] = useState(1);
  const [col, setCol] = useState(0);
  const [cursorOn, setCursorOn] = useState(true);

  // Latest state refs so event listeners & gamepad RAF never read stale closures
  const valueRef = useRef(value);
  valueRef.current = value;
  const shiftRef = useRef(shift);
  shiftRef.current = shift;
  const posRef = useRef({ row, col });
  posRef.current = { row, col };

  // Reset state whenever opened
  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setShift(false);
      setShowPassword(false);
      setRow(1);
      setCol(0);
    }
  }, [open, initialValue]);

  // Blinking cursor timer
  useEffect(() => {
    if (!open) return;
    setCursorOn(true);
    const id = window.setInterval(() => setCursorOn((c) => !c), 520);
    return () => window.clearInterval(id);
  }, [open]);

  const moveFocus = useCallback((dRow: number, dCol: number) => {
    soundEngine.playSpinnerTick(1);
    const curr = posRef.current;
    if (dRow !== 0) {
      const totalRows = KEYBOARD_ROWS.length;
      const nextRow = (curr.row + dRow + totalRows) % totalRows;
      const prevLen = KEYBOARD_ROWS[curr.row].length;
      const nextLen = KEYBOARD_ROWS[nextRow].length;
      const mappedCol = Math.round((curr.col / Math.max(1, prevLen - 1)) * (nextLen - 1));
      setRow(nextRow);
      setCol(Math.max(0, Math.min(nextLen - 1, mappedCol)));
    } else if (dCol !== 0) {
      const rowLen = KEYBOARD_ROWS[curr.row].length;
      const nextCol = (curr.col + dCol + rowLen) % rowLen;
      setCol(nextCol);
    }
  }, []);

  const activateKey = useCallback(
    (key: KeyAction) => {
      switch (key.type) {
        case 'char': {
          const ch = shiftRef.current && key.shifted ? key.shifted : key.value;
          soundEngine.playSpinnerTick(1.25);
          setValue((prev) => prev + ch);
          break;
        }
        case 'shift': {
          soundEngine.playSelect();
          setShift((prev) => !prev);
          break;
        }
        case 'space': {
          soundEngine.playSpinnerTick(1.1);
          setValue((prev) => prev + ' ');
          break;
        }
        case 'backspace': {
          soundEngine.playBack();
          setValue((prev) => prev.slice(0, -1));
          break;
        }
        case 'clear': {
          soundEngine.playBack();
          setValue('');
          break;
        }
        case 'cancel': {
          soundEngine.playBack();
          onCancel();
          break;
        }
        case 'confirm': {
          soundEngine.playSelect();
          onConfirm(valueRef.current);
          break;
        }
      }
    },
    [onCancel, onConfirm]
  );

  // Dual Input: Physical Keyboard + Arrow/Enter/Esc navigation (captured before window listeners)
  useEffect(() => {
    if (!open) return;

    const openedAt = performance.now();

    const onKeyDown = (e: KeyboardEvent) => {
      // Prevent any underlying listener (SettingsModal / App) from reacting
      e.preventDefault();
      e.stopPropagation();

      // Guard against key-repeat or held Enter right on modal open
      if (performance.now() - openedAt < 120 && e.key === 'Enter') return;

      if (e.key === 'ArrowUp') {
        moveFocus(-1, 0);
        return;
      }
      if (e.key === 'ArrowDown') {
        moveFocus(1, 0);
        return;
      }
      if (e.key === 'ArrowLeft') {
        moveFocus(0, -1);
        return;
      }
      if (e.key === 'ArrowRight') {
        moveFocus(0, 1);
        return;
      }
      if (e.key === 'Escape') {
        soundEngine.playBack();
        onCancel();
        return;
      }
      if (e.key === 'Enter') {
        const { row: r, col: c } = posRef.current;
        const activeKey = KEYBOARD_ROWS[r]?.[c];
        if (activeKey) activateKey(activeKey);
        return;
      }
      if (e.key === 'Backspace') {
        soundEngine.playBack();
        setValue((prev) => prev.slice(0, -1));
        return;
      }
      if (e.key === 'Shift') {
        return;
      }

      // Physical keyboard direct text input
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        soundEngine.playSpinnerTick(1.25);
        setValue((prev) => prev + e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, moveFocus, activateKey, onCancel]);

  // Gamepad / Arcade Joystick Polling
  useEffect(() => {
    if (!open) return;

    const openedAt = performance.now();
    let rafId = 0;

    // Snapshot currently held buttons so the A button that opened OSK doesn't trigger a key
    const prevBtn: Record<string, boolean> = {};
    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (!p || !p.connected) continue;
        p.buttons.forEach((b, idx) => {
          if (b?.pressed) prevBtn[`${p.index}-${idx}`] = true;
        });
      }
    }

    let lastDir: 'up' | 'down' | 'left' | 'right' | null = null;
    let nextRepeatAt = 0;

    const pollGamepad = () => {
      const now = performance.now();
      if (now - openedAt > 140 && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        let activeDir: 'up' | 'down' | 'left' | 'right' | null = null;

        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (!p || !p.connected) continue;

          const axX = p.axes[0] ?? 0;
          const axY = p.axes[1] ?? 0;
          const dUp = Boolean(p.buttons[12]?.pressed) || axY < -0.6;
          const dDown = Boolean(p.buttons[13]?.pressed) || axY > 0.6;
          const dLeft = Boolean(p.buttons[14]?.pressed) || axX < -0.6;
          const dRight = Boolean(p.buttons[15]?.pressed) || axX > 0.6;

          if (dUp) activeDir = 'up';
          else if (dDown) activeDir = 'down';
          else if (dLeft) activeDir = 'left';
          else if (dRight) activeDir = 'right';

          const checkEdge = (btnIdx: number): boolean => {
            const k = `${p.index}-${btnIdx}`;
            const pressed = Boolean(p.buttons[btnIdx]?.pressed);
            const triggered = pressed && !prevBtn[k];
            prevBtn[k] = pressed;
            return triggered;
          };

          if (checkEdge(0)) {
            const { row: r, col: c } = posRef.current;
            const activeKey = KEYBOARD_ROWS[r]?.[c];
            if (activeKey) activateKey(activeKey);
          } else if (checkEdge(1)) {
            soundEngine.playBack();
            onCancel();
          } else if (checkEdge(2)) {
            soundEngine.playBack();
            setValue((prev) => prev.slice(0, -1));
          } else if (checkEdge(3)) {
            soundEngine.playSelect();
            setShift((prev) => !prev);
          } else if (checkEdge(9)) {
            soundEngine.playSelect();
            onConfirm(valueRef.current);
          }
        }

        if (activeDir) {
          if (activeDir !== lastDir) {
            lastDir = activeDir;
            nextRepeatAt = now + 260;
            if (activeDir === 'up') moveFocus(-1, 0);
            else if (activeDir === 'down') moveFocus(1, 0);
            else if (activeDir === 'left') moveFocus(0, -1);
            else if (activeDir === 'right') moveFocus(0, 1);
          } else if (now >= nextRepeatAt) {
            nextRepeatAt = now + 95;
            if (activeDir === 'up') moveFocus(-1, 0);
            else if (activeDir === 'down') moveFocus(1, 0);
            else if (activeDir === 'left') moveFocus(0, -1);
            else if (activeDir === 'right') moveFocus(0, 1);
          }
        } else {
          lastDir = null;
        }
      }

      rafId = window.requestAnimationFrame(pollGamepad);
    };

    rafId = window.requestAnimationFrame(pollGamepad);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, moveFocus, activateKey, onCancel, onConfirm]);

  const displayedValue = useMemo(() => {
    if (!value) return '';
    if (isPassword && !showPassword) {
      return '•'.repeat(value.length);
    }
    return value;
  }, [value, isPassword, showPassword]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="spincade-osk-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onCancel}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 75,
            background: 'rgba(3, 6, 14, 0.88)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'clamp(6px, 1.6vw, 18px)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(96%, 780px)',
              maxHeight: '96%',
              borderRadius: 'clamp(12px, 1.5vw, 18px)',
              background: 'var(--bg-panel-strong)',
              border: '1.5px solid var(--accent-primary)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78), var(--glow-primary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'clamp(6px, 1.1vh, 12px)',
              padding: 'clamp(8px, 1.5vw, 16px)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <Keyboard size={15} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(11px, 1.25vw, 14px)',
                    fontWeight: 900,
                    letterSpacing: '0.08em',
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {title.toUpperCase()}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {shift && (
                  <span
                    className="font-mono"
                    style={{
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'var(--accent-primary)',
                      color: 'var(--text-on-accent)',
                      fontSize: 9,
                      fontWeight: 900,
                      letterSpacing: '0.08em',
                    }}
                  >
                    {t('osk.caps')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playBack();
                    onCancel();
                  }}
                  aria-label={t('osk.closeAria')}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 7,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Text Input Preview Field */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: 'clamp(7px, 1.2vh, 11px) clamp(10px, 1.4vw, 14px)',
                borderRadius: 10,
                background: 'var(--bg-elevated)',
                border: '1.5px solid var(--border-strong)',
                boxShadow: 'inset 0 2px 10px rgba(0, 0, 0, 0.35)',
                minHeight: 'clamp(34px, 5vh, 46px)',
                flexShrink: 0,
              }}
            >
              <div
                className="font-mono"
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 'clamp(12px, 1.4vw, 17px)',
                  fontWeight: 700,
                  letterSpacing: isPassword && !showPassword ? '0.18em' : '0.04em',
                  color: value ? 'var(--text-primary)' : 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflowX: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <span>{displayedValue || (isPassword ? t('osk.passwordPlaceholder') : t('osk.textPlaceholder'))}</span>
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    width: 2,
                    height: '1.15em',
                    marginLeft: 2,
                    background: 'var(--accent-primary)',
                    boxShadow: 'var(--glow-primary)',
                    opacity: cursorOn ? 1 : 0,
                    transition: 'opacity 0.1s linear',
                    flexShrink: 0,
                  }}
                />
              </div>

              {isPassword && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSpinnerTick(1.1);
                    setShowPassword((s) => !s);
                  }}
                  title={showPassword ? t('osk.hide') : t('osk.show')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 8px',
                    borderRadius: 7,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-panel-strong)',
                    color: 'var(--accent-primary)',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 9.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {showPassword ? <EyeOff size={12} /> : <Eye size={12} />}
                  <span>{showPassword ? t('osk.hide') : t('osk.show')}</span>
                </button>
              )}
            </div>

            {/* 5-Row Arcade Virtual Keyboard Grid */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'clamp(4px, 0.75vh, 7px)',
                flex: 1,
                minHeight: 0,
              }}
            >
              {KEYBOARD_ROWS.map((rowKeys, rIdx) => {
                const isActionRow = rIdx === 4;
                return (
                  <div
                    key={`osk-row-${rIdx}`}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: isActionRow
                        ? '1.35fr 1.2fr 0.95fr 1fr 1.55fr'
                        : `repeat(${rowKeys.length}, minmax(0, 1fr))`,
                      gap: 'clamp(3px, 0.55vw, 6px)',
                    }}
                  >
                    {rowKeys.map((keyItem, cIdx) => {
                      const focused = row === rIdx && col === cIdx;
                      const isShiftKey = keyItem.type === 'shift';
                      const isConfirmKey = keyItem.type === 'confirm';
                      const isShiftActive = isShiftKey && shift;

                      let label: React.ReactNode = '';
                      if (keyItem.type === 'char') {
                        label = shift && keyItem.shifted ? keyItem.shifted : keyItem.value;
                      } else if (keyItem.type === 'backspace') {
                        label = (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Delete size={12} />
                            <span>{t(keyItem.label)}</span>
                          </span>
                        );
                      } else if (keyItem.type === 'clear') {
                        label = (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Trash2 size={11} />
                            <span>{t(keyItem.label)}</span>
                          </span>
                        );
                      } else if (keyItem.type === 'confirm') {
                        label = (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Check size={12} />
                            <span>{t(keyItem.label)}</span>
                          </span>
                        );
                      } else if (keyItem.type === 'shift') {
                        label = keyItem.label;
                      } else {
                        label = t(keyItem.label);
                      }

                      const bg = focused
                        ? 'var(--accent-primary)'
                        : isShiftActive || isConfirmKey
                          ? 'var(--bg-item-hover)'
                          : 'var(--bg-elevated)';

                      const fg = focused
                        ? 'var(--text-on-accent)'
                        : isShiftActive || isConfirmKey
                          ? 'var(--accent-primary)'
                          : 'var(--text-primary)';

                      const border = focused
                        ? '1.5px solid var(--accent-primary)'
                        : isShiftActive || isConfirmKey
                          ? '1px solid var(--accent-primary)'
                          : '1px solid var(--border-subtle)';

                      return (
                        <button
                          key={`osk-${rIdx}-${cIdx}`}
                          type="button"
                          onMouseEnter={() => {
                            if (row !== rIdx || col !== cIdx) {
                              setRow(rIdx);
                              setCol(cIdx);
                            }
                          }}
                          onClick={() => {
                            setRow(rIdx);
                            setCol(cIdx);
                            activateKey(keyItem);
                          }}
                          className="font-mono"
                          style={{
                            height: 'clamp(30px, 5.2vh, 44px)',
                            padding: '0 4px',
                            borderRadius: 'clamp(6px, 0.7vw, 9px)',
                            border,
                            background: bg,
                            color: fg,
                            boxShadow: focused ? 'var(--glow-primary)' : undefined,
                            fontSize: isActionRow
                              ? 'clamp(8.5px, 0.85vw, 11px)'
                              : isShiftKey
                                ? 'clamp(8px, 0.8vw, 10.5px)'
                                : 'clamp(11px, 1.15vw, 15px)',
                            fontWeight: focused || isActionRow || isShiftKey ? 900 : 700,
                            letterSpacing: isActionRow ? '0.04em' : '0.02em',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transform: focused ? 'scale(1.04)' : 'scale(1)',
                            transition: 'transform 0.08s ease, background 0.1s ease, border-color 0.1s ease',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Footer Hints */}
            <div
              className="font-mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '4px 12px',
                fontSize: 'clamp(8.5px, 0.8vw, 10px)',
                color: 'var(--text-secondary)',
                paddingTop: 2,
                flexShrink: 0,
              }}
            >
              <span>{t('osk.hintMove')}</span>
              <span>•</span>
              <span>{t('osk.hintInsert')}</span>
              <span>•</span>
              <span>{t('osk.hintCancel')}</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
