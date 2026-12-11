/** Original, simple vector symbols for the themed demo cabinets. No trademarks, nothing explicit. */
const RAINBOW = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'];

export function ThemedGlyph({ id, size = 72 }: { id: string; size?: number }) {
  const s = { width: size, height: size, display: 'block' } as const;
  switch (id) {
    case 'heart':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Rainbow heart">
          <defs>
            <linearGradient id="rh" x1="0" y1="0" x2="0" y2="1">
              {RAINBOW.map((c, i) => <stop key={c} offset={`${(i / 5) * 100}%`} stopColor={c} />)}
            </linearGradient>
          </defs>
          <path d="M50 86 C10 58 8 30 28 20 C40 14 48 22 50 30 C52 22 60 14 72 20 C92 30 90 58 50 86 Z" fill="url(#rh)" stroke="#D4AF37" strokeWidth="3" />
        </svg>
      );
    case 'flag':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Pride stripes">
          <rect x="14" y="10" width="5" height="82" fill="#D4AF37" />
          {RAINBOW.map((c, i) => <rect key={c} x="19" y={14 + i * 8} width="66" height="8" fill={c} />)}
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Gold star">
          <path d="M50 8 L62 38 L94 40 L69 60 L78 92 L50 74 L22 92 L31 60 L6 40 L38 38 Z" fill="#E0C36A" stroke="#8a6d1f" strokeWidth="3" />
        </svg>
      );
    case 'hmark':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="HOMO H wild">
          <circle cx="50" cy="50" r="42" fill="#0B0B10" stroke="#D4AF37" strokeWidth="5" />
          <path d="M33 26 V74 M67 26 V74 M33 50 H67" stroke="#E0C36A" strokeWidth="10" strokeLinecap="round" />
          <text x="50" y="94" fontSize="11" textAnchor="middle" fill="#F4D9E4" fontFamily="system-ui">WILD</text>
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Leather cap">
          <path d="M18 56 Q50 18 82 56 Z" fill="#1a1715" stroke="#C9A45B" strokeWidth="3" />
          <rect x="14" y="54" width="72" height="10" rx="4" fill="#0d0b0a" stroke="#C9A45B" strokeWidth="2" />
          <path d="M14 64 Q50 82 86 64" fill="#060505" />
          <circle cx="50" cy="44" r="5" fill="#E0C36A" />
        </svg>
      );
    case 'chain':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Gold chain">
          {[0, 1, 2, 3].map((i) => (
            <ellipse key={i} cx={22 + i * 19} cy={50 + (i % 2 ? 6 : -6)} rx="13" ry="9" fill="none" stroke="#E0C36A" strokeWidth="6" transform={`rotate(${i % 2 ? 20 : -20} ${22 + i * 19} 50)`} />
          ))}
        </svg>
      );
    case 'boot':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Boot">
          <path d="M34 10 H58 V60 L84 68 Q90 72 88 82 H22 V70 Q30 62 34 60 Z" fill="#141210" stroke="#C9A45B" strokeWidth="3" />
          <rect x="22" y="82" width="66" height="7" fill="#C9A45B" />
        </svg>
      );
    case 'shades':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Aviator shades">
          <path d="M8 38 H92" stroke="#C9A45B" strokeWidth="4" />
          <path d="M14 40 Q14 70 32 68 Q46 66 44 40 Z" fill="#101418" stroke="#E0C36A" strokeWidth="3" />
          <path d="M56 40 Q54 66 68 68 Q86 70 86 40 Z" fill="#101418" stroke="#E0C36A" strokeWidth="3" />
        </svg>
      );
    case 'disco':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Disco ball wild">
          <line x1="50" y1="2" x2="50" y2="16" stroke="#E8B8C8" strokeWidth="2" />
          <circle cx="50" cy="54" r="36" fill="#b8b8c8" stroke="#E8B8C8" strokeWidth="3" />
          {[-24, -12, 0, 12, 24].map((y) => <line key={`h${y}`} x1="16" y1={54 + y} x2="84" y2={54 + y} stroke="#6a6a7a" strokeWidth="1.5" />)}
          {[-24, -12, 0, 12, 24].map((x) => <line key={`v${x}`} x1={50 + x} y1="20" x2={50 + x} y2="88" stroke="#6a6a7a" strokeWidth="1.5" />)}
          <circle cx="38" cy="40" r="6" fill="#fff" opacity="0.85" />
        </svg>
      );
    case 'heel':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Stiletto">
          <path d="M10 70 Q30 66 46 48 Q60 32 74 30 Q86 30 86 44 L82 50 L78 88 H74 L72 56 Q56 62 44 78 H10 Z" fill="#c2185b" stroke="#E0C36A" strokeWidth="3" />
        </svg>
      );
    case 'lips':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Lipstick">
          <rect x="34" y="52" width="32" height="40" rx="4" fill="#D4AF37" />
          <rect x="38" y="30" width="24" height="24" fill="#E0C36A" />
          <path d="M40 30 V14 L60 6 V30 Z" fill="#d81b60" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Fan">
          {[-60, -40, -20, 0, 20, 40, 60].map((a, i) => (
            <path key={a} d="M50 86 L44 18 Q50 12 56 18 Z" fill={i % 2 ? '#b48aff' : '#E8B8C8'} stroke="#D4AF37" strokeWidth="1.5" transform={`rotate(${a} 50 86)`} />
          ))}
          <circle cx="50" cy="86" r="5" fill="#D4AF37" />
        </svg>
      );
    case 'tiara':
      return (
        <svg viewBox="0 0 100 100" style={s} aria-label="Tiara">
          <path d="M10 72 L20 36 L35 58 L50 22 L65 58 L80 36 L90 72 Z" fill="#E0C36A" stroke="#8a6d1f" strokeWidth="3" />
          <circle cx="50" cy="22" r="6" fill="#ff6ec7" />
          <circle cx="20" cy="36" r="4" fill="#b48aff" />
          <circle cx="80" cy="36" r="4" fill="#b48aff" />
        </svg>
      );
    default:
      return <svg viewBox="0 0 100 100" style={s}><circle cx="50" cy="50" r="30" fill="#C9A45B" /></svg>;
  }
}
