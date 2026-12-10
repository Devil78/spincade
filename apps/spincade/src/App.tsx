import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { soundEngine } from './audio/soundEngine';
import { BootSequence } from './components/BootSequence';
import { BottomControlHints } from './components/BottomControlHints';
import { BrandFooter } from './components/BrandFooter';
import { CabinetSimulator } from './components/CabinetSimulator';
import { GameListView } from './components/GameListView';
import { InGameOverlay } from './components/InGameOverlay';
import { RotationInterstitial } from './components/RotationInterstitial';
import { SettingsModal } from './components/SettingsModal';
import { SystemCarousel } from './components/SystemCarousel';
import { TopStatusBar } from './components/TopStatusBar';
import { SYSTEMS, THEMES } from './data/catalog';
import { notifySettingsChanged, useArcadeInput } from './hooks/useArcadeInput';
import { useI18n } from './i18n/useI18n';
import {
  fetchAllCatalogArtwork,
  fetchDiskGames,
  launchGameInRetroArch,
  patchGameCore,
} from './services/apiClient';
import { hardwareBridge } from './services/hardwareBridge';
import {
  AppSettings,
  GameArtworkUrls,
  GameEntry,
  HardwareState,
  Orientation,
  RetroArchLaunchState,
  ScreenView,
  SystemEntry,
  TargetAngle,
  ThemeId,
} from './types';
import {
  detectClientPlatform,
  IS_CABINET_BUILD_ENABLED,
  isCabinetHardware,
} from './utils/platform';

const SETTINGS_STORAGE_KEY = 'spincade_settings_v2';
const CORES_STORAGE_KEY = 'spincade_game_cores_v2';
const FAVORITES_STORAGE_KEY = 'spincade_favorites_v1';
const RECENT_STORAGE_KEY = 'spincade_recent_v1';
const MAX_RECENT_GAMES = 20;

const DEFAULT_SETTINGS: AppSettings = {
  sfxEnabled: true,
  bgmEnabled: true,
  bgmVolume: 35,
  bootAnimationEnabled: true,
  showCustomCollections: true,
  cabinetSimulatorEnabled: false,
  videoShader: 'crt-light',
  integerScaling: true,
  uiScanlines: true,
  c64JumpUp: true,
  spinnerSensitivity: 60,
};

function loadStringList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string');
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

function loadGameCoreOverrides(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(CORES_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // ignore storage errors
  }
  return {};
}

