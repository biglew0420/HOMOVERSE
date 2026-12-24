/** Shared JSON store: Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise in-memory. */

const memory = globalThis.__HOMOVERSE_STORE__ ?? (globalThis.__HOMOVERSE_STORE__ = new Map());

export function blobToken() {
  return process.env.BLOB_READ_WRITE_TOKEN || '';
}

export function storeMode() {
  return blobToken() ? 'blob' : 'memory';
}

export function resetMemoryStore() {
  memory.clear();
}

async function blobApi() {
  return import('@vercel/blob');
}

async function readBlobJson(key) {
  const token = blobToken();
  const { get, list } = await blobApi();
  try {
    const blob = await get(key, { access: 'public', token, useCache: false });
    if (blob?.stream) {
      const text = await new Response(blob.stream).text();
      return text ? JSON.parse(text) : null;
    }
  } catch {
    /* fall through to list + fetch */
  }
  const listed = await list({ prefix: key, limit: 20, token });
  const found = listed.blobs.find((item) => item.pathname === key) || listed.blobs[0];
  if (!found) return null;
  const response = await fetch(found.url, { cache: 'no-store' });
  if (!response.ok) return null;
  return response.json();
}

async function writeBlobJson(key, value) {
  const token = blobToken();
  const { put } = await blobApi();
  await put(key, JSON.stringify(value), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
    token,
  });
}

export async function readJson(key, fallback) {
  if (!blobToken()) {
    return memory.has(key) ? structuredClone(memory.get(key)) : structuredClone(fallback);
  }
  try {
    const value = await readBlobJson(key);
    return value == null ? structuredClone(fallback) : value;
  } catch {
    return memory.has(key) ? structuredClone(memory.get(key)) : structuredClone(fallback);
  }
}

export async function writeJson(key, value) {
  memory.set(key, structuredClone(value));
  if (!blobToken()) return { mode: 'memory' };
  try {
    await writeBlobJson(key, value);
    return { mode: 'blob' };
  } catch {
    return { mode: 'memory' };
  }
}

export async function updateJson(key, fallback, mutate) {
  const current = await readJson(key, fallback);
  const next = mutate(current);
  await writeJson(key, next);
  return next;
}
