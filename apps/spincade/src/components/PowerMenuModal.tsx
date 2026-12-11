import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Disc3, LogOut, Moon, Power, RefreshCw, RotateCcw, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useArcadeInput } from '../hooks/useArcadeInput';
import { PowerAction, triggerPowerAction } from '../services/apiClient';
import { Orientation } from '../types';
import { GameEntry } from '../types';
import { ClientPlatform } from '../utils/platform';

interface PowerMenuOption {
  id: Exclude<PowerAction, 'wake'>;
  label: string;
  description: string;
  icon: React.FC<{ size?: number }>;
  requiresConfirm?: boolean;
}

export interface PowerMenuModalProps {
  open: boolean;
  clientPlatform: ClientPlatform;
  orientation: Orientation;
  onClose: () => void;
  onEnterStandby: () => void;
}

export const PowerMenuModal: React.FC<PowerMenuModalProps> = ({
  open,
  clientPlatform,
  orientation,
  onClose,
  onEnterStandby,
}) => {
  const isPi5 = clientPlatform === 'retrolab_pi5';
  const isPortrait = orientation === 'portrait';

  const options = useMemo<PowerMenuOption[]>(() => {
    if (isPi5) {
      return [
        {
          id: 'standby',
          label: 'Standby / Screen Saver',
          description: 'Sospende audio e schermo • Premi un tasto per riprendere',
          icon: Moon,
        },
        {
          id: 'restart_ui',
          label: 'Riavvia SpinCade',
          description: 'Ricarica l’interfaccia frontend mantenendo il sistema attivo',
          icon: RefreshCw,
        },
        {
          id: 'reboot',
          label: 'Riavvia Sistema',
          description: 'Riavvio completo e sicuro di RetroLab OS',
          icon: RotateCcw,
          requiresConfirm: true,
        },
        {
          id: 'shutdown',
          label: 'Spegni Cabinato',
          description: 'Arresto sicuro del Raspberry Pi 5 e del cabinato',
          icon: Power,
          requiresConfirm: true,
        },
      ];
    }

    return [
      {
        id: 'standby',
        label: 'Standby / Screen Saver',
        description: 'Sospende audio e schermo • Premi un tasto per riprendere',
        icon: Moon,
      },
      {
        id: 'restart_ui',
        label: 'Riavvia SpinCade',
        description: 'Ricarica istantaneamente l’interfaccia SpinCade',
        icon: RefreshCw,
      },
      {
        id: 'exit_app',
        label: 'Esci da SpinCade',
        description: 'Chiude SpinCade e torna al sistema operativo',
        icon: LogOut,
      },
      {
        id: 'shutdown',
        label: 'Spegni PC',
        description: 'Arresto sicuro del sistema',
        icon: Power,
        requiresConfirm: true,
      },
    ];
  }, [isPi5]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [confirmingId, setConfirmingId] = useState<Exclude<PowerAction, 'wake'> | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedIdx(0);
      setConfirmingId(null);
      setBusy(false);
      setStatusMessage(null);
    }
  }, [open]);

  const executeOption = useCallback(
    async (opt: PowerMenuOption) => {
      if (busy) return;

      if (opt.requiresConfirm && confirmingId !== opt.id) {
        soundEngine.playSelect();
        setConfirmingId(opt.id);
        setStatusMessage(null);
        return;
      }

      if (opt.id === 'standby') {
        soundEngine.playSelect();
        setConfirmingId(null);
        void triggerPowerAction('standby', true);
        onEnterStandby();
        return;
      }

      setBusy(true);
      setConfirmingId(null);
      soundEngine.playSelect();

      if (opt.id === 'restart_ui') {
        setStatusMessage('Riavvio SpinCade in corso...');
        await triggerPowerAction('restart_ui', true);
        window.location.reload();
        return;
      }

      if (opt.id === 'exit_app') {
        setStatusMessage('Chiusura SpinCade in corso...');
        const res = await triggerPowerAction('exit_app', true);
        if (!res.ok) {
          try {
            window.close();
          } catch {
            // ignore browser restriction
          }
          setStatusMessage(res.message ?? 'Chiudi manualmente la finestra del browser.');
          setBusy(false);
        }
        return;
      }

      if (opt.id === 'reboot') {
        setStatusMessage('Riavvio del sistema in corso...');
        soundEngine.fadeOutBgm(350);
        const res = await triggerPowerAction('reboot', true);
        if (!res.ok) {
          soundEngine.fadeInBgm(450);
          setStatusMessage(res.message ?? 'Impossibile riavviare il sistema.');
          setBusy(false);
        }
        return;
      }

      if (opt.id === 'shutdown') {
        setStatusMessage(isPi5 ? 'Spegnimento cabinato in corso...' : 'Spegnimento PC in corso...');
        soundEngine.fadeOutBgm(350);
        const res = await triggerPowerAction('shutdown', true);
        if (!res.ok) {
          soundEngine.fadeInBgm(450);
          setStatusMessage(res.message ?? 'Impossibile spegnere il sistema.');
          setBusy(false);
        }
      }
    },
    [busy, confirmingId, isPi5, onEnterStandby]
  );

  const moveFocus = useCallback(
    (delta: number) => {
      soundEngine.playSpinnerTick(1);
      setConfirmingId(null);
      setStatusMessage(null);
      setSelectedIdx((prev) => (prev + delta + options.length) % options.length);
    },
    [options.length]
  );

  const handleBack = useCallback(() => {
    if (busy) return;
    soundEngine.playBack();
    if (confirmingId !== null) {
      setConfirmingId(null);
      return;
    }
    onClose();
  }, [busy, confirmingId, onClose]);

  useArcadeInput({
    disabled: !open || busy,
    onUp: () => moveFocus(-1),
    onDown: () => moveFocus(1),
    onSpinnerStep: (delta) => moveFocus(delta),
    onConfirm: () => {
      const opt = options[selectedIdx];
      if (opt) void executeOption(opt);
    },
    onBack: handleBack,
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="power-menu-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={handleBack}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 82,
            background: 'rgba(3, 6, 14, 0.82)',
            backdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPortrait ? 14 : 20,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(94%, 440px)',
              borderRadius: 18,
              background: 'var(--bg-panel-strong)',
              border: '1.5px solid var(--accent-primary)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78), var(--glow-primary)',
              padding: isPortrait ? '14px 14px 12px' : '18px 18px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingBottom: 10,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--accent-primary)',
                    boxShadow: 'var(--glow-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-primary)',
                    flexShrink: 0,
                  }}
                >
                  <Power size={15} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    className="font-display"
                    style={{
                      fontSize: 13.5,
                      fontWeight: 900,
                      letterSpacing: '0.1em',
                      color: 'var(--text-primary)',
                    }}
                  >
                    MENU ALIMENTAZIONE
                  </div>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: 9.5,
                      color: 'var(--text-secondary)',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {isPi5 ? 'RETROLAB OS • PI 5 CABINET' : 'SPINCADE • QUICK POWER'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleBack}
                aria-label="Chiudi menu alimentazione"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: busy ? 'default' : 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Action List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {options.map((opt, idx) => {
                const Icon = opt.icon;
                const focused = idx === selectedIdx;
                const isConfirming = confirmingId === opt.id;

                return (
                  <div
                    key={opt.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      borderRadius: 12,
                      border: focused
                        ? '1.5px solid var(--accent-primary)'
                        : '1px solid var(--border-subtle)',
                      background: focused ? 'var(--bg-item-hover)' : 'var(--bg-elevated)',
                      boxShadow: focused ? 'var(--glow-primary)' : undefined,
                      padding: '10px 12px',
                      transition: 'all 0.14s ease',
                    }}
                  >
                    <button
                      type="button"
                      disabled={busy}
                      onMouseEnter={() => {
                        if (!busy && selectedIdx !== idx) {
                          setSelectedIdx(idx);
                          setConfirmingId(null);
                        }
                      }}
                      onClick={() => {
                        setSelectedIdx(idx);
                        void executeOption(opt);
                      }}
                      style={{
                        width: '100%',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-primary)',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        textAlign: 'left',
                        cursor: busy ? 'default' : 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 9,
                            background: focused ? 'var(--accent-primary)' : 'var(--bg-panel-strong)',
                            color: focused ? 'var(--text-on-accent)' : 'var(--accent-primary)',
                            border: '1px solid var(--border-subtle)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={15} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: 800,
                              color: 'var(--text-primary)',
                              lineHeight: 1.2,
                            }}
                          >
                            {opt.label}
                          </div>
                          <div
                            style={{
                              fontSize: 10.5,
                              color: 'var(--text-secondary)',
                              marginTop: 2,
                              lineHeight: 1.3,
                            }}
                          >
                            {opt.description}
                          </div>
                        </div>
                      </div>

                      {focused && !isConfirming && (
                        <span className="hint-key" style={{ flexShrink: 0 }}>
                          A
                        </span>
                      )}
                    </button>

                    {/* Inline Anti-Error Confirmation */}
                    {isConfirming && (
                      <div
                        style={{
                          marginTop: 2,
                          paddingTop: 8,
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          className="font-mono"
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            color: 'var(--accent-primary)',
                            letterSpacing: '0.03em',
                          }}
                        >
                          Confermi? [A] Sì • [B] Annulla
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void executeOption(opt)}
                            className="font-mono"
                            style={{
                              padding: '4px 10px',
                              borderRadius: 7,
                              border: '1px solid var(--accent-primary)',
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontSize: 10,
                              fontWeight: 900,
                              cursor: 'pointer',
                            }}
                          >
                            Sì
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleBack}
                            className="font-mono"
                            style={{
                              padding: '4px 10px',
                              borderRadius: 7,
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--bg-panel-strong)',
                              color: 'var(--text-secondary)',
                              fontSize: 10,
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            Annulla
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {statusMessage && (
              <div
                className="font-mono"
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--accent-primary)',
                  fontSize: 10.5,
                  fontWeight: 700,
                  textAlign: 'center',
                }}
              >
                {statusMessage}
              </div>
            )}

            {/* Footer Hints */}
            <div
              className="font-mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                fontSize: 9.5,
                color: 'var(--text-secondary)',
                paddingTop: 2,
              }}
            >
              <span>JOYSTICK ▲▼</span>
              <span>•</span>
              <span>A Conferma</span>
              <span>•</span>
              <span>B Chiudi</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export interface ScreensaverVideoItem {
  game: GameEntry;
  systemName: string;
}

