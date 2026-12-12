export type ThemeId =
  | 'cyber-neon'
  | 'classic-crt'
  | 'taito-white'
  | 'kingdom-8bit'
  | 'green-speed'
  | 'heavy-slugger'
  | 'maze-1980'
  | 'doom';

export type LanguageCode = 'it' | 'en' | 'es' | 'de' | 'fr';

export type VideoShaderId = 'none' | 'crt-light' | 'zfast-crt' | 'lcd-grid';

export type PreferredArtwork = 'boxart' | 'snap';

export type Orientation = 'landscape' | 'portrait'; // 0° vs 90° TATE
export type TargetAngle = 0 | 90;

export type ScreenView = 'systems' | 'games' | 'ingame';

export type SystemId =
  | 'collection-favorites'
  | 'collection-top-rated'
  | 'collection-playable'
  | 'collection-tate'
  | 'collection-recent'
  | 'arcade'
  | 'neogeo'
  | 'daphne'
  | 'atari2600'
  | 'nes'
  | 'mastersystem'
  | 'pcengine'
  | 'megadrive'
  | 'segacd'
  | 'sega32x'
  | 'snes'
  | 'saturn'
  | 'psx'
  | 'n64'
  | 'dreamcast'
  | 'gb'
  | 'gbc'
  | 'gba'
  | 'nds'
  | 'gamegear'
  | 'lynx'
  | 'ngp'
  | 'ngpc'
  | 'wonderswan'
  | 'psp'
  | 'c64'
  | 'amiga'
  | 'msx'
  | 'scummvm'
  | 'retrolab-settings';

export type DemoType =
  | 'shmup-tate'
  | 'spinner-arkanoid'
  | 'spinner-tempest'
  | 'platformer-c64'
  | 'fighter'
  | 'run-n-gun'
  | 'racer'
  | 'rpg'
  | 'puzzle-tate'
  | 'maze-tate';

export interface GameEntry {
  id: string;
  systemId: SystemId;
  title: string;
  subtitle?: string;
  year: number;
  developer: string;
  genre: string;
  players: string;
  rating: number; // 1-5
  orientation: Orientation;
  spinner?: boolean;
  c64JumpUp?: boolean;
  core: string;
  romFile: string;
  playable?: boolean;
  romPath?: string;
  boxartUrl?: string;
  snapUrl?: string;
  videoUrl?: string;
  wheelUrl?: string;
  demoType: DemoType;
  palette: [string, string, string]; // [primary, secondary, accent]
  description: string;
}

export interface GameArtworkUrls {
  boxartUrl?: string;
  snapUrl?: string;
  videoUrl?: string;
  wheelUrl?: string;
}

export interface ScrapeProgressEvent {
  percent: number;
  currentGame: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  foundBoxarts: number;
  totalGames?: number;
  systemCompleted?: string;
}

export interface LaunchGameResult {
  launched: boolean;
  message?: string;
  core?: string;
  pid?: number;
}

export interface RetroArchLaunchState {
  status: 'launching' | 'launched' | 'error';
  core?: string;
  pid?: number;
  message?: string;
}

export interface SystemEntry {
  id: SystemId;
  name: string;
  shortName: string;
  manufacturer: string;
  year: number;
  tagline: string;
  accentColor: string;
  secondaryColor: string;
  coreDefault: string;
  availableCores: string[];
  c64Special?: boolean;
  isSettingsPlatform?: boolean;
  isCollection?: boolean;
  emptyHint?: string;
  games: GameEntry[];
}

export interface MotorState {
  currentAngle: number; // 0.0 to 90.0
  targetAngle: TargetAngle;
  isRotating: boolean;
  driverMode: 'TMC2209 StealthChop' | 'VirtualMotor Sim';
  microstepping: string;
  currentMa: number;
  rpm: number;
  hallSensor: 'LOCKED_0°' | 'LOCKED_90°' | 'IN_TRANSIT';
}

export interface HardwareState {
  wsConnected: boolean;
  hostPlatform?: string;
  motor: MotorState;
  smartStay: boolean;
  p1Connected: boolean;
  p2Db15Connected: boolean;
  theme: ThemeId;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  subtitle: string;
  swatch: [string, string, string];
  bgmLabel: string;
}

export interface AppSettings {
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  bgmVolume: number; // 0 to 100
  bootAnimationEnabled: boolean;
  showCustomCollections: boolean;
  showEmptySystems: boolean;
  cabinetSimulatorEnabled: boolean;
  videoShader: VideoShaderId;
  integerScaling: boolean;
  uiScanlines: boolean;
  c64JumpUp: boolean;
  spinnerSensitivity: number; // 10 to 100
  preferredArtwork: PreferredArtwork;
  videoPreviewEnabled: boolean;
  showWheelLogo: boolean;
  showBoxartOverlay: boolean;
}

export interface ScraperCredentials {
  screenscraper_user: string;
  screenscraper_pass: string;
  thegamesdb_api_key: string;
}

export type InputActionId =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'core'
  | 'rotate'
  | 'start'
  | 'select';

export interface GamepadBinding {
  type: 'button' | 'axis';
  index: number;
  direction?: -1 | 1;
  label: string;
}

export interface InputActionBinding {
  key?: string;
  gamepad?: GamepadBinding;
}

export type InputMappingProfile = Record<InputActionId, InputActionBinding>;

export interface StoreThemeItem {
  id: string;
  name: string;
  author: string;
  version: string;
  description: string;
  swatch: [string, string, string];
  sizeKb: number;
  installed?: boolean;
}

export interface BiosDiagnosticItem {
  file: string;
  system: string;
  md5: string;
  present: boolean;
  required: boolean;
}

export interface RomsetSummary {
  totalGames: number;
  verified: number;
  missing: number;
  corrupted: number;
  totalSizeMb: number;
  lastScan: string;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseDate: string;
  downloadUrl: string;
  changelog: string[];
}
