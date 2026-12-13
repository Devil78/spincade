import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { soundEngine } from './audio/soundEngine';
import { BootSequence } from './components/BootSequence';
import { BottomControlHints } from './components/BottomControlHints';
import { BrandFooter } from './components/BrandFooter';
import { CabinetSimulator } from './components/CabinetSimulator';
import { GameListView } from './components/GameListView';
import { InGameOverlay } from './components/InGameOverlay';
import { OnScreenKeyboard } from './components/OnScreenKeyboard';
import { PowerMenuModal, ScreensaverVideoItem, StandbyOverlay } from './components/PowerMenuModal';
import { RotationInterstitial } from './components/RotationInterstitial';
import { SettingsModal } from './components/SettingsModal';
import { SystemCarousel } from './components/SystemCarousel';
import { ThemeBackgroundCanvas } from './components/ThemeBackgroundCanvas';
import { TopStatusBar } from './components/TopStatusBar';
import { SYSTEMS, THEMES } from './data/catalog';
import { notifySettingsChanged, useArcadeInput } from './hooks/useArcadeInput';
import { useI18n } from './i18n/useI18n';
import {
  fetchDiskGames,
  launchGameInRetroArch,
  patchGameCore,
} from './services/apiClient';
import { hardwareBridge } from './services/hardwareBridge';
import {
  AppSettings,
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
  showEmptySystems: false,
  cabinetSimulatorEnabled: false,
  videoShader: 'crt-light',
  integerScaling: true,
  uiScanlines: true,
  c64JumpUp: true,
  spinnerSensitivity: 60,
  preferredArtwork: 'boxart',
  videoPreviewEnabled: true,
  showWheelLogo: true,
  showBoxartOverlay: true,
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
  const [launchState, setLaunchState] = useState<RetroArchLaunchState | null>(null);

  const [pi5Fullscreen, setPi5Fullscreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [powerMenuOpen, setPowerMenuOpen] = useState(false);
  const [standbyActive, setStandbyActive] = useState(false);
  const [powerHoldProgress, setPowerHoldProgress] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOskOpen, setSearchOskOpen] = useState(false);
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
    const games = await fetchDiskGames();
    setDiskGames(games);
  }, []);

  // Load real ROMs & scraped artwork from backend catalog on startup
  useEffect(() => {
    void refreshDiskGames();
  }, [refreshDiskGames]);

  // Populate each system strictly with real disk ROMs (playable: true) + scraped artwork/video
  const mergedSystems = useMemo<SystemEntry[]>(() => {
    const bySystem = new Map<string, GameEntry[]>();
    for (const g of diskGames) {
      const list = bySystem.get(g.systemId);
      if (list) list.push(g);
      else bySystem.set(g.systemId, [g]);
    }
    return SYSTEMS.map((sys) => {
      const list = (bySystem.get(sys.id) ?? []).slice();
      list.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
      );
      return {
        ...sys,
        games: list,
      };
    });
  }, [diskGames]);

  const screensaverVideos = useMemo<ScreensaverVideoItem[]>(() => {
    const list: ScreensaverVideoItem[] = [];
    for (const sys of mergedSystems) {
      if (sys.isSettingsPlatform) continue;
      for (const g of sys.games) {
        if (g.videoUrl) {
          list.push({ game: g, systemName: sys.name });
        }
      }
    }
    return list;
  }, [mergedSystems]);

  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  // Dynamic ES-DE-style Custom Collections prepended before populated systems
  const carouselSystems = useMemo<SystemEntry[]>(() => {
    const visibleSystems = settings.showEmptySystems
      ? mergedSystems
      : mergedSystems.filter((sys) => sys.isSettingsPlatform || sys.games.length > 0);

    if (!settings.showCustomCollections) return visibleSystems;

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
    const topRatedGames = allGames
      .filter((g) => g.rating >= 5)
      .sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
      );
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
        id: 'collection-top-rated',
        name: t('collections.topRatedName'),
        shortName: 'TOP 5★',
        manufacturer: 'SpinCade Collection',
        year: 2026,
        tagline: t('collections.topRatedTagline'),
        accentColor: '#fbbf24',
        secondaryColor: '#ef4444',
        coreDefault: 'auto',
        availableCores: [],
        isCollection: true,
        emptyHint: t('collections.topRatedEmpty'),
        games: topRatedGames,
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

    return [...collections, ...visibleSystems];
  }, [mergedSystems, settings.showCustomCollections, settings.showEmptySystems, favoriteIds, recentIds, t]);

  const activeSystem: SystemEntry = carouselSystems[systemIdx] ?? carouselSystems[0];
  const currentThemeMeta = THEMES.find((tMeta) => tMeta.id === hardware.theme) ?? THEMES[0];

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeSystem.games;
    return activeSystem.games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.developer.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q)
    );
  }, [activeSystem.games, searchQuery]);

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

  // Keep systemIdx & gameIdx within bounds when collections, filters, or disk games change
  useEffect(() => {
    if (carouselSystems.length > 0 && systemIdx >= carouselSystems.length) {
      setSystemIdx(0);
    }
  }, [carouselSystems.length, systemIdx]);

  useEffect(() => {
    if (filteredGames.length > 0 && gameIdx >= filteredGames.length) {
      setGameIdx(0);
    }
  }, [filteredGames.length, gameIdx]);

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

  const flashSpinnerHud = useCallback((titleOrLetter: string, rawLetter = false) => {
    const letter = rawLetter
      ? titleOrLetter
      : (() => {
          const ch = titleOrLetter.trim().charAt(0).toUpperCase();
          return /[A-Z]/.test(ch) ? ch : '#';
        })();
    setSpinnerHudLetter(letter);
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
        void launchGameInRetroArch(game.id, selectedCore, settings.videoShader).then((res) => {
          if (res.launched) {
            setLaunchState({
              status: 'launched',
              core: res.core ?? selectedCore,
              pid: res.pid,
              message: res.message,
            });
          } else {
            soundEngine.fadeInBgm(450);
            setLaunchState({
              status: 'error',
              core: res.core ?? selectedCore,
              message: res.message ?? t('ingame.launchFailedDefault'),
            });
          }
        });
      } else {
        setLaunchState(null);
      }
    },
    [gameCoreOverrides, recordRecentGame, triggerCrtFlash, settings.videoShader, t]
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
      soundEngine.setVideoDucking(false);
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

    // Force WebView2 / GPU compositor repaint after fullscreen Direct3D/Vulkan game exit
    try {
      document.body.style.transform = 'translateZ(0)';
      window.requestAnimationFrame(() => {
        document.body.style.transform = '';
        window.dispatchEvent(new Event('resize'));
      });
    } catch {
      // ignore
    }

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

  // Fallback HTTP status check + window focus recovery (prevents stuck black screen if WS event is missed)
  useEffect(() => {
    if (view !== 'ingame' || launchState?.status !== 'launched') return;
    let cancelled = false;

    const checkRunning = async () => {
      try {
        const res = await fetch('/api/v1/retroarch/status', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { running?: boolean };
        if (data.running === false && !cancelled) {
          handleExitGame();
        }
      } catch {
        // ignore transient network errors
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkRunning();
      }
    };

    const timer = window.setInterval(() => {
      void checkRunning();
    }, 1500);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [view, launchState?.status, handleExitGame]);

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

  const handleOpenPowerMenu = useCallback(() => {
    if (rotationOverlay || booting || view === 'ingame') return;
    soundEngine.playSelect();
    setPowerHoldProgress(null);
    setPowerMenuOpen(true);
  }, [rotationOverlay, booting, view]);

  const handleEnterStandby = useCallback(() => {
    setPowerMenuOpen(false);
    setPowerHoldProgress(null);
    soundEngine.fadeOutBgm(350);
    setStandbyActive(true);
  }, []);

  // Auto-Screensaver (Attract-Mode) after inactivity (default: 3 minutes = 180s)
  const lastActivityRef = useRef<number>(Date.now());
  const [screensaverConfigRev, setScreensaverConfigRev] = useState(0);

  useEffect(() => {
    const onChanged = () => setScreensaverConfigRev((r) => r + 1);
    window.addEventListener('spincade:screensaver-timeout-changed', onChanged);
    return () => window.removeEventListener('spincade:screensaver-timeout-changed', onChanged);
  }, []);

  // Desktop F11 shortcut for borderless fullscreen toggle
  useEffect(() => {
    const onF11 = (e: KeyboardEvent) => {
      if (e.key !== 'F11') return;
      const pyApi = (window as unknown as { pywebview?: { api?: { toggle_fullscreen?: () => Promise<boolean> } } }).pywebview?.api;
      if (pyApi?.toggle_fullscreen) {
        e.preventDefault();
        void pyApi.toggle_fullscreen().then((isFs) => {
          try {
            window.localStorage.setItem('spincade_desktop_fullscreen', isFs ? '1' : '0');
          } catch {
            // ignore
          }
        });
      }
    };
    window.addEventListener('keydown', onF11);
    return () => window.removeEventListener('keydown', onF11);
  }, []);

  useEffect(() => {
    lastActivityRef.current = Date.now();
  }, [view, systemIdx, gameIdx, searchQuery, settingsOpen, powerMenuOpen, searchOskOpen, standbyActive]);

  useEffect(() => {
    const isBlocked =
      booting ||
      view === 'ingame' ||
      settingsOpen ||
      powerMenuOpen ||
      searchOskOpen ||
      standbyActive ||
      Boolean(rotationOverlay);

    if (isBlocked) return;

    let timeoutSec = 180;
    try {
      const saved = window.localStorage.getItem('spincade_screensaver_timeout_sec');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) timeoutSec = parsed;
      }
    } catch {
      // ignore storage errors
    }
    if (timeoutSec <= 0) return;

    const timeoutMs = timeoutSec * 1000;
    lastActivityRef.current = Date.now();

    let lastMouseMark = 0;
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    const markMouse = () => {
      const now = Date.now();
      if (now - lastMouseMark > 500) {
        lastMouseMark = now;
        lastActivityRef.current = now;
      }
    };

    window.addEventListener('keydown', markActivity, true);
    window.addEventListener('pointerdown', markActivity, true);
    window.addEventListener('wheel', markActivity, true);
    window.addEventListener('mousemove', markMouse, { passive: true });

    const intervalId = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        handleEnterStandby();
      }
    }, 1000);

    return () => {
      window.removeEventListener('keydown', markActivity, true);
      window.removeEventListener('pointerdown', markActivity, true);
      window.removeEventListener('wheel', markActivity, true);
      window.removeEventListener('mousemove', markMouse);
      window.clearInterval(intervalId);
    };
  }, [booting, view, settingsOpen, powerMenuOpen, searchOskOpen, standbyActive, rotationOverlay, handleEnterStandby, screensaverConfigRev]);

  const handleClearSearch = useCallback(() => {
    soundEngine.playBack();
    setSearchQuery('');
    setGameIdx(0);
  }, []);

  const handleReplayBoot = useCallback(() => {
    if (rotationOverlay) return;
    setSettingsOpen(false);
    setPowerMenuOpen(false);
    setStandbyActive(false);
    setSearchOskOpen(false);
    setSearchQuery('');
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
      const len = filteredGames.length;
      if (len === 0) return;

      let effectiveDelta = delta;
      if (fromSpinner && len > 80) {
        const step = velocity >= 2.6 ? 25 : velocity >= 1.2 ? 5 : 1;
        effectiveDelta = Math.sign(delta) * step;
      }

      soundEngine.playSpinnerTick(velocity);
      setGameIdx((prev) => {
        const next = ((prev + effectiveDelta) % len + len) % len;
        if (fromSpinner) {
          flashSpinnerHud(filteredGames[next].title);
        }
        return next;
      });
    },
    [filteredGames, flashSpinnerHud]
  );

  const jumpGameByLetter = useCallback(
    (dir: -1 | 1) => {
      const len = filteredGames.length;
      if (len === 0) return;

      const getBucket = (title: string): string => {
        const ch = title.trim().charAt(0).toUpperCase();
        return /[A-Z]/.test(ch) ? ch : '#';
      };

      const buckets: { letter: string; firstIndex: number }[] = [];
      for (let i = 0; i < len; i++) {
        const letter = getBucket(filteredGames[i].title);
        if (buckets.length === 0 || buckets[buckets.length - 1].letter !== letter) {
          buckets.push({ letter, firstIndex: i });
        }
      }
      if (buckets.length === 0) return;

      const currGame = filteredGames[gameIdx] ?? filteredGames[0];
      const currLetter = getBucket(currGame.title);
      const currBucketIdx = Math.max(
        0,
        buckets.findIndex((b) => b.letter === currLetter)
      );
      const nextBucket = buckets[(currBucketIdx + dir + buckets.length) % buckets.length];

      soundEngine.playSpinnerTick(1.4);
      setGameIdx(nextBucket.firstIndex);
      flashSpinnerHud(nextBucket.letter, true);
    },
    [filteredGames, gameIdx, flashSpinnerHud]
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
      setSearchQuery('');
      setSearchOskOpen(false);
      setGameIdx(0);
      setView('games');
    },
    [carouselSystems]
  );

  const powerHoldAllowed =
    (view === 'systems' || view === 'games') &&
    !rotationOverlay &&
    !booting &&
    !settingsOpen &&
    !powerMenuOpen &&
    !standbyActive &&
    !searchOskOpen;

  // Unified Keyboard + Gamepad + Optical Spinner Input
  useArcadeInput({
    disabled:
      rotationOverlay ||
      booting ||
      settingsOpen ||
      powerMenuOpen ||
      standbyActive ||
      searchOskOpen,
    powerHoldEnabled: powerHoldAllowed,
    onPowerHoldProgress: setPowerHoldProgress,
    onPowerHoldTrigger: handleOpenPowerMenu,
    onLeft: () => {
      if (view === 'systems') moveSystem(-1);
      else if (view === 'games') jumpGameByLetter(-1);
    },
    onRight: () => {
      if (view === 'systems') moveSystem(1);
      else if (view === 'games') jumpGameByLetter(1);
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
        const g = filteredGames[gameIdx];
        if (g) handleLaunchGame(g);
      }
    },
    onBack: () => {
      if (view === 'ingame') handleExitGame();
      else if (view === 'games') {
        if (searchQuery.trim().length > 0) {
          handleClearSearch();
        } else {
          soundEngine.playBack();
          setView('systems');
        }
      }
    },
    onSearch: () => {
      if (view === 'games') {
        soundEngine.playSelect();
        setSearchOskOpen(true);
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
        const g = filteredGames[gameIdx];
        if (g) handleCycleGameCore(g);
      }
    },
    onToggleFavorite: () => {
      if (view === 'games') {
        const g = filteredGames[gameIdx];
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
        <ThemeBackgroundCanvas theme={hardware.theme} paused={view === 'ingame' || standbyActive} />

        {view !== 'ingame' && (
          <TopStatusBar
            hardware={hardware}
            orientation={orientation}
            clientPlatform={clientPlatform}
            isCabinetMode={isCabinetMode}
            muted={muted}
            bgmEnabled={settings.bgmEnabled}
            breadcrumb={view === 'games' ? activeSystem.name.toUpperCase() : t('app.systemCarousel')}
            showCabinetSimToggle={simulatorBezelEnabled && pi5Fullscreen}
            onToggleCabinetSim={() => setPi5Fullscreen((f) => !f)}
            onOpenPowerMenu={handleOpenPowerMenu}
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
                isCabinetMode={clientPlatform === 'retrolab_pi5'}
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
                games={filteredGames}
                totalGamesCount={activeSystem.games.length}
                searchQuery={searchQuery}
                selectedIndex={gameIdx}
                orientation={orientation}
                desktopFluid={isDesktopFluid}
                preferredArtwork={settings.preferredArtwork}
                videoPreviewEnabled={settings.videoPreviewEnabled}
                showWheelLogo={settings.showWheelLogo}
                showBoxartOverlay={settings.showBoxartOverlay}
                videoSuspended={
                  settingsOpen ||
                  rotationOverlay ||
                  booting ||
                  powerMenuOpen ||
                  standbyActive ||
                  searchOskOpen
                }
                muted={muted}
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
                onOpenSearch={() => {
                  soundEngine.playSelect();
                  setSearchOskOpen(true);
                }}
                onClearSearch={handleClearSearch}
                onBack={() => {
                  if (searchQuery.trim().length > 0) {
                    handleClearSearch();
                  } else {
                    soundEngine.playBack();
                    setView('systems');
                  }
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
            isCabinetMode={isCabinetMode}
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
          onOpenPowerMenu={handleOpenPowerMenu}
        />

        {/* 3.0s Hold Progress Pill for Quick Power Menu */}
        <AnimatePresence>
          {powerHoldProgress !== null && (
            <motion.div
              key="power-hold-pill"
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ duration: 0.14 }}
              style={{
                position: 'absolute',
                left: '50%',
                bottom: 54,
                transform: 'translateX(-50%)',
                zIndex: 70,
                minWidth: 260,
                maxWidth: '90%',
                padding: '9px 14px',
                borderRadius: 999,
                background: 'var(--bg-panel-strong)',
                border: '1.5px solid var(--accent-primary)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.72), var(--glow-primary)',
                backdropFilter: 'blur(12px)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                pointerEvents: 'none',
              }}
            >
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 9.5,
                  fontWeight: 900,
                  letterSpacing: '0.09em',
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{t('power.holdPill')}</span>
                <span style={{ color: 'var(--accent-primary)' }}>
                  {Math.round(powerHoldProgress * 100)}%
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 4,
                  borderRadius: 999,
                  background: 'var(--border-subtle)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.round(powerHoldProgress * 100)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: 'var(--accent-primary)',
                    boxShadow: 'var(--glow-primary)',
                    transition: 'width 0.04s linear',
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Game Search On-Screen Keyboard */}
        <OnScreenKeyboard
          open={searchOskOpen}
          title={t('game.searchTitle', { name: activeSystem.name })}
          initialValue={searchQuery}
          onConfirm={(val) => {
            setSearchQuery(val.trim());
            setGameIdx(0);
            setSearchOskOpen(false);
          }}
          onCancel={() => setSearchOskOpen(false)}
        />

        {/* Quick Power Menu Modal */}
        <PowerMenuModal
          open={powerMenuOpen}
          clientPlatform={clientPlatform}
          orientation={orientation}
          onClose={() => setPowerMenuOpen(false)}
          onEnterStandby={handleEnterStandby}
        />

        {/* Standby / Attract-Mode Video Screensaver Overlay */}
        <StandbyOverlay
          active={standbyActive}
          clientPlatform={clientPlatform}
          videoGames={screensaverVideos}
          muted={muted}
          onWake={() => setStandbyActive(false)}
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
