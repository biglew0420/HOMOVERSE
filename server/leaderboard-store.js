import { PLAYER_PREFIX, blobConfigured, mergeDays, parsePlayerRecord, playerPath } from './leaderboard-core.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readJsonStream(stream) {
  const text = await new Response(stream).text();
  return JSON.parse(text);
}

export function createMemoryLeaderboardStore() {
  const files = new Map();
  let seq = 0;
  return {
    connected: true,
    mode: 'shared',
    async listPlayers() {
      const players = [];
      for (const [pathname, row] of files) {
        if (!pathname.startsWith(PLAYER_PREFIX)) continue;
        const record = parsePlayerRecord(row.body);
        if (record) players.push(record);
      }
      return players;
    },
    async readPlayer(name) {
      const row = files.get(playerPath(name));
      if (!row) return null;
      return { record: parsePlayerRecord(row.body), etag: row.etag };
    },
    async writePlayer(name, record, options = {}) {
      const pathname = playerPath(name);
      const current = files.get(pathname);
      if (current && options.ifMatch && current.etag !== options.ifMatch) {
        const error = new Error('Precondition failed');
        error.code = 'PRECONDITION_FAILED';
        throw error;
      }
      if (current && options.allowOverwrite === false) {
        const error = new Error('Blob already exists');
        error.code = 'EXISTS';
        throw error;
      }
      seq += 1;
      const etag = `"mem-${seq}"`;
      files.set(pathname, { body: structuredClone(record), etag });
      return { etag };
    },
  };
}

async function loadBlobSdk() {
  return import('@vercel/blob');
}

function accessModes() {
  const forced = String(process.env.BLOB_STORE_ACCESS || '').trim();
  if (forced === 'public' || forced === 'private') return [forced];
  return ['private', 'public'];
}

function isAccessError(error) {
  const message = String(error?.message || error || '');
  return /access/i.test(message) || /private store/i.test(message) || /public store/i.test(message);
}

function isPrecondition(error) {
  return error?.name === 'BlobPreconditionFailedError' || error?.code === 'PRECONDITION_FAILED' || /precondition/i.test(String(error?.message || ''));
}

export function createBlobLeaderboardStore() {
  let cachedAccess = null;

  async function withAccess(run) {
    const modes = cachedAccess ? [cachedAccess] : accessModes();
    let lastError;
    for (const access of modes) {
      try {
        const result = await run(access);
        cachedAccess = access;
        return result;
      } catch (error) {
        lastError = error;
        if (!isAccessError(error) || cachedAccess) throw error;
      }
    }
    throw lastError;
  }

  return {
    connected: true,
    mode: 'shared',
    async listPlayers() {
      const { list, get } = await loadBlobSdk();
      const blobs = [];
      let cursor;
      let hasMore = true;
      while (hasMore) {
        const page = await list({ prefix: PLAYER_PREFIX, cursor, limit: 1000 });
        blobs.push(...page.blobs);
        hasMore = Boolean(page.hasMore);
        cursor = page.cursor;
      }
      const players = [];
      for (const blob of blobs) {
        try {
          const result = await withAccess((access) => get(blob.pathname, { access, useCache: false }));
          if (!result || result.statusCode !== 200 || !result.stream) continue;
          const record = parsePlayerRecord(await readJsonStream(result.stream));
          if (record) players.push(record);
        } catch {
          /* skip a corrupt or unreadable player file */
        }
      }
      return players;
    },
    async readPlayer(name) {
      const { get, head } = await loadBlobSdk();
      const pathname = playerPath(name);
      try {
        const meta = await head(pathname);
        const result = await withAccess((access) => get(pathname, { access, useCache: false }));
        if (!result || result.statusCode !== 200 || !result.stream) return null;
        return { record: parsePlayerRecord(await readJsonStream(result.stream)), etag: meta.etag };
      } catch (error) {
        if (/not found|404/i.test(String(error?.message || ''))) return null;
        const result = await withAccess((access) => get(pathname, { access, useCache: false })).catch(() => null);
        if (!result || result.statusCode !== 200 || !result.stream) return null;
        return { record: parsePlayerRecord(await readJsonStream(result.stream)), etag: result.blob?.etag };
      }
    },
    async writePlayer(name, record, options = {}) {
      const { put } = await loadBlobSdk();
      const pathname = playerPath(name);
      const body = JSON.stringify(record);
      const putOnce = (access) => put(pathname, body, {
        access,
        addRandomSuffix: false,
        allowOverwrite: Boolean(options.ifMatch) || options.allowOverwrite === true,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
        ...(options.ifMatch ? { ifMatch: options.ifMatch } : {}),
      });
      try {
        return await withAccess(putOnce);
      } catch (error) {
        if (isPrecondition(error)) {
          error.code = 'PRECONDITION_FAILED';
        }
        throw error;
      }
    },
  };
}

export async function upsertPlayerRecord(store, name, days, now = Date.now()) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const current = await store.readPlayer(name);
    const mergedDays = current?.record?.days ? mergeDays(current.record.days, days) : days;
    const record = { name, days: mergedDays, updatedAt: new Date(now).toISOString() };
    try {
      await store.writePlayer(name, record, current?.etag ? { ifMatch: current.etag, allowOverwrite: true } : { allowOverwrite: false });
      return record;
    } catch (error) {
      if (error?.code !== 'PRECONDITION_FAILED' && error?.code !== 'EXISTS' && error?.name !== 'BlobPreconditionFailedError' && !/already exists/i.test(String(error?.message || ''))) throw error;
      await sleep(20 * (attempt + 1));
    }
  }
  throw new Error('The shared leaderboard was busy. Try again.');
}
