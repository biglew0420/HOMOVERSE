import { describe, expect, it } from 'vitest';
import { MAX_THEMED_PAYOUT, THEMED_MACHINES, drawThemed, machineById, nearMiss, resolveThemed, themedRtp } from './themedSlots';

describe('themed demo slots', () => {
  it('ships three distinct machines', () => {
    expect(THEMED_MACHINES.map((m) => m.id)).toEqual(['pride', 'leather', 'diva']);
  });

  for (const m of THEMED_MACHINES) {
    describe(m.name, () => {
      it('has a paytable entry for every symbol and a bag that uses only known symbols', () => {
        const ids = m.symbols.map((s) => s.id);
        expect(Object.keys(m.triple).sort()).toEqual([...ids].sort());
        for (const id of m.bag) expect(ids).toContain(id);
        for (const pay of Object.values(m.triple)) expect(pay).toBeLessThanOrEqual(MAX_THEMED_PAYOUT);
      });

      it('pays every triple at its listed amount', () => {
        for (const [id, pays] of Object.entries(m.triple)) {
          expect(resolveThemed(m, [id, id, id]).amount).toBe(pays);
        }
      });

      it('never pays above the 20 demo credit cap and never negative, over every combination', () => {
        for (const a of m.symbols) for (const b of m.symbols) for (const c of m.symbols) {
          const r = resolveThemed(m, [a.id, b.id, c.id]);
          expect(r.amount).toBeGreaterThanOrEqual(0);
          expect(r.amount).toBeLessThanOrEqual(MAX_THEMED_PAYOUT);
        }
      });

      it('keeps RTP between 85% and 99% (demo house edge, never pays out more than it takes)', () => {
        const { rtp, hitRate } = themedRtp(m);
        expect(rtp).toBeGreaterThan(0.85);
        expect(rtp).toBeLessThan(0.99);
        expect(hitRate).toBeGreaterThan(0.1);
      });

      it('draws only bag symbols', () => {
        expect(drawThemed(m, () => 0)).toBe(m.bag[0]);
        expect(drawThemed(m, () => 0.999999)).toBe(m.bag[m.bag.length - 1]);
      });
    });
  }

  it('applies wilds as doubling substitutes', () => {
    const pride = machineById('pride')!;
    expect(resolveThemed(pride, ['heart', 'hmark', 'heart']).amount).toBe(18);
    expect(resolveThemed(pride, ['star', 'flag', 'heart']).amount).toBe(0);
    const diva = machineById('diva')!;
    expect(resolveThemed(diva, ['disco', 'disco', 'fan']).amount).toBe(6);
  });

  it('pays the leather chain pair only when nothing else lines up', () => {
    const leather = machineById('leather')!;
    expect(resolveThemed(leather, ['chain', 'boot', 'chain']).amount).toBe(3);
    expect(resolveThemed(leather, ['chain', 'chain', 'chain']).amount).toBe(12);
  });

  it('flags near misses for the anticipation stop', () => {
    const pride = machineById('pride')!;
    expect(nearMiss(pride, 'heart', 'heart')).toBe(true);
    expect(nearMiss(pride, 'heart', 'hmark')).toBe(true);
    expect(nearMiss(pride, 'heart', 'star')).toBe(false);
  });
});
