import React from 'react';
import { useI18n } from '../i18n/useI18n';
import { Orientation, ScreenView } from '../types';

interface BottomControlHintsProps {
  view: ScreenView;
  orientation: Orientation;
  themeName: string;
  isCabinetMode?: boolean;
}

export const BottomControlHints: React.FC<BottomControlHintsProps> = ({
  view,
  orientation,
  themeName,
  isCabinetMode = false,
}) => {
  const { t } = useI18n();
  const isPortrait = orientation === 'portrait';

  return (
    <footer className="bottom-hints-bar">
      <div className="hint-group">
        {view === 'systems' && (
          <>
            <span className="hint-chip">
              <span className="hint-key">JOYSTICK</span>
              <span>{t('hints.system')}</span>
            </span>
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">SPINNER</span>
                <span>{t('hints.spinner')}</span>
              </span>
            )}
            <span className="hint-chip">
              <span className="hint-key">A</span>
              <span>{t('hints.open')}</span>
            </span>
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">START</span>
                <span>{t('hints.settings')}</span>
              </span>
            )}
          </>
        )}

        {view === 'games' && (
          <>
            <span className="hint-chip">
              <span className="hint-key">JOYSTICK</span>
              <span>{t('hints.clickwheel')}</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">◄►</span>
              <span>A–Z</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">SELECT</span>
              <span>{t('hints.search')}</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">A</span>
              <span>{t('hints.launchRom')}</span>
            </span>
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">X</span>
                <span>{t('hints.cycleCore')}</span>
              </span>
            )}
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">Y</span>
                <span>{t('hints.favorite')}</span>
              </span>
            )}
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">B</span>
                <span>{t('hints.systems')}</span>
              </span>
            )}
          </>
        )}
      </div>

      <div className="hint-group">
        {isCabinetMode && (
          <span className="hint-chip">
            <span className="hint-key">R1</span>
            <span>{isPortrait ? '0°' : 'TATE'}</span>
          </span>
        )}
        <span className="hint-chip">
          <span className="hint-key">L1</span>
          <span>{isPortrait ? t('hints.theme') : themeName}</span>
        </span>
      </div>
    </footer>
  );
};
