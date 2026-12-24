import type { CSSProperties } from 'react';
import { HGC_DISCLAIMER, HOUSE_BANNER, NPP_DISCLAIMER } from '@sweep';

const banner: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  zIndex: 120,
  pointerEvents: 'none',
  textAlign: 'center',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 2.4,
  color: '#E0C36A',
  background: 'linear-gradient(180deg, #0B0B10 0%, #14120E 100%)',
  borderBottom: '1px solid #C9A45B',
  padding: 'max(6px, env(safe-area-inset-top)) 10px 6px',
};

const footer: CSSProperties = {
  position: 'fixed',
  bottom: 0,
  left: 0,
  right: 0,
  zIndex: 120,
  pointerEvents: 'none',
  textAlign: 'center',
  fontSize: 10,
  lineHeight: 1.35,
  letterSpacing: 0.3,
  color: '#F4EEE2',
  background: 'rgba(11,11,16,0.94)',
  borderTop: '1px solid #C9A45B66',
  padding: '6px 12px max(6px, env(safe-area-inset-bottom))',
};

export function LegalChrome() {
  return (
    <>
      <div data-testid="house-banner" style={banner}>{HOUSE_BANNER}</div>
      <footer data-testid="npp-footer" style={footer}>{NPP_DISCLAIMER} {HGC_DISCLAIMER}</footer>
    </>
  );
}
