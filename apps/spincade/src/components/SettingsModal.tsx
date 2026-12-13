import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  Film,
  Gamepad2,
  Globe,
  HardDrive,
  Image as ImageIcon,
  ImageDown,
  KeyRound,
  Keyboard,
  Layers,
  Monitor,
  Music,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { SYSTEMS, THEMES } from '../data/catalog';
import {
  formatGamepadAxisLabel,
  formatGamepadButtonLabel,
  formatKeyLabel,
  loadInputMapping,
  resetInputMapping,
  saveInputMapping,
  useArcadeInput,
} from '../hooks/useArcadeInput';
import { LANGUAGES, useI18n } from '../i18n/useI18n';
import {
  checkForUpdates,
  fetchDiagnostics,
  fetchScraperCredentials,
  fetchThemeStore,
  installStoreTheme,
  saveScraperCredentials,
  startRealScraper,
  triggerRomScan,
} from '../services/apiClient';
import { hardwareBridge } from '../services/hardwareBridge';
import {
  AppSettings,
  BiosDiagnosticItem,
  GamepadBinding,
  InputActionId,
  InputMappingProfile,
  Orientation,
  RomsetSummary,
  ScraperCredentials,
  ScrapeProgressEvent,
  StoreThemeItem,
  ThemeId,
  UpdateCheckResult,
  VideoShaderId,
} from '../types';
import { APP_VERSION } from './BrandFooter';
import { OnScreenKeyboard } from './OnScreenKeyboard';
import {
  ClientPlatform,
  getPlatformDisplayName,
  IS_CABINET_BUILD_ENABLED,
} from '../utils/platform';

