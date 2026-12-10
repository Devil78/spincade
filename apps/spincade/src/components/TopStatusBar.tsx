import React, { useEffect, useState } from 'react';
import { Disc3, Lock, Music, RotateCw, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { HardwareState, Orientation } from '../types';
import { ClientPlatform, getPlatformBadgeLabel } from '../utils/platform';

interface TopStatusBarProps {
  hardware: HardwareState;
  orientation: Orientation;
  clientPlatform: ClientPlatform;
  isCabinetMode: boolean;
  muted: boolean;
  bgmEnabled: boolean;
  breadcrumb?: string;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  hardware,
  orientation,
  clientPlatform,
  isCabinetMode,
  muted,
  bgmEnabled,
  breadcrumb,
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
  const platformBadge = getPlatformBadgeLabel(clientPlatform);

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
          {isCabinetMode ? 'RETROLAB OS' : `SPINCADE • ${platformBadge}`}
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
      </div>
    </header>
  );
};
