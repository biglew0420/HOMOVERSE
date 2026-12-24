import type { ReactNode } from 'react';

/** Original HOMOVERSE slot marks. Black-and-gold house art, no third-party logos. */

const GOLD = '#E0C36A';
const TRIM = '#C9A45B';
const INK = '#0B0B10';

function Svg({ children, label, size }: { children: ReactNode; label: string; size: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label={label} role="img">
      {children}
    </svg>
  );
}

export function SlotGlyph({ id, size = 56, coinLabel }: { id: string; size?: number; coinLabel?: string }) {
  switch (id) {
    case 'hmark':
      return <Svg label="Gold H" size={size}><circle cx="50" cy="50" r="40" fill={INK} stroke={GOLD} strokeWidth="5" /><path d="M34 28 V72 M66 28 V72 M34 50 H66" stroke={GOLD} strokeWidth="9" strokeLinecap="round" /></Svg>;
    case 'crown':
    case 'jackpot':
      return <Svg label={id === 'jackpot' ? 'Jackpot crown' : 'Crown'} size={size}><path d="M14 70 L22 34 L38 54 L50 24 L62 54 L78 34 L86 70 Z" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /><rect x="16" y="70" width="68" height="10" rx="2" fill={TRIM} />{id === 'jackpot' && <circle cx="50" cy="24" r="6" fill="#F4D9E4" />}</Svg>;
    case 'diamond':
    case 'gem':
      return <Svg label="Gem" size={size}><path d="M50 12 L84 38 L50 90 L16 38 Z" fill="#d7ecff" stroke={GOLD} strokeWidth="3" /><path d="M16 38 H84 L50 12 Z" fill="#9ec4e8" /></Svg>;
    case 'champagne':
      return <Svg label="Champagne" size={size}><path d="M38 16 H62 L58 48 Q50 58 42 48 Z" fill="#f6edd6" stroke={GOLD} strokeWidth="3" /><rect x="47" y="56" width="6" height="22" fill={GOLD} /><rect x="36" y="78" width="28" height="6" rx="2" fill={TRIM} /></Svg>;
    case 'heart':
      return <Svg label="Heart" size={size}><path d="M50 84 C16 58 14 32 32 22 C42 16 48 24 50 32 C52 24 58 16 68 22 C86 32 84 58 50 84 Z" fill="#ff6ec7" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'flag':
      return <Svg label="Pride stripes" size={size}><rect x="16" y="12" width="5" height="76" fill={GOLD} />{['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'].map((c, i) => <rect key={c} x="21" y={16 + i * 10} width="60" height="10" fill={c} />)}</Svg>;
    case 'star':
      return <Svg label="Star" size={size}><path d="M50 10 L61 38 L92 40 L68 60 L76 90 L50 74 L24 90 L32 60 L8 40 L39 38 Z" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /></Svg>;
    case 'cap':
      return <Svg label="Cap" size={size}><path d="M20 56 Q50 20 80 56 Z" fill="#1a1715" stroke={TRIM} strokeWidth="3" /><rect x="16" y="54" width="68" height="10" rx="4" fill="#0d0b0a" stroke={TRIM} /><path d="M16 64 Q50 82 84 64" fill="#060505" /></Svg>;
    case 'chain':
      return <Svg label="Chain" size={size}>{[0, 1, 2, 3].map((i) => <ellipse key={i} cx={22 + i * 19} cy={50 + (i % 2 ? 6 : -6)} rx="13" ry="9" fill="none" stroke={GOLD} strokeWidth="6" />)}</Svg>;
    case 'boot':
      return <Svg label="Boot" size={size}><path d="M34 12 H58 V60 L84 68 Q90 72 88 82 H22 V70 Q30 62 34 60 Z" fill="#141210" stroke={TRIM} strokeWidth="3" /><rect x="22" y="82" width="66" height="7" fill={TRIM} /></Svg>;
    case 'shades':
      return <Svg label="Aviators" size={size}><path d="M8 38 H92" stroke={TRIM} strokeWidth="4" /><path d="M14 40 Q14 70 32 68 Q46 66 44 40 Z" fill="#101418" stroke={GOLD} strokeWidth="3" /><path d="M56 40 Q54 66 68 68 Q86 70 86 40 Z" fill="#101418" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'disco':
      return <Svg label="Disco ball" size={size}><circle cx="50" cy="54" r="34" fill="#c5c5d4" stroke="#E8B8C8" strokeWidth="3" /><circle cx="38" cy="42" r="6" fill="#fff" /></Svg>;
    case 'heel':
      return <Svg label="Stiletto" size={size}><path d="M12 70 Q32 66 48 48 Q62 32 76 30 Q86 30 86 44 L82 50 L78 86 H74 L72 56 Q56 62 44 78 H12 Z" fill="#c2185b" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'lips':
      return <Svg label="Lipstick" size={size}><rect x="36" y="50" width="28" height="36" rx="4" fill={TRIM} /><path d="M40 50 V28 L60 18 V50 Z" fill="#d81b60" /></Svg>;
    case 'fan':
      return <Svg label="Fan" size={size}>{[-50, -25, 0, 25, 50].map((a, i) => <path key={a} d="M50 84 L44 20 Q50 14 56 20 Z" fill={i % 2 ? '#b48aff' : '#E8B8C8'} stroke={GOLD} transform={`rotate(${a} 50 84)`} />)}</Svg>;
    case 'tiara':
      return <Svg label="Tiara" size={size}><path d="M12 72 L22 38 L36 58 L50 24 L64 58 L78 38 L88 72 Z" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /></Svg>;
    case 'rose':
      return <Svg label="Rose" size={size}><circle cx="50" cy="42" r="22" fill="#8a3050" stroke={GOLD} strokeWidth="3" /><path d="M50 64 V88" stroke="#3d6b3a" strokeWidth="5" /></Svg>;
    case 'lamp':
    case 'lantern':
      return <Svg label="Lantern" size={size}><rect x="32" y="28" width="36" height="42" rx="6" fill="#2a2418" stroke={GOLD} strokeWidth="3" /><rect x="38" y="36" width="24" height="24" fill="#f6edd6" opacity="0.85" /><rect x="44" y="18" width="12" height="12" fill={TRIM} /></Svg>;
    case 'mask':
      return <Svg label="Mask" size={size}><path d="M14 40 Q50 18 86 40 Q78 70 50 74 Q22 70 14 40 Z" fill="#3A2433" stroke={GOLD} strokeWidth="3" /><circle cx="36" cy="46" r="6" fill={INK} /><circle cx="64" cy="46" r="6" fill={INK} /></Svg>;
    case 'thread':
      return <Svg label="Thread" size={size}><circle cx="50" cy="50" r="28" fill="none" stroke={GOLD} strokeWidth="8" /><circle cx="50" cy="50" r="10" fill={TRIM} /></Svg>;
    case 'shears':
      return <Svg label="Shears" size={size}><circle cx="32" cy="70" r="12" fill="none" stroke={GOLD} strokeWidth="4" /><circle cx="68" cy="70" r="12" fill="none" stroke={GOLD} strokeWidth="4" /><path d="M38 62 L70 22 M62 62 L30 22" stroke={TRIM} strokeWidth="5" /></Svg>;
    case 'silk':
      return <Svg label="Silk" size={size}><rect x="22" y="24" width="56" height="52" rx="6" fill="#E8B8C8" stroke={GOLD} strokeWidth="3" /><path d="M22 40 H78" stroke="#fff8" /></Svg>;
    case 'mannequin':
      return <Svg label="House form" size={size}><circle cx="50" cy="24" r="10" fill={GOLD} /><path d="M34 40 H66 L72 86 H28 Z" fill="#2a2418" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'drop':
      return <Svg label="Drop" size={size}><path d="M50 14 C50 14 78 48 78 64 A28 28 0 1 1 22 64 C22 48 50 14 50 14 Z" fill="#9ec4e8" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'marble':
      return <Svg label="Marble" size={size}><circle cx="50" cy="50" r="32" fill="#16141A" stroke={GOLD} strokeWidth="4" /><path d="M28 40 Q50 30 72 48" stroke="#ffffff33" strokeWidth="4" fill="none" /></Svg>;
    case 'laurel':
      return <Svg label="Laurel" size={size}><path d="M50 82 Q18 60 28 28" fill="none" stroke="#7d9a4a" strokeWidth="6" /><path d="M50 82 Q82 60 72 28" fill="none" stroke="#7d9a4a" strokeWidth="6" /><circle cx="50" cy="30" r="8" fill={GOLD} /></Svg>;
    case 'key':
      return <Svg label="Key" size={size}><circle cx="34" cy="50" r="16" fill="none" stroke={GOLD} strokeWidth="6" /><rect x="48" y="46" width="36" height="8" fill={GOLD} /><rect x="72" y="54" width="6" height="12" fill={TRIM} /></Svg>;
    case 'dove':
      return <Svg label="Dove" size={size}><ellipse cx="50" cy="54" rx="26" ry="16" fill="#F4EEE2" stroke={GOLD} strokeWidth="3" /><path d="M28 50 Q18 30 40 36" fill="#F4EEE2" stroke={GOLD} /><circle cx="66" cy="50" r="3" fill={INK} /></Svg>;
    case 'bar':
      return <Svg label="Gold bar" size={size}><path d="M18 62 L30 34 H70 L82 62 Z" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /><path d="M30 34 L38 62 H62 L70 34" fill="#f6e2a8" /></Svg>;
    case 'seal':
      return <Svg label="Seal" size={size}><circle cx="50" cy="50" r="30" fill="#2a2418" stroke={GOLD} strokeWidth="5" /><path d="M36 50 H64 M50 36 V64" stroke={GOLD} strokeWidth="6" /></Svg>;
    case 'ring':
      return <Svg label="Ring" size={size}><circle cx="50" cy="56" r="24" fill="none" stroke={GOLD} strokeWidth="8" /><path d="M50 20 L58 36 H42 Z" fill="#F4D9E4" stroke={GOLD} /></Svg>;
    case 'crest':
      return <Svg label="Crest" size={size}><path d="M50 14 L82 28 V52 Q82 78 50 90 Q18 78 18 52 V28 Z" fill="#1a1410" stroke={GOLD} strokeWidth="4" /><path d="M38 40 V64 M62 40 V64 M38 52 H62" stroke={GOLD} strokeWidth="6" /></Svg>;
    case 'frame':
      return <Svg label="Frame" size={size}><rect x="18" y="18" width="64" height="64" fill="none" stroke={GOLD} strokeWidth="8" /><rect x="32" y="32" width="36" height="36" fill="#3A2433" /></Svg>;
    case 'bust':
      return <Svg label="Bust" size={size}><circle cx="50" cy="34" r="14" fill="#d9d3c5" stroke={GOLD} /><path d="M28 86 Q50 54 72 86 Z" fill="#d9d3c5" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'scepter':
      return <Svg label="Scepter" size={size}><rect x="46" y="28" width="8" height="56" fill={GOLD} /><circle cx="50" cy="22" r="12" fill="#F4D9E4" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'bulb':
      return <Svg label="Bulb" size={size}><circle cx="50" cy="42" r="22" fill="#f6edd6" stroke={GOLD} strokeWidth="3" /><rect x="40" y="64" width="20" height="14" fill={TRIM} /></Svg>;
    case 'ticket':
      return <Svg label="Ticket" size={size}><rect x="16" y="32" width="68" height="36" rx="4" fill="#2a2418" stroke={GOLD} strokeWidth="3" /><path d="M50 32 V68" stroke={GOLD} strokeDasharray="4 4" /></Svg>;
    case 'coin':
      return (
        <Svg label="Lock coin" size={size}>
          <circle cx="50" cy="50" r="36" fill="#3a2a10" stroke={GOLD} strokeWidth="6" />
          <circle cx="50" cy="50" r="26" fill="#1a1408" stroke={TRIM} strokeWidth="2" />
          <text x="50" y="56" textAnchor="middle" fontSize={coinLabel && coinLabel.length > 4 ? 14 : 18} fill={GOLD} fontFamily="system-ui" fontWeight="700">{coinLabel ?? 'H'}</text>
        </Svg>
      );
    case 'holly':
      return <Svg label="Holly" size={size}><ellipse cx="38" cy="48" rx="16" ry="22" fill="#1f6b3a" stroke={GOLD} /><ellipse cx="62" cy="48" rx="16" ry="22" fill="#247a42" stroke={GOLD} /><circle cx="50" cy="62" r="6" fill="#b42318" /><circle cx="42" cy="68" r="5" fill="#8e1b14" /></Svg>;
    case 'bell':
      return <Svg label="Gold bell" size={size}><path d="M28 62 Q28 28 50 24 Q72 28 72 62 Z" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /><rect x="24" y="62" width="52" height="8" rx="2" fill={TRIM} /><circle cx="50" cy="76" r="5" fill="#f6edd6" /></Svg>;
    case 'cocoa':
      return <Svg label="Cocoa" size={size}><rect x="28" y="34" width="40" height="40" rx="8" fill="#3a2418" stroke={GOLD} strokeWidth="3" /><path d="M68 44 H78 Q84 50 78 58 H68" fill="none" stroke={GOLD} strokeWidth="4" /><path d="M38 28 Q42 18 46 28" stroke="#f6edd6" fill="none" /><path d="M50 26 Q54 16 58 26" stroke="#f6edd6" fill="none" /></Svg>;
    case 'hammer':
      return <Svg label="Toy hammer" size={size}><rect x="46" y="38" width="8" height="46" fill={TRIM} /><rect x="24" y="22" width="52" height="20" rx="3" fill={GOLD} stroke="#8a6d1f" strokeWidth="3" /></Svg>;
    case 'sleigh':
      return <Svg label="Sleigh" size={size}><path d="M18 58 H78 Q86 58 84 68 H22 Q14 68 18 58 Z" fill="#7a1f1f" stroke={GOLD} strokeWidth="3" /><path d="M22 58 Q30 36 58 40 L74 58" fill="#9b2a2a" stroke={GOLD} /><circle cx="32" cy="74" r="6" fill={GOLD} /><circle cx="70" cy="74" r="6" fill={GOLD} /></Svg>;
    case 'ornament':
      return <Svg label="Ornament" size={size}><circle cx="50" cy="56" r="26" fill="#b42318" stroke={GOLD} strokeWidth="4" /><rect x="44" y="22" width="12" height="12" fill={GOLD} /><path d="M50 18 V10" stroke={TRIM} strokeWidth="3" /><path d="M34 50 Q50 42 66 50" stroke="#f6edd6" fill="none" /></Svg>;
    case 'headelf':
    case 'elf-crown':
      return <ElfPortrait id="elf-crown" label="Crown Elf" size={size} />;
    case 'elf-cole':
    case 'elf-gold':
      return <ElfPortrait id="elf-gold" label="Gold Elf" size={size} />;
    case 'elf-rafa':
    case 'elf-emerald':
      return <ElfPortrait id="elf-emerald" label="Emerald Elf" size={size} />;
    case 'elf-obsidian':
      return <ElfPortrait id="elf-obsidian" label="Obsidian Elf" size={size} />;
    case 'towel':
      return <Svg label="House towel" size={size}><rect x="28" y="18" width="44" height="64" rx="6" fill="#d9e4f2" stroke={GOLD} strokeWidth="3" /><path d="M28 34 H72" stroke="#7aa2ff" strokeWidth="4" /></Svg>;
    case 'shaker':
      return <Svg label="Shaker" size={size}><path d="M36 22 H64 L70 78 H30 Z" fill="#cfd6de" stroke={GOLD} strokeWidth="3" /><rect x="34" y="18" width="32" height="10" rx="2" fill={TRIM} /></Svg>;
    case 'locker':
      return <Svg label="Locker key" size={size}><rect x="30" y="18" width="40" height="64" rx="4" fill="#1b2430" stroke={GOLD} strokeWidth="3" /><circle cx="50" cy="40" r="6" fill={GOLD} /><rect x="47" y="46" width="6" height="18" fill={TRIM} /></Svg>;
    case 'vipcard':
      return <Svg label="VIP card" size={size}><rect x="16" y="30" width="68" height="42" rx="6" fill="#121826" stroke={GOLD} strokeWidth="3" /><text x="50" y="56" textAnchor="middle" fontSize="16" fill={GOLD} fontFamily="Georgia, serif">VIP</text></Svg>;
    case 'circuit-marc':
      return <MalePortrait label="Marc" size={size} hair="#1c1612" skin="#c9956a" tank="#1d2a44" />;
    case 'circuit-andre':
      return <MalePortrait label="Andre" size={size} hair="#2a1b12" skin="#8d5a3a" tank="#3a2030" beard />;
    case 'stool':
      return <Svg label="Bar stool" size={size}><ellipse cx="50" cy="30" rx="22" ry="8" fill="#3a2418" stroke={GOLD} /><rect x="46" y="36" width="8" height="36" fill={TRIM} /><path d="M30 78 H70" stroke={GOLD} strokeWidth="5" /></Svg>;
    case 'rocks':
      return <Svg label="Rocks glass" size={size}><path d="M32 28 H68 L62 78 H38 Z" fill="#d7ecff55" stroke={GOLD} strokeWidth="3" /><rect x="38" y="48" width="24" height="18" fill="#c47a4a" opacity="0.85" /></Svg>;
    case 'jacket':
      return <Svg label="Leather jacket" size={size}><path d="M28 30 L40 22 H60 L72 30 L78 78 H22 Z" fill="#141210" stroke={TRIM} strokeWidth="3" /><path d="M50 24 V78" stroke={GOLD} strokeWidth="3" /></Svg>;
    case 'housekeys':
      return <Svg label="House keys" size={size}><circle cx="34" cy="40" r="12" fill="none" stroke={GOLD} strokeWidth="5" /><rect x="44" y="36" width="34" height="8" fill={GOLD} /><rect x="68" y="44" width="6" height="12" fill={TRIM} /><circle cx="40" cy="68" r="10" fill="none" stroke={TRIM} strokeWidth="4" /></Svg>;
    case 'lastcall':
      return <Svg label="Last call" size={size}><circle cx="50" cy="50" r="30" fill="#2a1a10" stroke={GOLD} strokeWidth="4" /><path d="M50 28 V52 L64 60" stroke="#f6edd6" strokeWidth="5" fill="none" strokeLinecap="round" /></Svg>;
    case 'regular-julian':
      return <MalePortrait label="Julian" size={size} hair="#24180f" skin="#d2a07a" tank="#2a2418" beard />;
    case 'regular-nico':
      return <MalePortrait label="Nico" size={size} hair="#111111" skin="#b07a52" tank="#1a1410" />;
    default:
      return <Svg label={id} size={size}><circle cx="50" cy="50" r="30" fill={TRIM} /></Svg>;
  }
}

