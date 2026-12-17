import type { CSSProperties } from 'react';
import { DEMO_BANNER, NPP_DISCLAIMER } from '@sweep';

const banner: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  zIndex: 120,
  pointerEvents: 'none',
  textAlign: 'center',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 0.4,
  color: '#0B0B10',
  background: '#E0C36A',
  padding: '4px 8px',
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
  lineHeight: 1.3,
  color: '#F4EEE2',
  background: 'rgba(11,11,16,0.88)',
  padding: '4px 10px max(4px, env(safe-area-inset-bottom))',
};

export function LegalChrome() {
  return (
    <>
      <div data-testid="demo-banner" style={banner}>{DEMO_BANNER}</div>
      <footer data-testid="npp-footer" style={footer}>{NPP_DISCLAIMER}</footer>
    </>
  );
}
