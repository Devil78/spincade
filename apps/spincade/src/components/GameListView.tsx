import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Cpu,
  Disc,
  Gamepad2,
  ImageOff,
  Monitor,
  Play,
  RotateCw,
  Search,
  Smartphone,
  Star,
  Users,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { C64_BUTTON_MAP, SYSTEMS } from '../data/catalog';
import { SystemHardwareArt } from '../data/artwork';
import { useI18n } from '../i18n/useI18n';
import { GameEntry, Orientation, PreferredArtwork, SystemEntry } from '../types';

interface GameListViewProps {
  system: SystemEntry;
  games?: GameEntry[];
  totalGamesCount?: number;
  searchQuery?: string;
  selectedIndex: number;
  orientation: Orientation;
  desktopFluid?: boolean;
  preferredArtwork?: PreferredArtwork;
  videoPreviewEnabled?: boolean;
  showWheelLogo?: boolean;
  showBoxartOverlay?: boolean;
  videoSuspended?: boolean;
  muted?: boolean;
  spinnerHudLetter: string | null;
  gameCoreOverrides: Record<string, string>;
  favoriteIds: Set<string>;
  onSelectIndex: (idx: number) => void;
  onCycleCore: (game: GameEntry) => void;
  onToggleFavorite: (game: GameEntry) => void;
  onLaunchGame: (game: GameEntry) => void;
  onOpenSearch?: () => void;
  onClearSearch?: () => void;
  onBack?: () => void;
}

