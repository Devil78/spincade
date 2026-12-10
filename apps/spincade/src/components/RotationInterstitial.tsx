import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cpu, Gauge, RotateCw, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { GameEntry, MotorState } from '../types';

interface RotationInterstitialProps {
  visible: boolean;
  crtFlash: boolean;
  motor: MotorState;
  pendingGame: GameEntry | null;
  isCabinetMode: boolean;
}

export const RotationInterstitial: React.FC<RotationInterstitialProps> = ({
  visible,
  crtFlash,
  motor,
  pendingGame,
  isCabinetMode,
}) => {
  const { t } = useI18n();
  const isTargetTate = motor.targetAngle === 90;
  const progressPct = Math.round(
    isTargetTate ? (motor.currentAngle / 90) * 100 : ((90 - motor.currentAngle) / 90) * 100
  );

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            key="rotation-interstitial"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 62,
              background: 'rgba(5, 8, 16, 0.92)',
              backdropFilter: 'blur(16px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              padding: 20,
              color: '#f8fafc',
            }}
          >
            {/* Gyroscopic Neon Rings */}
            <div
              style={{
                position: 'relative',
                width: 170,
                height: 170,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Outer spinning gyro ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: '2.5px dashed var(--accent-primary)',
                  boxShadow: '0 0 28px rgba(0,245,255,0.45)',
                }}
              />
              {/* Counter-rotating inner ring */}
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
                style={{
                  position: 'absolute',
                  inset: 14,
                  borderRadius: '50%',
                  border: '2px solid var(--accent-secondary)',
                  borderTopColor: 'transparent',
                  borderBottomColor: 'transparent',
                  boxShadow: '0 0 20px rgba(255,0,170,0.4)',
                }}
              />
              {/* Live Angle Readout */}
              <div style={{ textAlign: 'center', zIndex: 2 }}>
                <RotateCw
                  size={20}
                  style={{
                    color: 'var(--accent-primary)',
                    marginBottom: 4,
                    transform: `rotate(${motor.currentAngle * 2}deg)`,
                  }}
                />
                <div
                  className="font-display"
                  style={{
                    fontSize: 30,
                    fontWeight: 900,
                    color: '#ffffff',
                    textShadow: '0 0 18px var(--accent-primary)',
                    lineHeight: 1,
                  }}
                >
                  {motor.currentAngle.toFixed(1)}°
                </div>
                <div
                  className="font-mono"
                  style={{
                    fontSize: 10,
                    color: 'var(--accent-primary)',
                    marginTop: 4,
                    letterSpacing: '0.16em',
                  }}
                >
                  {isTargetTate ? t('rotation.tate90') : t('rotation.landscape0')}
                </div>
              </div>
            </div>

            {/* Target Title */}
            <div style={{ textAlign: 'center' }}>
              <div
                className="font-mono"
                style={{
                  fontSize: 10,
                  letterSpacing: '0.24em',
                  color: 'var(--accent-secondary)',
                  textTransform: 'uppercase',
                }}
              >
                {!isCabinetMode
                  ? t('rotation.softwareRotation')
                  : pendingGame
                    ? t('rotation.autoTateSeq')
                    : t('rotation.gimbalRotation')}
              </div>
              <div
                className="font-display"
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  marginTop: 4,
                  color: '#ffffff',
                }}
              >
                {pendingGame
                  ? pendingGame.title
                  : isTargetTate
                    ? t('rotation.portraitMode')
                    : t('rotation.landscapeMode')}
              </div>
            </div>

            {/* Progress Bar */}
            <div
              style={{
                width: '100%',
                maxWidth: 320,
                height: 6,
                borderRadius: 99,
                background: 'rgba(255,255,255,0.12)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(4, Math.min(100, progressPct))}%`,
                  height: '100%',
                  borderRadius: 99,
                  background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))',
                  boxShadow: '0 0 14px var(--accent-primary)',
                  transition: 'width 40ms linear',
                }}
              />
            </div>

            {/* TMC2209 StealthChop Live Telemetry Pills (Cabinet / Pi 5 only) */}
            {isCabinetMode ? (
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 8,
                  fontSize: 10,
                  color: '#cbd5e1',
                }}
              >
                <span className="badge-pill" style={{ color: '#00f5ff' }}>
                  <Cpu size={10} /> {motor.driverMode}
                </span>
                <span className="badge-pill" style={{ color: '#facc15' }}>
                  <Gauge size={10} /> {motor.rpm.toFixed(1)} RPM • {motor.currentMa} mA
                </span>
                <span className="badge-pill" style={{ color: '#00f5a0' }}>
                  <ShieldCheck size={10} /> HALL: {motor.hallSensor}
                </span>
              </div>
            ) : (
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  fontSize: 10,
                  color: 'var(--accent-primary)',
                }}
              >
                <span className="badge-pill" style={{ color: 'var(--accent-primary)' }}>
                  <RotateCw size={10} /> {t('rotation.softwareRotation')}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* CRT Ignition Flash */}
      {crtFlash && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 70,
            background: '#ffffff',
            pointerEvents: 'none',
            animation: 'crt-flash 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            boxShadow: '0 0 80px #00f5ff',
          }}
        />
      )}
    </>
  );
};
