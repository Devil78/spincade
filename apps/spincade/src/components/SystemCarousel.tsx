import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Cpu, Disc, Gamepad2, Monitor, Palette, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles } from 'lucide-react';
import { getSystemStats } from '../data/catalog';
import { SystemHardwareArt } from '../data/artwork';
import { useI18n } from '../i18n/useI18n';
import { Orientation, SystemEntry } from '../types';

interface SystemCarouselProps {
  systems: SystemEntry[];
  selectedIndex: number;
  orientation: Orientation;
  desktopFluid?: boolean;
  isCabinetMode?: boolean;
  onSelectIndex: (idx: number) => void;
  onOpenSystem: (system: SystemEntry) => void;
}

export const SystemCarousel: React.FC<SystemCarouselProps> = ({
  systems,
  selectedIndex,
  orientation,
  desktopFluid = false,
  isCabinetMode = false,
  onSelectIndex,
  onOpenSystem,
}) => {
  const { t } = useI18n();
  const isPortrait = orientation === 'portrait';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 800, h: 300 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const activeSystem = systems[selectedIndex] ?? systems[0];
  const activeStats = getSystemStats(activeSystem);
  const activeRealRomCount = activeSystem.games.filter((g) => g.playable).length;
  const count = systems.length;

  // Responsive Coverflow geometry: crisp 800x480 in bezel, generous HD/1440p/4K in desktopFluid
  const cardW = desktopFluid
    ? isPortrait
      ? Math.round(Math.max(320, Math.min(460, stageSize.w * 0.78)))
      : Math.round(Math.max(290, Math.min(500, stageSize.w * 0.285)))
    : isPortrait
      ? 320
      : 285;
  const cardH = desktopFluid
    ? isPortrait
      ? Math.round(Math.max(190, Math.min(280, stageSize.h * 0.3)))
      : Math.round(Math.max(206, Math.min(350, stageSize.h * 0.56)))
    : isPortrait
      ? 190
      : 206;
  const xStep = desktopFluid ? Math.round(cardW * 0.78) : 215;
  const yStep = desktopFluid ? Math.round(cardH * 0.78) : 145;
  const artSize = desktopFluid
    ? Math.round(Math.max(88, Math.min(156, cardH * 0.46)))
    : isPortrait
      ? 86
      : 92;
  const settingsOsLabel = isCabinetMode ? t('settingsPlatform.badgeOs') : 'SpinCade';

  /** Circular shortest offset for infinite-feel 3D Coverflow */
  const getCircularOffset = (index: number) => {
    let diff = index - selectedIndex;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  /** Sliding window of max 9 circularly-centered system indices around selectedIndex */
  const maxVisibleDots = Math.min(9, count);
  const halfWindow = Math.floor(maxVisibleDots / 2);
  const visibleDotEntries = Array.from({ length: maxVisibleDots }, (_, slot) => {
    const rel = slot - halfWindow;
    const realIndex = (selectedIndex + rel + count) % count;
    return { realIndex, rel, sys: systems[realIndex] };
  });
  const paddedIndex = String(selectedIndex + 1).padStart(2, '0');
  const paddedCount = String(count).padStart(2, '0');

  return (
    <div
      style={{
        flex: 1,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: desktopFluid
          ? isPortrait
            ? 'clamp(14px, 2vh, 26px) clamp(14px, 2vw, 24px) clamp(10px, 1.4vh, 18px)'
            : 'clamp(10px, 1.8vh, 26px) clamp(18px, 2.5vw, 40px) clamp(8px, 1.4vh, 20px)'
          : isPortrait
            ? '14px 14px 10px'
            : '10px 18px 8px',
        zIndex: 5,
        overflow: 'hidden',
      }}
    >
      {/* Header Title & Reactive Accent Line */}
      <div style={{ textAlign: 'center', zIndex: 10 }}>
        <div
          className="font-mono"
          style={{
            fontSize: desktopFluid ? 'clamp(10px, 0.9vw, 13px)' : 10,
            letterSpacing: '0.24em',
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            marginBottom: 2,
          }}
        >
          {t('app.selectSystem')} • {selectedIndex + 1} / {systems.length}
        </div>
        <motion.h1
          key={activeSystem.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="font-display"
          style={{
            fontSize: desktopFluid
              ? isPortrait
                ? 'clamp(23px, 3.6vw, 36px)'
                : 'clamp(24px, 2.7vw, 44px)'
              : isPortrait
                ? 23
                : 24,
            fontWeight: 900,
            letterSpacing: '0.08em',
            color: 'var(--text-primary)',
            textShadow: `0 0 22px ${activeSystem.accentColor}66`,
          }}
        >
          {activeSystem.isSettingsPlatform
            ? t('settingsPlatform.name').toUpperCase()
            : activeSystem.name.toUpperCase()}
        </motion.h1>
        <div
          style={{
            fontSize: desktopFluid
              ? 'clamp(12px, 1.15vw, 17px)'
              : isPortrait
                ? 11.5
                : 12.5,
            color: 'var(--text-secondary)',
            fontWeight: 600,
            marginTop: 2,
          }}
        >
          {activeSystem.isSettingsPlatform
            ? `${isCabinetMode ? activeSystem.manufacturer : 'SpinCade'} — ${t('settingsPlatform.tagline')}`
            : activeSystem.isCollection
              ? activeSystem.tagline
              : `${activeSystem.manufacturer} (${activeSystem.year}) — ${activeSystem.tagline}`}
        </div>
      </div>

      {/* 3D Perspective Coverflow Stage */}
      <div
        ref={stageRef}
        style={{
          position: 'relative',
          width: '100%',
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          perspective: desktopFluid ? 1400 : 1000,
          overflow: 'visible',
        }}
      >
        {systems.map((sys, idx) => {
          const offset = getCircularOffset(idx);
          const absOff = Math.abs(offset);
          if (absOff > 2) return null;

          const isCenter = offset === 0;
          const stats = getSystemStats(sys);
          const realRomCount = sys.games.filter((g) => g.playable).length;

          const x = isPortrait ? offset * 18 : offset * xStep;
          const y = isPortrait ? offset * yStep : absOff * 12;
          const scale = isCenter ? 1 : absOff === 1 ? 0.78 : 0.6;
          const rotateY = isPortrait ? 0 : offset * -30;
          const rotateX = isPortrait ? offset * 22 : 0;
          const opacity = isCenter ? 1 : absOff === 1 ? 0.64 : 0.26;
          const zIndex = 10 - absOff;

          return (
            <motion.button
              key={sys.id}
              type="button"
              onClick={() => {
                if (isCenter) onOpenSystem(sys);
                else onSelectIndex(idx);
              }}
              animate={{
                x,
                y,
                scale,
                rotateY,
                rotateX,
                opacity,
              }}
              transition={{
                type: 'spring',
                stiffness: 310,
                damping: 28,
                mass: 0.85,
              }}
              style={{
                position: 'absolute',
                zIndex,
                width: cardW,
                height: cardH,
                borderRadius: desktopFluid ? 22 : 18,
                padding: desktopFluid ? '18px 20px' : '13px 15px',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--text-primary)',
                background: 'var(--bg-card)',
                border: isCenter
                  ? `2px solid ${sys.accentColor}`
                  : '1px solid var(--border-subtle)',
                boxShadow: isCenter
                  ? `0 18px 46px rgba(0,0,0,0.55), 0 0 32px ${sys.accentColor}55`
                  : '0 10px 24px rgba(0,0,0,0.35)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                backdropFilter: 'blur(12px)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: `linear-gradient(90deg, ${sys.accentColor}, ${sys.secondaryColor})`,
                }}
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: desktopFluid ? 14 : 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: desktopFluid ? 'clamp(10px, 0.85vw, 13px)' : 10,
                      fontWeight: 700,
                      color: sys.accentColor,
                      letterSpacing: '0.14em',
                    }}
                  >
                    {sys.isSettingsPlatform
                      ? `${isCabinetMode ? sys.shortName : 'SPINCADE'} • ${t('settingsPlatform.badgeVersion')}`
                      : sys.isCollection
                        ? `${sys.shortName} • DYNAMIC`
                        : `${sys.shortName} • ${sys.year}`}
                  </div>
                  <div
                    className="font-display"
                    style={{
                      fontSize: desktopFluid ? 'clamp(18px, 1.7vw, 27px)' : 18,
                      fontWeight: 800,
                      marginTop: 3,
                      lineHeight: 1.15,
                    }}
                  >
                    {sys.isSettingsPlatform ? t('settingsPlatform.name') : sys.name}
                  </div>
                  <div
                    style={{
                      fontSize: desktopFluid ? 'clamp(11.5px, 1vw, 15px)' : 11.5,
                      color: 'var(--text-secondary)',
                      marginTop: 5,
                    }}
                  >
                    {sys.isSettingsPlatform
                      ? isCabinetMode
                        ? t('settingsPlatform.openHint')
                        : t('settingsPlatform.openHintDesktop')
                      : t('app.titlesReady', { count: stats.total })}
                  </div>
                </div>

                <div
                  style={{
                    flexShrink: 0,
                    filter: isCenter ? `drop-shadow(0 0 16px ${sys.accentColor}88)` : undefined,
                  }}
                >
                  <SystemHardwareArt system={sys} size={artSize} isCabinetMode={isCabinetMode} />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {sys.isSettingsPlatform ? (
                  <>
                    <span className="badge-pill landscape">
                      <Cpu size={10} /> {settingsOsLabel}
                    </span>
                    <span className="badge-pill tate">
                      <Palette size={10} /> {t('settingsPlatform.badgeThemes')}
                    </span>
                    <span className="badge-pill spinner">
                      <ShieldCheck size={10} /> {t('settingsPlatform.badgeBios')}
                    </span>
                    <span className="badge-pill c64">
                      <SlidersHorizontal size={10} /> {t('settingsPlatform.badgeVersion')}
                    </span>
                  </>
                ) : (
                  <>
                    {sys.isCollection && (
                      <span className="badge-pill" style={{ borderColor: `${sys.accentColor}88`, color: sys.accentColor }}>
                        <Sparkles size={10} /> COLLECTION
                      </span>
                    )}
                    {realRomCount > 0 && (
                      <span className="badge-pill rom-ready">
                        ● {realRomCount} ROM
                      </span>
                    )}
                    {stats.landscape > 0 && (
                      <span className="badge-pill landscape">
                        <Monitor size={10} /> {stats.landscape} H
                      </span>
                    )}
                    {stats.portrait > 0 && (
                      <span className="badge-pill tate">
                        <Smartphone size={10} /> {stats.portrait} TATE
                      </span>
                    )}
                    {stats.spinner > 0 && (
                      <span className="badge-pill spinner">
                        <Disc size={10} /> {stats.spinner} SPINNER
                      </span>
                    )}
                    {sys.c64Special && (
                      <span className="badge-pill c64">
                        <Gamepad2 size={10} /> B2 = JUMP (UP)
                      </span>
                    )}
                  </>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Bottom System Telemetry / Compact Windowed Pagination (fits 800x480 & 480x800 cleanly) */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: isPortrait ? '7px 11px' : '7px 14px',
          borderRadius: 12,
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-subtle)',
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: isPortrait ? 8 : 10, flexShrink: 0 }}>
          {/* Compact Zero-Padded Counter Pill (e.g. 04 / 30) */}
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: '0.06em',
              padding: '2px 7px',
              borderRadius: 6,
              background: `${activeSystem.accentColor}1a`,
              border: `1px solid ${activeSystem.accentColor}55`,
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
            }}
          >
            <strong style={{ color: activeSystem.accentColor }}>{paddedIndex}</strong>
            {' / '}
            {paddedCount}
          </span>

          {/* Sliding Window of Max 9 Dots Centered Around Active System */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {visibleDotEntries.map(({ realIndex, rel, sys }) => {
              const isActive = rel === 0;
              const isEdge = Math.abs(rel) === halfWindow && count > maxVisibleDots;
              const dotSize = isEdge ? 5 : 7;
              return (
                <button
                  key={`${sys.id}-${rel}`}
                  type="button"
                  onClick={() => onSelectIndex(realIndex)}
                  aria-label={sys.isSettingsPlatform ? t('settingsPlatform.name') : sys.name}
                  title={sys.isSettingsPlatform ? t('settingsPlatform.name') : sys.name}
                  style={{
                    width: isActive ? 20 : dotSize,
                    height: dotSize,
                    padding: 0,
                    borderRadius: 99,
                    border: 'none',
                    cursor: 'pointer',
                    background: isActive ? activeSystem.accentColor : 'var(--text-muted)',
                    opacity: isActive ? 1 : isEdge ? 0.28 : 0.5,
                    transition: 'all 0.22s ease',
                    boxShadow: isActive ? `0 0 10px ${activeSystem.accentColor}` : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        <div
          className="font-mono"
          style={{
            fontSize: 10.5,
            color: 'var(--text-secondary)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
          }}
        >
          {activeSystem.isSettingsPlatform ? (
            <>
              <strong style={{ color: 'var(--text-primary)' }}>{settingsOsLabel}</strong>
              {` • ${t('settingsPlatform.badgeVersion')}`}
              {!isPortrait && ` • ${t('settingsPlatform.badgeThemes')} / ${t('settingsPlatform.badgeBios')}`}
            </>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {activeRealRomCount > 0 && (
                <span
                  className="badge-pill rom-ready"
                  style={{ padding: '1px 6px', fontSize: 9, lineHeight: 1.3 }}
                >
                  ● {activeRealRomCount} ROM
                </span>
              )}
              <span>
                {t('app.core')}: <strong style={{ color: 'var(--text-primary)' }}>{activeSystem.coreDefault}</strong>
                {!isPortrait && ` • ${t('app.roms', { count: activeStats.total })}`}
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
