import { useState } from 'react';
import { formatHgc, formatSc, minStake, type LoungeGameId } from '@sweep';
import { demoAudio } from '../../lib/audio';
import { GameCard } from './GameCard';
import { ComedySlot3D } from './ComedySlot3D';
import type { ComedyCast } from './ComedyDancer';
import { useSweep } from './SweepProvider';

const MACHINES: Array<{
  id: LoungeGameId;
  comedy: 'snail' | 'munchies' | 'hotbox';
  slug: string;
  name: string;
  blurb: string;
  cast: ComedyCast;
  neon: string;
  quips: string[];
}> = [
  {
    id: 'comedy-snail',
    comedy: 'snail',
    slug: 'comedy-snail',
    name: 'Groovy Cloud Snail',
    blurb: 'Stoner comedy reels, lava lamps, and a dancing host who puffs neon smoke rings.',
    cast: 'stoner',
    neon: '#7dcea0',
    quips: [
      'The snail says the jackpot is a snack, actually.',
      'Hold on, I forgot what we were spinning. Oh. Slots.',
      'These clouds are union. They only work if the vibe is right.',
    ],
  },
  {
    id: 'comedy-munchies',
    comedy: 'munchies',
    slug: 'comedy-munchies',
    name: 'Couch-Lock & Queer Showstopper',
    blurb: 'Queer comedy under a gold-and-rainbow spotlight. Vogue on every win.',
    cast: 'icon',
    neon: '#ff6ec7',
    quips: [
      'If the reels dip, we dip harder.',
      'Couch-lock is a lifestyle and also a bonus feature.',
      'The spotlight asked for one more spin. We said yes, obviously.',
    ],
  },
  {
    id: 'comedy-hotbox',
    comedy: 'hotbox',
    slug: 'comedy-hotbox',
    name: 'Hotbox Lounge: Trans Superstar',
    blurb: 'Smoky neon comedy with a joyful celebration dance in gold and trans-pride shimmer.',
    cast: 'superstar',
    neon: '#5bcefa',
    quips: [
      'The hotbox is packed and so is this payline.',
      'Trans joy, neon haze, and a cabinet that knows the assignment.',
      'If the reels shimmer, we shimmer louder.',
    ],
  },
];

export function ComedyCorner({ stake, boost }: { stake: number; boost: boolean }) {
  const sweep = useSweep();
  const snap = sweep.snap;
  const currency = snap?.profile.currency ?? 'GC';
  const [open, setOpen] = useState<(typeof MACHINES)[number] | null>(null);
  const [grid, setGrid] = useState<string[]>(['cloud', 'snail', 'munchie', 'lava', 'groove', 'cloud', 'snail', 'munchie', 'lava']);
  const [spinning, setSpinning] = useState(false);
  const [winning, setWinning] = useState(false);
  const [message, setMessage] = useState('Pick a 3D comedy cabinet.');
  const [quip, setQuip] = useState(MACHINES[0].quips[0]);

  if (!snap) return null;

  const spin = () => {
    if (!open || spinning) return;
    const min = minStake(open.id, currency);
    const useStake = Math.max(stake, min);
    demoAudio.spin();
    setSpinning(true);
    setWinning(false);
    window.setTimeout(() => {
      const result = sweep.playLounge(open.id, useStake, { comedy: open.comedy, boost });
      setSpinning(false);
      if (!result) {
        setMessage(sweep.notice || 'That spin did not go through.');
        return;
      }
      const pub = result.public as { grid?: string[] };
      if (pub.grid) setGrid(pub.grid);
      setMessage(result.detail);
      setQuip(open.quips[Math.floor(Math.random() * open.quips.length)]);
      if (result.payout > 0) {
        setWinning(true);
        demoAudio.fanfare();
      }
    }, 900);
  };

  if (open) {
    return (
      <div className="comedy-machine" data-testid={`comedy-machine-${open.comedy}`}>
        <button type="button" data-testid="comedy-back" onClick={() => { setOpen(null); setWinning(false); }}>Back to Comedy Corner</button>
        <h2>{open.name}</h2>
        <p>{open.blurb}</p>
        <ComedySlot3D cast={open.cast} symbols={grid} spinning={spinning} winning={winning} neon={open.neon} />
        <p className="comedy-quip" data-testid="comedy-quip">{quip}</p>
        <button type="button" className="slot-spin" data-testid={`play-${open.id}`} disabled={spinning} onClick={spin}>
          {spinning ? 'Spinning…' : 'Spin the 3D reels'}
        </button>
        <p data-testid="lounge-result">{message}</p>
      </div>
    );
  }

  return (
    <div className="lounge-grid comedy-grid" data-testid="comedy-corner">
      <p>Comedy Corner. Smoke, neon, and three original 3D cabinets. Homo Elves stay in the luxury workshop.</p>
      {MACHINES.map((machine) => (
        <GameCard
          key={machine.id}
          slug={machine.slug}
          title={machine.name}
          kind="3D comedy slot"
          blurb={`${machine.blurb} Min ${currency === 'SC' ? formatSc(minStake(machine.id, 'SC')) : formatHgc(minStake(machine.id, 'GC'))}.`}
          testId={`open-${machine.id}`}
          trim={machine.neon}
          glow={machine.neon}
          onClick={() => {
            setOpen(machine);
            setQuip(machine.quips[0]);
            setMessage('Choose a stake and spin.');
            setWinning(false);
          }}
        />
      ))}
    </div>
  );
}
