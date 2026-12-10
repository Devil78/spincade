export type ClientPlatform = 'windows' | 'macos' | 'linux' | 'android' | 'retrolab_pi5';

/**
 * Build-time target flag:
 * - In `npm run dev` e `npm run build:pi5` (o `npm run build` standard): `true`
 * - In `npm run build:desktop` (`VITE_TARGET=desktop`) e `npm run build:android` (`VITE_TARGET=android`): `false`
 * Quando `false`, esclude completamente dalla UI la tab Hardware & Cabinato,
 * il simulatore 7" e tutti i richiami esclusivi a RetroLabOS / Raspberry Pi 5.
 */
export const IS_CABINET_BUILD_ENABLED: boolean =
  import.meta.env.VITE_TARGET !== 'desktop' && import.meta.env.VITE_TARGET !== 'android';

function normalizeHostPlatform(raw?: string | null): ClientPlatform | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (v === 'retrolab_pi5' || v === 'pi5' || v === 'raspberrypi' || v === 'raspberry_pi' || v === 'retrolab') {
    return IS_CABINET_BUILD_ENABLED ? 'retrolab_pi5' : null;
  }
  if (v === 'windows' || v === 'win32' || v === 'win') return 'windows';
  if (v === 'macos' || v === 'darwin' || v === 'mac') return 'macos';
  if (v === 'android') return 'android';
  if (v === 'linux') return 'linux';
  return null;
}

/**
 * Rileva automaticamente la piattaforma client su cui gira SpinCade.
 * Supporta l'override `host_platform` proveniente dal backend WebSocket.
 */
export function detectClientPlatform(hostPlatformOverride?: string | null): ClientPlatform {
  if (import.meta.env.VITE_TARGET === 'android') return 'android';
  if (import.meta.env.VITE_TARGET === 'pi5') return 'retrolab_pi5';

  const fromOverride = normalizeHostPlatform(hostPlatformOverride);
  if (fromOverride) return fromOverride;

  if (typeof navigator === 'undefined') return 'windows';

  const ua = (navigator.userAgent || '').toLowerCase();
  const navPlatform = (navigator.platform || '').toLowerCase();

  if (IS_CABINET_BUILD_ENABLED && (ua.includes('retrolab') || ua.includes('raspberry'))) {
    return 'retrolab_pi5';
  }
  if (ua.includes('android')) return 'android';
  if (navPlatform.includes('win') || ua.includes('windows')) return 'windows';
  if (navPlatform.includes('mac') || ua.includes('mac os x') || ua.includes('macintosh')) return 'macos';
  if (navPlatform.includes('linux') || ua.includes('linux') || ua.includes('x11')) return 'linux';

  return 'windows';
}

/**
 * Restituisce true SOLO se la build supporta il cabinato E si gira su Raspberry Pi 5 RetroLabOS
 * oppure se l'utente ha attivato il toggle Simulatore Cabinato nelle impostazioni.
 */
export function isCabinetHardware(
  platform: ClientPlatform,
  cabinetSimEnabled: boolean
): boolean {
  if (!IS_CABINET_BUILD_ENABLED) return false;
  return platform === 'retrolab_pi5' || cabinetSimEnabled;
}

export function getPlatformBadgeLabel(platform: ClientPlatform): string {
  switch (platform) {
    case 'windows':
      return 'WINDOWS';
    case 'macos':
      return 'MACOS';
    case 'linux':
      return 'LINUX';
    case 'android':
      return 'ANDROID';
    case 'retrolab_pi5':
      return 'RETROLAB OS';
  }
}

export function getPlatformDisplayName(platform: ClientPlatform): string {
  switch (platform) {
    case 'windows':
      return 'Windows Desktop';
    case 'macos':
      return 'macOS Desktop';
    case 'linux':
      return 'Linux Desktop';
    case 'android':
      return 'Android';
    case 'retrolab_pi5':
      return 'RetroLabOS • Raspberry Pi 5';
  }
}