export const GameListView: React.FC<GameListViewProps> = ({
  system,
  games: filteredGamesProp,
  totalGamesCount,
  searchQuery = '',
  selectedIndex,
  orientation,
  desktopFluid = false,
  preferredArtwork = 'boxart',
  videoPreviewEnabled = true,
  showWheelLogo = true,
  showBoxartOverlay = true,
  videoSuspended = false,
  muted = false,
  spinnerHudLetter,
  gameCoreOverrides,
  favoriteIds,
  onSelectIndex,
  onCycleCore,
  onToggleFavorite,
  onLaunchGame,
  onOpenSearch,
  onClearSearch,
  onBack,
}) => {
  const { t } = useI18n();
  const isPortrait = orientation === 'portrait';
  const games = filteredGamesProp ?? system.games;
  const totalCount = totalGamesCount ?? system.games.length;
  const hasSearchFilter = searchQuery.trim().length > 0;
  const activeGame = games[selectedIndex] ?? games[0];
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [showVideo, setShowVideo] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const markUrlFailed = (url: string) => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const activeVideoUrl =
    activeGame?.videoUrl && !failedUrls[activeGame.videoUrl] ? activeGame.videoUrl : undefined;
  const activeWheelUrl =
    activeGame?.wheelUrl && !failedUrls[activeGame.wheelUrl] ? activeGame.wheelUrl : undefined;
  const activeBoxartUrl =
    activeGame?.boxartUrl && !failedUrls[activeGame.boxartUrl] ? activeGame.boxartUrl : undefined;
  const canPlayVideo = Boolean(videoPreviewEnabled && !videoSuspended && activeVideoUrl);

  // Dwell 700ms on the same game before mounting/playing the MP4 video preview;
  // immediately unduck BGM on game change, disable, suspend, or unmount.
  useEffect(() => {
    setShowVideo(false);
    setVideoPlaying(false);
    soundEngine.setVideoDucking(false);

    if (!canPlayVideo) return;

    const timer = window.setTimeout(() => {
      setShowVideo(true);
    }, 700);

    return () => {
      window.clearTimeout(timer);
      soundEngine.setVideoDucking(false);
    };
  }, [activeGame?.id, activeVideoUrl, canPlayVideo]);

  // Safety net: always restore BGM volume when leaving GameListView
  useEffect(() => {
    return () => {
      soundEngine.setVideoDucking(false);
    };
  }, []);

  // Keep HTML5 <video> volume & mute synchronized with global mute toggle
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const isMuted = muted || soundEngine.isMuted();
    el.muted = isMuted;
    el.volume = isMuted ? 0 : 0.75;
  }, [muted, showVideo, videoPlaying]);

  const handleLaunch = (game: GameEntry) => {
    setShowVideo(false);
    setVideoPlaying(false);
    soundEngine.setVideoDucking(false);
    onLaunchGame(game);
  };

  useEffect(() => {
    const el = itemRefs.current[selectedIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex]);

  // Graceful Empty State (e.g. empty Favorites / Last Played / Playable collection)
  if (!activeGame) {
    return (
      <div
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: desktopFluid ? 'clamp(20px, 4vw, 48px)' : '20px 24px',
          zIndex: 5,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            maxWidth: desktopFluid ? 560 : 420,
            padding: desktopFluid ? '28px 32px' : '20px 22px',
            borderRadius: 18,
            background: 'var(--bg-panel)',
            border: `1.5px solid ${system.accentColor}66`,
            boxShadow: `0 18px 46px rgba(0,0,0,0.5), 0 0 28px ${system.accentColor}28`,
            backdropFilter: 'blur(14px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ filter: `drop-shadow(0 0 18px ${system.accentColor}77)` }}>
            <SystemHardwareArt system={system} size={desktopFluid ? 116 : 86} />
          </div>
          <div
            className="font-display"
            style={{
              fontSize: desktopFluid ? 'clamp(18px, 2vw, 26px)' : 18,
              fontWeight: 900,
              letterSpacing: '0.08em',
              color: system.accentColor,
            }}
          >
            {system.name.toUpperCase()}
          </div>
          <p
            style={{
              fontSize: desktopFluid ? 'clamp(13px, 1.1vw, 16px)' : 13,
              lineHeight: 1.5,
              color: 'var(--text-secondary)',
              margin: 0,
            }}
          >
            {hasSearchFilter
              ? t('game.searchEmpty', { query: searchQuery.trim(), total: totalCount })
              : (system.emptyHint ?? system.tagline)}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            {hasSearchFilter && onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--accent-primary)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--accent-primary)',
                  fontFamily: 'Orbitron, sans-serif',
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  cursor: 'pointer',
                }}
              >
                <Search size={12} />
                {t('game.editSearch')} <span className="hint-key">HOTKEY</span>
              </button>
            )}
            {hasSearchFilter && onClearSearch ? (
              <button
                type="button"
                onClick={onClearSearch}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 16px',
                  borderRadius: 10,
                  border: '1px solid var(--accent-primary)',
                  background: 'var(--accent-primary)',
                  color: 'var(--text-on-accent)',
                  fontFamily: 'Orbitron, sans-serif',
                  fontSize: 10.5,
                  fontWeight: 900,
                  letterSpacing: '0.06em',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
                {t('game.clearSearch')} <span className="hint-key">B</span>
              </button>
            ) : (
              onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '8px 16px',
                    borderRadius: 10,
                    border: `1px solid ${system.accentColor}`,
                    background: `${system.accentColor}22`,
                    color: 'var(--text-primary)',
                    fontFamily: 'Orbitron, sans-serif',
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    cursor: 'pointer',
                  }}
                >
                  <ArrowLeft size={13} />
                  {t('game.emptyBack')} <span className="hint-key">B</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeSnapUrl =
    activeGame.snapUrl && !failedUrls[activeGame.snapUrl] ? activeGame.snapUrl : undefined;
  const hasWheelBanner = Boolean(showWheelLogo && activeWheelUrl);
  // Show the straddling Box Art only when enabled, present, and won't duplicate a boxart-only preview
  const hasFloatingBoxart = Boolean(
    showBoxartOverlay && activeBoxartUrl && (activeSnapUrl || canPlayVideo)
  );

  const resolvePreferredArtwork = (game: GameEntry): string | undefined => {
    // When straddling Box Art is active, prefer Screenshot in the main preview stage (never show Box Art twice)
    if (hasFloatingBoxart) {
      if (game.snapUrl && !failedUrls[game.snapUrl]) return game.snapUrl;
      return undefined;
    }
    const primary = preferredArtwork === 'snap' ? game.snapUrl : game.boxartUrl;
    const fallback = preferredArtwork === 'snap' ? game.boxartUrl : game.snapUrl;
    if (primary && !failedUrls[primary]) return primary;
    if (fallback && !failedUrls[fallback]) return fallback;
    return undefined;
  };

  const activeArtworkUrl = resolvePreferredArtwork(activeGame);
  const boxArtH = desktopFluid ? (isPortrait ? 104 : 138) : 76;

  const needsRotation = activeGame.orientation !== orientation;
  const effectiveCore = gameCoreOverrides[activeGame.id] ?? activeGame.core;
  const isCustomCore = effectiveCore !== activeGame.core;
  const gameSystem = SYSTEMS.find((s) => s.id === activeGame.systemId) ?? system;
  const canSwitchCore = gameSystem.availableCores.length > 1;
  const isFavorite = favoriteIds.has(activeGame.id);

  return (
    <div
      style={{
        flex: 1,
        position: 'relative',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: desktopFluid ? 'clamp(10px, 1.4vw, 22px)' : isPortrait ? 10 : 12,
        padding: desktopFluid
          ? isPortrait
            ? 'clamp(9px, 1.4vh, 18px) clamp(12px, 1.8vw, 20px)'
            : 'clamp(9px, 1.4vh, 20px) clamp(14px, 1.8vw, 28px)'
          : isPortrait
            ? '9px 12px'
            : '9px 14px',
        zIndex: 5,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {/* Optical Spinner A-Z Clickwheel HUD Overlay */}
      <AnimatePresence>
        {spinnerHudLetter && (
          <motion.div
            key={spinnerHudLetter}
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ duration: 0.14 }}
            style={{
              position: 'absolute',
              top: '50%',
              left: isPortrait ? '50%' : '24%',
              transform: 'translate(-50%, -50%)',
              zIndex: 35,
              width: 78,
              height: 78,
              borderRadius: '50%',
              background: 'var(--bg-panel-strong)',
              border: `2px solid ${system.accentColor}`,
              boxShadow: `0 0 32px ${system.accentColor}88`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <span
              className="font-display"
              style={{ fontSize: 32, fontWeight: 900, color: system.accentColor, lineHeight: 1 }}
            >
              {spinnerHudLetter}
            </span>
            <span className="font-mono" style={{ fontSize: 8.5, color: 'var(--text-secondary)' }}>
              {t('game.spinnerHud')}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GAME DETAIL STAGE (Top in Portrait TATE, Right in Landscape) */}
      <div
        style={{
          order: isPortrait ? 1 : 2,
          flex: isPortrait ? '0 0 auto' : '1 1 54%',
          display: 'flex',
          flexDirection: 'column',
          gap: desktopFluid ? 'clamp(7px, 1.1vh, 14px)' : 7,
          minWidth: 0,
          minHeight: 0,
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-subtle)',
          borderRadius: desktopFluid ? 18 : 14,
          padding: desktopFluid ? 'clamp(10px, 1.4vw, 20px)' : 10,
          backdropFilter: 'blur(12px)',
          overflow: 'hidden',
        }}
      >
        {/* Top-Center Dedicated Wheel Logo Banner (above video preview, configurable) */}
        {hasWheelBanner && activeWheelUrl && (
          <div
            style={{
              width: '100%',
              height: desktopFluid ? (isPortrait ? 'clamp(34px, 5vh, 52px)' : 'clamp(42px, 6.5vh, 70px)') : 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              pointerEvents: 'none',
            }}
          >
            <img
              src={activeWheelUrl}
              alt={activeGame.title}
              onError={() => markUrlFailed(activeWheelUrl)}
              style={{
                maxWidth: '78%',
                maxHeight: '100%',
                objectFit: 'contain',
                filter: 'drop-shadow(0 3px 12px rgba(0,0,0,0.75))',
              }}
            />
          </div>
        )}

        {/* Artwork / Video Preview Stage */}
        <motion.div
          key={`${activeGame.id}-${activeArtworkUrl ?? 'svg'}`}
          initial={{ opacity: 0.25, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          style={{
            position: 'relative',
            width: '100%',
            height: desktopFluid
              ? isPortrait
                ? hasWheelBanner
                  ? 'clamp(150px, 24vh, 290px)'
                  : 'clamp(185px, 30vh, 360px)'
                : hasWheelBanner || hasFloatingBoxart
                  ? 'clamp(155px, 35vh, 390px)'
                  : 'clamp(160px, 44vh, 480px)'
              : isPortrait
                ? hasWheelBanner
                  ? 148
                  : 185
                : hasWheelBanner || hasFloatingBoxart
                  ? 122
                  : 152,
            borderRadius: desktopFluid ? 14 : 10,
            overflow: 'hidden',
            border: `1.5px solid ${activeGame.palette[0]}88`,
            boxShadow: `0 8px 26px rgba(0,0,0,0.45), 0 0 20px ${activeGame.palette[0]}33`,
            flexShrink: 0,
            background: '#050812',
          }}
        >
          {activeArtworkUrl ? (
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                padding: '6px 10px',
              }}
            >
              {/* Blurred Ambient Backdrop */}
              <img
                src={activeArtworkUrl}
                alt=""
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  filter: 'blur(18px) saturate(1.45) brightness(0.42)',
                  transform: 'scale(1.16)',
                  pointerEvents: 'none',
                }}
              />
              {/* Crisp High-Res Boxart PNG */}
              <img
                src={activeArtworkUrl}
                alt={activeGame.title}
                onError={() => markUrlFailed(activeArtworkUrl)}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  borderRadius: 6,
                  border: `1px solid ${activeGame.palette[0]}99`,
                  boxShadow: `0 8px 28px rgba(0,0,0,0.72), 0 0 20px ${activeGame.palette[0]}55`,
                }}
              />
              {/* Bottom Scrim Title Overlay (hidden when straddling Box Art shows title below) */}
              {!hasFloatingBoxart && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 3,
                    padding: '14px 10px 6px',
                    background:
                      'linear-gradient(180deg, rgba(4,7,16,0) 0%, rgba(4,7,16,0.78) 65%, rgba(4,7,16,0.92) 100%)',
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 8,
                    pointerEvents: 'none',
                  }}
                >
                  <span
                    className="font-display"
                    style={{
                      fontSize: 12.5,
                      fontWeight: 900,
                      color: '#ffffff',
                      letterSpacing: '0.05em',
                      textShadow: `0 1px 10px ${activeGame.palette[0]}aa`,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {activeGame.title}
                  </span>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: 'rgba(255,255,255,0.78)',
                      flexShrink: 0,
                    }}
                  >
                    {activeGame.year}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: desktopFluid ? 8 : 4,
                padding: desktopFluid ? '26px 20px 14px' : '22px 12px 10px',
                background: `radial-gradient(circle at 50% 44%, ${gameSystem.accentColor}26 0%, var(--bg-panel-strong) 72%, #050812 100%)`,
                textAlign: 'center',
                overflow: 'hidden',
              }}
            >
              {/* Subtle technical grid lines inside No Media card */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                  pointerEvents: 'none',
                }}
              />

              {/* SpinCade Gyroscopic Mini Brand Header */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '2px 10px',
                  borderRadius: 999,
                  background: 'var(--bg-panel)',
                  border: '1px solid var(--border-subtle)',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.45)',
                }}
              >
                <svg width={desktopFluid ? 14 : 11} height={desktopFluid ? 14 : 11} viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9.5" stroke="var(--accent-primary)" strokeWidth="2" strokeDasharray="16 6" />
                  <circle cx="12" cy="12" r="4.5" stroke="var(--accent-secondary)" strokeWidth="2" />
                  <circle cx="12" cy="12" r="1.8" fill="var(--accent-primary)" />
                </svg>
                <span
                  className="font-display"
                  style={{
                    fontSize: desktopFluid ? 10 : 8.5,
                    fontWeight: 900,
                    letterSpacing: '0.18em',
                    color: 'var(--accent-primary)',
                  }}
                >
                  SPINCADE
                </span>
                <span style={{ color: 'var(--text-muted)', fontSize: 9 }}>×</span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: desktopFluid ? 9.5 : 8,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {gameSystem.shortName.toUpperCase()}
                </span>
              </div>

              {/* Platform Logo / Hardware Centerpiece */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  filter: `drop-shadow(0 6px 18px ${gameSystem.accentColor}44)`,
                }}
              >
                <SystemHardwareArt
                  system={gameSystem}
                  size={desktopFluid ? (isPortrait ? 76 : 102) : 56}
                />
              </div>

              {/* Crisp NO MEDIA Stamp Pill */}
              <div
                className="font-mono"
                style={{
                  position: 'relative',
                  zIndex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: desktopFluid ? '3px 12px' : '2px 9px',
                  borderRadius: 6,
                  background: 'rgba(5, 8, 18, 0.72)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                  fontSize: desktopFluid ? 10.5 : 8.5,
                  fontWeight: 800,
                  letterSpacing: '0.18em',
                  boxShadow: 'var(--glow-primary)',
                }}
              >
                <ImageOff size={desktopFluid ? 11 : 9} style={{ color: 'var(--accent-primary)' }} />
                <span>NO MEDIA</span>
              </div>

              {/* Game Title & Year (if not already shown next to straddling Box Art) */}
              {!hasFloatingBoxart && (
                <div
                  className="font-display"
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    fontSize: desktopFluid ? 'clamp(11.5px, 1.1vw, 15px)' : 11,
                    fontWeight: 800,
                    color: 'var(--text-secondary)',
                    letterSpacing: '0.04em',
                    maxWidth: '92%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeGame.title}
                </div>
              )}
            </div>
          )}

          {/* HTML5 MP4 Video Preview Layer (mounted after 700ms dwell, fades in smoothly over artwork) */}
          {showVideo && activeVideoUrl && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 2,
                background: '#050812',
                opacity: videoPlaying ? 1 : 0,
                transition: 'opacity 0.35s ease',
                pointerEvents: 'none',
              }}
            >
              <video
                ref={videoRef}
                key={activeVideoUrl}
                src={activeVideoUrl}
                autoPlay
                loop
                playsInline
                muted={muted}
                onLoadedData={(e) => {
                  const el = e.currentTarget;
                  const isMuted = muted || soundEngine.isMuted();
                  el.muted = isMuted;
                  el.volume = isMuted ? 0 : 0.75;
                }}
                onPlaying={() => {
                  setVideoPlaying(true);
                  soundEngine.setVideoDucking(true);
                }}
                onError={() => {
                  markUrlFailed(activeVideoUrl);
                  setVideoPlaying(false);
                  setShowVideo(false);
                  soundEngine.setVideoDucking(false);
                }}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </div>
          )}

          {(activeGame.playable || videoPlaying) && (
            <div
              style={{
                position: 'absolute',
                top: 8,
                left: 8,
                zIndex: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                flexWrap: 'wrap',
              }}
            >
              {activeGame.playable && (
                <span className="badge-pill rom-ready">
                  ● READY • ROM
                </span>
              )}
              {videoPlaying && (
                <span
                  className="badge-pill font-mono"
                  style={{
                    background: 'var(--bg-panel-strong)',
                    borderColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary)',
                    boxShadow: 'var(--glow-primary)',
                    letterSpacing: '0.06em',
                  }}
                >
                  ▶ VIDEO PREVIEW
                </span>
              )}
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              zIndex: 4,
              display: 'flex',
              gap: 5,
            }}
          >
            <span className={`badge-pill ${activeGame.orientation === 'portrait' ? 'tate' : 'landscape'}`}>
              {activeGame.orientation === 'portrait' ? (
                <>
                  <Smartphone size={10} /> TATE 90°
                </>
              ) : (
                <>
                  <Monitor size={10} /> LAND 0°
                </>
              )}
            </span>
            {activeGame.spinner && (
              <span className="badge-pill spinner">
                <Disc size={10} /> SPINNER
              </span>
            )}
            {activeGame.c64JumpUp && (
              <span className="badge-pill c64">
                <Gamepad2 size={10} /> B2 = JUMP (UP)
              </span>
            )}
          </div>
        </motion.div>

        {/* Straddling Box Art (centered vertically on video/description boundary) + Title, Developer & Year */}
        {hasFloatingBoxart && activeBoxartUrl && (
          <div
            style={{
              position: 'relative',
              zIndex: 6,
              display: 'flex',
              alignItems: 'flex-end',
              gap: desktopFluid ? 'clamp(12px, 1.4vw, 18px)' : 10,
              paddingLeft: desktopFluid ? 14 : 8,
              paddingRight: 4,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                height: boxArtH,
                marginTop: -Math.round(boxArtH / 2),
                flexShrink: 0,
                display: 'flex',
                alignItems: 'flex-end',
              }}
            >
              <img
                src={activeBoxartUrl}
                alt={activeGame.title}
                onError={() => markUrlFailed(activeBoxartUrl)}
                style={{
                  height: '100%',
                  maxWidth: desktopFluid ? 128 : 74,
                  width: 'auto',
                  objectFit: 'contain',
                  borderRadius: 8,
                  border: '1.5px solid var(--border-strong)',
                  boxShadow: '0 10px 26px rgba(0,0,0,0.82), var(--glow-primary)',
                  background: 'var(--bg-panel-strong)',
                }}
              />
            </div>

            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                gap: desktopFluid ? 4 : 2,
                paddingBottom: 2,
              }}
            >
              <div
                className="font-display"
                style={{
                  fontSize: desktopFluid ? 'clamp(15px, 1.55vw, 22px)' : 13.5,
                  fontWeight: 900,
                  color: 'var(--text-primary)',
                  letterSpacing: '0.03em',
                  lineHeight: 1.15,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {activeGame.title}
              </div>
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                  fontSize: desktopFluid ? 'clamp(11px, 0.95vw, 13.5px)' : 10.5,
                  fontWeight: 700,
                  color: 'var(--accent-primary)',
                  letterSpacing: '0.04em',
                }}
              >
                <span>{activeGame.developer}</span>
                <span style={{ color: 'var(--text-muted)' }}>•</span>
                <span style={{ color: 'var(--text-secondary)' }}>{activeGame.year}</span>
              </div>
            </div>
          </div>
        )}

        {/* Metadata & Stars + Quick Favorite Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: desktopFluid ? 'clamp(12px, 1vw, 15px)' : 12,
              color: 'var(--text-secondary)',
            }}
          >
            <span className="font-mono" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {activeGame.genre}
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Users size={11} /> {activeGame.players}
            </span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => onToggleFavorite(activeGame)}
              title={t('game.favoriteHint')}
              className="badge-pill"
              style={{
                cursor: 'pointer',
                padding: desktopFluid ? '3px 9px' : '2px 7px',
                borderColor: isFavorite ? '#ffd700' : 'var(--border-strong)',
                background: isFavorite ? 'rgba(255, 215, 0, 0.2)' : 'rgba(255,255,255,0.04)',
                color: isFavorite ? '#ffd700' : 'var(--text-secondary)',
                boxShadow: isFavorite ? '0 0 12px rgba(255, 215, 0, 0.32)' : undefined,
                transition: 'all 0.16s ease',
              }}
            >
              <Star size={11} fill={isFavorite ? '#ffd700' : 'none'} />
              <span>{isFavorite ? t('game.favoriteSaved') : t('game.favoriteAdd')}</span>
              <span className="hint-key" style={{ fontSize: 8.5, padding: '0px 4px', marginLeft: 1 }}>
                Y
              </span>
            </button>

            <div style={{ display: 'inline-flex', gap: 2, color: 'var(--accent-gold)' }}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  size={desktopFluid ? 14 : 12}
                  fill={i < activeGame.rating ? 'currentColor' : 'none'}
                  opacity={i < activeGame.rating ? 1 : 0.3}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Description */}
        <p
          style={{
            fontSize: desktopFluid ? 'clamp(12px, 1.05vw, 15.5px)' : 12,
            lineHeight: 1.4,
            color: 'var(--text-secondary)',
            margin: 0,
            display: '-webkit-box',
            WebkitLineClamp: activeGame.c64JumpUp ? 2 : desktopFluid ? 4 : 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {activeGame.description}
        </p>

        {/* Special C64 Zero-Keyboard 6-Button Legend */}
        {activeGame.c64JumpUp && (
          <div
            style={{
              padding: '5px 8px',
              borderRadius: 8,
              background: 'rgba(255, 123, 0, 0.1)',
              border: '1px solid rgba(255, 176, 0, 0.45)',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '3px 6px',
            }}
          >
            {C64_BUTTON_MAP.map((item) => (
              <div
                key={item.btn}
                className="font-mono"
                style={{
                  fontSize: 9,
                  color: item.highlight ? '#ffb800' : 'var(--text-secondary)',
                  fontWeight: item.highlight ? 800 : 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <strong style={{ color: item.highlight ? '#ffb800' : 'var(--text-primary)' }}>
                  {item.btn}:
                </strong>{' '}
                {item.label}
              </div>
            ))}
          </div>
        )}

        {/* Per-Game Core Selector + Launch CTA Row */}
        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingTop: 4,
          }}
        >
          <button
            type="button"
            disabled={!canSwitchCore}
            onClick={() => onCycleCore(activeGame)}
            title={canSwitchCore ? t('game.coreHint') : effectiveCore}
            className="badge-pill"
            style={{
              cursor: canSwitchCore ? 'pointer' : 'default',
              borderColor: isCustomCore ? 'var(--accent-gold)' : 'var(--border-strong)',
              color: isCustomCore ? 'var(--accent-gold)' : 'var(--text-primary)',
              padding: '4px 8px',
              maxWidth: '52%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <Cpu size={10} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {effectiveCore.replace('_libretro', '')}
            </span>
            {canSwitchCore && (
              <span
                className="hint-key"
                style={{ fontSize: 8.5, padding: '0px 4px', marginLeft: 2, flexShrink: 0 }}
              >
                X
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleLaunch(activeGame)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: desktopFluid ? 'clamp(7px, 1vh, 12px) clamp(13px, 1.5vw, 22px)' : '7px 13px',
              borderRadius: desktopFluid ? 12 : 10,
              border: 'none',
              cursor: 'pointer',
              background: needsRotation
                ? 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))'
                : 'var(--accent-primary)',
              color: 'var(--text-on-accent)',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: desktopFluid ? 'clamp(10.5px, 0.9vw, 13.5px)' : 10.5,
              fontWeight: 900,
              letterSpacing: '0.07em',
              boxShadow: 'var(--glow-primary)',
              flexShrink: 0,
            }}
          >
            {needsRotation ? <RotateCw size={12} /> : <Play size={12} fill="currentColor" />}
            {needsRotation
              ? t('game.rotateAndLaunch', {
                  angle: activeGame.orientation === 'portrait' ? '90° TATE' : '0° LAND',
                })
              : t('game.launch')}
          </button>
        </div>
      </div>

      {/* CLICKWHEEL GAME LIST */}
      <div
        style={{
          order: isPortrait ? 2 : 1,
          flex: isPortrait
            ? '1 1 auto'
            : desktopFluid
              ? '0 0 clamp(320px, 39%, 560px)'
              : '0 0 44%',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-subtle)',
          borderRadius: desktopFluid ? 18 : 14,
          overflow: 'hidden',
          backdropFilter: 'blur(12px)',
        }}
      >
        <div
          style={{
            padding: desktopFluid ? 'clamp(8px, 1.1vh, 14px) clamp(12px, 1.2vw, 18px)' : '8px 12px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            className="font-display"
            style={{
              fontSize: desktopFluid ? 'clamp(12px, 1.05vw, 16px)' : 12,
              fontWeight: 800,
              color: system.accentColor,
              letterSpacing: '0.08em',
            }}
          >
            {system.name.toUpperCase()}
          </span>
          <span
            className="font-mono"
            style={{
              fontSize: desktopFluid ? 'clamp(10px, 0.85vw, 13px)' : 10,
              color: 'var(--text-secondary)',
            }}
          >
            {selectedIndex + 1}/{games.length}
          </span>
        </div>

        {/* Compact Themed Quick-Search Bar */}
        {onOpenSearch && (
          <div
            style={{
              padding: desktopFluid ? '6px 8px 4px' : '5px 6px 3px',
              borderBottom: '1px solid var(--border-subtle)',
              flexShrink: 0,
            }}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={onOpenSearch}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenSearch();
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: desktopFluid ? '6px 10px' : '5px 8px',
                borderRadius: 9,
                border: hasSearchFilter
                  ? '1px solid var(--accent-primary)'
                  : '1px solid var(--border-subtle)',
                background: hasSearchFilter ? 'var(--bg-item-hover)' : 'var(--bg-elevated)',
                boxShadow: hasSearchFilter ? 'var(--glow-primary)' : undefined,
                cursor: 'pointer',
              }}
            >
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                  flex: 1,
                  fontSize: desktopFluid ? 'clamp(10px, 0.85vw, 12px)' : 10,
                  color: hasSearchFilter ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: hasSearchFilter ? 800 : 600,
                }}
              >
                <Search size={12} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {hasSearchFilter
                    ? t('game.searchFound', { query: searchQuery.trim(), count: games.length })
                    : t('game.searchPlaceholder', { count: totalCount })}
                </span>
              </div>

              {hasSearchFilter && onClearSearch ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearSearch();
                  }}
                  title={t('game.clearSearchHint')}
                  className="font-mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '2px 6px',
                    borderRadius: 6,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-panel-strong)',
                    color: 'var(--text-primary)',
                    fontSize: 9,
                    fontWeight: 800,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <X size={10} />
                  <span>B</span>
                </button>
              ) : (
                <span className="hint-key" style={{ fontSize: 8.5, padding: '1px 5px', flexShrink: 0 }}>
                  HOTKEY
                </span>
              )}
            </div>
          </div>
        )}

        <div
          className="arcade-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: desktopFluid ? '8px' : '6px',
            display: 'flex',
            flexDirection: 'column',
            gap: desktopFluid ? 6 : 4,
          }}
        >
          {games.map((game, idx) => {
            const isSelected = idx === selectedIndex;
            const isItemFav = favoriteIds.has(game.id);
            const thumbUrl = resolvePreferredArtwork(game);
            return (
              <button
                key={`${system.id}-${game.id}`}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  if (isSelected) handleLaunch(game);
                  else onSelectIndex(idx);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: desktopFluid ? 'clamp(8px, 1vh, 12px) clamp(10px, 1vw, 14px)' : '8px 10px',
                  borderRadius: desktopFluid ? 12 : 10,
                  border: isSelected
                    ? `1.5px solid ${system.accentColor}`
                    : '1px solid transparent',
                  background: isSelected ? 'var(--bg-item-hover)' : 'transparent',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: desktopFluid ? 10 : 8,
                  transition: 'all 0.14s ease',
                  boxShadow: isSelected ? `0 0 16px ${system.accentColor}33` : undefined,
                }}
              >
                {thumbUrl && (
                  <img
                    src={thumbUrl}
                    alt=""
                    loading="lazy"
                    onError={() => markUrlFailed(thumbUrl)}
                    style={{
                      width: desktopFluid ? 'clamp(26px, 2.4vw, 38px)' : 26,
                      height: desktopFluid ? 'clamp(26px, 2.4vw, 38px)' : 26,
                      borderRadius: 6,
                      objectFit: 'cover',
                      flexShrink: 0,
                      border: isSelected
                        ? `1px solid ${system.accentColor}`
                        : '1px solid var(--border-subtle)',
                      boxShadow: isSelected ? `0 0 8px ${system.accentColor}55` : undefined,
                    }}
                  />
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: desktopFluid ? 'clamp(13.5px, 1.1vw, 16.5px)' : 13.5,
                      fontWeight: isSelected ? 800 : 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {isItemFav && (
                      <span style={{ color: '#ffd700', marginRight: 5 }} aria-label="Favorite">
                        ★
                      </span>
                    )}
                    {game.title}
                  </div>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: desktopFluid ? 'clamp(9.5px, 0.8vw, 12px)' : 9.5,
                      color: 'var(--text-muted)',
                      marginTop: 1,
                    }}
                  >
                    {game.year} • {game.developer}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  {game.playable && (
                    <span className="badge-pill rom-ready" style={{ padding: '1px 6px', fontSize: 8.5 }}>
                      READY • ROM
                    </span>
                  )}
                  {game.spinner && (
                    <span className="badge-pill spinner" style={{ padding: '1px 5px', fontSize: 8.5 }}>
                      SPIN
                    </span>
                  )}
                  {game.c64JumpUp && (
                    <span className="badge-pill c64" style={{ padding: '1px 5px', fontSize: 8.5 }}>
                      B2=UP
                    </span>
                  )}
                  <span
                    className={`badge-pill ${game.orientation === 'portrait' ? 'tate' : 'landscape'}`}
                    style={{ padding: '1px 5px', fontSize: 8.5 }}
                  >
                    {game.orientation === 'portrait' ? '90°' : '0°'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
