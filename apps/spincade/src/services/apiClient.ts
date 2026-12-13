import pkg from '../../package.json';
import { SYSTEMS } from '../data/catalog';
import {
  BiosDiagnosticItem,
  DemoType,
  GameArtworkUrls,
  GameEntry,
  LaunchGameResult,
  Orientation,
  RomsetSummary,
  ScraperCredentials,
  StoreThemeItem,
  SystemId,
  UpdateCheckResult,
} from '../types';

const API_BASE =
  typeof window !== 'undefined' &&
  window.location.protocol.startsWith('http') &&
  window.location.port !== '5173' &&
  window.location.port !== '4173'
    ? window.location.origin
    : 'http://127.0.0.1:8080';

async function fetchJsonWithTimeout<T>(path: string, init?: RequestInit, timeoutMs = 1800): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function shortenHash(hash: string): string {
  const clean = hash.trim();
  if (clean.length > 16) {
    return `${clean.slice(0, 8)}…${clean.slice(-4)}`;
  }
  return clean || '—';
}

function extractSwatchColors(raw: unknown): [string, string, string] {
  const fallback: [string, string, string] = ['#070b14', '#00f5ff', '#ff00aa'];
  if (Array.isArray(raw)) {
    const valid = raw.filter((c): c is string => typeof c === 'string' && c.trim().length > 0);
    if (valid.length >= 3) return [valid[0], valid[1], valid[2]];
    if (valid.length === 2) return [valid[0], valid[1], fallback[2]];
    if (valid.length === 1) return [valid[0], fallback[1], fallback[2]];
    return fallback;
  }
  if (typeof raw === 'string') {
    const matches = raw.match(/#[0-9a-fA-F]{3,8}/g);
    if (matches && matches.length >= 3) return [matches[0], matches[1], matches[2]];
    if (matches && matches.length === 2) return [matches[0], matches[1], fallback[2]];
    if (matches && matches.length === 1) return [matches[0], fallback[1], fallback[2]];
  }
  return fallback;
}

function normalizeStoreThemes(raw: unknown): StoreThemeItem[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else {
    const obj = asRecord(raw);
    if (obj) {
      if (Array.isArray(obj.community)) {
        list = obj.community;
      } else if (Array.isArray(obj.themes)) {
        const communityOnly = obj.themes.filter((t) => {
          const rec = asRecord(t);
          return rec?.category === 'community';
        });
        list = communityOnly.length > 0 ? communityOnly : obj.themes;
      } else if (Array.isArray(obj.items)) {
        list = obj.items;
      }
    }
  }

  return list
    .map((entry, idx): StoreThemeItem | null => {
      const rec = asRecord(entry);
      if (!rec) return null;
      const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id : `theme-${idx}`;
      const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name : id;
      const author = typeof rec.author === 'string' && rec.author.trim() ? rec.author : 'RetroLab Community';
      const version = typeof rec.version === 'string' && rec.version.trim() ? rec.version : '1.0.0';
      const description =
        (typeof rec.description === 'string' && rec.description.trim()) ||
        (typeof rec.subtitle === 'string' && rec.subtitle.trim()) ||
        'Community Theme';
      const sizeKb = toSafeNumber(rec.sizeKb ?? rec.size_kb, 240);
      const installed = Boolean(rec.installed);

      return {
        id,
        name,
        author,
        version,
        description,
        swatch: extractSwatchColors(rec.swatch),
        sizeKb,
        installed,
      };
    })
    .filter((item): item is StoreThemeItem => item !== null);
}

function normalizeBiosResponse(raw: unknown): BiosDiagnosticItem[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else {
    const obj = asRecord(raw);
    if (obj) {
      if (Array.isArray(obj.items)) list = obj.items;
      else if (Array.isArray(obj.bios)) list = obj.bios;
      else if (Array.isArray(obj.files)) list = obj.files;
    }
  }

  return list
    .map((entry, idx): BiosDiagnosticItem | null => {
      const rec = asRecord(entry);
      if (!rec) return null;
      const file =
        (typeof rec.file === 'string' && rec.file.trim()) ||
        (typeof rec.filename === 'string' && rec.filename.trim()) ||
        `bios-${idx}.bin`;
      const system =
        (typeof rec.system_name === 'string' && rec.system_name.trim()) ||
        (typeof rec.system === 'string' && rec.system.trim()) ||
        'System';
      const rawHash =
        (typeof rec.md5 === 'string' && rec.md5.trim()) ||
        (typeof rec.actual_md5 === 'string' && rec.actual_md5.trim()) ||
        (typeof rec.expected_md5 === 'string' && rec.expected_md5.trim()) ||
        '—';
      const present =
        typeof rec.present === 'boolean'
          ? rec.present
          : typeof rec.status === 'string'
            ? rec.status.toLowerCase() === 'ok'
            : false;
      const required = Boolean(rec.required);

      return {
        file,
        system,
        md5: shortenHash(rawHash),
        present,
        required,
      };
    })
    .filter((item): item is BiosDiagnosticItem => item !== null);
}

function normalizeRomsetResponse(raw: unknown): RomsetSummary {
  const nowTime = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const obj = asRecord(raw);
  if (!obj) {
    return { ...MOCK_ROMSET_SUMMARY, lastScan: nowTime };
  }

  // Backend FastAPI schema: { roms_dir, status, summary: { catalog_games, disk_files, ... }, warnings: [...] }
  const summary = asRecord(obj.summary);
  if (summary) {
    const catalogGames = toSafeNumber(summary.catalog_games, 0);
    const diskFiles = toSafeNumber(summary.disk_files, 0);
    const validDiskFiles = toSafeNumber(summary.valid_disk_files, 0);
    const corrupted = toSafeNumber(summary.empty_or_corrupt, 0);
    const missing = toSafeNumber(summary.missing_parents, 0) + toSafeNumber(summary.invalid_extension, 0);
    const totalGames = catalogGames > 0 ? catalogGames : diskFiles;
    const verified =
      catalogGames > 0
        ? Math.max(0, catalogGames - corrupted - missing)
        : Math.max(0, validDiskFiles);
    const totalSizeMb = toSafeNumber(summary.total_size_mb ?? obj.totalSizeMb, 0);

    return {
      totalGames,
      verified,
      missing,
      corrupted,
      totalSizeMb,
      lastScan: typeof obj.lastScan === 'string' && obj.lastScan ? obj.lastScan : nowTime,
    };
  }

  // Frontend camelCase schema fallback
  const totalGames = toSafeNumber(obj.totalGames ?? obj.total_games, 0);
  const corrupted = toSafeNumber(obj.corrupted, 0);
  const missing = toSafeNumber(obj.missing, 0);
  const verified = toSafeNumber(obj.verified, Math.max(0, totalGames - corrupted - missing));
  const totalSizeMb = toSafeNumber(obj.totalSizeMb ?? obj.total_size_mb, 0);

  return {
    totalGames,
    verified,
    missing,
    corrupted,
    totalSizeMb,
    lastScan: typeof obj.lastScan === 'string' && obj.lastScan ? obj.lastScan : nowTime,
  };
}

function normalizeChangelog(rawChangelog: unknown, rawReleaseNotes: unknown): string[] {
  if (Array.isArray(rawChangelog)) {
    const lines = rawChangelog
      .filter((item): item is string => typeof item === 'string')
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length > 0) return lines;
  }

  const textSource =
    (typeof rawChangelog === 'string' && rawChangelog.trim()) ||
    (typeof rawReleaseNotes === 'string' && rawReleaseNotes.trim()) ||
    '';

  if (textSource) {
    const lines = textSource
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length > 0) return lines;
  }

  return [
    `RetroLab OS v${pkg.version} — SpinCade (8 temi, diagnostica BIOS/ROMset, shader RetroArch).`,
  ];
}