export interface StandbyOverlayProps {
  active: boolean;
  clientPlatform: ClientPlatform;
  videoGames?: ScreensaverVideoItem[];
  muted?: boolean;
  onWake: () => void;
}

export const StandbyOverlay: React.FC<StandbyOverlayProps> = ({
  active,
  clientPlatform,
  videoGames = [],
  muted = false,
  onWake,
}) => {
  const isPi5 = clientPlatform === 'retrolab_pi5';
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [wheelFailed, setWheelFailed] = useState<boolean>(false);

  const pickNextIndex = useCallback(
    (excludeIdx?: number): number => {
      if (videoGames.length <= 1) return 0;
      let next = Math.floor(Math.random() * videoGames.length);
      if (excludeIdx !== undefined && next === excludeIdx) {
        next = (next + 1) % videoGames.length;
      }
      return next;
    },
    [videoGames.length]
  );

  // Pick a fresh random video whenever screensaver activates
  useEffect(() => {
    if (!active || videoGames.length === 0) return;
    setCurrentIdx(pickNextIndex());
    setWheelFailed(false);
  }, [active, videoGames.length, pickNextIndex]);

  // Rotate to another random video every 20 seconds
  useEffect(() => {
    if (!active || videoGames.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIdx((prev) => pickNextIndex(prev));
      setWheelFailed(false);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [active, videoGames.length, pickNextIndex]);

  useEffect(() => {
    if (!active) return;

    const enteredAt = performance.now();
    let woke = false;

    const triggerWake = () => {
      if (woke || performance.now() - enteredAt < 380) return;
      woke = true;
      void triggerPowerAction('wake', true);
      soundEngine.playSelect();
      soundEngine.fadeInBgm(500);
      onWake();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      triggerWake();
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      triggerWake();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);

    let rafId = 0;
    const pollGamepad = () => {
      if (!woke && performance.now() - enteredAt >= 380 && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (!pad || !pad.connected) continue;
          const anyBtn = pad.buttons.some((b) => Boolean(b?.pressed));
          const anyAxis = pad.axes.some((val) => Math.abs(val) > 0.65);
          if (anyBtn || anyAxis) {
            triggerWake();
            return;
          }
        }
      }
      rafId = window.requestAnimationFrame(pollGamepad);
    };

    rafId = window.requestAnimationFrame(pollGamepad);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.cancelAnimationFrame(rafId);
    };
  }, [active, onWake]);

  const currentItem = videoGames.length > 0 ? videoGames[currentIdx % videoGames.length] : null;
  const videoMuted = muted || soundEngine.isMuted();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="spincade-standby-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 95,
            background: 'radial-gradient(circle at 50% 45%, #0a1020 0%, #03050a 75%, #000000 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'clamp(14px, 2.6vw, 32px)',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          {/* Custom SpinCade Attract-Mode Frame */}
          <div
            style={{
              width: '100%',
              height: '100%',
              maxWidth: 1180,
              maxHeight: 740,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 20,
              border: '2px solid var(--accent-primary)',
              background: 'var(--bg-panel-strong)',
              boxShadow: '0 24px 68px rgba(0, 0, 0, 0.85), var(--glow-primary)',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            {/* Top Frame Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 18px',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'var(--bg-panel)',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Disc3
                  size={18}
                  style={{
                    color: 'var(--accent-primary)',
                    animation: 'spin 6s linear infinite',
                    filter: 'drop-shadow(0 0 8px var(--accent-primary))',
                  }}
                />
                <span
                  className="font-display"
                  style={{
                    fontSize: 'clamp(12px, 1.3vw, 15px)',
                    fontWeight: 900,
                    letterSpacing: '0.2em',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {isPi5 ? 'RETROLAB OS • SPINCADE' : 'SPINCADE'}
                </span>
              </div>

              <span
                className="font-mono"
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  padding: '3px 10px',
                  borderRadius: 999,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--accent-primary)',
                }}
              >
                ATTRACT MODE • SCREENSAVER
              </span>
            </div>

            {/* Center Video Stage */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                position: 'relative',
                background: '#02040a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {currentItem && currentItem.game.videoUrl ? (
                <>
                  <video
                    key={currentItem.game.id}
                    src={currentItem.game.videoUrl}
                    autoPlay
                    playsInline
                    muted={videoMuted}
                    onLoadedData={(e) => {
                      const el = e.currentTarget;
                      el.muted = videoMuted;
                      el.volume = videoMuted ? 0 : 0.55;
                    }}
                    onEnded={() => {
                      setCurrentIdx((prev) => pickNextIndex(prev));
                      setWheelFailed(false);
                    }}
                    onError={() => {
                      setCurrentIdx((prev) => pickNextIndex(prev));
                      setWheelFailed(false);
                    }}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block',
                    }}
                  />

                  {/* Bottom Game + Platform Scrim Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: '28px 20px 14px',
                      background:
                        'linear-gradient(180deg, rgba(2,4,10,0) 0%, rgba(2,4,10,0.82) 55%, rgba(2,4,10,0.96) 100%)',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'space-between',
                      gap: 16,
                      pointerEvents: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
                      <span
                        className="font-mono"
                        style={{
                          display: 'inline-flex',
                          alignSelf: 'flex-start',
                          fontSize: 10.5,
                          fontWeight: 800,
                          letterSpacing: '0.12em',
                          padding: '2px 9px',
                          borderRadius: 6,
                          background: 'var(--accent-primary)',
                          color: 'var(--text-on-accent)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {currentItem.systemName}
                      </span>
                      <div
                        className="font-display"
                        style={{
                          fontSize: 'clamp(16px, 2.2vw, 26px)',
                          fontWeight: 900,
                          letterSpacing: '0.05em',
                          color: '#ffffff',
                          textShadow: '0 2px 14px rgba(0, 0, 0, 0.9)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {currentItem.game.title}
                      </div>
                    </div>

                    {currentItem.game.wheelUrl && !wheelFailed && (
                      <img
                        src={currentItem.game.wheelUrl}
                        alt=""
                        aria-hidden="true"
                        onError={() => setWheelFailed(true)}
                        style={{
                          maxWidth: '28%',
                          maxHeight: 58,
                          objectFit: 'contain',
                          flexShrink: 0,
                          filter: 'drop-shadow(0 2px 10px rgba(0,0,0,0.9))',
                        }}
                      />
                    )}
                  </div>
                </>
              ) : (
                <motion.div
                  animate={{ opacity: [0.3, 0.85, 0.3], scale: [0.97, 1.03, 0.97] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Disc3 size={46} style={{ filter: 'drop-shadow(0 0 16px var(--accent-primary))' }} />
                  <span
                    className="font-display"
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      letterSpacing: '0.24em',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    SPINCADE
                  </span>
                </motion.div>
              )}
            </div>

            {/* Bottom Custom SpinCade Copyright Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                padding: '9px 18px',
                borderTop: '1px solid var(--border-subtle)',
                background: 'var(--bg-panel)',
                flexShrink: 0,
              }}
            >
              <span
                className="font-display"
                style={{
                  fontSize: 'clamp(10px, 1vw, 12px)',
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  color: 'var(--text-primary)',
                }}
              >
                SpinCade — by Davide A. Cusano — RetroLab © 2026
              </span>
              <span
                className="font-mono"
                style={{
                  fontSize: 9.5,
                  letterSpacing: '0.1em',
                  color: 'var(--text-secondary)',
                }}
              >
                PREMI UN PULSANTE PER RIPRENDERE
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
