import 'server-only';

export interface RateLimitConfig {
  id: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  timestamps: number[];
}

const globalStore = globalThis as unknown as {
  __yagyaRateLimitStore?: Map<string, MemoryBucket>;
};

function getMemoryStore(): Map<string, MemoryBucket> {
  if (!globalStore.__yagyaRateLimitStore) {
    globalStore.__yagyaRateLimitStore = new Map<string, MemoryBucket>();
  }
  return globalStore.__yagyaRateLimitStore;
}

function checkMemoryRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const store = getMemoryStore();
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;
  const cutoff = now - windowMs;

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= config.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  // Prune stale keys periodically to bound memory usage
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.timestamps.every((ts) => ts <= cutoff)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Sliding-window rate limiter.
 * Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN are set,
 * falling back cleanly to an in-memory sliding window in single-instance / dev environments.
 */
export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const key = `rl:${config.id}:${identifier}`;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl || !redisToken) {
    return checkMemoryRateLimit(key, config);
  }

  try {
    const now = Date.now();
    const windowMs = config.windowSeconds * 1000;
    const cutoff = now - windowMs;
    const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;

    const pipelineRes = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['ZREMRANGEBYSCORE', key, 0, cutoff],
        ['ZCARD', key],
        ['ZADD', key, now, member],
        ['PEXPIRE', key, windowMs],
      ]),
      cache: 'no-store',
    });

    if (!pipelineRes.ok) {
      return checkMemoryRateLimit(key, config);
    }

    const results = (await pipelineRes.json()) as Array<{ result?: number }>;
    const currentCount = Number(results?.[1]?.result ?? 0);

    if (currentCount >= config.limit) {
      // Remove the speculatively added member since the limit was exceeded
      await fetch(`${redisUrl}/zrem/${encodeURIComponent(key)}/${encodeURIComponent(member)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redisToken}` },
        cache: 'no-store',
      }).catch(() => undefined);

      return {
        allowed: false,
        limit: config.limit,
        remaining: 0,
        retryAfterSeconds: config.windowSeconds,
      };
    }

    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - (currentCount + 1)),
      retryAfterSeconds: 0,
    };
  } catch {
    return checkMemoryRateLimit(key, config);
  }
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}