function normalizeUpdateResponse(raw: unknown): UpdateCheckResult {
  const obj = asRecord(raw);
  if (!obj) {
    return {
      currentVersion: pkg.version,
      latestVersion: pkg.version,
      updateAvailable: false,
      releaseDate: new Date().toISOString().slice(0, 10),
      downloadUrl: '',
      changelog: [`SpinCade v${pkg.version} — RetroLab OS`],
    };
  }

  const currentVersion =
    (typeof obj.currentVersion === 'string' && obj.currentVersion.trim()) ||
    (typeof obj.current_version === 'string' && obj.current_version.trim()) ||
    pkg.version;

  const latestVersion =
    (typeof obj.latestVersion === 'string' && obj.latestVersion.trim()) ||
    (typeof obj.latest_version === 'string' && obj.latest_version.trim()) ||
    currentVersion;

  const updateAvailable = Boolean(obj.updateAvailable ?? obj.update_available ?? false);

  const rawDate =
    (typeof obj.releaseDate === 'string' && obj.releaseDate.trim()) ||
    (typeof obj.checked_at === 'string' && obj.checked_at.trim()) ||
    new Date().toISOString().slice(0, 10);

  const downloadUrl =
    (typeof obj.downloadUrl === 'string' && obj.downloadUrl.trim()) ||
    (typeof obj.release_url === 'string' && obj.release_url.trim()) ||
    '';

  return {
    currentVersion,
    latestVersion,
    updateAvailable,
    releaseDate: rawDate.slice(0, 10),
    downloadUrl,
    changelog: normalizeChangelog(obj.changelog, obj.release_notes),
  };
}