function ElfPortrait({ id, label, size }: { id: string; label: string; size: number }) {
  return (
    <img
      src={`./assets/homo-elves/${id}.jpg`}
      alt={label}
      width={size}
      height={size}
      style={{ width: size, height: size, objectFit: 'cover', borderRadius: 10, border: '1px solid #E0C36A', display: 'block' }}
    />
  );
}

function MaleElf({ label, size, hair, hat, accent, beard = false }: { label: string; size: number; hair: string; hat: string; accent: string; beard?: boolean }) {
  return (
    <Svg label={label} size={size}>
      <path d="M18 46 L8 28 L28 40 Z" fill="#e0b089" stroke={GOLD} strokeWidth="2" />
      <path d="M82 46 L92 28 L72 40 Z" fill="#e0b089" stroke={GOLD} strokeWidth="2" />
      <path d="M28 34 Q50 8 72 34 L68 42 H32 Z" fill={hat} stroke={GOLD} strokeWidth="2" />
      <circle cx="50" cy="22" r="5" fill={accent} />
      <ellipse cx="50" cy="52" rx="20" ry="22" fill="#e0b089" stroke={GOLD} strokeWidth="2" />
      <path d="M32 40 Q50 28 68 40" fill={hair} />
      <rect x="36" y="48" width="8" height="4" rx="1" fill={INK} />
      <rect x="56" y="48" width="8" height="4" rx="1" fill={INK} />
      {beard ? <path d="M38 64 Q50 74 62 64" fill={hair} /> : <path d="M42 64 Q50 68 58 64" stroke="#8a5a3a" fill="none" strokeWidth="2" />}
      <path d="M30 78 Q50 92 70 78 L66 70 H34 Z" fill="#1d4d32" stroke={GOLD} strokeWidth="2" />
    </Svg>
  );
}

function MalePortrait({ label, size, hair, skin, tank, beard = false }: { label: string; size: number; hair: string; skin: string; tank: string; beard?: boolean }) {
  return (
    <Svg label={label} size={size}>
      <ellipse cx="50" cy="46" rx="20" ry="22" fill={skin} stroke={GOLD} strokeWidth="2" />
      <path d="M30 40 Q50 18 70 40 L66 34 H34 Z" fill={hair} />
      <rect x="37" y="44" width="8" height="4" rx="1" fill={INK} />
      <rect x="55" y="44" width="8" height="4" rx="1" fill={INK} />
      {beard ? <path d="M38 58 Q50 70 62 58" fill={hair} /> : <path d="M43 58 Q50 62 57 58" stroke="#6a4030" fill="none" strokeWidth="2" />}
      <path d="M28 78 Q50 90 72 78 L68 66 H32 Z" fill={tank} stroke={GOLD} strokeWidth="2" />
    </Svg>
  );
}
