import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchDuels, heartbeatPresence, nearbyPlayers, postDuel, type IncomingChallenge, type LiveDuel, type LivePlayer, type PlanetCounts } from '../lib/online';
import type { PlanetId } from '../lib/planets';

const EMPTY_COUNTS: PlanetCounts = { 'obsidian-prime': 0, 'emerald-velvet': 0, 'solaris-gold': 0 };

export function useOnlineWorld(opts: {
  playerId: string;
  name: string;
  x: number;
  z: number;
  color: string;
  planet: PlanetId;
  xp: number;
  level: number;
  status: 'active' | 'idle' | 'playing';
}) {
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [counts, setCounts] = useState<PlanetCounts>(EMPTY_COUNTS);
  const [incoming, setIncoming] = useState<IncomingChallenge[]>([]);
  const [outgoing, setOutgoing] = useState<IncomingChallenge[]>([]);
  const [active, setActive] = useState<LiveDuel | null>(null);
  const [recent, setRecent] = useState<LiveDuel[]>([]);
  const [online, setOnline] = useState('connecting');
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const refreshDuels = useCallback(async () => {
    try {
      const payload = await fetchDuels(optsRef.current.playerId);
      setIncoming(payload.incoming ?? []);
      setOutgoing(payload.outgoing ?? []);
      setActive(payload.active ?? null);
      setRecent(payload.recent ?? []);
    } catch {
      /* keep last known duel state */
    }
  }, []);

  useEffect(() => {
    let cancel = false;
    const beat = async () => {
      const current = optsRef.current;
      try {
        const payload = await heartbeatPresence({
          id: current.playerId,
          name: current.name || 'Guest',
          x: current.x,
          z: current.z,
          color: current.color,
          planet: current.planet,
          xp: current.xp,
          level: current.level,
          status: current.status,
        });
        if (cancel) return;
        const live = (payload.players ?? []).filter((player) => player.id !== current.playerId && player.planet === current.planet);
        setPlayers(live);
        if (payload.counts) setCounts(payload.counts);
        setOnline('online');
      } catch {
        if (!cancel) setOnline('offline');
      }
    };
    void beat();
    const presenceTimer = window.setInterval(() => { void beat(); }, 2000);
    const duelTimer = window.setInterval(() => { void refreshDuels(); }, 1500);
    void refreshDuels();
    return () => {
      cancel = true;
      window.clearInterval(presenceTimer);
      window.clearInterval(duelTimer);
    };
  }, [refreshDuels]);

  const nearby = useMemo(
    () => nearbyPlayers({ x: opts.x, z: opts.z }, players, opts.playerId),
    [opts.x, opts.z, opts.playerId, players],
  );

  const challenge = useCallback(async (target: LivePlayer) => {
    const current = optsRef.current;
    const payload = await postDuel({
      action: 'challenge',
      fromId: current.playerId,
      fromName: current.name || 'Guest',
      toId: target.id,
      toName: target.name,
      planet: current.planet,
    });
    await refreshDuels();
    return payload;
  }, [refreshDuels]);

  const respond = useCallback(async (challengeId: string, accept: boolean) => {
    const payload = await postDuel({ action: 'respond', playerId: optsRef.current.playerId, challengeId, accept });
    await refreshDuels();
    return payload;
  }, [refreshDuels]);

  const spin = useCallback(async (duelId: string) => {
    const payload = await postDuel({ action: 'spin', playerId: optsRef.current.playerId, duelId });
    if (payload.duel) setActive(payload.duel);
    await refreshDuels();
    return payload;
  }, [refreshDuels]);

  return { players, counts, incoming, outgoing, active, recent, online, nearby, challenge, respond, spin, refreshDuels };
}