export const MOCK_STORE_THEMES: StoreThemeItem[] = [
  {
    id: 'outrun-1986',
    name: 'OutRun Sunset 1986',
    author: 'RetroLab Community',
    version: '1.2.0',
    description: 'Palm silhouettes, chrome horizon & Ferrari red accents',
    swatch: ['#1e0936', '#ff2a85', '#ffb800'],
    sizeKb: 142,
  },
  {
    id: 'neo-tokyo-vector',
    name: 'Neo-Tokyo Vector',
    author: 'Kira_Arcade',
    version: '1.0.4',
    description: 'High-contrast vector wireframes & phosphor cyan HUD',
    swatch: ['#04070e', '#00ffea', '#ff0055'],
    sizeKb: 118,
  },
  {
    id: 'dmg-01-green',
    name: 'Pocket DMG-01',
    author: 'PixelCraft',
    version: '2.0.1',
    description: 'Authentic 4-shade olive dot-matrix palette & shell frame',
    swatch: ['#8bac0f', '#306230', '#0f380f'],
    sizeKb: 96,
  },
  {
    id: 'vectrex-phosphor',
    name: 'Vectrex Phosphor',
    author: 'CRT_Master',
    version: '1.1.0',
    description: 'Pure black screen with glowing ice-white vector overlays',
    swatch: ['#020305', '#e2f1ff', '#38bdf8'],
    sizeKb: 84,
  },
];

export const MOCK_BIOS_ITEMS: BiosDiagnosticItem[] = [
  { file: 'neogeo.zip', system: 'Neo Geo MVS/AES', md5: '00d25a93…f18c', present: true, required: true },
  { file: 'scph5501.bin', system: 'PlayStation 1 (US)', md5: '490f666e…8a2e', present: true, required: true },
  { file: 'dc_boot.bin', system: 'SEGA Dreamcast', md5: 'e10c53c2…319b', present: true, required: true },
  { file: 'gba_bios.bin', system: 'Game Boy Advance', md5: 'a860e8c0…c2a1', present: true, required: false },
  { file: 'syscard3.pce', system: 'PC Engine CD', md5: '38179df8…9e02', present: false, required: false },
  { file: 'c64_kernal', system: 'Commodore 64 (VICE)', md5: '39065497…4d21', present: true, required: true },
];

export const MOCK_ROMSET_SUMMARY: RomsetSummary = {
  totalGames: 29,
  verified: 28,
  missing: 1,
  corrupted: 0,
  totalSizeMb: 4820,
  lastScan: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
};

