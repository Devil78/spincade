import React, { useEffect, useState } from 'react';
import {
  Disc3,
  Gamepad2,
  Lock,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  Power,
  RotateCw,
  Settings,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { THEMES } from '../data/catalog';
import { useI18n } from '../i18n/useI18n';
import { HardwareState, Orientation, ThemeId } from '../types';
import { IS_CABINET_BUILD_ENABLED } from '../utils/platform';

interface CabinetSimulatorProps {
  hardware: HardwareState;
  orientation: Orientation;
  simulatorEnabled: boolean;
  pi5Fullscreen: boolean;
  muted: boolean;
  bgmEnabled: boolean;
  uiScanlines: boolean;
  onToggleFullscreen: () => void;
  onRotateToggle: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onToggleSmartStay: () => void;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onToggleP2: () => void;
  onOpenSettings: () => void;
  onReplayBoot: () => void;
  children: React.ReactNode;
}

export const CabinetSimulator: React.FC<CabinetSimulatorProps> = ({
  hardware,
  orientation,
  simulatorEnabled,
  pi5Fullscreen,
  muted,
  bgmEnabled,
  uiScanlines,
  onToggleFullscreen,
  onRotateToggle,
  onSelectTheme,
  onToggleSmartStay,
  onToggleMute,
  onToggleBgm,
  onToggleP2,
  onOpenSettings,
  onReplayBoot,
  children,
}) => {
  const { t } = useI18n();
  const [scale, setScale] = useState(0.68);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const { motor } = hardware;
  const effectiveSimulatorEnabled = IS_CABINET_BUILD_ENABLED && simulatorEnabled;
  const showCleanFullscreen = !effectiveSimulatorEnabled || pi5Fullscreen;

  useEffect(() => {
    const computeScale = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!showCleanFullscreen) {
        const availW = window.innerWidth - 48;
        const availH = window.innerHeight - 150;
        const fit = Math.min(availW / 930, availH / 930, 0.94);
        setScale(Math.max(0.36, fit));
      }
    };

    computeScale();
    window.addEventListener('resize', computeScale);
    return () => window.removeEventListener('resize', computeScale);
  }, [showCleanFullscreen]);

  if (showCleanFullscreen) {
    const isWindowLandscape = viewport.w > viewport.h;
    const usePortraitPillarbox = orientation === 'portrait' && isWindowLandscape;

    return (
      <div className="pi5-fullscreen-viewport">
        {effectiveSimulatorEnabled && pi5Fullscreen && (
          <div className="pi5-exit-pill">
            <button type="button" className="sim-btn" onClick={onToggleFullscreen}>
              <Minimize2 size={14} /> {t('app.cabinetSim')} <span className="kbd">F</span>
            </button>
          </div>
        )}

        <div
          style={
            usePortraitPillarbox
              ? {
                  width: 'min(100vw, calc(100vh * 0.625))',
                  height: '100vh',
                  borderRadius: 0,
                  overflow: 'hidden',
                  position: 'relative',
                  boxShadow: '0 0 70px rgba(0, 0, 0, 0.85)',
                }
              : {
                  width: '100vw',
                  height: '100vh',
                  borderRadius: 0,
                  overflow: 'hidden',
                  position: 'relative',
                }
          }
        >
          {children}
          {uiScanlines && <div className="crt-overlay" />}
        </div>
      </div>
    );
  }

  const isPortraitLayout = orientation === 'portrait';
  const uiW = isPortraitLayout ? 480 : 800;
  const uiH = isPortraitLayout ? 800 : 480;
  const innerCounterRotate = isPortraitLayout ? -90 : 0;

  return (
    <div className="sim-viewport">
      {/* Top Status & Telemetry Header */}
      <div className="sim-top-bar">
        <div className="sim-brand-pill">
          <Disc3 size={15} style={{ color: 'var(--accent-primary)' }} />
          <span className="font-display" style={{ color: 'var(--accent-primary)' }}>
            RETROLAB OS • SPINCADE
          </span>
          <span className="font-mono" style={{ opacity: 0.65, fontSize: 10 }}>
            DESKTOP TWIN SIMULATOR
          </span>
        </div>

        <div className="sim-led-strip font-mono">
          <span className="sim-led-item">
            <span className={`led-dot ${hardware.p1Connected ? 'on-green' : ''}`} />
            P1 GPIO
          </span>
          <span className="sim-led-item">
            <span className={`led-dot ${hardware.p2Db15Connected ? 'on-cyan' : ''}`} />
            P2 DB15
          </span>
          <span className="sim-led-item">
            <span className={`led-dot ${motor.isRotating ? 'on-amber' : 'on-green'}`} />
            MOTOR {motor.currentAngle.toFixed(0)}°
          </span>
          <span className="sim-led-item">
            <span className={`led-dot ${hardware.wsConnected ? 'on-magenta' : ''}`} />
            {hardware.wsConnected ? 'WS LIVE' : 'VIRTUAL'}
          </span>
        </div>

        <button type="button" className="sim-btn" onClick={onToggleFullscreen}>
          <Maximize2 size={14} />
          {t('app.fullscreenPi5')}
          <span className="kbd">F</span>
        </button>
      </div>

      {/* Circular Mini-Cabinet Bezel with Physically Rotating 7" DSI Screen */}
      <div className="sim-stage-wrap">
        <div className="cabinet-gimbal-scaler" style={{ transform: `scale(${scale})` }}>
          <div className="cabinet-outer-bezel">
            <div className={`cabinet-neon-ring ${motor.isRotating ? 'rotating' : ''}`} />
            <div className="cabinet-nameplate-top">RetroLab OS • SpinCade</div>

            <div
              className="dsi-physical-rotor"
              style={{
                width: 820,
                height: 500,
                transform: `rotate(${motor.currentAngle}deg)`,
              }}
            >
              <div
                className="dsi-screen-frame"
                style={{
                  width: 800,
                  height: 480,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: uiW,
                    height: uiH,
                    flexShrink: 0,
                    transform: `rotate(${innerCounterRotate}deg)`,
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {children}
                  {uiScanlines && <div className="crt-overlay" />}
                </div>
              </div>
            </div>

            <div className="cabinet-angle-badge-bottom">
              <span>7&quot; IPS DSI ({isPortraitLayout ? '480×800 TATE' : '800×480 LAND'})</span>
              <span>•</span>
              <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>
                {motor.currentAngle.toFixed(1)}°
              </span>
              <span>•</span>
              <span>{motor.driverMode}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Dev Controls Dock */}
      <div className="sim-dev-dock">
        <button
          type="button"
          className={`sim-btn ${motor.targetAngle === 90 ? 'active' : ''}`}
          onClick={onRotateToggle}
        >
          <RotateCw size={13} />
          {motor.targetAngle === 90 ? t('app.rotateToLand') : t('app.rotateToTate')}
          <span className="kbd">R</span>
        </button>

        <button
          type="button"
          className={`sim-btn ${hardware.smartStay ? 'active' : ''}`}
          onClick={onToggleSmartStay}
        >
          {hardware.smartStay ? <Lock size={13} /> : <Unlock size={13} />}
          {hardware.smartStay ? t('app.smartStayOn') : t('app.smartStayOff')}
          <span className="kbd">S</span>
        </button>

        <div className="sim-divider" />

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          <Palette size={13} style={{ color: 'var(--accent-primary)', marginRight: 2 }} />
          {THEMES.map((th) => (
            <button
              key={th.id}
              type="button"
              className={`sim-btn ${hardware.theme === th.id ? 'active' : ''}`}
              onClick={() => onSelectTheme(th.id)}
              title={th.name}
              style={{ padding: '4px 8px', fontSize: 11 }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: th.swatch[1],
                  border: '1px solid rgba(255,255,255,0.5)',
                }}
              />
              {th.shortName}
            </button>
          ))}
        </div>

        <div className="sim-divider" />

        <button
          type="button"
          className={`sim-btn ${hardware.p2Db15Connected ? 'active' : ''}`}
          onClick={onToggleP2}
          style={{ padding: '5px 9px', fontSize: 12 }}
        >
          <Gamepad2 size={13} />
          P2: {hardware.p2Db15Connected ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          className={`sim-btn ${bgmEnabled && !muted ? 'active' : ''}`}
          onClick={onToggleBgm}
          style={{ padding: '5px 9px', fontSize: 12 }}
        >
          <Music size={13} />
          {t('app.bgm')}
          <span className="kbd">G</span>
        </button>

        <button
          type="button"
          className="sim-btn"
          onClick={onToggleMute}
          style={{ padding: '5px 9px', fontSize: 12 }}
        >
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          {muted ? t('app.muted') : t('app.audio')}
          <span className="kbd">M</span>
        </button>

        <button
          type="button"
          className="sim-btn"
          onClick={onOpenSettings}
          style={{ padding: '5px 10px', fontSize: 12 }}
        >
          <Settings size={13} style={{ color: 'var(--accent-primary)' }} />
          {t('app.settings')}
          <span className="kbd">O</span>
        </button>

        <button
          type="button"
          className="sim-btn"
          onClick={onReplayBoot}
          style={{ padding: '5px 9px', fontSize: 12 }}
        >
          <Power size={13} style={{ color: 'var(--accent-primary)' }} />
          {t('app.replayBoot')}
          <span className="kbd">B</span>
        </button>
      </div>
    </div>
  );
};