interface TabErrorBoundaryProps {
  tabKey: string;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class SettingsTabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Errore inatteso nel rendering della sezione.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[SpinCade Settings] Tab render error:', error);
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps) {
    if (prevProps.tabKey !== this.props.tabKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '16px 14px',
            borderRadius: 12,
            background: 'rgba(239,68,68,0.12)',
            border: '1px solid rgba(239,68,68,0.45)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            textAlign: 'center',
          }}
        >
          <ShieldAlert size={22} style={{ color: '#f87171' }} />
          <div className="font-display" style={{ fontSize: 13, fontWeight: 800, color: '#fca5a5' }}>
            Impossibile visualizzare questa sezione
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: 'var(--text-secondary)', maxWidth: 420 }}>
            {this.state.errorMessage}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            style={{
              marginTop: 4,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid var(--accent-primary)',
              background: 'var(--accent-primary)',
              color: 'var(--text-on-accent)',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 10,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Riprova
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

type SettingsTabId =
  | 'general'
  | 'hardware'
  | 'controller'
  | 'themes'
  | 'audio'
  | 'video'
  | 'diagnostics'
  | 'updates';

type FocusZone = 'sidebar' | 'content';

const ALL_TABS: { id: SettingsTabId; icon: React.FC<{ size?: number }> }[] = [
  { id: 'general', icon: Globe },
  { id: 'hardware', icon: Cpu },
  { id: 'controller', icon: Gamepad2 },
  { id: 'themes', icon: Palette },
  { id: 'audio', icon: Music },
  { id: 'video', icon: Monitor },
  { id: 'diagnostics', icon: HardDrive },
  { id: 'updates', icon: RefreshCw },
];

const TABS = IS_CABINET_BUILD_ENABLED
  ? ALL_TABS
  : ALL_TABS.filter((tab) => tab.id !== 'hardware');

const SHADERS: { id: VideoShaderId; labelKey: string }[] = [
  { id: 'none', labelKey: 'settings.video.shaderNone' },
  { id: 'crt-light', labelKey: 'settings.video.shaderCrtLight' },
  { id: 'zfast-crt', labelKey: 'settings.video.shaderZfast' },
  { id: 'lcd-grid', labelKey: 'settings.video.shaderLcd' },
];

const WIZARD_STEPS: { id: InputActionId; label: string; symbol: string }[] = [
  { id: 'up', label: 'UP', symbol: '▲' },
  { id: 'down', label: 'DOWN', symbol: '▼' },
  { id: 'left', label: 'LEFT', symbol: '◄' },
  { id: 'right', label: 'RIGHT', symbol: '►' },
  { id: 'confirm', label: 'CONFIRM (A)', symbol: 'A' },
  { id: 'back', label: 'BACK (B)', symbol: 'B' },
  { id: 'core', label: 'CORE (X)', symbol: 'X' },
  { id: 'rotate', label: 'ROTATE (R1)', symbol: 'R1' },
  { id: 'start', label: 'START', symbol: 'ST' },
  { id: 'select', label: 'SELECT / HOTKEY (COIN)', symbol: 'HK' },
];

interface LiveGamepadInfo {
  index: number;
  id: string;
  buttons: number;
  axes: number;
}

interface LiveInputEvent {
  source: 'KEY' | 'GAMEPAD';
  label: string;
  seq: number;
}

interface SettingsModalProps {
  open: boolean;
  orientation: Orientation;
  desktopFluid?: boolean;
  clientPlatform: ClientPlatform;
  isCabinetMode: boolean;
  activeTheme: ThemeId;
  smartStay: boolean;
  p1Connected?: boolean;
  p2Db15Connected?: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onToggleSmartStay: () => void;
  onRotateToggle: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onCatalogRefresh?: () => void;
  onOpenPowerMenu?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  orientation,
  desktopFluid = false,
  clientPlatform,
  isCabinetMode,
  activeTheme,
  smartStay,
  p1Connected = true,
  p2Db15Connected = false,
  settings,
  onClose,
  onSelectTheme,
  onToggleSmartStay,
  onRotateToggle,
  onUpdateSettings,
  onCatalogRefresh,
  onOpenPowerMenu,
}) => {
  const { lang, setLang, t } = useI18n();
  const isPortrait = orientation === 'portrait';
  const [winWidth, setWinWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isWideDesktop = desktopFluid && !isPortrait && winWidth > 1000;
  const hasSimToggle = IS_CABINET_BUILD_ENABLED && clientPlatform !== 'retrolab_pi5';
  const hwSimIdx = hasSimToggle ? 0 : -1;
  const hwSmartStayIdx = hasSimToggle ? 1 : 0;
  const hwRotateIdx = hasSimToggle ? 2 : 1;

  // 2-Zone Arcade Focus State
  const [focusZone, setFocusZone] = useState<FocusZone>('sidebar');
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);

  // Refs for automatic smooth scrollIntoView
  const tabRefs = useRef<Map<number, HTMLElement>>(new Map());
  const itemRefs = useRef<Map<number, HTMLElement>>(new Map());

  const registerItemRef = useCallback((idx: number) => {
    return (el: HTMLElement | null) => {
      if (el) itemRefs.current.set(idx, el);
      else itemRefs.current.delete(idx);
    };
  }, []);

  // Theme Store state
  const [storeThemes, setStoreThemes] = useState<StoreThemeItem[]>([]);
  const [storeLoaded, setStoreLoaded] = useState(false);
  const [storeOffline, setStoreOffline] = useState(false);
  const [installingIds, setInstallingIds] = useState<Record<string, boolean>>({});
  const [installedIds, setInstalledIds] = useState<Record<string, boolean>>({});

  // Diagnostics state
  const [biosList, setBiosList] = useState<BiosDiagnosticItem[]>([]);
  const [romset, setRomset] = useState<RomsetSummary | null>(null);
  const [scanTargetSystem, setScanTargetSystem] = useState<string>('all');
  const scanSystemOptions = React.useMemo(
    () => [
      { id: 'all', name: t('settings.diagnostics.allSystems') },
      ...SYSTEMS.filter((s) => !s.isSettingsPlatform && !s.isCollection).map((s) => ({
        id: s.id,
        name: s.name,
      })),
    ],
    [t]
  );
  const [diagLoaded, setDiagLoaded] = useState(false);
  const [diagOffline, setDiagOffline] = useState(false);
  const [scanningDiag, setScanningDiag] = useState(false);

  // Live Artwork Scraper state
  const [scrapeProgress, setScrapeProgress] = useState<ScrapeProgressEvent | null>(null);
  const [scraperStarting, setScraperStarting] = useState(false);
  const [scraperError, setScraperError] = useState<string | null>(null);
  const [fullScanning, setFullScanning] = useState(false);
  const [lastUpdatedSystem, setLastUpdatedSystem] = useState<string | null>(null);

  // Scraper Credentials + On-Screen Keyboard state
  type OskFieldId = 'screenscraper_user' | 'screenscraper_pass' | 'thegamesdb_api_key';
  const [scraperCreds, setScraperCreds] = useState<ScraperCredentials>({
    screenscraper_user: '',
    screenscraper_pass: '',
    thegamesdb_api_key: '',
  });
  const [oskField, setOskField] = useState<OskFieldId | null>(null);
  const [credToast, setCredToast] = useState<string | null>(null);
  const credToastTimer = useRef<number | null>(null);

  const showCredToast = useCallback((msg: string) => {
    setCredToast(msg);
    if (credToastTimer.current !== null) {
      window.clearTimeout(credToastTimer.current);
    }
    credToastTimer.current = window.setTimeout(() => {
      setCredToast(null);
      credToastTimer.current = null;
    }, 2600);
  }, []);

  const handleConfirmOsk = useCallback(
    async (val: string) => {
      if (!oskField) return;
      const next: ScraperCredentials = {
        ...scraperCreds,
        [oskField]: val.trim(),
      };
      setScraperCreds(next);
      setOskField(null);
      await saveScraperCredentials(next);
      soundEngine.playMotorLock();
      showCredToast(t('settings.diagnostics.credSavedToast'));
    },
    [oskField, scraperCreds, showCredToast, t]
  );

  const isScanBusy =
    fullScanning || scanningDiag || scraperStarting || scrapeProgress?.status === 'running';

  // Updates state
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateLoaded, setUpdateLoaded] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);

  // Controller & Input state
  const [mapping, setMapping] = useState<InputMappingProfile>(() => loadInputMapping());
  const [connectedPads, setConnectedPads] = useState<LiveGamepadInfo[]>([]);
  const [liveInput, setLiveInput] = useState<LiveInputEvent | null>(null);
  const [controllerBanner, setControllerBanner] = useState<string | null>(null);

  // Remapping Wizard state
  const [wizardActive, setWizardActive] = useState(false);
  const [wizardStepIdx, setWizardStepIdx] = useState(0);
  const [wizardDraft, setWizardDraft] = useState<InputMappingProfile>(() => loadInputMapping());
  const [wizardCapturedText, setWizardCapturedText] = useState<string | null>(null);

  const activeTab = TABS[activeTabIdx].id;
  const activeThemeMeta = THEMES.find((th) => th.id === activeTheme) ?? THEMES[0];

  const showControllerBanner = useCallback((msg: string) => {
    setControllerBanner(msg);
    window.setTimeout(() => {
      setControllerBanner((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Reset modal navigation cleanly when opened
  useEffect(() => {
    if (open) {
      setFocusZone('sidebar');
      setItemIdx(0);
      setWizardActive(false);
      setWizardCapturedText(null);
      setOskField(null);
      setMapping(loadInputMapping());
    } else {
      setOskField(null);
    }
  }, [open]);

  // Clear item refs when switching tabs
  useEffect(() => {
    itemRefs.current.clear();
  }, [activeTab]);

  // Auto scrollIntoView on focused sidebar tab or content item
  useEffect(() => {
    if (!open || wizardActive || oskField !== null) return;
    const raf = window.requestAnimationFrame(() => {
      const target =
        focusZone === 'sidebar'
          ? tabRefs.current.get(activeTabIdx)
          : itemRefs.current.get(itemIdx);
      if (target) {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, wizardActive, oskField, focusZone, activeTabIdx, itemIdx]);

  const runDiagnostics = useCallback(async (withRomScan = false) => {
    setScanningDiag(true);
    try {
      const minDelay = new Promise((r) => window.setTimeout(r, 420));
      if (withRomScan) {
        const target = scanTargetSystem === 'all' ? undefined : scanTargetSystem;
        await triggerRomScan(target, Boolean(target));
        onCatalogRefresh?.();
      }
      const [res] = await Promise.all([fetchDiagnostics(), minDelay]);
      setBiosList(Array.isArray(res?.bios) ? res.bios : []);
      setRomset(res?.romset ?? null);
      setDiagOffline(Boolean(res?.offline));
    } finally {
      setDiagLoaded(true);
      setScanningDiag(false);
    }
  }, [onCatalogRefresh, scanTargetSystem]);

  // Listen for live WebSocket scrape_progress events from RetroLab Backend
  useEffect(() => {
    const unsub = hardwareBridge.onScrapeProgress((evt) => {
      setScrapeProgress(evt);
      setScraperStarting(false);
      setScraperError(null);
      if (evt.systemCompleted) {
        setLastUpdatedSystem(evt.systemCompleted);
      }
      if (evt.status === 'completed') {
        soundEngine.playMotorLock();
      }
      if (evt.systemCompleted || evt.status === 'completed') {
        onCatalogRefresh?.();
      }
    });
    return unsub;
  }, [onCatalogRefresh]);

  const handleStartScraper = useCallback(
    async (bypassFullScan = false) => {
      if ((!bypassFullScan && isScanBusy) || scraperStarting || scrapeProgress?.status === 'running') {
        return;
      }
      soundEngine.playSelect();
      setScraperStarting(true);
      setScraperError(null);
      setLastUpdatedSystem(null);
      setScrapeProgress({
        percent: 0,
        currentGame: t('settings.diagnostics.scraperConnecting'),
        status: 'running',
        foundBoxarts: 0,
      });
      try {
        const ok = await startRealScraper();
        if (!ok) {
          setScrapeProgress(null);
          setScraperError(t('settings.diagnostics.scraperBackendOffline'));
        }
      } finally {
        setScraperStarting(false);
      }
    },
    [isScanBusy, scraperStarting, scrapeProgress?.status, t]
  );

  /** 1-Click Full Scan: 1) Disk ROMs (ES-DE + data/roms) -> 2) BIOS & Integrity -> 3) Real Boxart/Metadata Scraper */
  const handleFullScanAll = useCallback(async () => {
    if (isScanBusy) return;
    soundEngine.playSelect();
    setFullScanning(true);
    try {
      await runDiagnostics(true);
      await handleStartScraper(true);
    } finally {
      setFullScanning(false);
    }
  }, [isScanBusy, runDiagnostics, handleStartScraper]);

  const runUpdateCheck = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateReady(false);
    try {
      const minDelay = new Promise((r) => window.setTimeout(r, 550));
      const [res] = await Promise.all([checkForUpdates(), minDelay]);
      setUpdateResult(res?.result ?? null);
    } finally {
      setUpdateLoaded(true);
      setCheckingUpdate(false);
    }
  }, []);

  // Load async tab data when opening or switching tabs
  useEffect(() => {
    if (!open) return;
    if (activeTab === 'themes' && !storeLoaded) {
      fetchThemeStore().then(({ items, offline }) => {
        setStoreThemes(Array.isArray(items) ? items : []);
        setStoreOffline(Boolean(offline));
        setStoreLoaded(true);
      });
    } else if (activeTab === 'diagnostics') {
      if (!diagLoaded && !scanningDiag) {
        void runDiagnostics();
      }
      void fetchScraperCredentials().then((creds) => {
        setScraperCreds(creds);
      });
    } else if (activeTab === 'updates' && !updateLoaded && !checkingUpdate) {
      void runUpdateCheck();
    }
  }, [
    open,
    activeTab,
    storeLoaded,
    diagLoaded,
    scanningDiag,
    updateLoaded,
    checkingUpdate,
    runDiagnostics,
    runUpdateCheck,
  ]);

  // Poll connected gamepads when Controller tab is open
  useEffect(() => {
    if (!open || activeTab !== 'controller') return;

    const refreshPads = () => {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const list: LiveGamepadInfo[] = [];
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected) {
          list.push({
            index: p.index,
            id: p.id,
            buttons: p.buttons.length,
            axes: p.axes.length,
          });
        }
      }
      setConnectedPads((prev) => {
        if (
          prev.length === list.length &&
          prev.every(
            (item, idx) =>
              item.index === list[idx].index &&
              item.id === list[idx].id &&
              item.buttons === list[idx].buttons
          )
        ) {
          return prev;
        }
        return list;
      });
    };

    refreshPads();
    const timer = window.setInterval(refreshPads, 500);
    window.addEventListener('gamepadconnected', refreshPads);
    window.addEventListener('gamepaddisconnected', refreshPads);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('gamepadconnected', refreshPads);
      window.removeEventListener('gamepaddisconnected', refreshPads);
    };
  }, [open, activeTab]);

  // Live Input Tester (Keyboard + Gamepad) when Controller tab is active and wizard is NOT running
  useEffect(() => {
    if (!open || activeTab !== 'controller' || wizardActive) return;

    let seqCounter = 1;
    const onKey = (e: KeyboardEvent) => {
      seqCounter += 1;
      setLiveInput({
        source: 'KEY',
        label: `KEY • ${e.key === ' ' ? 'Space' : e.key}`,
        seq: seqCounter,
      });
    };

    window.addEventListener('keydown', onKey, true);

    let rafId = 0;
    const prevPressed: Record<string, boolean> = {};

    const pollTester = () => {
      if (navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (!p || !p.connected) continue;
          for (let b = 0; b < p.buttons.length; b++) {
            const k = `p${p.index}-b${b}`;
            const pressed = Boolean(p.buttons[b]?.pressed);
            if (pressed && !prevPressed[k]) {
              seqCounter += 1;
              setLiveInput({
                source: 'GAMEPAD',
                label: `GAMEPAD #${p.index} • ${formatGamepadButtonLabel(b)}`,
                seq: seqCounter,
              });
            }
            prevPressed[k] = pressed;
          }
          for (let a = 0; a < p.axes.length; a++) {
            const val = p.axes[a] ?? 0;
            const kPos = `p${p.index}-a${a}+`;
            const kNeg = `p${p.index}-a${a}-`;
            const isPos = val > 0.65;
            const isNeg = val < -0.65;
            if (isPos && !prevPressed[kPos]) {
              seqCounter += 1;
              setLiveInput({
                source: 'GAMEPAD',
                label: `GAMEPAD #${p.index} • ${formatGamepadAxisLabel(a, 1)}`,
                seq: seqCounter,
              });
            }
            if (isNeg && !prevPressed[kNeg]) {
              seqCounter += 1;
              setLiveInput({
                source: 'GAMEPAD',
                label: `GAMEPAD #${p.index} • ${formatGamepadAxisLabel(a, -1)}`,
                seq: seqCounter,
              });
            }
            prevPressed[kPos] = isPos;
            prevPressed[kNeg] = isNeg;
          }
        }
      }
      rafId = window.requestAnimationFrame(pollTester);
    };

    rafId = window.requestAnimationFrame(pollTester);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.cancelAnimationFrame(rafId);
    };
  }, [open, activeTab, wizardActive]);

  // Wizard helpers
  const startWizard = useCallback(() => {
    soundEngine.playSelect();
    setWizardDraft(loadInputMapping());
    setWizardStepIdx(0);
    setWizardCapturedText(null);
    setWizardActive(true);
  }, []);

  const cancelWizard = useCallback(() => {
    soundEngine.playBack();
    setWizardActive(false);
    setWizardCapturedText(null);
  }, []);

  const advanceWizardStep = useCallback(
    (nextDraft: InputMappingProfile) => {
      const nextStep = wizardStepIdx + 1;
      if (nextStep >= WIZARD_STEPS.length) {
        saveInputMapping(nextDraft);
        setMapping(nextDraft);
        setWizardActive(false);
        setWizardCapturedText(null);
        soundEngine.playMotorLock();
        showControllerBanner(t('settings.controller.wizardSaved'));
      } else {
        setWizardStepIdx(nextStep);
        setWizardCapturedText(null);
      }
    },
    [wizardStepIdx, showControllerBanner, t]
  );

  const skipWizardStep = useCallback(() => {
    soundEngine.playSpinnerTick(1);
    advanceWizardStep(wizardDraft);
  }, [advanceWizardStep, wizardDraft]);

  // Wizard Input Capture (Keyboard + Gamepad buttons & axes)
  useEffect(() => {
    if (!open || !wizardActive) return;

    let locked = false;
    let escHoldTimer: number | null = null;
    const stepStartedAt = performance.now();
    const currentAction = WIZARD_STEPS[wizardStepIdx].id;

    const commitCapture = (
      patch: { key?: string; gamepad?: GamepadBinding },
      displayLabel: string
    ) => {
      if (locked) return;
      locked = true;
      soundEngine.playSelect();
      setWizardCapturedText(displayLabel);

      const updated: InputMappingProfile = {
        ...wizardDraft,
        [currentAction]: {
          ...wizardDraft[currentAction],
          ...patch,
        },
      };
      setWizardDraft(updated);

      window.setTimeout(() => {
        advanceWizardStep(updated);
      }, 300);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (locked || e.repeat) return;

      if (e.key === 'Escape') {
        if (escHoldTimer === null) {
          escHoldTimer = window.setTimeout(() => {
            escHoldTimer = null;
            cancelWizard();
          }, 650);
        }
        return;
      }

      commitCapture({ key: e.key }, `KEY • ${formatKeyLabel(e.key)}`);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && escHoldTimer !== null) {
        window.clearTimeout(escHoldTimer);
        escHoldTimer = null;
        if (!locked) {
          skipWizardStep();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    // Snapshot currently held gamepad controls so releasing/holding from prior step never double-triggers
    let rafId = 0;
    const initialPressed: Record<string, boolean> = {};
    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (!p || !p.connected) continue;
        p.buttons.forEach((b, idx) => {
          if (b?.pressed) initialPressed[`p${p.index}-b${idx}`] = true;
        });
        p.axes.forEach((val, idx) => {
          if (val > 0.65) initialPressed[`p${p.index}-a${idx}+`] = true;
          if (val < -0.65) initialPressed[`p${p.index}-a${idx}-`] = true;
        });
      }
    }

    const pollWizardPad = () => {
      if (!locked && performance.now() - stepStartedAt > 180 && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (!p || !p.connected) continue;

          for (let b = 0; b < p.buttons.length; b++) {
            const k = `p${p.index}-b${b}`;
            const pressed = Boolean(p.buttons[b]?.pressed);
            if (!pressed) {
              delete initialPressed[k];
            } else if (!initialPressed[k]) {
              const label = formatGamepadButtonLabel(b);
              commitCapture(
                { gamepad: { type: 'button', index: b, label } },
                `GAMEPAD #${p.index} • ${label}`
              );
              return;
            }
          }

          for (let a = 0; a < p.axes.length; a++) {
            const val = p.axes[a] ?? 0;
            const kPos = `p${p.index}-a${a}+`;
            const kNeg = `p${p.index}-a${a}-`;

            if (val <= 0.4) delete initialPressed[kPos];
            else if (val > 0.68 && !initialPressed[kPos]) {
              const label = formatGamepadAxisLabel(a, 1);
              commitCapture(
                { gamepad: { type: 'axis', index: a, direction: 1, label } },
                `GAMEPAD #${p.index} • ${label}`
              );
              return;
            }

            if (val >= -0.4) delete initialPressed[kNeg];
            else if (val < -0.68 && !initialPressed[kNeg]) {
              const label = formatGamepadAxisLabel(a, -1);
              commitCapture(
                { gamepad: { type: 'axis', index: a, direction: -1, label } },
                `GAMEPAD #${p.index} • ${label}`
              );
              return;
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(pollWizardPad);
    };

    rafId = window.requestAnimationFrame(pollWizardPad);
    return () => {
      if (escHoldTimer !== null) window.clearTimeout(escHoldTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.cancelAnimationFrame(rafId);
    };
  }, [open, wizardActive, wizardStepIdx, wizardDraft, advanceWizardStep, cancelWizard, skipWizardStep]);

  const handleResetMapping = useCallback(() => {
    const def = resetInputMapping();
    setMapping(def);
    soundEngine.playMotorLock();
    showControllerBanner(t('settings.controller.wizardResetDone'));
  }, [showControllerBanner, t]);

  const handleInstallStoreTheme = useCallback(
    (id: string) => {
      if (installingIds[id] || installedIds[id]) return;
      soundEngine.playSelect();
      setInstallingIds((prev) => ({ ...prev, [id]: true }));
      void installStoreTheme(id).finally(() => {
        window.setTimeout(() => {
          setInstallingIds((prev) => ({ ...prev, [id]: false }));
          setInstalledIds((prev) => ({ ...prev, [id]: true }));
          soundEngine.playMotorLock();
        }, 650);
      });
    },
    [installingIds, installedIds]
  );

  const handleDownloadUpdate = useCallback(() => {
    if (downloadingUpdate) return;
    soundEngine.playSelect();
    setDownloadingUpdate(true);
    window.setTimeout(() => {
      setDownloadingUpdate(false);
      setUpdateReady(true);
      soundEngine.playMotorLock();
    }, 1000);
  }, [downloadingUpdate]);

  const SCREENSAVER_TIMEOUT_OPTIONS = [0, 60, 180, 300, 600] as const;
  const [screensaverTimeoutSec, setScreensaverTimeoutSec] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('spincade_screensaver_timeout_sec');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return 180;
  });

  const cycleScreensaverTimeout = useCallback((dir: -1 | 1) => {
    soundEngine.playSpinnerTick(1.2);
    setScreensaverTimeoutSec((prev) => {
      const idx = SCREENSAVER_TIMEOUT_OPTIONS.indexOf(prev as (typeof SCREENSAVER_TIMEOUT_OPTIONS)[number]);
      const curIdx = idx >= 0 ? idx : 2;
      const next = SCREENSAVER_TIMEOUT_OPTIONS[(curIdx + dir + SCREENSAVER_TIMEOUT_OPTIONS.length) % SCREENSAVER_TIMEOUT_OPTIONS.length];
      try {
        window.localStorage.setItem('spincade_screensaver_timeout_sec', String(next));
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event('spincade:screensaver-timeout-changed'));
      return next;
    });
  }, []);

  const hasDesktopWindowToggle = clientPlatform !== 'retrolab_pi5';
  const [borderlessFullscreen, setBorderlessFullscreen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('spincade_desktop_fullscreen') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!hasDesktopWindowToggle) return;
    const pyApi = (window as unknown as { pywebview?: { api?: { get_fullscreen?: () => Promise<boolean> } } }).pywebview?.api;
    if (pyApi?.get_fullscreen) {
      void pyApi.get_fullscreen().then((v) => setBorderlessFullscreen(Boolean(v))).catch(() => {});
    }
  }, [hasDesktopWindowToggle, open]);

  const toggleBorderlessFullscreen = useCallback(() => {
    soundEngine.playSpinnerTick(1.2);
    setBorderlessFullscreen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('spincade_desktop_fullscreen', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      const pyApi = (window as unknown as { pywebview?: { api?: { set_fullscreen?: (v: boolean) => Promise<boolean> } } }).pywebview?.api;
      if (pyApi?.set_fullscreen) {
        void pyApi.set_fullscreen(next);
      } else if (next && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  }, []);

  const getSectionItemCount = useCallback((): number => {
    switch (activeTab) {
      case 'general':
        return 6; // lang, bootAnim, customCollections, showEmptySystems, screensaverTimeout, powerMenu
      case 'hardware':
        return hasSimToggle ? 3 : 2; // (simToggle), smartStay, rotateNow
      case 'controller':
        return 5; // wizardBtn, resetBtn, c64Jump, spinnerSens, liveTester
      case 'themes':
        return THEMES.length + storeThemes.length;
      case 'audio':
        return 3; // sfx, bgm, volume
      case 'video':
        return hasDesktopWindowToggle ? 4 : 3; // shader, integerScaling, uiScanlines, (windowMode)
      case 'diagnostics':
        return 10; // 0: full scan, 1: rom+bios, 2: scraper, 3: preferredArtwork, 4: videoPreviewEnabled, 5: showWheelLogo, 6: showBoxartOverlay, 7: ss user, 8: ss pass, 9: tgdb key
      case 'updates':
        return updateResult ? 2 : 1; // check updates, (optional) download
    }
  }, [activeTab, hasSimToggle, storeThemes.length, updateResult]);

  // Keep itemIdx within bounds if async content changes count
  useEffect(() => {
    const count = getSectionItemCount();
    if (itemIdx >= count) {
      setItemIdx(Math.max(0, count - 1));
    }
  }, [getSectionItemCount, itemIdx]);

  const switchSidebarTab = useCallback((delta: number) => {
    soundEngine.playCarouselMove();
    setActiveTabIdx((prev) => (prev + delta + TABS.length) % TABS.length);
    setItemIdx(0);
  }, []);

  const moveContentFocus = useCallback(
    (delta: number) => {
      const max = Math.max(1, getSectionItemCount());
      soundEngine.playSpinnerTick(1);
      setItemIdx((prev) => (prev + delta + max) % max);
    },
    [getSectionItemCount]
  );

  const adjustFocusedHorizontal = useCallback(
    (dir: -1 | 1) => {
      if (activeTab === 'general') {
        if (itemIdx === 0) {
          const i = LANGUAGES.findIndex((l) => l.code === lang);
          const next = LANGUAGES[(i + dir + LANGUAGES.length) % LANGUAGES.length];
          soundEngine.playSelect();
          setLang(next.code);
          return;
        }
        if (itemIdx === 1) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ bootAnimationEnabled: !settings.bootAnimationEnabled });
          return;
        }
        if (itemIdx === 2) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ showCustomCollections: !settings.showCustomCollections });
          return;
        }
        if (itemIdx === 3) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ showEmptySystems: !settings.showEmptySystems });
          return;
        }
        if (itemIdx === 4) {
          cycleScreensaverTimeout(dir);
          return;
        }
      } else if (activeTab === 'hardware') {
        if (itemIdx === hwSimIdx) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ cabinetSimulatorEnabled: !settings.cabinetSimulatorEnabled });
          return;
        }
        if (itemIdx === hwSmartStayIdx) {
          onToggleSmartStay();
          return;
        }
      } else if (activeTab === 'controller') {
        if (itemIdx === 0) {
          if (dir === 1) {
            soundEngine.playSpinnerTick(1);
            setItemIdx(1);
          } else {
            soundEngine.playBack();
            setFocusZone('sidebar');
          }
          return;
        }
        if (itemIdx === 1) {
          if (dir === -1) {
            soundEngine.playSpinnerTick(1);
            setItemIdx(0);
          }
          return;
        }
        if (itemIdx === 2) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ c64JumpUp: !settings.c64JumpUp });
          return;
        }
        if (itemIdx === 3) {
          const nextSens = Math.max(10, Math.min(100, (settings.spinnerSensitivity ?? 60) + dir * 5));
          soundEngine.playSpinnerTick(1);
          onUpdateSettings({ spinnerSensitivity: nextSens });
          return;
        }
        if (itemIdx === 4 && dir === -1) {
          soundEngine.playBack();
          setFocusZone('sidebar');
          return;
        }
      } else if (activeTab === 'themes') {
        const total = Math.max(1, THEMES.length + storeThemes.length);
        if (dir === -1 && itemIdx === 0) {
          soundEngine.playBack();
          setFocusZone('sidebar');
          return;
        }
        soundEngine.playSpinnerTick(1);
        setItemIdx((prev) => (prev + dir + total) % total);
        return;
      } else if (activeTab === 'audio') {
        if (itemIdx === 0) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ sfxEnabled: !settings.sfxEnabled });
          return;
        }
        if (itemIdx === 1) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ bgmEnabled: !settings.bgmEnabled });
          return;
        }
        if (itemIdx === 2) {
          const nextVol = Math.max(0, Math.min(100, settings.bgmVolume + dir * 5));
          soundEngine.playSpinnerTick(1);
          onUpdateSettings({ bgmVolume: nextVol });
          return;
        }
      } else if (activeTab === 'video') {
        if (itemIdx === 0) {
          const i = SHADERS.findIndex((s) => s.id === settings.videoShader);
          const next = SHADERS[(i + dir + SHADERS.length) % SHADERS.length];
          soundEngine.playSelect();
          onUpdateSettings({ videoShader: next.id });
          return;
        }
        if (itemIdx === 1) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ integerScaling: !settings.integerScaling });
          return;
        }
        if (itemIdx === 2) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({ uiScanlines: !settings.uiScanlines });
          return;
        }
        if (itemIdx === 3 && hasDesktopWindowToggle) {
          toggleBorderlessFullscreen();
          return;
        }
      } else if (activeTab === 'diagnostics') {
        if (itemIdx === 1) {
          soundEngine.playSpinnerTick(dir);
          setScanTargetSystem((prev) => {
            const idx = scanSystemOptions.findIndex((o) => o.id === prev);
            const cur = idx >= 0 ? idx : 0;
            const next = (cur + dir + scanSystemOptions.length) % scanSystemOptions.length;
            return scanSystemOptions[next].id;
          });
          return;
        }
        if (itemIdx === 3) {
          soundEngine.playSelect();
          onUpdateSettings({
            preferredArtwork: settings.preferredArtwork === 'snap' ? 'boxart' : 'snap',
          });
          return;
        }
        if (itemIdx === 4) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({
            videoPreviewEnabled: !(settings.videoPreviewEnabled ?? true),
          });
          return;
        }
        if (itemIdx === 5) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({
            showWheelLogo: !(settings.showWheelLogo ?? true),
          });
          return;
        }
        if (itemIdx === 6) {
          soundEngine.playSpinnerTick(1.2);
          onUpdateSettings({
            showBoxartOverlay: !(settings.showBoxartOverlay ?? true),
          });
          return;
        }
      }

      // Fallback on single-action controls (diagnostics, updates, etc.): LEFT returns cleanly to sidebar
      if (dir === -1) {
        soundEngine.playBack();
        setFocusZone('sidebar');
      }
    },
    [
      activeTab,
      itemIdx,
      lang,
      setLang,
      hwSimIdx,
      hwSmartStayIdx,
      onToggleSmartStay,
      onUpdateSettings,
      settings,
      storeThemes.length,
    ]
  );

  const activateFocusedContent = useCallback(() => {
    if (activeTab === 'general') {
      if (itemIdx === 0) {
        const i = LANGUAGES.findIndex((l) => l.code === lang);
        const next = LANGUAGES[(i + 1) % LANGUAGES.length];
        soundEngine.playSelect();
        setLang(next.code);
      } else if (itemIdx === 1) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ bootAnimationEnabled: !settings.bootAnimationEnabled });
      } else if (itemIdx === 2) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ showCustomCollections: !settings.showCustomCollections });
      } else if (itemIdx === 3) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ showEmptySystems: !settings.showEmptySystems });
      } else if (itemIdx === 4) {
        cycleScreensaverTimeout(1);
      } else if (itemIdx === 5) {
        soundEngine.playSelect();
        onClose();
        onOpenPowerMenu?.();
      }
    } else if (activeTab === 'hardware') {
      if (itemIdx === hwSimIdx) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ cabinetSimulatorEnabled: !settings.cabinetSimulatorEnabled });
      } else if (itemIdx === hwSmartStayIdx) {
        onToggleSmartStay();
      } else if (itemIdx === hwRotateIdx) {
        soundEngine.playSelect();
        onRotateToggle();
      }
    } else if (activeTab === 'controller') {
      if (itemIdx === 0) {
        startWizard();
      } else if (itemIdx === 1) {
        handleResetMapping();
      } else if (itemIdx === 2) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ c64JumpUp: !settings.c64JumpUp });
      } else if (itemIdx === 3) {
        const curr = settings.spinnerSensitivity ?? 60;
        const next = curr >= 100 ? 10 : Math.min(100, curr + 10);
        soundEngine.playSpinnerTick(1);
        onUpdateSettings({ spinnerSensitivity: next });
      }
    } else if (activeTab === 'themes') {
      if (itemIdx < THEMES.length) {
        onSelectTheme(THEMES[itemIdx].id);
      } else {
        const item = storeThemes[itemIdx - THEMES.length];
        if (item) handleInstallStoreTheme(item.id);
      }
    } else if (activeTab === 'audio') {
      if (itemIdx === 0) {
        onUpdateSettings({ sfxEnabled: !settings.sfxEnabled });
      } else if (itemIdx === 1) {
        onUpdateSettings({ bgmEnabled: !settings.bgmEnabled });
      } else if (itemIdx === 2) {
        const nextVol = settings.bgmVolume >= 100 ? 0 : Math.min(100, settings.bgmVolume + 10);
        onUpdateSettings({ bgmVolume: nextVol });
      }
    } else if (activeTab === 'video') {
      if (itemIdx === 0) {
        const i = SHADERS.findIndex((s) => s.id === settings.videoShader);
        const next = SHADERS[(i + 1) % SHADERS.length];
        soundEngine.playSelect();
        onUpdateSettings({ videoShader: next.id });
      } else if (itemIdx === 1) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ integerScaling: !settings.integerScaling });
      } else if (itemIdx === 2) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({ uiScanlines: !settings.uiScanlines });
      } else if (itemIdx === 3 && hasDesktopWindowToggle) {
        toggleBorderlessFullscreen();
      }
    } else if (activeTab === 'diagnostics') {
      if (itemIdx === 3) {
        soundEngine.playSelect();
        onUpdateSettings({
          preferredArtwork: settings.preferredArtwork === 'snap' ? 'boxart' : 'snap',
        });
      } else if (itemIdx === 4) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({
          videoPreviewEnabled: !(settings.videoPreviewEnabled ?? true),
        });
      } else if (itemIdx === 5) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({
          showWheelLogo: !(settings.showWheelLogo ?? true),
        });
      } else if (itemIdx === 6) {
        soundEngine.playSpinnerTick(1.2);
        onUpdateSettings({
          showBoxartOverlay: !(settings.showBoxartOverlay ?? true),
        });
      } else if (itemIdx === 7) {
        soundEngine.playSelect();
        setOskField('screenscraper_user');
      } else if (itemIdx === 8) {
        soundEngine.playSelect();
        setOskField('screenscraper_pass');
      } else if (itemIdx === 9) {
        soundEngine.playSelect();
        setOskField('thegamesdb_api_key');
      } else {
        if (isScanBusy) {
          soundEngine.playBack();
          return;
        }
        if (itemIdx === 0) {
          void handleFullScanAll();
        } else if (itemIdx === 1) {
          soundEngine.playSelect();
          void runDiagnostics(true);
        } else {
          void handleStartScraper();
        }
      }
    } else if (activeTab === 'updates') {
      if (itemIdx === 0) {
        soundEngine.playSelect();
        void runUpdateCheck();
      } else {
        handleDownloadUpdate();
      }
    }
  }, [
    activeTab,
    itemIdx,
    lang,
    setLang,
    hwSimIdx,
    hwSmartStayIdx,
    hwRotateIdx,
    onToggleSmartStay,
    onRotateToggle,
    onUpdateSettings,
    settings,
    startWizard,
    handleResetMapping,
    onSelectTheme,
    storeThemes,
    handleInstallStoreTheme,
    isScanBusy,
    runDiagnostics,
    handleFullScanAll,
    handleStartScraper,
    runUpdateCheck,
    handleDownloadUpdate,
    onClose,
    onOpenPowerMenu,
  ]);

  // 100% Zero-Mouse 2-Zone Arcade Navigation
  useArcadeInput({
    disabled: !open || wizardActive || oskField !== null,
    onUp: () => {
      if (focusZone === 'sidebar') switchSidebarTab(-1);
      else moveContentFocus(-1);
    },
    onDown: () => {
      if (focusZone === 'sidebar') switchSidebarTab(1);
      else moveContentFocus(1);
    },
    onSpinnerStep: (delta) => {
      if (focusZone === 'sidebar') switchSidebarTab(delta);
      else moveContentFocus(delta);
    },
    onLeft: () => {
      if (focusZone === 'content') {
        adjustFocusedHorizontal(-1);
      }
    },
    onRight: () => {
      if (focusZone === 'sidebar') {
        soundEngine.playSelect();
        setFocusZone('content');
        setItemIdx(0);
      } else {
        adjustFocusedHorizontal(1);
      }
    },
    onConfirm: () => {
      if (focusZone === 'sidebar') {
        soundEngine.playSelect();
        setFocusZone('content');
        setItemIdx(0);
      } else {
        activateFocusedContent();
      }
    },
    onBack: () => {
      if (focusZone === 'content') {
        soundEngine.playBack();
        setFocusZone('sidebar');
      } else {
        soundEngine.playBack();
        onClose();
      }
    },
    onOpenSettings: () => {
      soundEngine.playBack();
      onClose();
    },
  });

  const isContentFocused = (idx: number) => focusZone === 'content' && itemIdx === idx;

  const rowStyle = (focused: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: '9px 11px',
    borderRadius: 10,
    background: focused ? 'var(--bg-item-hover)' : 'rgba(255,255,255,0.03)',
    border: focused ? '1.5px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
    boxShadow: focused ? 'var(--glow-primary)' : undefined,
    transition: 'all 0.14s ease',
    position: 'relative',
  });

  const focusBadge = (kind: 'arrows' | 'enter') => (
    <span
      className="font-mono"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2px 6px',
        borderRadius: 6,
        fontSize: 9,
        fontWeight: 900,
        letterSpacing: '0.06em',
        background: 'var(--accent-primary)',
        color: 'var(--text-on-accent)',
        boxShadow: 'var(--glow-primary)',
        flexShrink: 0,
      }}
    >
      {kind === 'arrows' ? '◀ ▶' : '⏎'}
    </span>
  );

  const togglePill = (on: boolean): React.CSSProperties => ({
    padding: '4px 12px',
    borderRadius: 999,
    border: 'none',
    cursor: 'pointer',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 10.5,
    fontWeight: 800,
    background: on ? 'var(--accent-primary)' : 'rgba(148,163,184,0.22)',
    color: on ? 'var(--text-on-accent)' : 'var(--text-secondary)',
    minWidth: 52,
    textAlign: 'center',
  });

  const bottomHint = wizardActive
    ? t('settings.navHintWizard')
    : focusZone === 'sidebar'
      ? t('settings.navHintSidebar')
      : t('settings.navHintContent');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="settings-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 58,
            background: 'rgba(3, 6, 14, 0.86)',
            backdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPortrait ? 8 : 14,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            style={{
              width: isWideDesktop ? 'min(92vw, 1120px)' : '100%',
              height: isWideDesktop ? 'min(88vh, 760px)' : '100%',
              borderRadius: isWideDesktop ? 20 : 16,
              background: 'var(--bg-panel-strong)',
              border: '1.5px solid var(--border-strong)',
              boxShadow: '0 24px 64px rgba(0,0,0,0.72), var(--glow-primary)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '9px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SlidersHorizontal size={15} style={{ color: 'var(--accent-primary)' }} />
                <span
                  className="font-display"
                  style={{
                    fontSize: 13,
                    fontWeight: 900,
                    letterSpacing: '0.12em',
                    color: 'var(--text-primary)',
                  }}
                >
                  {t('settings.title')}
                </span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: 9,
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid var(--border-subtle)',
                    color: focusZone === 'sidebar' ? 'var(--accent-primary)' : 'var(--accent-secondary)',
                  }}
                >
                  {wizardActive
                    ? 'WIZARD'
                    : focusZone === 'sidebar'
                      ? 'SIDEBAR'
                      : t(`settings.tabs.${activeTab}`).toUpperCase()}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playBack();
                  onClose();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <X size={12} /> {t('settings.close')}
              </button>
            </div>

            {/* 2-Zone Body: Left Sidebar + Right Content Panel */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              {/* ZONE 1: Left Category Sidebar */}
              <div
                className="arcade-scroll"
                style={{
                  width: isPortrait ? 132 : isWideDesktop ? 248 : 202,
                  flexShrink: 0,
                  borderRight:
                    focusZone === 'sidebar'
                      ? '1.5px solid var(--accent-primary)'
                      : '1px solid var(--border-subtle)',
                  background:
                    focusZone === 'sidebar' ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.18)',
                  padding: isPortrait ? '7px 6px' : '9px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                  overflowY: 'auto',
                  transition: 'border-color 0.16s ease',
                }}
              >
                {TABS.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isActive = idx === activeTabIdx;
                  const isSidebarFocused = isActive && focusZone === 'sidebar' && !wizardActive;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        if (el) tabRefs.current.set(idx, el);
                        else tabRefs.current.delete(idx);
                      }}
                      type="button"
                      onClick={() => {
                        soundEngine.playCarouselMove();
                        setActiveTabIdx(idx);
                        setItemIdx(0);
                        setFocusZone('content');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        padding: isPortrait ? '8px 7px' : '9px 10px',
                        borderRadius: 9,
                        border: isSidebarFocused
                          ? '1.5px solid var(--accent-primary)'
                          : isActive
                            ? '1px solid var(--border-strong)'
                            : '1px solid transparent',
                        background: isSidebarFocused
                          ? 'var(--accent-primary)'
                          : isActive
                            ? 'var(--bg-item-hover)'
                            : 'rgba(255,255,255,0.03)',
                        color: isSidebarFocused
                          ? 'var(--text-on-accent)'
                          : isActive
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)',
                        boxShadow: isSidebarFocused ? 'var(--glow-primary)' : undefined,
                        fontFamily: 'Rajdhani, sans-serif',
                        fontSize: isPortrait ? 11 : 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.14s ease',
                      }}
                    >
                      <span
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          minWidth: 0,
                          overflow: 'hidden',
                        }}
                      >
                        <Icon size={isPortrait ? 13 : 14} />
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {t(`settings.tabs.${tab.id}`)}
                        </span>
                      </span>
                      {isActive && (
                        <ChevronRight
                          size={13}
                          style={{
                            flexShrink: 0,
                            opacity: isSidebarFocused ? 1 : 0.65,
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* ZONE 2: Active Tab Content Panel */}
              <div
                className="arcade-scroll"
                onClick={() => {
                  if (focusZone !== 'content' && !wizardActive) {
                    setFocusZone('content');
                  }
                }}
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: isPortrait ? '9px 9px' : '11px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                  minHeight: 0,
                  minWidth: 0,
                  opacity: focusZone === 'sidebar' && !wizardActive ? 0.88 : 1,
                  transition: 'opacity 0.14s ease',
                }}
              >
                <SettingsTabErrorBoundary tabKey={activeTab}>
                  {/* 1. LINGUA & GENERALI */}
                  {activeTab === 'general' && (
                    <>
                      <div
                        ref={registerItemRef(0)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(0);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(0)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.general.language')}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {t('settings.general.languageDesc')}
                            </div>
                          </div>
                          {isContentFocused(0) && focusBadge('arrows')}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                          {LANGUAGES.map((opt) => {
                            const selected = opt.code === lang;
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => {
                                  soundEngine.playSelect();
                                  setLang(opt.code);
                                }}
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: 8,
                                  border: selected
                                    ? '1.5px solid var(--accent-primary)'
                                    : '1px solid var(--border-subtle)',
                                  background: selected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
                                  color: selected ? 'var(--text-on-accent)' : 'var(--text-primary)',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                {opt.flag} {opt.nativeName}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(1)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(1);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ bootAnimationEnabled: !settings.bootAnimationEnabled });
                        }}
                        style={{ ...rowStyle(isContentFocused(1)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.general.bootAnim')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.bootAnimDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(1) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.bootAnimationEnabled)}>
                            {settings.bootAnimationEnabled ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(2)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(2);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ showCustomCollections: !settings.showCustomCollections });
                        }}
                        style={{ ...rowStyle(isContentFocused(2)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {t('settings.general.customCollections')}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.customCollectionsDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(2) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.showCustomCollections)}>
                            {settings.showCustomCollections ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* 3. Mostra Sistemi Vuoti (0 ROM) */}
                      <div
                        ref={registerItemRef(3)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(3);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ showEmptySystems: !settings.showEmptySystems });
                        }}
                        style={{ ...rowStyle(isContentFocused(3)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {t('settings.general.showEmptySystems')}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.showEmptySystemsDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(3) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.showEmptySystems)}>
                            {settings.showEmptySystems ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* 4. Screensaver Automatico (Attract-Mode) */}
                      <div
                        ref={registerItemRef(4)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(4);
                          cycleScreensaverTimeout(1);
                        }}
                        style={{ ...rowStyle(isContentFocused(4)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {t('settings.general.screensaverTimeout')}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.screensaverTimeoutDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(4) && focusBadge('arrows')}
                          <button type="button" style={togglePill(screensaverTimeoutSec > 0)}>
                            {screensaverTimeoutSec === 0
                              ? t('settings.general.screensaverOff')
                              : `${Math.round(screensaverTimeoutSec / 60)} min`}
                          </button>
                        </div>
                      </div>

                      {/* 5. Alimentazione / Esci */}
                      <div
                        ref={registerItemRef(5)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(5);
                          soundEngine.playSelect();
                          onClose();
                          onOpenPowerMenu?.();
                        }}
                        style={{ ...rowStyle(isContentFocused(5)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {t('settings.general.powerExit')}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.powerExitDesc', {
                              platform: clientPlatform === 'retrolab_pi5' ? 'RetroLab OS' : 'SpinCade',
                            })}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(5) && focusBadge('enter')}
                          <button
                            type="button"
                            className="font-mono"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '5px 10px',
                              borderRadius: 8,
                              border: '1px solid var(--accent-primary)',
                              background: 'var(--bg-panel-strong)',
                              color: 'var(--accent-primary)',
                              fontSize: 10.5,
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            <Power size={12} />
                            <span>{t('settings.general.openAction')}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* 1B. HARDWARE & CABINATO */}
                  {activeTab === 'hardware' && (
                    <>
                      {/* Banner Piattaforma Rilevata */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <Cpu size={18} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                          <div>
                            <div
                              className="font-mono"
                              style={{
                                fontSize: 9.5,
                                fontWeight: 800,
                                letterSpacing: '0.1em',
                                color: 'var(--text-secondary)',
                                textTransform: 'uppercase',
                              }}
                            >
                              {t('settings.hardware.detectedPlatform')}
                            </div>
                            <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                              {getPlatformDisplayName(clientPlatform)}
                            </div>
                          </div>
                        </div>

                        <span
                          className="font-mono"
                          style={{
                            padding: '3px 9px',
                            borderRadius: 999,
                            fontSize: 9.5,
                            fontWeight: 900,
                            letterSpacing: '0.08em',
                            background: isCabinetMode ? 'var(--accent-primary)' : 'rgba(255,255,255,0.06)',
                            color: isCabinetMode ? 'var(--text-on-accent)' : 'var(--text-primary)',
                            border: isCabinetMode
                              ? '1px solid var(--accent-primary)'
                              : '1px solid var(--border-subtle)',
                          }}
                        >
                          {clientPlatform === 'retrolab_pi5'
                            ? t('settings.hardware.modeCabinetPi5')
                            : settings.cabinetSimulatorEnabled
                              ? t('settings.hardware.modeSimulator')
                              : t('settings.hardware.modeDesktop')}
                        </span>
                      </div>

                      {/* Item 0 (Desktop/Mobile): Simulatore Cabinato Pi 5 */}
                      {hasSimToggle && (
                        <div
                          ref={registerItemRef(hwSimIdx)}
                          onClick={() => {
                            setFocusZone('content');
                            setItemIdx(hwSimIdx);
                            soundEngine.playSpinnerTick(1.2);
                            onUpdateSettings({
                              cabinetSimulatorEnabled: !settings.cabinetSimulatorEnabled,
                            });
                          }}
                          style={{ ...rowStyle(isContentFocused(hwSimIdx)), cursor: 'pointer' }}
                        >
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 800 }}>
                              {t('settings.hardware.cabinetSim')}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {t('settings.hardware.cabinetSimDesc')}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                            {isContentFocused(hwSimIdx) && focusBadge('arrows')}
                            <button type="button" style={togglePill(settings.cabinetSimulatorEnabled)}>
                              {settings.cabinetSimulatorEnabled ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Item 1: Smart Stay */}
                      <div
                        ref={registerItemRef(hwSmartStayIdx)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(hwSmartStayIdx);
                          onToggleSmartStay();
                        }}
                        style={{ ...rowStyle(isContentFocused(hwSmartStayIdx)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.general.smartStay')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.general.smartStayDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(hwSmartStayIdx) && focusBadge('arrows')}
                          <button type="button" style={togglePill(smartStay)}>
                            {smartStay ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* Item 2: Ruota Schermo Ora */}
                      <div
                        ref={registerItemRef(hwRotateIdx)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(hwRotateIdx);
                          soundEngine.playSelect();
                          onRotateToggle();
                        }}
                        style={{ ...rowStyle(isContentFocused(hwRotateIdx)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>
                            {t('settings.hardware.rotateNow')}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.hardware.rotateNowDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(hwRotateIdx) && focusBadge('enter')}
                          <button
                            type="button"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '5px 11px',
                              borderRadius: 999,
                              border: 'none',
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontFamily: 'JetBrains Mono, monospace',
                              fontSize: 10,
                              fontWeight: 900,
                              cursor: 'pointer',
                            }}
                          >
                            <RotateCw size={11} />
                            {t('settings.hardware.rotateAction')}
                          </button>
                        </div>
                      </div>

                      {/* Stato Moduli Esclusivi Raspberry Pi 5 */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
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
                              fontSize: 10,
                              fontWeight: 800,
                              color: 'var(--accent-primary)',
                              letterSpacing: '0.06em',
                              textTransform: 'uppercase',
                            }}
                          >
                            {t('settings.hardware.pi5ModulesTitle')}
                          </span>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: 9.5,
                              fontWeight: 800,
                              color: isCabinetMode ? 'var(--accent-primary)' : 'var(--text-secondary)',
                            }}
                          >
                            {isCabinetMode
                              ? t('settings.hardware.pi5ActiveMode')
                              : t('settings.hardware.pi5DisabledDesktop')}
                          </span>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                            gap: 6,
                          }}
                        >
                          {[
                            t('settings.hardware.modStepper'),
                            t('settings.hardware.modGpio'),
                            t('settings.hardware.modDb15'),
                            t('settings.hardware.modDsi'),
                          ].map((modName) => (
                            <div
                              key={modName}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                padding: '6px 9px',
                                borderRadius: 8,
                                background: 'rgba(0,0,0,0.22)',
                                border: isCabinetMode
                                  ? '1px solid var(--border-strong)'
                                  : '1px solid var(--border-subtle)',
                                opacity: isCabinetMode ? 1 : 0.72,
                              }}
                            >
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                                {modName}
                              </span>
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: 9,
                                  fontWeight: 900,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: isCabinetMode
                                    ? 'var(--accent-primary)'
                                    : 'rgba(148,163,184,0.18)',
                                  color: isCabinetMode
                                    ? 'var(--text-on-accent)'
                                    : 'var(--text-secondary)',
                                  flexShrink: 0,
                                }}
                              >
                                {isCabinetMode
                                  ? t('settings.hardware.statusActive')
                                  : t('settings.hardware.statusDisabled')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* 2. CONTROLLER & INPUT */}
                  {activeTab === 'controller' && (
                    <>
                      {/* Live Hardware & Gamepad Status */}
                      <div
                        style={{
                          padding: '9px 11px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 7,
                        }}
                      >
                        <div
                          className="font-mono"
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: 'var(--accent-primary)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Gamepad2 size={12} />
                          {t('settings.controller.liveStatusTitle').toUpperCase()}
                        </div>

                        {isCabinetMode && (
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                              gap: 6,
                            }}
                          >
                            {/* P1 Arcade GPIO */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '6px 9px',
                                borderRadius: 8,
                                background: 'rgba(0,0,0,0.22)',
                                border: `1px solid ${p1Connected ? 'rgba(34,197,94,0.4)' : 'rgba(148,163,184,0.25)'}`,
                              }}
                            >
                              <span style={{ fontSize: 11.5, fontWeight: 800 }}>
                                {t('settings.controller.p1Gpio')}
                              </span>
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: 9,
                                  fontWeight: 900,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: p1Connected ? 'rgba(34,197,94,0.2)' : 'rgba(148,163,184,0.18)',
                                  color: p1Connected ? '#4ade80' : 'var(--text-secondary)',
                                }}
                              >
                                {p1Connected ? t('settings.controller.connected') : t('settings.controller.disconnected')}
                              </span>
                            </div>

                            {/* P2 DB15 */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '6px 9px',
                                borderRadius: 8,
                                background: 'rgba(0,0,0,0.22)',
                                border: `1px solid ${p2Db15Connected ? 'rgba(34,197,94,0.4)' : 'rgba(148,163,184,0.25)'}`,
                              }}
                            >
                              <span style={{ fontSize: 11.5, fontWeight: 800 }}>
                                {t('settings.controller.p2Db15')}
                              </span>
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: 9,
                                  fontWeight: 900,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: p2Db15Connected ? 'rgba(34,197,94,0.2)' : 'rgba(148,163,184,0.18)',
                                  color: p2Db15Connected ? '#4ade80' : 'var(--text-secondary)',
                                }}
                              >
                                {p2Db15Connected
                                  ? t('settings.controller.connected')
                                  : t('settings.controller.disconnected')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Browser Gamepad API Live Devices */}
                        {connectedPads.length === 0 ? (
                          <div
                            className="font-mono"
                            style={{
                              fontSize: 9.5,
                              color: 'var(--text-secondary)',
                              padding: '5px 8px',
                              borderRadius: 7,
                              background: 'rgba(0,0,0,0.18)',
                              border: '1px dashed var(--border-subtle)',
                            }}
                          >
                            {t('settings.controller.noGamepad')}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {connectedPads.map((pad) => (
                              <div
                                key={pad.index}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  padding: '6px 9px',
                                  borderRadius: 8,
                                  background: 'rgba(34,197,94,0.08)',
                                  border: '1px solid rgba(34,197,94,0.4)',
                                }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    className="font-mono"
                                    style={{
                                      fontSize: 10.5,
                                      fontWeight: 800,
                                      color: '#4ade80',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    GAMEPAD #{pad.index} • {pad.id}
                                  </div>
                                  <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-secondary)' }}>
                                    {t('settings.controller.gamepadButtons', {
                                      buttons: pad.buttons,
                                      axes: pad.axes,
                                    })}
                                  </div>
                                </div>
                                <span
                                  className="font-mono"
                                  style={{
                                    fontSize: 9,
                                    fontWeight: 900,
                                    color: '#4ade80',
                                    flexShrink: 0,
                                  }}
                                >
                                  ● LIVE
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* EmulationStation-Style Mapping Wizard Section */}
                      <div
                        style={{
                          padding: '9px 11px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span
                            className="font-mono"
                            style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-secondary)' }}
                          >
                            {t('settings.controller.wizardTitle').toUpperCase()}
                          </span>
                          {controllerBanner && (
                            <span
                              className="font-mono"
                              style={{
                                fontSize: 9.5,
                                fontWeight: 800,
                                color: '#4ade80',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <CheckCircle2 size={11} /> {controllerBanner}
                            </span>
                          )}
                        </div>

                        {wizardActive ? (
                          /* Interactive Wizard Panel */
                          <motion.div
                            key={`wizard-step-${wizardStepIdx}`}
                            initial={{ opacity: 0, scale: 0.97 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.16 }}
                            style={{
                              padding: '14px 12px',
                              borderRadius: 12,
                              background: 'rgba(0,0,0,0.42)',
                              border: '1.5px solid var(--accent-primary)',
                              boxShadow: 'var(--glow-primary)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 9,
                              textAlign: 'center',
                            }}
                          >
                            <div
                              className="font-mono"
                              style={{
                                fontSize: 9.5,
                                fontWeight: 900,
                                letterSpacing: '0.14em',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              {t('settings.controller.wizardStep', {
                                current: wizardStepIdx + 1,
                                total: WIZARD_STEPS.length,
                              })}
                            </div>

                            {/* Progress Bar */}
                            <div
                              style={{
                                width: '100%',
                                maxWidth: 320,
                                height: 5,
                                borderRadius: 999,
                                background: 'rgba(255,255,255,0.1)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${((wizardStepIdx + 1) / WIZARD_STEPS.length) * 100}%`,
                                  height: '100%',
                                  background: 'var(--accent-primary)',
                                  transition: 'width 0.2s ease',
                                }}
                              />
                            </div>

                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                              {t('settings.controller.wizardPrompt')}
                            </div>

                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '8px 18px',
                                borderRadius: 12,
                                background: 'rgba(255,255,255,0.06)',
                                border: '1.5px solid var(--accent-secondary)',
                              }}
                            >
                              <span
                                className="font-display"
                                style={{
                                  width: 28,
                                  height: 28,
                                  borderRadius: 8,
                                  background: 'var(--accent-primary)',
                                  color: 'var(--text-on-accent)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: 13,
                                  fontWeight: 900,
                                }}
                              >
                                {WIZARD_STEPS[wizardStepIdx].symbol}
                              </span>
                              <span
                                className="font-display"
                                style={{
                                  fontSize: 18,
                                  fontWeight: 900,
                                  letterSpacing: '0.08em',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {WIZARD_STEPS[wizardStepIdx].label}
                              </span>
                            </div>

                            {wizardCapturedText ? (
                              <div
                                className="font-mono"
                                style={{
                                  padding: '4px 12px',
                                  borderRadius: 999,
                                  background: 'rgba(34,197,94,0.22)',
                                  border: '1px solid #4ade80',
                                  color: '#4ade80',
                                  fontSize: 10.5,
                                  fontWeight: 900,
                                }}
                              >
                                {t('settings.controller.wizardCaptured')}: {wizardCapturedText}
                              </div>
                            ) : (
                              <div
                                className="font-mono"
                                style={{ fontSize: 10, color: 'var(--accent-primary)', opacity: 0.85 }}
                              >
                                {t('settings.controller.wizardListening')}
                              </div>
                            )}

                            <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                              <button
                                type="button"
                                onClick={skipWizardStep}
                                style={{
                                  padding: '5px 11px',
                                  borderRadius: 8,
                                  border: '1px solid var(--border-strong)',
                                  background: 'rgba(255,255,255,0.06)',
                                  color: 'var(--text-primary)',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 9.5,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                {t('settings.controller.wizardSkip')}
                              </button>
                              <button
                                type="button"
                                onClick={cancelWizard}
                                style={{
                                  padding: '5px 11px',
                                  borderRadius: 8,
                                  border: '1px solid rgba(239,68,68,0.5)',
                                  background: 'rgba(239,68,68,0.14)',
                                  color: '#fca5a5',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 9.5,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                {t('settings.controller.wizardCancel')}
                              </button>
                            </div>
                          </motion.div>
                        ) : (
                          <>
                            {/* Action Buttons: Configure Wizard (item 0) + Reset Defaults (item 1) */}
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: isPortrait ? '1fr' : '1.35fr 1fr',
                                gap: 7,
                              }}
                            >
                              <button
                                ref={registerItemRef(0)}
                                type="button"
                                onClick={() => {
                                  setFocusZone('content');
                                  setItemIdx(0);
                                  startWizard();
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  padding: '9px 12px',
                                  borderRadius: 9,
                                  border: isContentFocused(0)
                                    ? '1.5px solid var(--accent-primary)'
                                    : '1px solid var(--border-strong)',
                                  background: isContentFocused(0)
                                    ? 'var(--accent-primary)'
                                    : 'rgba(255,255,255,0.08)',
                                  color: isContentFocused(0)
                                    ? 'var(--text-on-accent)'
                                    : 'var(--text-primary)',
                                  boxShadow: isContentFocused(0) ? 'var(--glow-primary)' : undefined,
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 10.5,
                                  fontWeight: 900,
                                  cursor: 'pointer',
                                  transition: 'all 0.14s ease',
                                }}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                  <Gamepad2 size={13} />
                                  {t('settings.controller.wizardStart')}
                                </span>
                                {isContentFocused(0) && (
                                  <span style={{ fontSize: 11, fontWeight: 900 }}>⏎</span>
                                )}
                              </button>

                              <button
                                ref={registerItemRef(1)}
                                type="button"
                                onClick={() => {
                                  setFocusZone('content');
                                  setItemIdx(1);
                                  handleResetMapping();
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  padding: '9px 12px',
                                  borderRadius: 9,
                                  border: isContentFocused(1)
                                    ? '1.5px solid var(--accent-primary)'
                                    : '1px solid var(--border-subtle)',
                                  background: isContentFocused(1)
                                    ? 'var(--bg-item-hover)'
                                    : 'rgba(255,255,255,0.04)',
                                  color: 'var(--text-primary)',
                                  boxShadow: isContentFocused(1) ? 'var(--glow-primary)' : undefined,
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 10,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  transition: 'all 0.14s ease',
                                }}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                  <RotateCcw size={12} />
                                  {t('settings.controller.wizardReset')}
                                </span>
                                {isContentFocused(1) && focusBadge('enter')}
                              </button>
                            </div>

                            {/* Compact Active Mapping Summary Grid */}
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: isPortrait
                                  ? 'repeat(2, minmax(0, 1fr))'
                                  : 'repeat(5, minmax(0, 1fr))',
                                gap: 5,
                              }}
                            >
                              {WIZARD_STEPS.map((st) => {
                                const b = mapping[st.id];
                                return (
                                  <div
                                    key={st.id}
                                    style={{
                                      padding: '4px 6px',
                                      borderRadius: 7,
                                      background: 'rgba(0,0,0,0.22)',
                                      border: '1px solid var(--border-subtle)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: 2,
                                    }}
                                  >
                                    <span
                                      className="font-mono"
                                      style={{ fontSize: 8.5, fontWeight: 900, color: 'var(--accent-primary)' }}
                                    >
                                      {st.label}
                                    </span>
                                    <span
                                      className="font-mono"
                                      style={{
                                        fontSize: 8.5,
                                        color: 'var(--text-primary)',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {formatKeyLabel(b?.key)}
                                    </span>
                                    <span
                                      className="font-mono"
                                      style={{
                                        fontSize: 8,
                                        color: 'var(--text-secondary)',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {b?.gamepad?.label ?? '—'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Hardware & Cabinet Options */}
                      <div
                        ref={registerItemRef(2)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(2);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ c64JumpUp: !settings.c64JumpUp });
                        }}
                        style={{ ...rowStyle(isContentFocused(2)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                            {t('settings.controller.c64Jump')}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                            {t('settings.controller.c64JumpDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(2) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.c64JumpUp ?? true)}>
                            {(settings.c64JumpUp ?? true) ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(3)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(3);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(3)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                              {t('settings.controller.spinnerSens')}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                              {t('settings.controller.spinnerSensDesc')}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                            {isContentFocused(3) && focusBadge('arrows')}
                            <span
                              className="font-mono"
                              style={{ fontSize: 12, fontWeight: 900, color: 'var(--accent-primary)' }}
                            >
                              {settings.spinnerSensitivity ?? 60}%
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={settings.spinnerSensitivity ?? 60}
                          onChange={(e) =>
                            onUpdateSettings({ spinnerSensitivity: Number(e.target.value) })
                          }
                          style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                        />
                      </div>

                      {/* Live Input Tester */}
                      <div
                        ref={registerItemRef(4)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(4);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(4)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              color: 'var(--accent-primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Activity size={12} />
                            {t('settings.controller.liveTesterTitle').toUpperCase()}
                          </span>
                          <span className="font-mono" style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                            {t('settings.controller.liveTesterLast')}
                          </span>
                        </div>

                        <motion.div
                          key={liveInput ? `live-${liveInput.seq}` : 'live-idle'}
                          initial={{ scale: liveInput ? 0.985 : 1, opacity: liveInput ? 0.75 : 1 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ duration: 0.14 }}
                          style={{
                            padding: '9px 12px',
                            borderRadius: 9,
                            background: liveInput ? 'rgba(0,245,255,0.09)' : 'rgba(0,0,0,0.24)',
                            border: liveInput
                              ? '1.5px solid var(--accent-primary)'
                              : '1px solid var(--border-subtle)',
                            boxShadow: liveInput ? 'var(--glow-primary)' : undefined,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            {liveInput?.source === 'GAMEPAD' ? (
                              <Gamepad2 size={15} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                            ) : (
                              <Keyboard size={15} style={{ color: 'var(--accent-secondary)', flexShrink: 0 }} />
                            )}
                            <span
                              className="font-mono"
                              style={{
                                fontSize: liveInput ? 12 : 10,
                                fontWeight: 900,
                                color: liveInput ? 'var(--text-primary)' : 'var(--text-secondary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {liveInput ? liveInput.label : t('settings.controller.liveTesterIdle')}
                            </span>
                          </div>
                          <span
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: '50%',
                              background: liveInput ? '#4ade80' : 'rgba(148,163,184,0.35)',
                              boxShadow: liveInput ? '0 0 10px #4ade80' : undefined,
                              flexShrink: 0,
                            }}
                          />
                        </motion.div>
                      </div>
                    </>
                  )}

                  {/* 3. TEMI & THEME STORE */}
                  {activeTab === 'themes' && (
                    <>
                      <div className="font-mono" style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-primary)' }}>
                        {t('settings.themes.installedTitle')}
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isPortrait
                            ? 'repeat(2, minmax(0, 1fr))'
                            : 'repeat(4, minmax(0, 1fr))',
                          gap: 7,
                        }}
                      >
                        {THEMES.map((th, idx) => {
                          const isActive = th.id === activeTheme;
                          const isFocused = isContentFocused(idx);
                          return (
                            <button
                              key={th.id}
                              ref={registerItemRef(idx)}
                              type="button"
                              onClick={() => {
                                setFocusZone('content');
                                setItemIdx(idx);
                                onSelectTheme(th.id);
                              }}
                              style={{
                                textAlign: 'left',
                                padding: '8px 9px',
                                borderRadius: 10,
                                cursor: 'pointer',
                                background: isFocused ? 'var(--bg-item-hover)' : 'rgba(255,255,255,0.04)',
                                border: isFocused
                                  ? '1.5px solid var(--accent-primary)'
                                  : isActive
                                    ? '1.5px solid var(--accent-secondary)'
                                    : '1px solid var(--border-subtle)',
                                boxShadow: isFocused ? 'var(--glow-primary)' : undefined,
                                color: 'var(--text-primary)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 5,
                                transition: 'all 0.14s ease',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', gap: 3 }}>
                                  {th.swatch.map((col, i) => (
                                    <span
                                      key={i}
                                      style={{
                                        width: 11,
                                        height: 11,
                                        borderRadius: '50%',
                                        background: col,
                                        border: '1px solid rgba(255,255,255,0.45)',
                                      }}
                                    />
                                  ))}
                                </div>
                                {isFocused ? (
                                  focusBadge('enter')
                                ) : isActive ? (
                                  <span
                                    className="font-mono"
                                    style={{
                                      fontSize: 8.5,
                                      fontWeight: 900,
                                      color: 'var(--accent-primary)',
                                    }}
                                  >
                                    {t('settings.themes.active')}
                                  </span>
                                ) : null}
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.15 }}>{th.name}</div>
                              <div style={{ fontSize: 9.5, color: 'var(--text-secondary)', lineHeight: 1.2 }}>
                                {th.subtitle}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Theme Store Section */}
                      <div
                        style={{
                          marginTop: 4,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span
                          className="font-mono"
                          style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-secondary)' }}
                        >
                          {t('settings.themes.storeTitle')}
                        </span>
                        {storeOffline && (
                          <span className="font-mono" style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                            {t('settings.themes.offlineFallback')}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                          gap: 7,
                        }}
                      >
                        {(Array.isArray(storeThemes) ? storeThemes : []).map((item, idx) => {
                          const globalIdx = THEMES.length + idx;
                          const isInstalling = Boolean(installingIds[item.id]);
                          const isInstalled = Boolean(installedIds[item.id] || item.installed);
                          const isFocused = isContentFocused(globalIdx);
                          const swatches = Array.isArray(item.swatch)
                            ? item.swatch
                            : ['#070b14', '#00f5ff', '#ff00aa'];
                          return (
                            <div
                              key={item.id || idx}
                              ref={registerItemRef(globalIdx)}
                              onClick={() => {
                                setFocusZone('content');
                                setItemIdx(globalIdx);
                              }}
                              style={rowStyle(isFocused)}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div style={{ display: 'flex', gap: 2 }}>
                                    {swatches.map((col, i) => (
                                      <span
                                        key={i}
                                        style={{
                                          width: 8,
                                          height: 8,
                                          borderRadius: '50%',
                                          background: col,
                                        }}
                                      />
                                    ))}
                                  </div>
                                  <span style={{ fontSize: 12, fontWeight: 800 }}>{item.name}</span>
                                </div>
                                <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 2 }}>
                                  {item.description} • {Number.isFinite(item.sizeKb) ? item.sizeKb : 0} KB
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                                {isFocused && focusBadge('enter')}
                                <button
                                  type="button"
                                  disabled={isInstalling || isInstalled}
                                  onClick={() => handleInstallStoreTheme(item.id)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '5px 9px',
                                    borderRadius: 8,
                                    border: 'none',
                                    cursor: isInstalled ? 'default' : 'pointer',
                                    background: isInstalled ? 'var(--accent-success)' : 'var(--accent-primary)',
                                    color: 'var(--text-on-accent)',
                                    fontFamily: 'JetBrains Mono, monospace',
                                    fontSize: 9.5,
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  {isInstalled ? <CheckCircle2 size={11} /> : <Download size={11} />}
                                  {isInstalled
                                    ? t('settings.themes.installed')
                                    : isInstalling
                                      ? t('settings.themes.downloading')
                                      : t('settings.themes.download')}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {/* 4. AUDIO & MUSICA */}
                  {activeTab === 'audio' && (
                    <>
                      <div
                        ref={registerItemRef(0)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(0);
                          onUpdateSettings({ sfxEnabled: !settings.sfxEnabled });
                        }}
                        style={{ ...rowStyle(isContentFocused(0)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.audio.sfx')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.audio.sfxDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(0) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.sfxEnabled)}>
                            {settings.sfxEnabled ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(1)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(1);
                          onUpdateSettings({ bgmEnabled: !settings.bgmEnabled });
                        }}
                        style={{ ...rowStyle(isContentFocused(1)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.audio.bgm')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.audio.bgmDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(1) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.bgmEnabled)}>
                            {settings.bgmEnabled ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(2)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(2);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(2)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800 }}>
                            <Volume2 size={14} style={{ color: 'var(--accent-primary)' }} />
                            {t('settings.audio.bgmVolume')}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            {isContentFocused(2) && focusBadge('arrows')}
                            <span className="font-mono" style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-primary)' }}>
                              {settings.bgmVolume}%
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={settings.bgmVolume}
                          onChange={(e) => onUpdateSettings({ bgmVolume: Number(e.target.value) })}
                          style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                        />
                        <div className="font-mono" style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                          ♪ {t('settings.audio.nowPlaying')}:{' '}
                          <strong style={{ color: 'var(--text-primary)' }}>{activeThemeMeta.bgmLabel}</strong>
                        </div>
                      </div>
                    </>
                  )}

                  {/* 5. VIDEO & RETROARCH */}
                  {activeTab === 'video' && (
                    <>
                      <div
                        ref={registerItemRef(0)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(0);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(0)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.video.shader')}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {t('settings.video.shaderDesc')}
                            </div>
                          </div>
                          {isContentFocused(0) && focusBadge('arrows')}
                        </div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                            gap: 6,
                            marginTop: 4,
                          }}
                        >
                          {SHADERS.map((sh) => {
                            const selected = settings.videoShader === sh.id;
                            return (
                              <button
                                key={sh.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playSelect();
                                  onUpdateSettings({ videoShader: sh.id });
                                }}
                                style={{
                                  padding: '7px 10px',
                                  borderRadius: 8,
                                  textAlign: 'left',
                                  border: selected
                                    ? '1.5px solid var(--accent-primary)'
                                    : '1px solid var(--border-subtle)',
                                  background: selected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
                                  color: selected ? 'var(--text-on-accent)' : 'var(--text-primary)',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                {t(sh.labelKey)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(1)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(1);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ integerScaling: !settings.integerScaling });
                        }}
                        style={{ ...rowStyle(isContentFocused(1)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.video.integerScaling')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.video.integerScalingDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(1) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.integerScaling)}>
                            {settings.integerScaling ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div
                        ref={registerItemRef(2)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(2);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({ uiScanlines: !settings.uiScanlines });
                        }}
                        style={{ ...rowStyle(isContentFocused(2)), cursor: 'pointer' }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{t('settings.video.uiScanlines')}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.video.uiScanlinesDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(2) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.uiScanlines)}>
                            {settings.uiScanlines ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {hasDesktopWindowToggle && (
                        <div
                          ref={registerItemRef(3)}
                          onClick={() => {
                            setFocusZone('content');
                            setItemIdx(3);
                            toggleBorderlessFullscreen();
                          }}
                          style={{ ...rowStyle(isContentFocused(3)), cursor: 'pointer' }}
                        >
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 800 }}>
                              {t('settings.video.windowMode')}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {t('settings.video.windowModeDesc')}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                            {isContentFocused(3) && focusBadge('arrows')}
                            <button type="button" style={togglePill(borderlessFullscreen)}>
                              {borderlessFullscreen
                                ? t('settings.video.borderlessFullscreen')
                                : t('settings.video.windowed')}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* 6. VERIFICA ROMSET & BIOS */}
                  {activeTab === 'diagnostics' && (
                    <>
                      {/* Busy Lock Banner */}
                      {isScanBusy && (
                        <div
                          className="font-mono"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            padding: '7px 11px',
                            borderRadius: 9,
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--accent-primary)',
                            color: 'var(--accent-primary)',
                            fontSize: 10,
                            fontWeight: 900,
                            letterSpacing: '0.08em',
                          }}
                        >
                          <RefreshCw size={12} style={{ animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
                          <span>{t('settings.diagnostics.busyBanner')}</span>
                        </div>
                      )}

                      {/* 0. 1-Click Full Scan (ROM + BIOS + Copertine & Dati Aggiuntivi) */}
                      <div
                        ref={registerItemRef(0)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(0);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(0)),
                          flexDirection: isPortrait ? 'column' : 'row',
                          alignItems: isPortrait ? 'flex-start' : 'center',
                          gap: isPortrait ? 8 : 10,
                        }}
                      >
                        <div style={{ minWidth: isPortrait ? '100%' : 180, flex: 1 }}>
                          <div className="font-mono" style={{ fontSize: 11.5, fontWeight: 900, color: 'var(--accent-primary)' }}>
                            {t('settings.diagnostics.fullScanTitle')}
                          </div>
                          <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {t('settings.diagnostics.fullScanDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(0) && focusBadge('enter')}
                          <button
                            type="button"
                            disabled={isScanBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              setFocusZone('content');
                              setItemIdx(0);
                              if (isScanBusy) {
                                soundEngine.playBack();
                                return;
                              }
                              void handleFullScanAll();
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '7px 13px',
                              borderRadius: 8,
                              border: 'none',
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontFamily: 'JetBrains Mono, monospace',
                              fontSize: 10,
                              fontWeight: 900,
                              cursor: isScanBusy ? 'not-allowed' : 'pointer',
                              opacity: isScanBusy ? 0.55 : 1,
                            }}
                          >
                            <RefreshCw
                              size={11}
                              style={{
                                animation: isScanBusy ? 'spin 0.8s linear infinite' : undefined,
                              }}
                            />
                            {isScanBusy ? t('settings.diagnostics.fullScanRunning') : t('settings.diagnostics.fullScanAction')}
                          </button>
                        </div>
                      </div>

                      {/* 1. Scansione Selettiva per Piattaforma (o Tutti) & Verifica BIOS */}
                      <div
                        ref={registerItemRef(1)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(1);
                        }}
                        style={{ ...rowStyle(isContentFocused(1)), flexWrap: 'wrap', gap: 10 }}
                      >
                        <div style={{ minWidth: 160, flex: '1 1 auto' }}>
                          <span className="font-mono" style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-primary)' }}>
                            {t('settings.diagnostics.biosTitle')}
                          </span>
                          <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {t('settings.diagnostics.selectSystemHint')}
                          </div>
                          {diagOffline && (
                            <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                              {t('settings.diagnostics.offlineNote')}
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', flexShrink: 0 }}>
                          <select
                            aria-label={t('settings.diagnostics.selectSystemAria')}
                            value={scanTargetSystem}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              soundEngine.playSpinnerTick(1);
                              setScanTargetSystem(e.target.value);
                            }}
                            className="font-mono"
                            style={{
                              padding: '5px 9px',
                              borderRadius: 7,
                              border: '1px solid var(--border-strong)',
                              background: 'var(--bg-panel-strong)',
                              color: 'var(--text-primary)',
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              maxWidth: 210,
                            }}
                          >
                            {scanSystemOptions.map((opt) => (
                              <option key={opt.id} value={opt.id} style={{ background: '#0b1020', color: '#f8fafc' }}>
                                {opt.name}
                              </option>
                            ))}
                          </select>
                          {isContentFocused(1) && focusBadge('arrows')}
                          <button
                            type="button"
                            disabled={isScanBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              setFocusZone('content');
                              setItemIdx(1);
                              if (isScanBusy) {
                                soundEngine.playBack();
                                return;
                              }
                              soundEngine.playSelect();
                              void runDiagnostics(true);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '6px 11px',
                              borderRadius: 8,
                              border: 'none',
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontFamily: 'JetBrains Mono, monospace',
                              fontSize: 10,
                              fontWeight: 800,
                              cursor: isScanBusy ? 'not-allowed' : 'pointer',
                              opacity: isScanBusy ? 0.55 : 1,
                            }}
                          >
                            <RefreshCw
                              size={11}
                              style={{ animation: scanningDiag ? 'spin 0.8s linear infinite' : undefined }}
                            />
                            {scanningDiag ? t('settings.diagnostics.scanning') : t('settings.diagnostics.rescan')}
                          </button>
                        </div>
                      </div>

                      {/* 2. Live Artwork Scraper (Libretro Thumbnails) */}
                      <div
                        ref={registerItemRef(2)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(2);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(2)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: isPortrait ? 'column' : 'row',
                            alignItems: isPortrait ? 'flex-start' : 'center',
                            justifyContent: 'space-between',
                            gap: isPortrait ? 8 : 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ minWidth: isPortrait ? '100%' : 190, flex: 1 }}>
                            <div
                              className="font-mono"
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                color: 'var(--accent-primary)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <ImageDown size={13} />
                              {t('settings.diagnostics.scraperTitle')}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {t('settings.diagnostics.scraperDesc')}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                            {isContentFocused(2) && focusBadge('enter')}
                            <button
                              type="button"
                              disabled={isScanBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFocusZone('content');
                                setItemIdx(2);
                                if (isScanBusy) {
                                  soundEngine.playBack();
                                  return;
                                }
                                void handleStartScraper();
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '6px 11px',
                                borderRadius: 8,
                                border: 'none',
                                background: 'var(--accent-primary)',
                                color: 'var(--text-on-accent)',
                                fontFamily: 'JetBrains Mono, monospace',
                                fontSize: 10,
                                fontWeight: 900,
                                cursor: isScanBusy ? 'not-allowed' : 'pointer',
                                opacity: isScanBusy ? 0.55 : 1,
                              }}
                            >
                              {scrapeProgress?.status === 'running' || scraperStarting ? (
                                <RefreshCw
                                  size={11}
                                  style={{ animation: 'spin 0.8s linear infinite' }}
                                />
                              ) : scrapeProgress?.status === 'completed' ? (
                                <CheckCircle2 size={11} />
                              ) : (
                                <ImageDown size={11} />
                              )}
                              {scrapeProgress?.status === 'running' || scraperStarting
                                ? t('settings.diagnostics.scraperRunning', { percent: scrapeProgress?.percent ?? 0 })
                                : t('settings.diagnostics.scraperAction')}
                            </button>
                          </div>
                        </div>

                        {/* Live Animated Progress Bar */}
                        {scrapeProgress && (
                          <div
                            style={{
                              padding: '7px 9px',
                              borderRadius: 8,
                              background: 'rgba(0,0,0,0.28)',
                              border:
                                scrapeProgress.status === 'completed'
                                  ? '1px solid rgba(74, 222, 128, 0.45)'
                                  : '1px solid var(--border-subtle)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 5,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                fontSize: 10,
                              }}
                            >
                              <span
                                className="font-mono"
                                style={{
                                  color:
                                    scrapeProgress.status === 'completed'
                                      ? '#4ade80'
                                      : 'var(--text-primary)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {scrapeProgress.status === 'completed'
                                  ? `✓ ${scrapeProgress.currentGame || t('settings.diagnostics.scraperCompleted')}`
                                  : scrapeProgress.currentGame || t('settings.diagnostics.scraperScanning')}
                              </span>
                              <div
                                className="font-mono"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  flexShrink: 0,
                                  fontSize: 9.5,
                                  fontWeight: 800,
                                }}
                              >
                                {lastUpdatedSystem && (
                                  <span
                                    style={{
                                      padding: '1px 6px',
                                      borderRadius: 999,
                                      background: 'rgba(34, 197, 94, 0.18)',
                                      border: '1px solid rgba(74, 222, 128, 0.4)',
                                      color: '#4ade80',
                                      fontSize: 9,
                                      fontWeight: 800,
                                    }}
                                  >
                                    {t('settings.diagnostics.scraperUpdated', { system: lastUpdatedSystem })}
                                  </span>
                                )}
                                <span style={{ color: '#4ade80' }}>
                                  {scrapeProgress.foundBoxarts} PNG
                                </span>
                                <span style={{ color: 'var(--accent-primary)' }}>
                                  {scrapeProgress.percent}%
                                </span>
                              </div>
                            </div>

                            <div
                              style={{
                                width: '100%',
                                height: 7,
                                borderRadius: 999,
                                background: 'rgba(255,255,255,0.08)',
                                overflow: 'hidden',
                              }}
                            >
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.max(2, scrapeProgress.percent)}%` }}
                                transition={{ duration: 0.25, ease: 'easeOut' }}
                                style={{
                                  height: '100%',
                                  borderRadius: 999,
                                  background:
                                    scrapeProgress.status === 'completed'
                                      ? 'linear-gradient(90deg, #22c55e, #4ade80)'
                                      : 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))',
                                  boxShadow: 'var(--glow-primary)',
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {scraperError && (
                          <div
                            className="font-mono"
                            style={{
                              fontSize: 9.5,
                              color: '#fca5a5',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <ShieldAlert size={11} />
                            {scraperError}
                          </div>
                        )}
                      </div>

                      {/* 3. Immagine Preferita (Boxart / Screenshot) */}
                      <div
                        ref={registerItemRef(3)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(3);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(3)),
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <div
                              className="font-mono"
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                color: 'var(--accent-primary)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <ImageIcon size={13} />
                              {t('settings.diagnostics.preferredArtworkTitle')}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {t('settings.diagnostics.preferredArtworkDesc')}
                            </div>
                          </div>
                          {isContentFocused(3) && focusBadge('arrows')}
                        </div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                            gap: 6,
                          }}
                        >
                          {(
                            [
                              { id: 'boxart', label: t('settings.diagnostics.artworkBoxart') },
                              { id: 'snap', label: t('settings.diagnostics.artworkSnap') },
                            ] as const
                          ).map((opt) => {
                            const selected = (settings.preferredArtwork ?? 'boxart') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFocusZone('content');
                                  setItemIdx(3);
                                  soundEngine.playSelect();
                                  onUpdateSettings({ preferredArtwork: opt.id });
                                }}
                                style={{
                                  padding: '7px 10px',
                                  borderRadius: 8,
                                  textAlign: 'center',
                                  border: selected
                                    ? '1.5px solid var(--accent-primary)'
                                    : '1px solid var(--border-subtle)',
                                  background: selected ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
                                  color: selected ? 'var(--text-on-accent)' : 'var(--text-primary)',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  boxShadow: selected ? 'var(--glow-primary)' : undefined,
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 4. Video Preview Automatici */}
                      <div
                        ref={registerItemRef(4)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(4);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({
                            videoPreviewEnabled: !(settings.videoPreviewEnabled ?? true),
                          });
                        }}
                        style={{ ...rowStyle(isContentFocused(4)), cursor: 'pointer' }}
                      >
                        <div>
                          <div
                            className="font-mono"
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              color: 'var(--accent-primary)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Film size={13} />
                            {t('settings.diagnostics.videoPreviewTitle')}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {t('settings.diagnostics.videoPreviewDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(4) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.videoPreviewEnabled ?? true)}>
                            {(settings.videoPreviewEnabled ?? true) ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* 5: Toggle Logo Gioco (Wheel) in Alto al Centro */}
                      <div
                        ref={registerItemRef(5)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(5);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({
                            showWheelLogo: !(settings.showWheelLogo ?? true),
                          });
                        }}
                        style={{ ...rowStyle(isContentFocused(5)), cursor: 'pointer' }}
                      >
                        <div>
                          <div
                            className="font-mono"
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              color: 'var(--accent-primary)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Sparkles size={13} />
                            {t('settings.diagnostics.wheelLogoTitle')}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {t('settings.diagnostics.wheelLogoDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(5) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.showWheelLogo ?? true)}>
                            {(settings.showWheelLogo ?? true) ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* 6: Toggle Box Art in Basso a Sinistra */}
                      <div
                        ref={registerItemRef(6)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(6);
                          soundEngine.playSpinnerTick(1.2);
                          onUpdateSettings({
                            showBoxartOverlay: !(settings.showBoxartOverlay ?? true),
                          });
                        }}
                        style={{ ...rowStyle(isContentFocused(6)), cursor: 'pointer' }}
                      >
                        <div>
                          <div
                            className="font-mono"
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              color: 'var(--accent-primary)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Layers size={13} />
                            {t('settings.diagnostics.boxartOverlayTitle')}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {t('settings.diagnostics.boxartOverlayDesc')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(6) && focusBadge('arrows')}
                          <button type="button" style={togglePill(settings.showBoxartOverlay ?? true)}>
                            {(settings.showBoxartOverlay ?? true) ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* Toast Credenziali Salvate */}
                      <AnimatePresence>
                        {credToast && (
                          <motion.div
                            key="cred-toast"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.16 }}
                            className="font-mono"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 7,
                              padding: '7px 12px',
                              borderRadius: 9,
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontSize: 10.5,
                              fontWeight: 900,
                              letterSpacing: '0.06em',
                              boxShadow: 'var(--glow-primary)',
                            }}
                          >
                            <CheckCircle2 size={13} />
                            <span>{credToast}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* 7, 8, 9: Credenziali ScreenScraper.fr & TheGamesDB */}
                      {(
                        [
                          {
                            idx: 7,
                            field: 'screenscraper_user' as const,
                            label: t('settings.diagnostics.credUserLabel'),
                            masked: false,
                          },
                          {
                            idx: 8,
                            field: 'screenscraper_pass' as const,
                            label: t('settings.diagnostics.credPassLabel'),
                            masked: true,
                          },
                          {
                            idx: 9,
                            field: 'thegamesdb_api_key' as const,
                            label: t('settings.diagnostics.credTgdbLabel'),
                            masked: true,
                          },
                        ] as const
                      ).map((credItem) => {
                        const rawVal = scraperCreds[credItem.field] ?? '';
                        const configured = rawVal.trim().length > 0;
                        const displayVal = configured
                          ? credItem.masked
                            ? '••••••••'
                            : rawVal
                          : t('settings.diagnostics.credEnterPrompt');
                        return (
                          <div
                            key={credItem.field}
                            ref={registerItemRef(credItem.idx)}
                            onClick={() => {
                              setFocusZone('content');
                              setItemIdx(credItem.idx);
                              soundEngine.playSelect();
                              setOskField(credItem.field);
                            }}
                            style={{
                              ...rowStyle(isContentFocused(credItem.idx)),
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                className="font-mono"
                                style={{
                                  fontSize: 11,
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                <KeyRound size={12} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                                <span>{credItem.label}</span>
                              </div>
                              <div
                                className="font-mono"
                                style={{
                                  fontSize: 10,
                                  color: configured ? 'var(--text-secondary)' : 'var(--text-muted)',
                                  marginTop: 2,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {displayVal}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                              <span
                                className="font-mono"
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  fontSize: 9,
                                  fontWeight: 900,
                                  letterSpacing: '0.05em',
                                  background: configured ? 'var(--accent-primary)' : 'rgba(255,255,255,0.06)',
                                  color: configured ? 'var(--text-on-accent)' : 'var(--text-muted)',
                                  border: configured
                                    ? '1px solid var(--accent-primary)'
                                    : '1px solid var(--border-subtle)',
                                }}
                              >
                                {configured ? t('settings.diagnostics.credConfigured') : t('settings.diagnostics.credNotSet')}
                              </span>
                              {isContentFocused(credItem.idx) && focusBadge('enter')}
                            </div>
                          </div>
                        );
                      })}

                      {/* BIOS Traffic-Light Table */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isPortrait ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                          gap: 6,
                        }}
                      >
                        {(Array.isArray(biosList) ? biosList : []).map((b, idx) => (
                          <div
                            key={b.file || `bios-${idx}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '7px 10px',
                              borderRadius: 9,
                              background: 'rgba(255,255,255,0.035)',
                              border: `1px solid ${b.present ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.45)'}`,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div className="font-mono" style={{ fontSize: 11, fontWeight: 800 }}>
                                {b.file}
                              </div>
                              <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                                {b.system} • <span className="font-mono">{b.md5 || '—'}</span>
                              </div>
                            </div>
                            <span
                              className="font-mono"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '2px 7px',
                                borderRadius: 999,
                                fontSize: 9.5,
                                fontWeight: 900,
                                background: b.present ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.2)',
                                color: b.present ? '#4ade80' : '#f87171',
                                flexShrink: 0,
                              }}
                            >
                              {b.present ? <CheckCircle2 size={10} /> : <ShieldAlert size={10} />}
                              {b.present ? t('settings.diagnostics.present') : t('settings.diagnostics.missing')}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* ROMset Integrity Summary */}
                      {romset && (
                        <div
                          style={{
                            padding: '9px 12px',
                            borderRadius: 10,
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid var(--border-subtle)',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                            gap: 8,
                            textAlign: 'center',
                          }}
                        >
                          <div>
                            <div className="font-display" style={{ fontSize: 16, fontWeight: 900, color: '#4ade80' }}>
                              {Number.isFinite(romset.verified) ? romset.verified : 0}/
                              {Number.isFinite(romset.totalGames) ? romset.totalGames : 0}
                            </div>
                            <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-secondary)' }}>
                              {t('settings.diagnostics.verified')}
                            </div>
                          </div>
                          <div>
                            <div
                              className="font-display"
                              style={{
                                fontSize: 16,
                                fontWeight: 900,
                                color: (romset.missing ?? 0) > 0 ? '#facc15' : '#4ade80',
                              }}
                            >
                              {Number.isFinite(romset.missing) ? romset.missing : 0}
                            </div>
                            <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-secondary)' }}>
                              {t('settings.diagnostics.missingCount')}
                            </div>
                          </div>
                          <div>
                            <div
                              className="font-display"
                              style={{
                                fontSize: 16,
                                fontWeight: 900,
                                color: (romset.corrupted ?? 0) > 0 ? '#f87171' : '#4ade80',
                              }}
                            >
                              {Number.isFinite(romset.corrupted) ? romset.corrupted : 0}
                            </div>
                            <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-secondary)' }}>
                              {t('settings.diagnostics.corrupted')}
                            </div>
                          </div>
                          <div>
                            <div className="font-display" style={{ fontSize: 16, fontWeight: 900, color: 'var(--accent-primary)' }}>
                              {Number.isFinite(romset.totalSizeMb) && romset.totalSizeMb > 0
                                ? `${(romset.totalSizeMb / 1024).toFixed(1)} GB`
                                : 'LOCAL'}
                            </div>
                            <div className="font-mono" style={{ fontSize: 9, color: 'var(--text-secondary)' }}>
                              {t('settings.diagnostics.totalSize')}
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* 7. AGGIORNAMENTI & INFO */}
                  {activeTab === 'updates' && (
                    <>
                      <div
                        ref={registerItemRef(0)}
                        onClick={() => {
                          setFocusZone('content');
                          setItemIdx(0);
                        }}
                        style={{
                          ...rowStyle(isContentFocused(0)),
                          flexDirection: isPortrait ? 'column' : 'row',
                          alignItems: isPortrait ? 'flex-start' : 'center',
                          gap: isPortrait ? 8 : 10,
                        }}
                      >
                        <div style={{ minWidth: isPortrait ? '100%' : 180, flex: 1 }}>
                          <div className="font-display" style={{ fontSize: 15, fontWeight: 900, color: 'var(--accent-primary)' }}>
                            SpinCade v{APP_VERSION}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {t('settings.updates.installedVersion')} • {isCabinetMode ? 'RetroLab OS' : 'SpinCade'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                          {isContentFocused(0) && focusBadge('enter')}
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playSelect();
                              void runUpdateCheck();
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '7px 12px',
                              borderRadius: 8,
                              border: 'none',
                              background: 'var(--accent-primary)',
                              color: 'var(--text-on-accent)',
                              fontFamily: 'JetBrains Mono, monospace',
                              fontSize: 10,
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            <RefreshCw
                              size={12}
                              style={{ animation: checkingUpdate ? 'spin 0.8s linear infinite' : undefined }}
                            />
                            {checkingUpdate ? t('settings.updates.checking') : t('settings.updates.checkBtn')}
                          </button>
                        </div>
                      </div>

                      {updateResult && (
                        <div
                          ref={registerItemRef(1)}
                          onClick={() => {
                            setFocusZone('content');
                            setItemIdx(1);
                          }}
                          style={{
                            ...rowStyle(isContentFocused(1)),
                            flexDirection: 'column',
                            alignItems: 'stretch',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800 }}>
                              <CheckCircle2 size={14} style={{ color: 'var(--accent-success)' }} />
                              {updateResult.updateAvailable
                                ? t('settings.updates.updateFound', { version: updateResult.latestVersion })
                                : t('settings.updates.upToDate')}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                              {isContentFocused(1) && focusBadge('enter')}
                              <button
                                type="button"
                                onClick={handleDownloadUpdate}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '5px 10px',
                                  borderRadius: 8,
                                  border: '1px solid var(--border-strong)',
                                  background: updateReady ? 'var(--accent-success)' : 'rgba(255,255,255,0.08)',
                                  color: updateReady ? 'var(--text-on-accent)' : 'var(--text-primary)',
                                  fontFamily: 'JetBrains Mono, monospace',
                                  fontSize: 9.5,
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                <Download size={11} />
                                {updateReady
                                  ? t('settings.updates.readyToInstall')
                                  : downloadingUpdate
                                    ? t('settings.updates.downloading')
                                    : t('settings.updates.downloadUpdate')}
                              </button>
                            </div>
                          </div>

                          <div className="font-mono" style={{ fontSize: 10, color: 'var(--accent-primary)', fontWeight: 700 }}>
                            {t('settings.updates.changelog')} (v{updateResult.latestVersion || APP_VERSION}):
                          </div>
                          <ul
                            style={{
                              margin: 0,
                              paddingLeft: 16,
                              fontSize: 11,
                              lineHeight: 1.45,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {(Array.isArray(updateResult.changelog) ? updateResult.changelog : []).map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Scrolling Arcade License, Brand Logos & Tribute Credits Roll */}
                      <div
                        className="spincade-credits-viewport"
                        style={{
                          position: 'relative',
                          flex: '1 1 240px',
                          minHeight: isPortrait ? 210 : 240,
                          borderRadius: 12,
                          background: 'linear-gradient(180deg, rgba(4,7,16,0.72) 0%, rgba(8,12,24,0.86) 100%)',
                          border: '1px solid var(--border-subtle)',
                          overflow: 'hidden',
                          padding: '0 16px',
                          maskImage:
                            'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
                          WebkitMaskImage:
                            'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
                        }}
                      >
                        <div className="spincade-credits-track">
                          {[0, 1].map((dup) => (
                            <div
                              key={dup}
                              aria-hidden={dup === 1}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 18,
                                paddingTop: 28,
                                paddingBottom: 44,
                                textAlign: 'center',
                              }}
                            >
                              {/* SpinCade × RetroLab Custom Brand Logos (Prominent) */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, flexWrap: 'wrap' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 11 }}>
                                  <svg width="42" height="42" viewBox="0 0 24 24" fill="none" style={{ filter: 'drop-shadow(0 0 8px var(--accent-primary))' }}>
                                    <circle cx="12" cy="12" r="9.5" stroke="var(--accent-primary)" strokeWidth="2" strokeDasharray="16 6" />
                                    <circle cx="12" cy="12" r="4.8" stroke="var(--accent-secondary)" strokeWidth="2" />
                                    <circle cx="12" cy="12" r="2.1" fill="var(--accent-primary)" />
                                  </svg>
                                  <div style={{ textAlign: 'left' }}>
                                    <div className="font-display" style={{ fontSize: 18, fontWeight: 900, letterSpacing: '0.18em', color: 'var(--accent-primary)' }}>
                                      SPINCADE
                                    </div>
                                    <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)', letterSpacing: '0.14em' }}>
                                      ARCADE FRONTEND v{APP_VERSION}
                                    </div>
                                  </div>
                                </div>
                                <span style={{ color: 'var(--text-muted)', fontSize: 15, fontWeight: 700 }}>×</span>
                                <div
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 9,
                                    padding: '7px 14px',
                                    borderRadius: 10,
                                    border: '1.5px solid var(--border-strong)',
                                    background: 'rgba(255,255,255,0.05)',
                                    boxShadow: 'var(--glow-primary)',
                                  }}
                                >
                                  <Cpu size={20} style={{ color: 'var(--accent-secondary)' }} />
                                  <span className="font-display" style={{ fontSize: 14.5, fontWeight: 900, letterSpacing: '0.16em', color: 'var(--text-primary)' }}>
                                    RETROLAB
                                  </span>
                                </div>
                              </div>

                              {/* Freeware / Personal Use License (Localized IT/EN/ES/DE/FR) */}
                              {(() => {
                                const loc = (
                                  {
                                    it: {
                                      licTitle: 'LICENZA FREEWARE • USO PERSONALE (ALL RIGHTS RESERVED)',
                                      licBody:
                                        "Distribuito gratuitamente esclusivamente per uso personale e non commerciale. Tutti i diritti sul codice, sul design e sul marchio sono riservati all'autore. Nessuna ROM o BIOS protetto da copyright è incluso in questo software.",
                                      tribTitle: '★ TRIBUTO & RINGRAZIAMENTO ALLE LEGGENDE DEL GAMING ★',
                                      tribBody:
                                        'Questo progetto nasce come tributo appassionato per ringraziare le storiche case che hanno creato capolavori videoludici, grafici e musicali indimenticabili. Le tracce audio e MIDI incluse sono remake/arrangiamenti tributo senza DRM. Tutti i marchi appartengono ai rispettivi proprietari.',
                                      ossTitle: 'COMPONENTI OPEN-SOURCE UTILIZZATI',
                                    },
                                    en: {
                                      licTitle: 'FREEWARE LICENSE • PERSONAL USE ONLY (ALL RIGHTS RESERVED)',
                                      licBody:
                                        'Distributed free of charge strictly for personal, private, non-commercial use. All rights to the source code, design, and branding remain reserved to the author. No copyrighted ROMs or BIOS files are included with this software.',
                                      tribTitle: '★ TRIBUTE & THANKS TO GAMING LEGENDS ★',
                                      tribBody:
                                        'This project is a heartfelt fan tribute thanking the legendary studios that created unforgettable video game, visual, and musical masterpieces. Included audio and MIDI tracks are DRM-free tribute remakes/arrangements. All trademarks belong to their respective owners.',
                                      ossTitle: 'THIRD-PARTY OPEN-SOURCE COMPONENTS',
                                    },
                                    es: {
                                      licTitle: 'LICENCIA FREEWARE • USO PERSONAL (ALL RIGHTS RESERVED)',
                                      licBody:
                                        'Distribuido gratuitamente solo para uso personal y no comercial. Todos los derechos sobre el código, el diseño y la marca pertenecen al autor. Este software no incluye ROMs ni BIOS con derechos de autor.',
                                      tribTitle: '★ TRIBUTO Y AGRADECIMIENTO A LAS LEYENDAS DEL GAMING ★',
                                      tribBody:
                                        'Este proyecto nace como un tributo apasionado para agradecer a los estudios históricos que crearon obras maestras inolvidables. Las pistas de audio y MIDI incluidas son remakes tributo sin DRM. Todas las marcas pertenecen a sus respectivos propietarios.',
                                      ossTitle: 'COMPONENTES OPEN-SOURCE UTILIZADOS',
                                    },
                                    de: {
                                      licTitle: 'FREEWARE-LIZENZ • NUR FÜR DEN PRIVATGEBRAUCH (ALL RIGHTS RESERVED)',
                                      licBody:
                                        'Kostenlos ausschließlich für den privaten, nicht-kommerziellen Gebrauch. Alle Rechte an Code, Design und Marke bleiben dem Autor vorbehalten. Es sind keine urheberrechtlich geschützten ROMs oder BIOS-Dateien enthalten.',
                                      tribTitle: '★ TRIBUT & DANK AN DIE GAMING-LEGENDEN ★',
                                      tribBody:
                                        'Dieses Projekt ist ein leidenschaftliches Fan-Tribut an die legendären Studios hinter unvergesslichen Videospiel- und Musikklassikern. Enthaltene Audio- und MIDI-Tracks sind DRM-freie Tribut-Remakes. Alle Marken gehören ihren jeweiligen Eigentümern.',
                                      ossTitle: 'VERWENDETE OPEN-SOURCE-KOMPONENTEN',
                                    },
                                    fr: {
                                      licTitle: 'LICENCE FREEWARE • USAGE PERSONNEL (ALL RIGHTS RESERVED)',
                                      licBody:
                                        "Distribué gratuitement exclusivement pour un usage personnel et non commercial. Tous les droits sur le code, le design et la marque sont réservés à l'auteur. Aucune ROM ni aucun BIOS protégé n'est inclus dans ce logiciel.",
                                      tribTitle: '★ HOMMAGE & REMERCIEMENTS AUX LÉGENDES DU JEU VIDÉO ★',
                                      tribBody:
                                        "Ce projet est un hommage passionné remerciant les studios historiques ayant créé des chefs-d'œuvre vidéoludiques et musicaux inoubliables. Les pistes audio et MIDI incluses sont des remakes hommage sans DRM. Toutes les marques appartiennent à leurs propriétaires respectifs.",
                                      ossTitle: 'COMPOSANTS OPEN-SOURCE UTILISÉS',
                                    },
                                  } as const
                                )[lang] ?? {
                                  licTitle: 'FREEWARE LICENSE • PERSONAL USE ONLY (ALL RIGHTS RESERVED)',
                                  licBody:
                                    'Distributed free of charge strictly for personal, private, non-commercial use. All rights reserved to the author. No copyrighted ROMs or BIOS files are included.',
                                  tribTitle: '★ TRIBUTE & THANKS TO GAMING LEGENDS ★',
                                  tribBody:
                                    'This project is a heartfelt fan tribute thanking the legendary studios behind unforgettable gaming and musical masterpieces. Included audio/MIDI tracks are DRM-free tribute remakes. All trademarks belong to their respective owners.',
                                  ossTitle: 'THIRD-PARTY OPEN-SOURCE COMPONENTS',
                                };
                                return (
                                  <>
                                    <div style={{ maxWidth: 520 }}>
                                      <div className="font-mono" style={{ fontSize: 9.5, fontWeight: 900, color: 'var(--accent-primary)', letterSpacing: '0.14em' }}>
                                        {loc.licTitle}
                                      </div>
                                      <div className="font-display" style={{ fontSize: 12, fontWeight: 800, marginTop: 4, color: 'var(--text-primary)' }}>
                                        SpinCade v{APP_VERSION} — by Davide A. Cusano — RetroLab © 2026
                                      </div>
                                      <p style={{ fontSize: 10.5, lineHeight: 1.5, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
                                        {loc.licBody}
                                      </p>
                                    </div>

                                    <div style={{ maxWidth: 540 }}>
                                      <div className="font-mono" style={{ fontSize: 9.5, fontWeight: 900, color: 'var(--accent-gold)', letterSpacing: '0.14em' }}>
                                        {loc.tribTitle}
                                      </div>
                                      <p style={{ fontSize: 10.5, lineHeight: 1.5, color: 'var(--text-secondary)', margin: '6px 0 10px' }}>
                                        {loc.tribBody}
                                      </p>
                                      <div
                                        style={{
                                          display: 'flex',
                                          flexWrap: 'wrap',
                                          justifyContent: 'center',
                                          gap: 6,
                                        }}
                                      >
                                        {[
                                          { label: 'NINTENDO', color: '#ef4444' },
                                          { label: 'SEGA', color: '#38bdf8' },
                                          { label: 'CAPCOM', color: '#facc15' },
                                          { label: 'SNK', color: '#60a5fa' },
                                          { label: 'id SOFTWARE', color: '#f97316' },
                                          { label: 'DELPHINE SOFTWARE', color: '#2dd4bf' },
                                          { label: 'ELECTRONIC ARTS', color: '#fbbf24' },
                                          { label: 'NAMCO', color: '#fb7185' },
                                          { label: 'TAITO', color: '#22d3ee' },
                                          { label: 'KONAMI', color: '#f43f5e' },
                                          { label: 'ATARI', color: '#fb923c' },
                                          { label: 'NEC', color: '#818cf8' },
                                          { label: 'SONY', color: '#cbd5e1' },
                                          { label: 'COMMODORE', color: '#a78bfa' },
                                        ].map((brand) => (
                                          <span
                                            key={brand.label}
                                            className="font-display"
                                            style={{
                                              padding: '5px 12px',
                                              borderRadius: 7,
                                              fontSize: 10.5,
                                              fontWeight: 900,
                                              letterSpacing: '0.11em',
                                              color: brand.color,
                                              background: 'rgba(255,255,255,0.04)',
                                              border: `1px solid ${brand.color}55`,
                                            }}
                                          >
                                            {brand.label}
                                          </span>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)', lineHeight: 1.55, maxWidth: 520 }}>
                                      <div style={{ color: 'var(--text-secondary)', fontWeight: 800, marginBottom: 2 }}>
                                        {loc.ossTitle}
                                      </div>
                                      SpessaSynth (Apache 2.0) • TimGM6mb.sf2 (GPL) • RetroArch / Libretro (GPLv3) • React • Vite • FastAPI
                                    </div>
                                  </>
                                );
                              })()}
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </SettingsTabErrorBoundary>
              </div>
            </div>

            {/* Contextual Bottom Navigation Hint */}
            <div
              className="font-mono"
              style={{
                padding: '6px 12px',
                borderTop: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.28)',
                fontSize: 9.5,
                color: wizardActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                fontWeight: wizardActive ? 800 : 600,
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              {bottomHint}
            </div>
          </motion.div>

          {/* 100% Arcade Virtual Keyboard Overlay */}
          <OnScreenKeyboard
            open={oskField !== null}
            title={
              oskField === 'screenscraper_user'
                ? t('settings.diagnostics.credUserLabel')
                : oskField === 'screenscraper_pass'
                  ? t('settings.diagnostics.credPassLabel')
                  : t('settings.diagnostics.credTgdbLabel')
            }
            initialValue={oskField ? scraperCreds[oskField] : ''}
            isPassword={oskField === 'screenscraper_pass' || oskField === 'thegamesdb_api_key'}
            onConfirm={(val) => {
              void handleConfirmOsk(val);
            }}
            onCancel={() => setOskField(null)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
