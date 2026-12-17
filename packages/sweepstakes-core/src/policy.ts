export type GeoSignals = {
  ipCountry: string;
  ipRegion: string;
  vpn: boolean;
  browserCountry: string;
  browserRegion: string;
};

export type GeoPolicy = {
  blockedRegions: string[];
  allowedCountries: string[];
  blockVpn: boolean;
};

export type GeoDecision = { allowed: boolean; reasons: string[] };

function norm(value: string): string {
  return value.trim().toUpperCase();
}

export function evaluateGeofence(signals: GeoSignals, policy: GeoPolicy): GeoDecision {
  const reasons: string[] = [];
  const country = norm(signals.ipCountry);
  const region = norm(signals.ipRegion);
  const browserCountry = norm(signals.browserCountry);
  const browserRegion = norm(signals.browserRegion);
  const allowed = new Set(policy.allowedCountries.map(norm));
  const blocked = new Set(policy.blockedRegions.map(norm));
  if (!allowed.has(country)) reasons.push('country');
  if (blocked.has(region)) reasons.push('region');
  if (policy.blockVpn && signals.vpn) reasons.push('vpn');
  if (browserCountry && !allowed.has(browserCountry)) reasons.push('browser-country');
  if (browserRegion && blocked.has(browserRegion)) reasons.push('browser-region');
  return { allowed: reasons.length === 0, reasons };
}

export function ageYears(dob: string, now: number): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!match) return -1;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(now);
  let age = date.getUTCFullYear() - year;
  const md = date.getUTCMonth() + 1;
  if (md < month || (md === month && date.getUTCDate() < day)) age -= 1;
  return age;
}

export function requiredAge(region: string, minAge: number, age21Regions: string[]): number {
  return age21Regions.map((item) => item.toUpperCase()).includes(region.toUpperCase()) ? Math.max(minAge, 21) : minAge;
}

export function ageAllowed(dob: string | null, region: string, now: number, minAge: number, age21Regions: string[]): boolean {
  if (!dob) return false;
  return ageYears(dob, now) >= requiredAge(region, minAge, age21Regions);
}

export function redemptionVelocity(times: readonly number[], now: number, windowMs = 24 * 60 * 60 * 1000, limit = 3): boolean {
  return times.filter((time) => now - time < windowMs).length >= limit;
}

export function noteDevice(registry: Map<string, Set<string>>, deviceId: string, userId: string): boolean {
  const users = registry.get(deviceId) ?? new Set<string>();
  users.add(userId);
  registry.set(deviceId, users);
  return users.size > 1;
}

export type SarStub = {
  id: string;
  userId: string;
  reasons: string[];
  at: number;
  status: 'open';
};

export function canPlayNow(input: { now: number; coolOffUntil: number | null; selfExcludeUntil: number | null }): { ok: true } | { ok: false; reason: 'cooloff' | 'excluded' } {
  if (input.selfExcludeUntil != null && input.now < input.selfExcludeUntil) return { ok: false, reason: 'excluded' };
  if (input.coolOffUntil != null && input.now < input.coolOffUntil) return { ok: false, reason: 'cooloff' };
  return { ok: true };
}