export async function fetchThemeStore(): Promise<{ items: StoreThemeItem[]; offline: boolean }> {
  try {
    const raw = await fetchJsonWithTimeout<unknown>('/api/v1/themes/store');
    const items = normalizeStoreThemes(raw);
    if (items.length > 0) {
      return { items, offline: false };
    }
  } catch {
    // Fallback to offline mock catalog
  }
  return { items: MOCK_STORE_THEMES, offline: true };
}

export async function installStoreTheme(themeId: string): Promise<boolean> {
  try {
    await fetchJsonWithTimeout(
      '/api/v1/themes/install',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme_id: themeId }),
      },
      2000
    );
    return true;
  } catch {
    return false;
  }
}

export async function fetchDiagnostics(): Promise<{
  bios: BiosDiagnosticItem[];
  romset: RomsetSummary;
  offline: boolean;
}> {
  try {
    const [rawBios, rawRomset] = await Promise.all([
      fetchJsonWithTimeout<unknown>('/api/v1/diagnostics/bios'),
      fetchJsonWithTimeout<unknown>('/api/v1/diagnostics/romset'),
    ]);
    const bios = normalizeBiosResponse(rawBios);
    const romset = normalizeRomsetResponse(rawRomset);
    return { bios, romset, offline: false };
  } catch {
    return {
      bios: MOCK_BIOS_ITEMS,
      romset: {
        ...MOCK_ROMSET_SUMMARY,
        lastScan: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
      },
      offline: true,
    };
  }
}

export async function checkForUpdates(): Promise<{ result: UpdateCheckResult; offline: boolean }> {
  try {
    const raw = await fetchJsonWithTimeout<unknown>('/api/v1/updates/check');
    return { result: normalizeUpdateResponse(raw), offline: false };
  } catch {
    return {
      offline: true,
      result: {
        currentVersion: pkg.version,
        latestVersion: pkg.version,
        updateAvailable: false,
        releaseDate: '2026-04-09',
        downloadUrl: `https://retrolab.local/releases/spincade-v${pkg.version}.tar.gz`,
        changelog: [
          '8 temi tributo di serie con pattern animati GPU-friendly',
          'Motore BGM multitraccia polifonico (4 sezioni, 60s) con fade-out automatico in-game',
          'Supporto multilingua istantaneo (IT, EN, ES, DE, FR)',
          'Menu SpinCade Settings 100% joystick/spinner + Theme Store & Diagnostica BIOS',
          'Selezione Core RetroArch dedicata per singolo gioco (tasto C)',
        ],
      },
    };
  }
}

