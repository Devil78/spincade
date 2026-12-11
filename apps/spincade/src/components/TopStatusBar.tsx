import React, { useEffect, useState } from 'react';
import { Disc3, Lock, Minimize2, Music, Power, RotateCw, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { HardwareState, Orientation } from '../types';
import { ClientPlatform } from '../utils/platform';

interface TopStatusBarProps {
  hardware: HardwareState;
  orientation: Orientation;
  clientPlatform: ClientPlatform;
  isCabinetMode: boolean;
  muted: boolean;
  bgmEnabled: boolean;
  breadcrumb?: string;
  showCabinetSimToggle?: boolean;
  onToggleCabinetSim?: () => void;
  onOpenPowerMenu?: () => void;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  hardware,
  orientation,
  clientPlatform,
  isCabinetMode,
  muted,
  bgmEnabled,
  breadcrumb,
  showCabinetSimToggle = false,
  onToggleCabinetSim,
  onOpenPowerMenu,
}) => {
  const { t } = useI18n();
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const isPortrait = orientation === 'portrait';
  const isRetroLabPi5 = clientPlatform === 'retrolab_pi5';

  return (
    <header className="top-status-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <Disc3
          size={16}
          style={{
            color: 'var(--accent-primary)',
            flexShrink: 0,
            animation: hardware.motor.isRotating ? 'spin 0.8s linear infinite' : undefined,
          }}
        />
        <span
          className="font-display"
          style={{
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: '0.14em',
            color: 'var(--accent-primary)',
            whiteSpace: 'nowrap',
          }}
        >
          {isRetroLabPi5 ? 'RETROLAB OS' : 'SPINCADE'}
        </span>
        {breadcrumb && !isPortrait && (
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              color: 'var(--text-secondary)',
              borderLeft: '1px solid var(--border-subtle)',
              paddingLeft: 8,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {breadcrumb}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <span className={`badge-pill ${isPortrait ? 'tate' : 'landscape'}`}>
          <RotateCw size={10} />
          {isCabinetMode && hardware.motor.isRotating
            ? `${hardware.motor.currentAngle.toFixed(0)}°`
            : isPortrait
              ? t('app.tate90')
              : t('app.land0')}
        </span>

        {hardware.smartStay && (
          <span className="badge-pill" title={t('app.smartStay')}>
            <Lock size={9} style={{ color: 'var(--accent-success)' }} />
            {isPortrait ? t('app.stayShort') : t('app.smartStay')}
          </span>
        )}

        {isCabinetMode && !isPortrait && (
          <span className="badge-pill" title="Player 2 DB15">
            P1{hardware.p2Db15Connected ? '+P2 DB15' : ' GPIO'}
          </span>
        )}

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: hardware.wsConnected ? 'var(--accent-success)' : 'var(--text-muted)',
          }}
          title={
            hardware.wsConnected
              ? 'Backend Connected'
              : isCabinetMode
                ? 'VirtualMotor Offline Mode'
                : 'Local Mode'
          }
        >
          {hardware.wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
        </span>

        {bgmEnabled && !muted && (
          <span
            style={{ color: 'var(--accent-secondary)', display: 'inline-flex' }}
            title="BGM Active (G)"
          >
            <Music size={12} />
          </span>
        )}

        <span style={{ color: muted ? 'var(--text-muted)' : 'var(--accent-primary)', display: 'inline-flex' }}>
          {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
        </span>

        <span className="font-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
          {clock}
        </span>

        {showCabinetSimToggle && onToggleCabinetSim && (
          <button
            type="button"
            onClick={onToggleCabinetSim}
            title={`${t('app.cabinetSim')} (F)`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '2px 8px',
              marginLeft: 2,
              borderRadius: 6,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-panel-strong)',
              color: 'var(--text-primary)',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.04em',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <Minimize2 size={10} style={{ color: 'var(--accent-primary)' }} />
            {!isPortrait && <span>{t('app.cabinetSim')}</span>}
            <span
              style={{
                fontSize: 9,
                padding: '0 4px',
                borderRadius: 3,
                background: 'rgba(128, 128, 128, 0.22)',
                color: 'var(--accent-primary)',
              }}
            >
              F
            </span>
          </button>
        )}

        {onOpenPowerMenu && (
          <button
            type="button"
            onClick={onOpenPowerMenu}
            title="Menu Alimentazione (Tieni P o START 3s)"
            aria-label="Menu Alimentazione"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 22,
              height: 22,
              marginLeft: 2,
              borderRadius: 6,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-panel-strong)',
              color: 'var(--accent-primary)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Power size={11} />
          </button>
        )}
      </div>
    </header>
  );
};
