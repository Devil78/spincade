import React from 'react';
import pkg from '../../package.json';

export const APP_VERSION: string = pkg.version;

/**
 * Dedicated fixed flex row (~18px) always visible in both 800x480 Landscape
 * and 480x800 Portrait without ever overlapping hints or other UI text.
 */
export const BrandFooter: React.FC = () => {
  return (
    <div className="brand-footer-bar" role="contentinfo">
      SpinCade v{APP_VERSION} — by Davide A. Cusano — RetroLab © 2026
    </div>
  );
};
