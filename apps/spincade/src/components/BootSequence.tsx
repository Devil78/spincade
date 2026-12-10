import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { soundEngine } from '../audio/soundEngine';
import { useI18n } from '../i18n/useI18n';
import { Orientation } from '../types';
import { ClientPlatform, getPlatformBadgeLabel } from '../utils/platform';

interface BootSequenceProps {
  visible: boolean;
  orientation: Orientation;
  clientPlatform: ClientPlatform;
  isCabinetMode: boolean;
  onComplete: () => void;
}

type BootPhase = 'crt' | 'os' | 'spincade' | 'flash';

const CABINET_BOOT_STEP_KEYS = [
  'boot.step1',
  'boot.step2',
  'boot.step3',
  'boot.step4',
  'boot.step5',
] as const;

const DESKTOP_BOOT_STEP_KEYS = [
  'boot.desktopStep1',
  'boot.desktopStep2',
  'boot.desktopStep3',
  'boot.desktopStep4',
  'boot.desktopStep5',
] as const;

export const BootSequence: React.FC<BootSequenceProps> = ({
  visible,
  orientation,
  clientPlatform,
  isCabinetMode,
  onComplete,
}) => {
  const { t } = useI18n();
  const [phase, setPhase] = useState<BootPhase>('crt');
  const [stepIdx, setStepIdx] = useState(0);
  const completedRef = useRef(false);

  const isPortrait = orientation === 'portrait';
  const stepKeys = isCabinetMode ? CABINET_BOOT_STEP_KEYS : DESKTOP_BOOT_STEP_KEYS;
  const platformTag = getPlatformBadgeLabel(clientPlatform);

  const finishBoot = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  // Master 2-Act Boot Choreography Timeline (~5.2s total)
  useEffect(() => {
    if (!visible) return;

    completedRef.current = false;
    setPhase('crt');
    setStepIdx(0);

    const timers: number[] = [];

    // Trigger next-gen boot chime gracefully (handles browser autoplay policy)
    timers.push(
      window.setTimeout(() => {
        soundEngine.playBootChime();
      }, 160)
    );

    // Act 1: CRT line opens into RetroLabOS boot screen
    timers.push(window.setTimeout(() => setPhase('os'), 380));

    // Live OS boot steps progression (~500ms cadence across Act 1)
    stepKeys.forEach((_, idx) => {
      if (idx === 0) return;
      timers.push(window.setTimeout(() => setStepIdx(idx), 480 + idx * 510));
    });

    // Act 2: SpinCade gyroscopic 90° reveal (~3.2s mark)
    timers.push(
      window.setTimeout(() => {
        setPhase('spincade');
        soundEngine.playBootReveal();
      }, 3200)
    );

    // Soft luminescent flash transition into System Carousel (~4.95s mark)
    timers.push(window.setTimeout(() => setPhase('flash'), 4950));

    // Complete handoff (~5.25s)
    timers.push(window.setTimeout(() => finishBoot(), 5250));

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [visible, finishBoot]);

  // Fast skip via Enter, Space, Escape (or any non-modifier key)
  useEffect(() => {
    if (!visible) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      soundEngine.playSelect();
      finishBoot();
    };

    // Slight delay so pressing 'B' to replay doesn't immediately skip on keyup/repeat
    const armTimer = window.setTimeout(() => {
      window.addEventListener('keydown', onKeyDown, true);
    }, 180);

    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [visible, finishBoot]);

  const progressPct = Math.min(100, Math.round(((stepIdx + 1) / stepKeys.length) * 100));

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="spincade-boot-sequence"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          onClick={finishBoot}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 65,
            background: '#02040b',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          {/* Subtle Technical Circuit Grid */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === 'crt' ? 0 : 0.4 }}
            transition={{ duration: 0.6 }}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(0, 245, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 245, 255, 0.05) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
              pointerEvents: 'none',
            }}
          />

          {/* Ambient Radial Aura */}
          <motion.div
            animate={{
              opacity: phase === 'crt' ? 0 : 0.9,
              background:
                phase === 'spincade' || phase === 'flash'
                  ? 'radial-gradient(circle at 50% 48%, rgba(0, 245, 255, 0.28) 0%, rgba(255, 0, 170, 0.16) 44%, transparent 74%)'
                  : 'radial-gradient(circle at 50% 42%, rgba(0, 245, 255, 0.22) 0%, rgba(255, 0, 170, 0.12) 42%, transparent 72%)',
            }}
            transition={{ duration: 0.5 }}
            style={{
              position: 'absolute',
              inset: -40,
              filter: 'blur(34px)',
              pointerEvents: 'none',
            }}
          />

          {/* CRT Horizontal Power-On Beam (0ms – 380ms) */}
          <AnimatePresence>
            {phase === 'crt' && (
              <motion.div
                key="crt-ignition-line"
                initial={{ scaleX: 0, scaleY: 1, opacity: 1 }}
                animate={{
                  scaleX: [0, 1, 1.06],
                  scaleY: [1, 1.8, 120],
                  opacity: [1, 1, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, times: [0, 0.48, 1], ease: 'easeOut' }}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: '50%',
                  height: 3,
                  background:
                    'linear-gradient(90deg, transparent 0%, #00f5ff 18%, #ffffff 50%, #ff00aa 82%, transparent 100%)',
                  boxShadow: '0 0 28px #00f5ff, 0 0 60px #ffffff',
                  zIndex: 30,
                  pointerEvents: 'none',
                }}
              />
            )}
          </AnimatePresence>

          {/* ACT 1 & ACT 2 STAGE */}
          <AnimatePresence mode="wait">
            {/* ==============================================================
                ACT 1 — RetroLabOS Boot (~3.2s)
                ============================================================== */}
            {phase === 'os' && (
              <motion.div
                key="boot-act-1-retrolabos"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08, filter: 'blur(8px)' }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'relative',
                  zIndex: 10,
                  width: '100%',
                  height: '100%',
                  padding: isPortrait ? '38px 26px 42px' : '22px 44px 34px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                {/* Top System Tag */}
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 0.85, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.35 }}
                  className="font-mono"
                  style={{
                    fontSize: 10,
                    letterSpacing: '0.26em',
                    color: '#00f5ff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: '#00f5a0',
                      boxShadow: '0 0 8px #00f5a0',
                    }}
                  />
                  {isCabinetMode
                    ? 'UEFI / RPI5-BCM2712 • KERNEL 6.6-RT'
                    : `SPINCADE ENGINE • ${platformTag}`}
                </motion.div>

                {/* Center Brand Emblem + Wordmark + Boot Log */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: isPortrait ? 20 : 12,
                    width: '100%',
                    maxWidth: isPortrait ? 410 : 580,
                  }}
                >
                  {/* Animated RetroLabOS Microchip Emblem with Assembling Glow Rings */}
                  <div
                    style={{
                      position: 'relative',
                      width: isPortrait ? 132 : 112,
                      height: isPortrait ? 132 : 112,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* Outer Assembling Cyan Ring */}
                    <motion.div
                      initial={{ scale: 1.55, rotate: -90, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: '50%',
                        border: '2px dashed rgba(0, 245, 255, 0.65)',
                        boxShadow: '0 0 22px rgba(0, 245, 255, 0.32)',
                      }}
                    />
                    {/* Inner Counter-Rotating Magenta Halo */}
                    <motion.div
                      initial={{ scale: 0.5, rotate: 120, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 0.9 }}
                      transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        position: 'absolute',
                        inset: 9,
                        borderRadius: '50%',
                        border: '2px solid rgba(255, 0, 170, 0.55)',
                        boxShadow: 'inset 0 0 18px rgba(255, 0, 170, 0.35)',
                      }}
                    />

                    {/* Vector Microchip + Arcade Emblem */}
                    <motion.svg
                      viewBox="0 0 512 512"
                      width={isPortrait ? 92 : 78}
                      height={isPortrait ? 92 : 78}
                      initial={{ scale: 0.65, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.45, delay: 0.14 }}
                      style={{
                        filter: 'drop-shadow(0 0 14px rgba(0, 245, 255, 0.55))',
                      }}
                    >
                      <defs>
                        <linearGradient id="boot-rl-neon" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00f5ff" />
                          <stop offset="100%" stopColor="#ff00aa" />
                        </linearGradient>
                      </defs>
                      {/* Pins */}
                      <g fill="#00f5ff">
                        <rect x="162" y="70" width="16" height="46" rx="5" />
                        <rect x="210" y="70" width="16" height="46" rx="5" />
                        <rect x="286" y="70" width="16" height="46" rx="5" />
                        <rect x="334" y="70" width="16" height="46" rx="5" />
                        <rect x="162" y="396" width="16" height="46" rx="5" />
                        <rect x="210" y="396" width="16" height="46" rx="5" />
                        <rect x="286" y="396" width="16" height="46" rx="5" />
                        <rect x="334" y="396" width="16" height="46" rx="5" />
                      </g>
                      <g fill="#ff00aa">
                        <rect x="70" y="162" width="46" height="16" rx="5" />
                        <rect x="70" y="210" width="46" height="16" rx="5" />
                        <rect x="70" y="286" width="46" height="16" rx="5" />
                        <rect x="70" y="334" width="46" height="16" rx="5" />
                        <rect x="396" y="162" width="46" height="16" rx="5" />
                        <rect x="396" y="210" width="46" height="16" rx="5" />
                        <rect x="396" y="286" width="46" height="16" rx="5" />
                        <rect x="396" y="334" width="46" height="16" rx="5" />
                      </g>
                      <polygon
                        points="154,116 358,116 396,154 396,358 358,396 154,396 116,358 116,154"
                        fill="#0a1124"
                        stroke="url(#boot-rl-neon)"
                        strokeWidth="12"
                        strokeLinejoin="round"
                      />
                      <circle cx="164" cy="164" r="8" fill="#00f5ff" />
                      <path
                        d="M 184 316 L 328 316 C 336 316 342 322 342 330 L 342 336 C 342 342 336 346 330 346 L 182 346 C 176 346 170 342 170 336 L 170 330 C 170 322 176 316 184 316 Z"
                        fill="#00f5ff"
                      />
                      <rect x="223" y="226" width="18" height="90" rx="6" fill="#00f5ff" />
                      <circle cx="232" cy="204" r="38" fill="#ff00aa" />
                      <circle cx="308" cy="272" r="18" fill="none" stroke="#00f5ff" strokeWidth="6" />
                      <circle cx="308" cy="272" r="8" fill="#00f5ff" />
                      <circle cx="332" cy="230" r="13" fill="none" stroke="#ff00aa" strokeWidth="5" />
                    </motion.svg>
                  </div>

                  {/* Main Wordmark */}
                  <motion.div
                    initial={{ opacity: 0, letterSpacing: '0.28em', y: 8 }}
                    animate={{ opacity: 1, letterSpacing: '0.1em', y: 0 }}
                    transition={{ duration: 0.55, delay: 0.16, ease: 'easeOut' }}
                    className="font-display"
                    style={{
                      fontSize: isPortrait ? 38 : 42,
                      fontWeight: 900,
                      lineHeight: 1,
                      color: '#f8fbff',
                      textShadow: '0 0 24px rgba(0, 245, 255, 0.55)',
                    }}
                  >
                    {isCabinetMode ? (
                      <>
                        RetroLab
                        <span
                          style={{
                            background: 'linear-gradient(135deg, #00f5ff 0%, #ff00aa 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                          }}
                        >
                          OS
                        </span>
                      </>
                    ) : (
                      <>
                        Spin
                        <span
                          style={{
                            background: 'linear-gradient(135deg, #00f5ff 0%, #ff00aa 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                          }}
                        >
                          Cade
                        </span>
                      </>
                    )}
                  </motion.div>

                  {/* Elegant Loading Progress Bar */}
                  <div style={{ width: '100%', maxWidth: isPortrait ? 360 : 460 }}>
                    <div
                      style={{
                        height: 6,
                        width: '100%',
                        borderRadius: 999,
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid rgba(0, 245, 255, 0.25)',
                        overflow: 'hidden',
                        boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.6)',
                      }}
                    >
                      <motion.div
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 0.36, ease: 'easeOut' }}
                        style={{
                          height: '100%',
                          borderRadius: 999,
                          background: 'linear-gradient(90deg, #00f5ff 0%, #38bdf8 55%, #ff00aa 100%)',
                          boxShadow: '0 0 16px rgba(0, 245, 255, 0.8)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Real OS Boot Log Console */}
                  <div
                    className="font-mono"
                    style={{
                      width: '100%',
                      maxWidth: isPortrait ? 380 : 520,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(6, 12, 26, 0.82)',
                      border: '1px solid rgba(0, 245, 255, 0.22)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontSize: isPortrait ? 10.5 : 11,
                      lineHeight: 1.35,
                    }}
                  >
                    {stepKeys.slice(0, stepIdx + 1).map((stepKey, i) => {
                      const done = i < stepIdx;
                      return (
                        <motion.div
                          key={stepKey}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.18 }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            color: done ? 'rgba(186, 220, 248, 0.72)' : '#e8f9ff',
                          }}
                        >
                          <span
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <span style={{ color: '#00f5ff', marginRight: 6 }}>&gt;</span>
                            {t(stepKey)}
                          </span>
                          <span
                            style={{
                              flexShrink: 0,
                              fontWeight: 800,
                              color: done ? '#00f5a0' : '#ff4fd8',
                            }}
                          >
                            {done ? '[ OK ]' : '[ .. ]'}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* Official Bottom Attribution */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.92 }}
                  transition={{ delay: 0.28, duration: 0.45 }}
                  style={{
                    fontSize: isPortrait ? 12.5 : 13.5,
                    fontWeight: 600,
                    letterSpacing: '0.09em',
                    color: '#b8d7f5',
                    textAlign: 'center',
                    textShadow: '0 0 12px rgba(0, 245, 255, 0.28)',
                  }}
                >
                  {isCabinetMode
                    ? 'RetroLabOS by Davide A. Cusano — RetroLab © 2026'
                    : 'SpinCade by Davide A. Cusano — RetroLab © 2026'}
                </motion.div>
              </motion.div>
            )}

            {/* ==============================================================
                ACT 2 — SpinCade Gyroscopic Reveal (~2.0s)
                ============================================================== */}
            {(phase === 'spincade' || phase === 'flash') && (
              <motion.div
                key="boot-act-2-spincade"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
                style={{
                  position: 'relative',
                  zIndex: 12,
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isPortrait ? 24 : 16,
                  padding: 28,
                }}
              >
                {/* Energetic Shockwave Ring */}
                <motion.div
                  initial={{ scale: 0.35, opacity: 0.95 }}
                  animate={{ scale: 2.8, opacity: 0 }}
                  transition={{ duration: 0.95, ease: 'easeOut' }}
                  style={{
                    position: 'absolute',
                    width: 180,
                    height: 180,
                    borderRadius: '50%',
                    border: '2.5px solid #00f5ff',
                    boxShadow: '0 0 36px #00f5ff, inset 0 0 28px #ff00aa',
                    pointerEvents: 'none',
                  }}
                />

                {/* Gyroscopic Optical Spinner Emblem Rotating 90° and Locking */}
                <motion.div
                  initial={{ rotate: -90, scale: 0.62, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 155,
                    damping: 16,
                    mass: 0.85,
                  }}
                  style={{
                    filter: 'drop-shadow(0 0 26px rgba(0, 245, 255, 0.58))',
                  }}
                >
                  <svg
                    viewBox="0 0 512 512"
                    width={isPortrait ? 176 : 148}
                    height={isPortrait ? 176 : 148}
                  >
                    <defs>
                      <linearGradient id="boot-sc-neon" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#00f5ff" />
                        <stop offset="100%" stopColor="#ff00aa" />
                      </linearGradient>
                    </defs>
                    <g transform="translate(256, 256)">
                      <circle cx="0" cy="0" r="196" fill="none" stroke="#00f5ff" strokeOpacity="0.25" strokeWidth="3" />
                      <g stroke="#00f5ff" strokeWidth="7" strokeLinecap="round">
                        {Array.from({ length: 24 }).map((_, i) => (
                          <line
                            key={i}
                            x1="0"
                            y1="-196"
                            x2="0"
                            y2={i % 6 === 0 ? '-172' : '-182'}
                            transform={`rotate(${i * 15})`}
                          />
                        ))}
                      </g>
                      <path
                        d="M -26 -144 A 146 146 0 0 1 144 26"
                        fill="none"
                        stroke="#00f5ff"
                        strokeWidth="16"
                        strokeLinecap="round"
                      />
                      <polygon points="144,44 124,12 164,12" fill="#00f5ff" />
                      <path
                        d="M 26 144 A 146 146 0 0 1 -144 -26"
                        fill="none"
                        stroke="#ff00aa"
                        strokeWidth="16"
                        strokeLinecap="round"
                      />
                      <polygon points="-144,-44 -124,-12 -164,-12" fill="#ff00aa" />
                      <circle
                        cx="0"
                        cy="0"
                        r="108"
                        fill="#070c1b"
                        stroke="url(#boot-sc-neon)"
                        strokeWidth="4.5"
                        strokeDasharray="14 8"
                      />
                      <rect
                        x="-46"
                        y="-76"
                        width="92"
                        height="152"
                        rx="14"
                        fill="none"
                        stroke="#ff00aa"
                        strokeOpacity="0.55"
                        strokeWidth="4.5"
                        strokeDasharray="8 6"
                      />
                      <rect
                        x="-76"
                        y="-46"
                        width="152"
                        height="92"
                        rx="14"
                        fill="#0b152e"
                        stroke="#00f5ff"
                        strokeWidth="7"
                      />
                      <circle cx="0" cy="0" r="22" fill="#040712" stroke="url(#boot-sc-neon)" strokeWidth="5.5" />
                      <circle cx="0" cy="0" r="8" fill="#ffffff" />
                    </g>
                  </svg>
                </motion.div>

                {/* SpinCade Wordmark + Official Subtitle */}
                <div style={{ textAlign: 'center' }}>
                  <motion.div
                    initial={{ opacity: 0, y: 14, letterSpacing: '0.26em' }}
                    animate={{ opacity: 1, y: 0, letterSpacing: '0.12em' }}
                    transition={{ delay: 0.22, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="font-display"
                    style={{
                      fontSize: isPortrait ? 46 : 54,
                      fontWeight: 900,
                      lineHeight: 1.05,
                      textShadow: '0 0 28px rgba(0, 245, 255, 0.55)',
                    }}
                  >
                    <span style={{ color: '#00f5ff' }}>Spin</span>
                    <span style={{ color: '#ffffff' }}>Cade</span>
                  </motion.div>

                  <motion.div
                    initial={{ scaleX: 0, opacity: 0 }}
                    animate={{ scaleX: 1, opacity: 0.85 }}
                    transition={{ delay: 0.4, duration: 0.45 }}
                    style={{
                      height: 2,
                      width: isPortrait ? 220 : 280,
                      margin: '10px auto 10px',
                      background:
                        'linear-gradient(90deg, transparent 0%, #00f5ff 35%, #ff00aa 70%, transparent 100%)',
                    }}
                  />

                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.48, duration: 0.4 }}
                    style={{
                      fontSize: isPortrait ? 15 : 16,
                      fontWeight: 600,
                      letterSpacing: '0.2em',
                      color: '#cde5fc',
                    }}
                  >
                    by RetroLab © 2026
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Soft Luminous Flash into System Carousel */}
          <AnimatePresence>
            {phase === 'flash' && (
              <motion.div
                key="boot-exit-flash"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.72, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 40,
                  background:
                    'radial-gradient(circle at 50% 50%, #ffffff 0%, rgba(0, 245, 255, 0.65) 55%, rgba(255, 0, 170, 0.25) 100%)',
                  pointerEvents: 'none',
                }}
              />
            )}
          </AnimatePresence>

          {/* Discreet Bottom-Right Skip Prompt */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.35, 0.75, 0.35] }}
            transition={{ delay: 0.5, duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="font-mono"
            style={{
              position: 'absolute',
              right: 14,
              bottom: 10,
              zIndex: 35,
              fontSize: 9.5,
              letterSpacing: '0.14em',
              color: 'rgba(200, 232, 255, 0.72)',
              pointerEvents: 'none',
            }}
          >
            {t('boot.skip')}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
