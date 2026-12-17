export interface Kv {
  incr(key: string, windowSec: number): Promise<number>;
  setNx(key: string, value: string, ttlSec: number): Promise<boolean>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  get(key: string): Promise<string | null>;
}

type MemoryRow = { value: string; expires: number };

export class MemoryKv implements Kv {
  private hits = new Map<string, { count: number; expires: number }>();
  private rows = new Map<string, MemoryRow>();

  async incr(key: string, windowSec: number): Promise<number> {
    const now = Date.now();
    const row = this.hits.get(key);
    if (!row || row.expires <= now) {
      this.hits.set(key, { count: 1, expires: now + windowSec * 1000 });
      return 1;
    }
    row.count += 1;
    return row.count;
  }

  async setNx(key: string, value: string, ttlSec: number): Promise<boolean> {
    const now = Date.now();
    const row = this.rows.get(key);
    if (row && row.expires > now) return false;
    this.rows.set(key, { value, expires: now + ttlSec * 1000 });
    return true;
  }

  async set(key: string, value: string, ttlSec: number): Promise<void> {
    this.rows.set(key, { value, expires: Date.now() + ttlSec * 1000 });
  }

  async get(key: string): Promise<string | null> {
    const row = this.rows.get(key);
    if (!row || row.expires <= Date.now()) return null;
    return row.value;
  }
}

type RedisLike = {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  set(key: string, value: string, mode: 'EX', ttl: number, condition?: 'NX'): Promise<'OK' | null>;
  get(key: string): Promise<string | null>;
};

export class RedisKv implements Kv {
  constructor(private redis: RedisLike) {}

  static async connect(url: string): Promise<RedisKv> {
    const { default: Redis } = await import('ioredis');
    return new RedisKv(new Redis(url));
  }

  async incr(key: string, windowSec: number): Promise<number> {
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, windowSec);
    const ttl = await this.redis.ttl(key);
    if (ttl < 0) await this.redis.expire(key, windowSec);
    return count;
  }

  async setNx(key: string, value: string, ttlSec: number): Promise<boolean> {
    const result = await this.redis.set(key, value, 'EX', ttlSec, 'NX');
    return result === 'OK';
  }

  async set(key: string, value: string, ttlSec: number): Promise<void> {
    await this.redis.set(key, value, 'EX', ttlSec);
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }
}