export const App: React.FC = () => {
  const { t } = useI18n();
  const [hardware, setHardware] = useState<HardwareState>(() => hardwareBridge.getState());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [gameCoreOverrides, setGameCoreOverrides] = useState<Record<string, string>>(() =>
    loadGameCoreOverrides()
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadStringList(FAVORITES_STORAGE_KEY)
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    loadStringList(RECENT_STORAGE_KEY)
  );

  const [orientation, setOrientation] = useState<Orientation>('landscape');
  const [view, setView] = useState<ScreenView>('systems');
  const [systemIdx, setSystemIdx] = useState(0);
  const [gameIdx, setGameIdx] = useState(0);
  const [activeGame, setActiveGame] = useState<GameEntry | null>(null);
  const [diskGames, setDiskGames] = useState<GameEntry[]>([]);
  const [artworkMap, setArtworkMap] = useState<Map<string, GameArtworkUrls>>(() => new Map());
  const [launchState, setLaunchState] = useState<RetroArchLaunchState | null>(null);

  const [pi5Fullscreen, setPi5Fullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [booting, setBooting] = useState(() => loadSettings().bootAnimationEnabled);
  const [bootRunId, setBootRunId] = useState(0);

  // Rotation choreography state
  const [rotationOverlay, setRotationOverlay] = useState(false);
  const [pendingGame, setPendingGame] = useState<GameEntry | null>(null);
  const [crtFlash, setCrtFlash] = useState(false);

  // Optical Spinner A-Z HUD
  const [spinnerHudLetter, setSpinnerHudLetter] = useState<string | null>(null);
  const spinnerHudTimer = useRef<number | null>(null);

  // Start WebSocket + VirtualMotor bridge
  useEffect(() => {
    hardwareBridge.start();
    const unsub = hardwareBridge.subscribe((next) => {
      setHardware(next);
      if (!next.motor.isRotating) {
        setOrientation(next.motor.currentAngle >= 45 ? 'portrait' : 'landscape');
      }
    });
    return () => {
      unsub();
      hardwareBridge.stop();
    };
  }, []);

  // Unlock WebAudio & start BGM on first user gesture
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Sync theme to <html> and dynamic procedural BGM engine
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', hardware.theme);
    soundEngine.setBgmTheme(hardware.theme);
  }, [hardware.theme]);

  // Sync boot state & SpinCade Settings music state to SoundEngine
  useEffect(() => {
    soundEngine.setBootActive(booting);
  }, [booting]);

  useEffect(() => {
    soundEngine.setSettingsMusicActive(settingsOpen);
  }, [settingsOpen]);

  // Sync audio settings to SoundEngine individually so volume/video changes never restart BGM
  useEffect(() => {
    soundEngine.setSfxEnabled(settings.sfxEnabled);
  }, [settings.sfxEnabled]);

  useEffect(() => {
    soundEngine.setBgmEnabled(settings.bgmEnabled);
  }, [settings.bgmEnabled]);

  useEffect(() => {
    soundEngine.setBgmVolume(settings.bgmVolume / 100);
  }, [settings.bgmVolume]);

  // Persist settings to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      notifySettingsChanged();
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const refreshDiskGames = useCallback(async () => {
    const [games, artwork] = await Promise.all([
      fetchDiskGames(),
      fetchAllCatalogArtwork(),
    ]);
    setDiskGames(games);
    setArtworkMap(artwork);
  }, []);

  // Load real ROMs & scraped artwork from backend catalog on startup
  useEffect(() => {
    void refreshDiskGames();
  }, [refreshDiskGames]);

  // Merge real disk ROMs (playable: true) AT THE TOP of each system's list + attach real PNG artwork
  const mergedSystems = useMemo<SystemEntry[]>(() => {
    if (diskGames.length === 0 && artworkMap.size === 0) return SYSTEMS;

    const enrichArtwork = (g: GameEntry): GameEntry => {
      if (artworkMap.size === 0) return g;
      const art =
        artworkMap.get(g.id) ??
        artworkMap.get(g.romFile.toLowerCase()) ??
        artworkMap.get(g.title.toLowerCase());
      if (!art) return g;
      const boxartUrl = g.boxartUrl ?? art.boxartUrl;
      const snapUrl = g.snapUrl ?? art.snapUrl;
      if (boxartUrl === g.boxartUrl && snapUrl === g.snapUrl) return g;
      return { ...g, boxartUrl, snapUrl };
    };

    const bySystem = new Map<string, GameEntry[]>();
    for (const g of diskGames) {
      const enriched = enrichArtwork(g);
      const list = bySystem.get(enriched.systemId);
      if (list) list.push(enriched);
      else bySystem.set(enriched.systemId, [enriched]);
    }
    return SYSTEMS.map((sys) => {
      const realGames = bySystem.get(sys.id) ?? [];
      if (realGames.length === 0) {
        return {
          ...sys,
          games: sys.games.map(enrichArtwork),
        };
      }
      const realIds = new Set(realGames.map((g) => g.id));
      const realFiles = new Set(realGames.map((g) => g.romFile.toLowerCase()));
      const demoGames = sys.games
        .filter((g) => !realIds.has(g.id) && !realFiles.has(g.romFile.toLowerCase()))
        .map(enrichArtwork);
      return {
        ...sys,
        games: [...realGames, ...demoGames],
      };
    });
  }, [diskGames, artworkMap]);

  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  // Dynamic ES-DE-style Custom Collections prepended before Arcade
  const carouselSystems = useMemo<SystemEntry[]>(() => {
    if (!settings.showCustomCollections) return mergedSystems;

    const allGames: GameEntry[] = [];
    const byId = new Map<string, GameEntry>();
    for (const sys of mergedSystems) {
      if (sys.isSettingsPlatform) continue;
      for (const g of sys.games) {
        if (!byId.has(g.id)) {
          byId.set(g.id, g);
          allGames.push(g);
        }
      }
    }

    const playableGames = allGames.filter((g) => g.playable === true);
    const favoriteGames = favoriteIds
      .map((id) => byId.get(id))
      .filter((g): g is GameEntry => Boolean(g));
    const tateGames = allGames.filter((g) => g.orientation === 'portrait');
    const recentGames = recentIds
      .map((id) => byId.get(id))
      .filter((g): g is GameEntry => Boolean(g));

    const collections: SystemEntry[] = [
      {
        id: 'collection-favorites',
        name: t('collections.favoritesName'),
        shortName: 'FAVORITES',
        manufacturer: 'SpinCade Collection',
        year: 2026,
        tagline: t('collections.favoritesTagline'),
        accentColor: '#ffd700',
        secondaryColor: '#ff8c00',
        coreDefault: 'auto',
        availableCores: [],
        isCollection: true,
        emptyHint: t('collections.favoritesEmpty'),
        games: favoriteGames,
      },
      {
        id: 'collection-playable',
        name: t('collections.playableName'),
        shortName: 'READY • ROM',
        manufacturer: 'SpinCade Collection',
        year: 2026,
        tagline: t('collections.playableTagline'),
        accentColor: '#10f5a0',
        secondaryColor: '#00f5ff',
        coreDefault: 'auto',
        availableCores: [],
        isCollection: true,
        emptyHint: t('collections.playableEmpty'),
        games: playableGames,
      },
      {
        id: 'collection-tate',
        name: t('collections.tateName'),
        shortName: 'TATE 90°',
        manufacturer: 'SpinCade Collection',
        year: 2026,
        tagline: t('collections.tateTagline'),
        accentColor: '#ff00aa',
        secondaryColor: '#8b5cf6',
        coreDefault: 'auto',
        availableCores: [],
        isCollection: true,
        emptyHint: t('collections.tateEmpty'),
        games: tateGames,
      },
      {
        id: 'collection-recent',
        name: t('collections.recentName'),
        shortName: 'RECENT',
        manufacturer: 'SpinCade Collection',
        year: 2026,
        tagline: t('collections.recentTagline'),
        accentColor: '#38bdf8',
        secondaryColor: '#6366f1',
        coreDefault: 'auto',
        availableCores: [],
        isCollection: true,
        emptyHint: t('collections.recentEmpty'),
        games: recentGames,
      },
    ];

    return [...collections, ...mergedSystems];
  }, [mergedSystems, settings.showCustomCollections, favoriteIds, recentIds, t]);

  const activeSystem: SystemEntry = carouselSystems[systemIdx] ?? carouselSystems[0];
  const currentThemeMeta = THEMES.find((tMeta) => tMeta.id === hardware.theme) ?? THEMES[0];

  const clientPlatform = useMemo(
    () => detectClientPlatform(hardware.hostPlatform),
    [hardware.hostPlatform]
  );
  const isCabinetMode = isCabinetHardware(clientPlatform, settings.cabinetSimulatorEnabled);
  const simulatorBezelEnabled =
    IS_CABINET_BUILD_ENABLED &&
    settings.cabinetSimulatorEnabled &&
    clientPlatform !== 'retrolab_pi5';
  const isDesktopFluid = !simulatorBezelEnabled || pi5Fullscreen;

  // Keep systemIdx & gameIdx within bounds when collections or disk games change
  useEffect(() => {
    if (carouselSystems.length > 0 && systemIdx >= carouselSystems.length) {
      setSystemIdx(0);
    }
  }, [carouselSystems.length, systemIdx]);

  useEffect(() => {
    if (activeSystem.games.length > 0 && gameIdx >= activeSystem.games.length) {
      setGameIdx(0);
    }
  }, [activeSystem.games.length, gameIdx]);

  const handleToggleFavorite = useCallback((game: GameEntry) => {
    soundEngine.playThemeSwitch();
    setFavoriteIds((prev) => {
      const exists = prev.includes(game.id);
      const next = exists ? prev.filter((id) => id !== game.id) : [game.id, ...prev];
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const recordRecentGame = useCallback((game: GameEntry) => {
    setRecentIds((prev) => {
      const next = [game.id, ...prev.filter((id) => id !== game.id)].slice(0, MAX_RECENT_GAMES);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const triggerCrtFlash = useCallback(() => {
    soundEngine.playCrtIgnition();
    setCrtFlash(true);
    window.setTimeout(() => setCrtFlash(false), 460);
  }, []);

  const flashSpinnerHud = useCallback((title: string) => {
    const ch = title.trim().charAt(0).toUpperCase();
    setSpinnerHudLetter(/[A-Z0-9]/.test(ch) ? ch : '#');
    if (spinnerHudTimer.current !== null) {
      window.clearTimeout(spinnerHudTimer.current);
    }
    spinnerHudTimer.current = window.setTimeout(() => {
      setSpinnerHudLetter(null);
    }, 650);
  }, []);

  const enterInGame = useCallback(
    (game: GameEntry) => {
      recordRecentGame(game);
      soundEngine.fadeOutBgm(450);
      triggerCrtFlash();
      setActiveGame(game);
      setView('ingame');

      if (game.playable) {
        const selectedCore = gameCoreOverrides[game.id] ?? game.core;
        setLaunchState({ status: 'launching', core: selectedCore });
        void launchGameInRetroArch(game.id, selectedCore).then((res) => {
          if (res.launched) {
            setLaunchState({
              status: 'launched',
              core: res.core ?? selectedCore,
              pid: res.pid,
              message: res.message,
            });
          } else {
            setLaunchState({
              status: 'error',
              core: res.core ?? selectedCore,
              message: res.message ?? 'Impossibile avviare RetroArch.',
            });
          }
        });
      } else {
        setLaunchState(null);
      }
    },
    [gameCoreOverrides, recordRecentGame, triggerCrtFlash]
  );

  /** Perform physical rotation with synchronized RotationInterstitial */
  const performRotation = useCallback(
    async (targetAngle: TargetAngle, launchAfter: GameEntry | null = null) => {
      if (hardware.motor.isRotating) return;
      setPendingGame(launchAfter);
      setRotationOverlay(true);

      await hardwareBridge.rotateTo(targetAngle);
      setOrientation(targetAngle === 90 ? 'portrait' : 'landscape');

      await new Promise((r) => window.setTimeout(r, 240));
      setRotationOverlay(false);
      setPendingGame(null);

      if (launchAfter) {
        enterInGame(launchAfter);
      }
    },
    [hardware.motor.isRotating, enterInGame]
  );

  const handleLaunchGame = useCallback(
    (game: GameEntry) => {
      soundEngine.playSelect();
      const targetAngle: TargetAngle = game.orientation === 'portrait' ? 90 : 0;
      const needsRotate = Math.abs(hardware.motor.currentAngle - targetAngle) > 2;

      if (needsRotate) {
        soundEngine.fadeOutBgm(450);
        void performRotation(targetAngle, game);
      } else {
        enterInGame(game);
      }
    },
    [hardware.motor.currentAngle, performRotation, enterInGame]
  );

  const handleExitGame = useCallback(() => {
    soundEngine.playBack();
    setView('games');
    setActiveGame(null);
    setLaunchState(null);
    soundEngine.fadeInBgm(650);

    if (!hardware.smartStay && orientation === 'portrait') {
      void performRotation(0, null);
    }
  }, [hardware.smartStay, orientation, performRotation]);

  // Automatically close In-Game overlay and resume music when RetroArch exits
  useEffect(() => {
    const unsub = hardwareBridge.onGameExit(() => {
      if (view === 'ingame') {
        handleExitGame();
      }
    });
    return unsub;
  }, [view, handleExitGame]);

  const handleRotateToggle = useCallback(() => {
    if (rotationOverlay || view === 'ingame') return;
    const nextAngle: TargetAngle = hardware.motor.targetAngle === 90 ? 0 : 90;
    void performRotation(nextAngle, null);
  }, [hardware.motor.targetAngle, performRotation, rotationOverlay, view]);

  const handleSelectTheme = useCallback((theme: ThemeId) => {
    soundEngine.playThemeSwitch();
    hardwareBridge.setTheme(theme);
  }, []);

  const handleCycleTheme = useCallback(() => {
    const idx = THEMES.findIndex((th) => th.id === hardware.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    handleSelectTheme(next.id);
  }, [hardware.theme, handleSelectTheme]);

  const handleToggleSmartStay = useCallback(() => {
    soundEngine.playSpinnerTick(1.2);
    hardwareBridge.setSmartStay(!hardware.smartStay);
  }, [hardware.smartStay]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  }, [muted]);

  const handleToggleBgm = useCallback(() => {
    soundEngine.playSpinnerTick(1.2);
    updateSettings({ bgmEnabled: !settings.bgmEnabled });
  }, [settings.bgmEnabled, updateSettings]);

  const handleCycleGameCore = useCallback(
    (game: GameEntry) => {
      const sys = SYSTEMS.find((s) => s.id === game.systemId);
      if (!sys || sys.availableCores.length <= 1) return;

      const currentCore = gameCoreOverrides[game.id] ?? game.core;
      const idx = sys.availableCores.indexOf(currentCore);
      const nextCore = sys.availableCores[(idx + 1) % sys.availableCores.length];

      soundEngine.playSpinnerTick(1.4);
      setGameCoreOverrides((prev) => {
        const updated = { ...prev, [game.id]: nextCore };
        try {
          window.localStorage.setItem(CORES_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore storage errors
        }
        return updated;
      });
      void patchGameCore(game.id, nextCore);
    },
    [gameCoreOverrides]
  );

  const handleOpenSettings = useCallback(() => {
    if (rotationOverlay || booting || view === 'ingame') return;
    soundEngine.playSelect();
    setSettingsOpen(true);
  }, [rotationOverlay, booting, view]);

  const handleReplayBoot = useCallback(() => {
    if (rotationOverlay) return;
    setSettingsOpen(false);
    setActiveGame(null);
    setView('systems');
    setBootRunId((id) => id + 1);
    setBooting(true);
  }, [rotationOverlay]);

  const handleBootComplete = useCallback(() => {
    setBooting(false);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    void refreshDiskGames();
  }, [refreshDiskGames]);

  const moveSystem = useCallback(
    (delta: number) => {
      soundEngine.playCarouselMove();
      setSystemIdx((prev) => (prev + delta + carouselSystems.length) % carouselSystems.length);
    },
    [carouselSystems.length]
  );

  const moveGame = useCallback(
    (delta: number, velocity = 1, fromSpinner = false) => {
      const len = activeSystem.games.length;
      if (len === 0) return;
      soundEngine.playSpinnerTick(velocity);
      setGameIdx((prev) => {
        const next = (prev + delta + len) % len;
        if (fromSpinner) {
          flashSpinnerHud(activeSystem.games[next].title);
        }
        return next;
      });
    },
    [activeSystem.games, flashSpinnerHud]
  );

  const openSelectedSystem = useCallback(
    (sys: SystemEntry) => {
      const idx = carouselSystems.findIndex((s) => s.id === sys.id);
      if (idx >= 0) setSystemIdx(idx);
      soundEngine.playSelect();
      if (sys.isSettingsPlatform) {
        setSettingsOpen(true);
        return;
      }
      setGameIdx(0);
      setView('games');
    },
    [carouselSystems]
  );

  // Unified Keyboard + Gamepad + Optical Spinner Input
  useArcadeInput({
    disabled: rotationOverlay || booting || settingsOpen,
    onLeft: () => {
      if (view === 'systems') moveSystem(-1);
    },
    onRight: () => {
      if (view === 'systems') moveSystem(1);
    },
    onUp: () => {
      if (view === 'systems' && orientation === 'portrait') moveSystem(-1);
      else if (view === 'games') moveGame(-1, 1);
    },
    onDown: () => {
      if (view === 'systems' && orientation === 'portrait') moveSystem(1);
      else if (view === 'games') moveGame(1, 1);
    },
    onSpinnerStep: (delta, velocity) => {
      if (view === 'systems') moveSystem(delta);
      else if (view === 'games') moveGame(delta, velocity, true);
    },
    onConfirm: () => {
      if (view === 'systems') openSelectedSystem(activeSystem);
      else if (view === 'games') {
        const g = activeSystem.games[gameIdx];
        if (g) handleLaunchGame(g);
      }
    },
    onBack: () => {
      if (view === 'ingame') handleExitGame();
      else if (view === 'games') {
        soundEngine.playBack();
        setView('systems');
      }
    },
    onRotate: handleRotateToggle,
    onCycleTheme: handleCycleTheme,
    onToggleSmartStay: handleToggleSmartStay,
    onToggleFullscreen: () => setPi5Fullscreen((f) => !f),
    onToggleMute: handleToggleMute,
    onToggleBgm: handleToggleBgm,
    onOpenSettings: handleOpenSettings,
    onCycleCore: () => {
      if (view === 'games') {
        const g = activeSystem.games[gameIdx];
        if (g) handleCycleGameCore(g);
      }
    },
    onToggleFavorite: () => {
      if (view === 'games') {
        const g = activeSystem.games[gameIdx];
        if (g) handleToggleFavorite(g);
      }
    },
    onReplayBoot: handleReplayBoot,
  });

  const ambientBg = `radial-gradient(circle at 50% 35%, ${activeSystem.accentColor}44 0%, ${activeSystem.secondaryColor}22 45%, transparent 78%)`;

  return (
    <CabinetSimulator
      hardware={hardware}
      orientation={orientation}
      simulatorEnabled={simulatorBezelEnabled}
      pi5Fullscreen={pi5Fullscreen}
      muted={muted}
      bgmEnabled={settings.bgmEnabled}
      uiScanlines={settings.uiScanlines}
      onToggleFullscreen={() => setPi5Fullscreen((f) => !f)}
      onRotateToggle={handleRotateToggle}
      onSelectTheme={handleSelectTheme}
      onToggleSmartStay={handleToggleSmartStay}
      onToggleMute={handleToggleMute}
      onToggleBgm={handleToggleBgm}
      onToggleP2={() => hardwareBridge.toggleP2Simulator()}
      onOpenSettings={handleOpenSettings}
      onReplayBoot={handleReplayBoot}
    >
      <div
        className={`spincade-shell${isDesktopFluid ? ' desktop-fluid' : ''}${isDesktopFluid && orientation === 'portrait' ? ' tate-pillarbox' : ''}`}
      >
        <div className="spincade-ambient-bg" style={{ background: ambientBg }} />
        <div className="spincade-grid-floor" />

        {view !== 'ingame' && (
          <TopStatusBar
            hardware={hardware}
            orientation={orientation}
            clientPlatform={clientPlatform}
            isCabinetMode={isCabinetMode}
            muted={muted}
            bgmEnabled={settings.bgmEnabled}
            breadcrumb={view === 'games' ? activeSystem.name.toUpperCase() : t('app.systemCarousel')}
          />
        )}

        <AnimatePresence mode="wait">
          {view === 'systems' && (
            <motion.div
              key={`systems-${orientation}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.03 }}
              transition={{ duration: 0.2 }}
              style={{ flex: 1, display: 'flex', minHeight: 0 }}
            >
              <SystemCarousel
                systems={carouselSystems}
                selectedIndex={systemIdx}
                orientation={orientation}
                desktopFluid={isDesktopFluid}
                onSelectIndex={(i) => {
                  soundEngine.playCarouselMove();
                  setSystemIdx(i);
                }}
                onOpenSystem={openSelectedSystem}
              />
            </motion.div>
          )}

          {view === 'games' && (
            <motion.div
              key={`games-${activeSystem.id}-${orientation}`}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              style={{ flex: 1, display: 'flex', minHeight: 0 }}
            >
              <GameListView
                system={activeSystem}
                selectedIndex={gameIdx}
                orientation={orientation}
                desktopFluid={isDesktopFluid}
                spinnerHudLetter={spinnerHudLetter}
                gameCoreOverrides={gameCoreOverrides}
                favoriteIds={favoriteIdSet}
                onSelectIndex={(i) => {
                  soundEngine.playSpinnerTick(1);
                  setGameIdx(i);
                }}
                onCycleCore={handleCycleGameCore}
                onToggleFavorite={handleToggleFavorite}
                onLaunchGame={handleLaunchGame}
                onBack={() => {
                  soundEngine.playBack();
                  setView('systems');
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {view !== 'ingame' && (
          <BottomControlHints
            view={view}
            orientation={orientation}
            themeName={currentThemeMeta.name}
          />
        )}

        {/* Dedicated Fixed Brand Footer Row (18px, never overlaps hints or UI) */}
        {view !== 'ingame' && <BrandFooter />}

        {view === 'ingame' && activeGame && (
          <InGameOverlay
            game={activeGame}
            effectiveCore={gameCoreOverrides[activeGame.id] ?? activeGame.core}
            videoShader={settings.videoShader}
            integerScaling={settings.integerScaling}
            orientation={orientation}
            smartStay={hardware.smartStay}
            launchState={launchState}
            onExit={handleExitGame}
          />
        )}

        <SettingsModal
          open={settingsOpen}
          orientation={orientation}
          desktopFluid={isDesktopFluid}
          clientPlatform={clientPlatform}
          isCabinetMode={isCabinetMode}
          activeTheme={hardware.theme}
          smartStay={hardware.smartStay}
          p1Connected={hardware.p1Connected}
          p2Db15Connected={hardware.p2Db15Connected}
          settings={settings}
          onClose={handleCloseSettings}
          onSelectTheme={handleSelectTheme}
          onToggleSmartStay={handleToggleSmartStay}
          onRotateToggle={handleRotateToggle}
          onUpdateSettings={updateSettings}
          onCatalogRefresh={refreshDiskGames}
        />

        <RotationInterstitial
          visible={rotationOverlay}
          crtFlash={crtFlash}
          motor={hardware.motor}
          pendingGame={pendingGame}
          isCabinetMode={isCabinetMode}
        />

        <BootSequence
          key={bootRunId}
          visible={booting}
          orientation={orientation}
          clientPlatform={clientPlatform}
          isCabinetMode={isCabinetMode}
          onComplete={handleBootComplete}
        />
      </div>
    </CabinetSimulator>
  );
};

export default App;
