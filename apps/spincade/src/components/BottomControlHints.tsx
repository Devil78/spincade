import React from 'react';
import { useI18n } from '../i18n/useI18n';
import { Orientation, ScreenView } from '../types';

interface BottomControlHintsProps {
  view: ScreenView;
  orientation: Orientation;
  themeName: string;
}

export const BottomControlHints: React.FC<BottomControlHintsProps> = ({
  view,
  orientation,
  themeName,
}) => {
  const { t } = useI18n();
  const isPortrait = orientation === 'portrait';

  return (
    <footer className="bottom-hints-bar">
      <div className="hint-group">
        {view === 'systems' && (
          <>
            <span className="hint-chip">
              <span className="hint-key">{isPortrait ? '▲▼' : '◄►'}</span>
              <span>{t('hints.system')}</span>
            </span>
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">WHEEL</span>
                <span>{t('hints.spinner')}</span>
              </span>
            )}
            <span className="hint-chip">
              <span className="hint-key">ENTER</span>
              <span>{t('hints.open')}</span>
            </span>
          </>
        )}

        {view === 'games' && (
          <>
            <span className="hint-chip">
              <span className="hint-key">▲▼</span>
              <span>{t('hints.clickwheel')}</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">ENTER</span>
              <span>{t('hints.launchRom')}</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">C</span>
              <span>{t('hints.cycleCore')}</span>
            </span>
            <span className="hint-chip">
              <span className="hint-key">V</span>
              <span>{t('hints.favorite')}</span>
            </span>
            {!isPortrait && (
              <span className="hint-chip">
                <span className="hint-key">ESC</span>
                <span>{t('hints.systems')}</span>
              </span>
            )}
          </>
        )}
      </div>

      <div className="hint-group">
        <span className="hint-chip">
          <span className="hint-key">R</span>
          <span>{isPortrait ? '0°' : 'TATE'}</span>
        </span>
        <span className="hint-chip">
          <span className="hint-key">T</span>
          <span>{isPortrait ? t('hints.theme') : themeName}</span>
        </span>
      </div>
    </footer>
  );
};