export async function patchGameCore(gameId: string, core: string): Promise<boolean> {
  try {
    await fetchJsonWithTimeout(
      `/api/v1/games/${encodeURIComponent(gameId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ core }),
      },
      1200
    );
    return true;
  } catch {
    return false;
  }
}

const BACKEND_SYSTEM_ALIASES: Record<string, SystemId> = {
  ps1: 'psx',
  psx: 'psx',
  pce: 'pcengine',
  md: 'megadrive',
  genesis: 'megadrive',
  sms: 'mastersystem',
  mame: 'arcade',
  fbneo: 'arcade',
};

const SYSTEM_BY_ID = new Map(SYSTEMS.map((sys) => [sys.id, sys]));

function normalizeBackendSystemId(rawSystem: unknown): SystemId | null {
  if (typeof rawSystem !== 'string') return null;
  const key = rawSystem.trim().toLowerCase();
  if (!key) return null;
  const mapped = (BACKEND_SYSTEM_ALIASES[key] ?? key) as SystemId;
  return SYSTEM_BY_ID.has(mapped) ? mapped : null;
}

function normalizeBackendOrientation(rec: Record<string, unknown>): Orientation {
  const candidates = [
    rec.effective_orientation,
    rec.orientation !== 'auto' ? rec.orientation : undefined,
    rec.detected_orientation,
  ];
  for (const val of candidates) {
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'portrait' || lower.startsWith('vertical')) {
        return 'portrait';
      }
      if (lower === 'landscape' || lower === 'horizontal') {
        return 'landscape';
      }
    }
  }
  const mameRotate = toSafeNumber(rec.mame_rotate, 0);
  if (mameRotate === 90 || mameRotate === 270) {
    return 'portrait';
  }
  return 'landscape';
}

function inferDemoType(systemId: SystemId, orientation: Orientation, spinner: boolean): DemoType {
  if (spinner) return 'spinner-arkanoid';
  if (orientation === 'portrait') return 'shmup-tate';
  if (systemId === 'c64') return 'platformer-c64';
  if (systemId === 'neogeo') return 'fighter';
  return 'run-n-gun';
}

function resolveMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/media/') || trimmed.startsWith('/')) {
    return `${API_BASE}${trimmed}`;
  }
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  return undefined;
}

function extractGamesArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  const obj = asRecord(raw);
  if (obj) {
    if (Array.isArray(obj.games)) return obj.games;
    if (Array.isArray(obj.items)) return obj.items;
  }
  return [];
}

function normalizeDiskGamesResponse(raw: unknown): GameEntry[] {
  const list = extractGamesArray(raw);

  return list
    .map((entry, idx): GameEntry | null => {
      const rec = asRecord(entry);
      if (!rec) return null;

      const rawRomPath =
        (typeof rec.rom_path === 'string' && rec.rom_path.trim()) ||
        (typeof rec.romPath === 'string' && rec.romPath.trim()) ||
        '';
      const hasDiskPath = rawRomPath.length > 0;
      const isDiskPlayable =
        rec.playable === true ||
        rec.on_disk === true ||
        rec.exists === true ||
        rec.source === 'disk' ||
        (rec.playable !== false && rec.on_disk !== false && hasDiskPath);

      if (!isDiskPlayable) return null;

      const systemId = normalizeBackendSystemId(rec.system ?? rec.systemId ?? rec.system_id);
      if (!systemId) return null;

      const sysMeta = SYSTEM_BY_ID.get(systemId);
      const id =
        (typeof rec.id === 'string' && rec.id.trim()) || `disk-${systemId}-${idx}`;
      const romFile =
        (typeof rec.filename === 'string' && rec.filename.trim()) ||
        (typeof rec.romFile === 'string' && rec.romFile.trim()) ||
        (typeof rec.rom_file === 'string' && rec.rom_file.trim()) ||
        (rawRomPath ? rawRomPath.split(/[\\/]/).pop() ?? id : id);
      const title =
        (typeof rec.title === 'string' && rec.title.trim()) ||
        (typeof rec.name === 'string' && rec.name.trim()) ||
        romFile.replace(/\.[^.]+$/, '');

      const orientation = normalizeBackendOrientation(rec);
      const spinner = Boolean(rec.spinner_supported ?? rec.spinner ?? false);
      const c64JumpUp = Boolean(
        rec.c64_jump_button ?? rec.c64JumpUp ?? (systemId === 'c64')
      );

      const coreCandidate =
        (typeof rec.core_override === 'string' && rec.core_override.trim()) ||
        (typeof rec.effective_core === 'string' && rec.effective_core.trim()) ||
        (typeof rec.core === 'string' && rec.core.trim()) ||
        sysMeta?.coreDefault ||
        'fbneo_libretro';

      const rawYear = toSafeNumber(rec.year, 0);
      const year = rawYear >= 1970 && rawYear <= 2030 ? rawYear : (sysMeta?.year ?? 1990);

      const rawRating = toSafeNumber(rec.rating, 0);
      const rating =
        rawRating > 0 && rawRating <= 1
          ? Math.max(1, Math.min(5, Math.round(rawRating * 5)))
          : rawRating > 1
            ? Math.max(1, Math.min(5, Math.round(rawRating)))
            : 0;

      const developer =
        (typeof rec.developer === 'string' && rec.developer.trim()) ||
        sysMeta?.manufacturer ||
        'Local ROM';
      const genre =
        (typeof rec.genre === 'string' && rec.genre.trim()) || 'ROM Locale';
      const players =
        (typeof rec.players === 'string' && rec.players.trim()) || '1-2';
      const description =
        (typeof rec.description === 'string' && rec.description.trim()) ||
        `ROM reale rilevata su disco (${romFile}). Pronta per il lancio diretto in RetroArch.`;

      const boxartUrl = resolveMediaUrl(rec.boxart_url ?? rec.boxartUrl ?? rec.boxart);
      const snapUrl = resolveMediaUrl(rec.snap_url ?? rec.snapUrl ?? rec.snap);
      const videoUrl = resolveMediaUrl(rec.video_url ?? rec.videoUrl ?? rec.video);
      const wheelUrl = resolveMediaUrl(rec.wheel_url ?? rec.wheelUrl ?? rec.wheel);

      return {
        id,
        systemId,
        title,
        year,
        developer,
        genre,
        players,
        rating,
        orientation,
        spinner,
        c64JumpUp,
        core: coreCandidate,
        romFile,
        romPath: rawRomPath || undefined,
        boxartUrl,
        snapUrl,
        videoUrl,
        wheelUrl,
        playable: true,
        demoType: inferDemoType(systemId, orientation, spinner),
        palette: [
          sysMeta?.accentColor ?? '#00f5ff',
          sysMeta?.secondaryColor ?? '#00f5a0',
          '#34f5b2',
        ],
        description,
      };
    })
    .filter((item): item is GameEntry => item !== null);
}

export async function fetchDiskGames(): Promise<GameEntry[]> {
  try {
    const raw = await fetchJsonWithTimeout<unknown>('/api/v1/games', undefined, 15000);
    return normalizeDiskGamesResponse(raw);
  } catch {
    return [];
  }
}

export async function fetchAllCatalogArtwork(): Promise<Map<string, GameArtworkUrls>> {
  const map = new Map<string, GameArtworkUrls>();
  try {
    const raw = await fetchJsonWithTimeout<unknown>('/api/v1/games', undefined, 15000);
    const list = extractGamesArray(raw);
    for (const entry of list) {
      const rec = asRecord(entry);
      if (!rec) continue;
      const boxartUrl = resolveMediaUrl(rec.boxart_url ?? rec.boxartUrl ?? rec.boxart);
      const snapUrl = resolveMediaUrl(rec.snap_url ?? rec.snapUrl ?? rec.snap);
      const videoUrl = resolveMediaUrl(rec.video_url ?? rec.videoUrl ?? rec.video);
      const wheelUrl = resolveMediaUrl(rec.wheel_url ?? rec.wheelUrl ?? rec.wheel);
      if (!boxartUrl && !snapUrl && !videoUrl && !wheelUrl) continue;

      const artwork: GameArtworkUrls = { boxartUrl, snapUrl, videoUrl, wheelUrl };

      if (typeof rec.id === 'string' && rec.id.trim()) {
        map.set(rec.id.trim(), artwork);
      }
      const filename =
        (typeof rec.filename === 'string' && rec.filename.trim()) ||
        (typeof rec.romFile === 'string' && rec.romFile.trim()) ||
        (typeof rec.rom_file === 'string' && rec.rom_file.trim()) ||
        '';
      if (filename) {
        map.set(filename.toLowerCase(), artwork);
      }
      const title =
        (typeof rec.title === 'string' && rec.title.trim()) ||
        (typeof rec.name === 'string' && rec.name.trim()) ||
        '';
      if (title) {
        map.set(title.toLowerCase(), artwork);
      }
    }
  } catch {
    // Backend offline — return empty map
  }
  return map;
}

export async function startRealScraper(): Promise<boolean> {
  try {
    await fetchJsonWithTimeout<unknown>(
      '/api/v1/scraper/start',
      { method: 'POST' },
      3000
    );
    return true;
  } catch {
    return false;
  }
}

export async function triggerRomScan(system?: string, force = false): Promise<GameEntry[]> {
  const params = new URLSearchParams();
  if (system && system !== 'all') params.set('system', system);
  if (force) params.set('force', 'true');
  const qs = params.toString();
  const url = qs ? `/api/v1/roms/scan?${qs}` : '/api/v1/roms/scan';
  try {
    await fetchJsonWithTimeout<unknown>(
      url,
      { method: 'POST' },
      25000
    );
  } catch {
    // Backend offline or scan endpoint unavailable — fall through to fetchDiskGames
  }
  return fetchDiskGames();
}

export async function launchGameInRetroArch(
  gameId: string,
  core?: string,
  shaderPreset?: string
): Promise<LaunchGameResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const reqBody: Record<string, string> = {};
    if (core) reqBody.core = core;
    if (shaderPreset) reqBody.shader = shaderPreset;
    const res = await fetch(
      `${API_BASE}/api/v1/games/${encodeURIComponent(gameId)}/launch`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody),
        signal: controller.signal,
      }
    );

    let payload: Record<string, unknown> | null = null;
    try {
      payload = asRecord(await res.json());
    } catch {
      payload = null;
    }

    if (!res.ok) {
      const detail =
        (typeof payload?.detail === 'string' && payload.detail) ||
        (typeof payload?.message === 'string' && payload.message) ||
        `Errore HTTP ${res.status} durante l'avvio di RetroArch.`;
      return {
        launched: false,
        message: detail,
        core: typeof payload?.core === 'string' ? payload.core : core,
      };
    }

    const launched =
      typeof payload?.launched === 'boolean' ? payload.launched : true;
    const message =
      (typeof payload?.message === 'string' && payload.message) ||
      (typeof payload?.detail === 'string' && payload.detail) ||
      undefined;
    const resolvedCore =
      (typeof payload?.core === 'string' && payload.core) || core;
    const pid =
      typeof payload?.pid === 'number' && Number.isFinite(payload.pid)
        ? payload.pid
        : undefined;

    return {
      launched,
      message,
      core: resolvedCore,
      pid,
    };
  } catch {
    return {
      launched: false,
      core,
      message:
        'Backend RetroLab OS (127.0.0.1:8080) non raggiungibile. Avvia il backend per lanciare RetroArch.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchScraperCredentials(): Promise<ScraperCredentials> {
  const empty: ScraperCredentials = {
    screenscraper_user: '',
    screenscraper_pass: '',
    thegamesdb_api_key: '',
  };
  try {
    const raw = await fetchJsonWithTimeout<unknown>('/api/v1/retroarch/settings', undefined, 2200);
    const obj = asRecord(raw);
    if (!obj) return empty;
    const nested = asRecord(obj.settings) ?? asRecord(obj.scraper) ?? obj;
    return {
      screenscraper_user:
        typeof nested.screenscraper_user === 'string' ? nested.screenscraper_user : '',
      screenscraper_pass:
        typeof nested.screenscraper_pass === 'string' ? nested.screenscraper_pass : '',
      thegamesdb_api_key:
        typeof nested.thegamesdb_api_key === 'string' ? nested.thegamesdb_api_key : '',
    };
  } catch {
    return empty;
  }
}

export async function saveScraperCredentials(
  creds: Partial<ScraperCredentials>
): Promise<boolean> {
  try {
    await fetchJsonWithTimeout<unknown>(
      '/api/v1/retroarch/settings',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screenscraper_user: creds.screenscraper_user ?? '',
          screenscraper_pass: creds.screenscraper_pass ?? '',
          thegamesdb_api_key: creds.thegamesdb_api_key ?? '',
        }),
      },
      2500
    );
    return true;
  } catch {
    return false;
  }
}

export type PowerAction = 'standby' | 'wake' | 'restart_ui' | 'exit_app' | 'shutdown' | 'reboot';

export async function triggerPowerAction(
  action: PowerAction,
  confirm = false
): Promise<{ ok: boolean; message?: string }> {
  try {
    const raw = await fetchJsonWithTimeout<unknown>(
      '/api/v1/system/power',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, confirm }),
      },
      2500
    );
    const obj = asRecord(raw);
    const ok = typeof obj?.ok === 'boolean' ? obj.ok : true;
    const message =
      (typeof obj?.message === 'string' && obj.message) ||
      (typeof obj?.detail === 'string' && obj.detail) ||
      undefined;
    return { ok, message };
  } catch {
    return {
      ok: false,
      message: 'Backend RetroLab OS non raggiungibile.',
    };
  }
}
