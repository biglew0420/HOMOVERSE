import { hmacSha256Hex, sha256Hex } from './hash';

export type FairState = {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
};

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

export function randomHex(byteLength: number, fill: (size: number) => Uint8Array): string {
  if (byteLength !== 32) throw new Error('server seed is 32 bytes');
  return bytesToHex(fill(byteLength));
}

export function createFair(fill: (size: number) => Uint8Array, clientSeed = 'homoverse'): FairState {
  const serverSeed = randomHex(32, fill);
  return { serverSeed, serverSeedHash: sha256Hex(serverSeed), clientSeed, nonce: 0 };
}

export function messageFor(clientSeed: string, nonce: number, cursor: number): string {
  return `${clientSeed}:${nonce}:${cursor}`;
}

/** First 52 bits of the hex digest, mapped into [0, 1). */
export function floatFromHmacHex(hex: string): number {
  return parseInt(hex.slice(0, 13), 16) / 2 ** 52;
}

export function rollFloat(serverSeed: string, clientSeed: string, nonce: number, cursor: number): number {
  const hmac = hmacSha256Hex(serverSeed, messageFor(clientSeed, nonce, cursor));
  return floatFromHmacHex(hmac);
}

export function drawFloats(fair: FairState, count: number): number[] {
  const floats: number[] = [];
  for (let cursor = 0; cursor < count; cursor++) {
    floats.push(rollFloat(fair.serverSeed, fair.clientSeed, fair.nonce, cursor));
  }
  return floats;
}

export type VerifiedRoll = {
  message: string;
  hmac: string;
  float: number;
  serverSeedHash: string;
  hashMatches: boolean;
};

export function verifyRoll(serverSeed: string, clientSeed: string, nonce: number, cursor: number, expectedHash?: string): VerifiedRoll {
  const serverSeedHash = sha256Hex(serverSeed);
  const message = messageFor(clientSeed, nonce, cursor);
  const hmac = hmacSha256Hex(serverSeed, message);
  return {
    message,
    hmac,
    float: floatFromHmacHex(hmac),
    serverSeedHash,
    hashMatches: expectedHash == null ? true : expectedHash === serverSeedHash,
  };
}
